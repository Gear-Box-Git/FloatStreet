import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { newGame } from '@/app/newGame';
import { Bus } from '@/core/events';
import type { Game } from '@/core/game';
import { Services } from '@/core/services';
import { defineCommand, Store } from '@/core/store';
import type { GameState } from '@/core/types';
import { checksum, decode, encode, fileName, isIntact } from './format';
import { migrate, settle, SAVE_VERSION } from './migrate';
import { createSaveService, type Platform } from './service';
import { Slots } from './slots';
import { MemoryVault, type Note } from './vault';

const read = (raw: unknown) => settle(migrate(raw), newGame());
const withShells = (n: number, day = 5): GameState => { const s = newGame(); s.shells = n; s.clock.day = day; return s; };
const memo = (): Note & { v: string | null } => ({ v: null, get() { return this.v; }, set(t) { this.v = t; }, clear() { this.v = null; } });
/** Dies like a full or yanked device: half the text lands, then it fails. */
class FlakyVault extends MemoryVault {
  fail: 'no' | 'torn' | 'refused' = 'no';
  override async write(key: string, text: string) {
    if (this.fail === 'torn') { this.map.set(key, text.slice(0, text.length / 2)); throw new Error('power cut'); }
    if (this.fail === 'refused') throw new Error('full');
    await super.write(key, text);
  }
}

describe('format', () => {
  it('knows the standard checksum', () => expect(checksum('123456789')).toBe('cbf43926'));
  it('brings back exactly what went in', () => {
    const s = newGame(), { text, header } = encode(s, { seq: 3, slot: 'x', savedAt: 1 });
    expect(decode(text).raw).toEqual(s); expect(header.name).toBe('The Kittiwake'); expect(isIntact(text)).toBe(true);
    expect(isIntact(`${text}\r\n`)).toBe(true);
  });
  it('spots damage and wrong files', () => {
    const { text } = encode(newGame(), { seq: 1, slot: 'x', savedAt: 1 });
    expect(() => decode(text.replace('1240', '9999'))).toThrow(/damaged/);
    expect(() => decode(text.slice(0, -40))).toThrow(/damaged/);
    for (const bad of ['', 'hello', '{"a":1}\n{}', '\n\n', 'null\nnull']) expect(() => decode(bad)).toThrow(/isn’t a Float Street save/);
  });
  it('makes safe file names', () => {
    expect(fileName({ name: 'The Kittiwake', day: 5 })).toBe('Float Street - The Kittiwake - day 6.floatstreet');
    expect(fileName({ name: '../../<b>:*', day: 1 })).toBe('Float Street - b - day 2.floatstreet');
    expect(fileName({ name: '///', day: 1 })).toContain('My house');
  });
});

describe('migrate', () => {
  const steps = { 1: (d: Record<string, unknown>) => ({ ...d, pets: {} }), 2: (d: Record<string, unknown>) => { d.shells = Number(d.shells) * 2; return d; } };
  it('runs each step in order, once', () => expect(migrate({ version: 1, shells: 4 }, steps, 3)).toEqual({ version: 3, shells: 8, pets: {} }));
  it('leaves a current save alone', () => { const s = newGame(); expect(migrate(s)).toBe(s); });
  it('refuses newer saves, gaps and rubbish', () => {
    expect(() => migrate({ version: SAVE_VERSION + 1 })).toThrow(/newer Float Street/);
    expect(() => migrate({ version: 0 }, {}, 1)).toThrow(/too old/);
    for (const bad of [null, [], 4, {}, { version: '1' }]) expect(() => migrate(bad)).toThrow(/damaged/);
  });
  it('fills in what was added since', () => {
    const old = structuredClone(newGame()) as unknown as Record<string, unknown>;
    delete old.prints; old.settings = { music: 0.1 };
    const s = settle(old, newGame());
    expect(s.prints).toEqual({}); expect(s.settings.music).toBe(0.1); expect(s.settings.voices).toBe(newGame().settings.voices);
  });
  it('mends a missing house or resident, and refuses a save with none', () => {
    const s = newGame(); s.player.house = 'gone'; s.player.active = 'gone';
    const mended = settle(s as never, newGame());
    expect(mended.player.house).toBe('home'); expect(mended.residents[mended.player.active].home).toBe('home');
    expect(() => settle({ ...newGame(), houses: {} } as never, newGame())).toThrow(/no house/);
    expect(() => settle({ ...newGame(), residents: 3 } as never, newGame())).toThrow(/damaged/);
  });
});

describe('slots', () => {
  it('takes turns between two copies', async () => {
    const v = new MemoryVault(), s = new Slots(v);
    for (const n of [1, 2, 3]) await s.write('one', withShells(n));
    expect([...v.map.keys()].sort()).toEqual(['one/a', 'one/b', 'one/mark']);
    expect((await s.read(read))?.value.shells).toBe(3);
    expect((await s.copies('one')).map((c) => (c.copy === 'mark' ? 'mark' : c.header.seq))).toEqual([3, 2, 'mark']);
  });
  it('keeps the last good save when a write dies half way', async () => {
    const v = new FlakyVault(), s = new Slots(v);
    await s.write('one', withShells(1)); await s.write('one', withShells(2));
    v.fail = 'torn'; await expect(s.write('one', withShells(3))).rejects.toThrow();
    const again = new Slots(v), got = await again.read(read);
    expect(got?.value.shells).toBe(2);
    // The next write goes over the torn copy, not the good one.
    v.fail = 'torn'; await expect(again.write('one', withShells(4))).rejects.toThrow();
    expect((await new Slots(v).read(read))?.value.shells).toBe(2);
    v.fail = 'no'; await again.write('one', withShells(5));
    expect((await new Slots(v).read(read))?.value.shells).toBe(5);
  });
  it('falls back, says so, and opens a damaged save only when it is all there is', async () => {
    const v = new MemoryVault(), s = new Slots(v);
    await s.write('one', withShells(1)); await s.write('one', withShells(2));
    v.map.set('one/b', v.map.get('one/b')!.replace('"shells":2', '"shells":7'));
    expect(await s.read(read)).toMatchObject({ recovered: true, value: { shells: 1 } });
    v.map.delete('one/a'); v.map.delete('one/mark');
    expect(await s.read(read)).toMatchObject({ recovered: true, value: { shells: 7 } });
    v.map.set('one/b', v.map.get('one/b')!.slice(0, 900));
    await expect(s.read(read)).rejects.toThrow(/damaged/);
  });
  it('orders by writes, not by the clock, and keeps slots apart', async () => {
    let t = 1000; const v = new MemoryVault(), s = new Slots(v, undefined, () => t);
    await s.write('one', withShells(1)); t = 5; await s.write('two', withShells(2));
    expect((await s.list()).map((h) => h.slot)).toEqual(['two', 'one']);
    expect((await new Slots(v).read(read))?.value.shells).toBe(2);
    expect((await s.read(read, { slot: 'one' }))?.value.shells).toBe(1);
    await s.remove('two'); expect((await s.list()).map((h) => h.slot)).toEqual(['one']);
  });
  it('goes back to a restore point', async () => {
    const v = new MemoryVault(), s = new Slots(v, undefined, () => 1);
    await s.write('one', withShells(1, 5)); for (const n of [2, 3, 4]) await s.write('one', withShells(n, 5));
    expect((await s.read(read, { earlier: true }))?.value.shells).toBe(1);
    await s.write('one', withShells(5, 6)); await s.write('one', withShells(6, 6));
    expect((await s.read(read, { earlier: true }))?.value.shells).toBe(5);
  });
  it('uses a note left by a closing page, then clears it', async () => {
    const v = new MemoryVault(), note = memo(), s = new Slots(v, note);
    await s.write('one', withShells(1)); s.jot('one', withShells(2));
    const next = new Slots(v, note);
    expect((await next.read(read))?.value.shells).toBe(2);
    await next.write('one', withShells(3));
    expect(note.v).toBeNull(); expect((await next.read(read))?.value.shells).toBe(3);
  });
});

describe('autosave', () => {
  beforeEach(() => void vi.useFakeTimers({ now: 1_000_000 }));
  afterEach(() => void vi.useRealTimers());
  const start = (clean = true) => {
    const bus = new Bus(), store = new Store(newGame(), bus), vault = new FlakyVault(), note = memo(), slots = new Slots(vault, note);
    const game = { bus, store, services: new Services() } as unknown as Game, writes = vi.spyOn(slots, 'write'), toasts: string[] = [];
    bus.on('toast', (t) => toasts.push(t.text));
    const platform = { give: vi.fn(async () => true), pick: vi.fn(async () => null), restart: vi.fn() } satisfies Platform;
    const save = createSaveService(game, { slots, slot: 'one', clean, platform, read });
    return { store, vault, slots, writes, toasts, note, save, platform, bus, add: () => store.dispatch('sim.write', { apply: (s) => { s.shells++; } }) };
  };
  // A stand-in player command.
  defineCommand('test.save' as never, { undo: true }, ((s: GameState) => { s.shells++; }) as never);
  const act = (st: Store) => st.dispatch('test.save' as never, {} as never);

  it('writes once after a burst, and not at all when nothing changed', async () => {
    const g = start();
    await vi.advanceTimersByTimeAsync(60_000); expect(g.writes).not.toHaveBeenCalled();
    for (let i = 0; i < 5; i++) { act(g.store); await vi.advanceTimersByTimeAsync(200); }
    expect(g.writes).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1500); expect(g.writes).toHaveBeenCalledTimes(1);
    expect((await g.slots.read(read))?.value.shells).toBe(1245);
  });
  it('does not wait for ever during one long drag', async () => {
    const g = start();
    for (let i = 0; i < 50; i++) { act(g.store); await vi.advanceTimersByTimeAsync(200); }
    expect(g.writes.mock.calls.length).toBeGreaterThanOrEqual(1);
  });
  it('saves the sim now and then', async () => {
    const g = start();
    for (let i = 0; i < 100; i++) { g.add(); await vi.advanceTimersByTimeAsync(1000); }
    expect(g.writes.mock.calls.length).toBe(3);
  });
  it('writes a new game at once, and undo too', async () => {
    const g = start(false); await vi.advanceTimersByTimeAsync(1300); expect(g.writes).toHaveBeenCalledTimes(1);
    act(g.store); await vi.advanceTimersByTimeAsync(1300); g.store.undo(); await vi.advanceTimersByTimeAsync(1300);
    expect((await g.slots.read(read))?.value.shells).toBe(1240);
  });
  it('tells the player once when it cannot save, and keeps trying', async () => {
    const g = start(); g.vault.fail = 'refused';
    act(g.store); await vi.advanceTimersByTimeAsync(100_000); expect(g.toasts.length).toBe(1);
    g.vault.fail = 'no'; await vi.advanceTimersByTimeAsync(31_000);
    expect((await g.slots.read(read))?.value.shells).toBe(1241);
  });
  it('leaves a note when the page closes', async () => {
    const g = start(); let asked = 0; g.bus.on('save.before', () => { asked++; g.add(); });
    g.save.closing();
    expect(asked).toBe(1); expect(g.note.v).toContain('"shells":1241');
    await vi.advanceTimersByTimeAsync(0); expect(g.note.v).toBeNull();
  });
  it('leaves a note when the page closes in the middle of a write that never ends', async () => {
    const g = start(); g.vault.write = () => new Promise(() => {});
    act(g.store); await vi.advanceTimersByTimeAsync(2000); expect(g.note.v).toBeNull();
    g.save.closing(); expect(g.note.v).toContain('"shells":1241');
  });
  it('follows a loaded game to its own slot', async () => {
    const g = start(); act(g.store); await g.save.save(); await g.save.save('two');
    act(g.store);
    g.store.replace((await g.save.load('two'))!);
    expect(g.save.active).toBe('two');
    act(g.store); act(g.store); act(g.store); await vi.advanceTimersByTimeAsync(2000);
    expect((await g.save.load('one'))?.shells).toBe(1242); expect((await g.save.load('two'))?.shells).toBe(1244);
  });
  it('exports and imports without touching the game being played', async () => {
    const g = start(); act(g.store);
    const back = await g.save.importFile(await g.save.exportFile());
    expect(back.shells).toBe(1241); expect(g.save.active).toBe('one'); expect((await g.save.list()).length).toBe(1);
    await expect(g.save.importFile(new Blob(['nope']))).rejects.toThrow(/isn’t a Float Street save/);
    expect(await g.save.pickFile()).toBeNull();
    await g.save.keepCopy('share'); expect(g.platform.give).toHaveBeenCalledWith('Float Street - The Kittiwake - day 6.floatstreet', expect.stringContaining('"shells":1241'), 'share');
  });
  it('restarts into a slot only if it opens, and guards the one in play', async () => {
    const g = start(); await g.save.save('two');
    await expect(g.save.open('nowhere')).rejects.toThrow(); expect(g.platform.restart).not.toHaveBeenCalled();
    await expect(g.save.remove('one')).rejects.toThrow(/playing/);
    act(g.store); await g.save.open('two');
    expect(g.platform.restart).toHaveBeenCalledWith({ slot: 'two' });
    expect((await g.slots.read(read, { slot: 'one' }))?.value.shells).toBe(1241);
  });
});
