import { Group, Scene, Vector3 } from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import '../../../tests/support/furnish';
import '@/build';
import { createGame } from '@/app/createGame';
import { newGame } from '@/app/newGame';
import { overlaps } from '@/build/boxes';
import { itemBox } from '@/build/layout';
import { gangwayBox } from '@/build/wayUp';
import type { GameState, House, Id, Resident } from '@/core/types';
import { gangwayOf, toWorld } from '@/sim/gangway';
import { navOf } from '@/sim/nav';
import { simSystem } from '@/sim';
import { BERTHS } from '@/world/berths';
import type { WorldService } from '@/world/contracts';
import { part } from '.';
import type { Moorings } from './contracts';
import { closenessAt, NEXT_DOOR } from './plan';
import { TOTAL } from './voyage';
import { away, neighbours } from './words';

/** Extra neighbours: Oda's house again, with somebody else in it. */
function neighbour(s: GameState, who: string, berth: Id): void {
  const h = structuredClone(s.houses['oda-house']) as House, r = structuredClone(s.residents.ellis) as Resident;
  Object.assign(h, { id: `${who}-house`, name: `${who} house`, berth }); s.houses[h.id] = h;
  Object.assign(r, { id: who, name: who[0].toUpperCase() + who.slice(1), home: h.id, spot: { house: h.id, x: 7, z: 9, y: 0, heading: 0 }, quirks: [] }); s.residents[who] = r;
}
type Seen = { id: Id; at: { x: number; z: number; rot: number } | null }[];
/** As much of a harbour view as a tow asks for. */
function lookout(): { world: WorldService; seen: Seen } {
  const seen: Seen = [], groups = new Map<Id, Group>();
  const world = {
    scene: new Scene(), night: 0, focus: () => {}, add: () => {}, remove: () => {}, adrift: (id: Id, at: Seen[0]['at']) => { seen.push({ id, at }); },
    house: (id: Id) => { let g = groups.get(id); if (!g) groups.set(id, (g = new Group())); return { group: g }; }, toWorld: () => new Vector3(),
    rig: { free: true, frame: () => Promise.resolve(), go: () => Promise.resolve() },
  } as unknown as WorldService;
  return { world, seen };
}
const open: { dispose(): void }[] = [];
afterEach(() => { for (const g of open.splice(0)) g.dispose(); });
async function start(state = newGame(), view = false) {
  const eyes = lookout(), game = await createGame(state, [{ id: 'eyes', init: (g) => { if (view) g.services.provide('world', eyes.world); } }, simSystem, part]);
  open.push(game);
  const m = game.services.get('moorings') as Moorings, log: string[] = [];
  game.bus.on('tow.start', (e) => log.push(`start ${e.from}>${e.to}`)); game.bus.on('tow.end', (e) => log.push(`end ${e.to}`)); game.bus.on('command', (e) => { if (e.type === 'house.moor') log.push('moor'); });
  const run = async (seconds: number, until?: () => boolean) => { for (let t = 0; t < seconds; t += 0.1) { game.tick(0.1); await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); if (until?.()) return true; } return !until; };
  return { game, m, log, run, seen: eyes.seen, sim: game.services.get('sim'), get s() { return game.store.state; }, moor: (berth: Id, house = 'home') => game.store.dispatch('house.moor', { house, berth }) };
}

describe('moving house', () => {
  it('moves only your own house, only to water it may have, and says why not in one sentence', async () => {
    BERTHS.test1 = { ...BERTHS.b5, id: 'test1', locked: 'Opens when Theo’s lemon ripens.' }; BERTHS.test2 = { ...BERTHS.b5, id: 'test2', site: true };
    try {
      const g = await start(), said = [g.moor('b4', 'oda-house'), g.moor('b1'), g.moor('f2'), g.moor('nowhere'), g.moor('test1'), g.moor('test2')].map((r) => (r.ok ? 'yes' : r.reason));
      for (const t of said) { expect(t).toMatch(/^[A-Z][^.]*\.$/); }
      expect(new Set(said).size).toBe(6); expect(said[4]).toBe('Opens when Theo’s lemon ripens.'); expect(g.s.houses.home.berth).toBe('b1'); expect(g.m.problem('test1')).toBe(said[4]);
      expect(g.m.at('test1')).toMatchObject({ state: 'locked', why: 'Opens when Theo’s lemon ripens.' });
      g.game.store.dispatch('sim.write', { apply: (s) => { s.unlocks['berth:test1'] = true; } });
      expect(g.m.at('test1')!.state).toBe('free'); expect(g.m.problem('test1')).toBe(null);
      g.game.store.dispatch('sim.write', { apply: (s) => { s.facts['net.berth'] = 'b1'; } });
      expect(g.moor('b4')).toMatchObject({ ok: false, reason: expect.stringContaining('friends') });
    } finally { delete BERTHS.test1; delete BERTHS.test2; }
  });
  it('changes places with a neighbour who is already there', async () => {
    const g = await start();
    expect(g.moor('b2')).toMatchObject({ ok: true, value: { swapped: 'oda-house' } });
    expect(g.s.houses.home.berth).toBe('b2'); expect(g.s.houses['oda-house'].berth).toBe('b1');
    expect(g.m.at('b2')).toMatchObject({ state: 'mine', house: 'home' }); expect(g.m.at('b1')).toMatchObject({ state: 'neighbour', house: 'oda-house' });
  });
  it('clears a landing when the gangway changes sides, so everybody can still get aboard, at every mooring', async () => {
    for (const b of Object.keys(BERTHS).filter((q) => q !== 'b1' && q !== 'b2' && !BERTHS[q].site && !BERTHS[q].friends)) {
      const opened = newGame(); opened.unlocks[`berth:${b}`] = true;
      const g = await start(opened), before = Object.keys(g.s.houses.home.items).length;
      expect(g.moor(b), b).toMatchObject({ ok: true });
      const h = g.s.houses.home, land = gangwayBox(h);
      expect(Object.values(h.items).filter((i) => i.at.kind === 'deck' && !i.on && !i.def.startsWith('rug') && overlaps(itemBox(h, i), land))).toEqual([]);
      expect(Object.keys(h.items).length + Object.keys(g.s.storage).length).toBe(before);
      for (const room of Object.keys(h.rooms)) expect(navOf(h).canReach(room, false).ok, `${b} ${room}`).toBe(true);
    }
  });
  it('asks for a room to be moved when it stands where the gangway would land', async () => {
    const s = newGame(); s.houses.home.rooms['home.living'].x = 0; s.houses.home.rooms['home.living'].z = 7;
    const g = await start(s); expect(g.m.problem('b3')).toBe('The living room is where the gangway would land. Move it back a little first.'); expect(g.moor('b3').ok).toBe(false);
  });
  it('ends the undo history, and undo works again from there', async () => {
    const g = await start();
    g.game.store.dispatch('exterior.set', { house: 'home', patch: { roof: 'roof-hip' } }); expect(g.game.store.canUndo).toBe(true);
    g.moor('b4'); expect(g.game.store.canUndo).toBe(false); expect(g.game.store.undo()).toBe(false); expect(g.s.houses.home).toMatchObject({ berth: 'b4', exterior: { roof: 'roof-hip' } });
    g.game.store.dispatch('exterior.set', { house: 'home', patch: { roof: 'roof-gable' } }); g.game.store.undo();
    expect(g.s.houses.home).toMatchObject({ berth: 'b4', exterior: { roof: 'roof-hip' } });
  });
  it('lets you name your own house, within reason', async () => {
    const g = await start(), name = (n: string, house = 'home') => g.game.store.dispatch('house.name', { house, name: n });
    expect(name('  The   Crooked\nKettle ').ok).toBe(true); expect(g.s.houses.home.name).toBe('The Crooked Kettle');
    for (const bad of ['', '   ', 'x'.repeat(25)]) expect(name(bad).ok).toBe(false);
    expect(name('Mine now', 'oda-house').ok).toBe(false); expect(g.s.houses.home.name).toBe('The Crooked Kettle');
  });
});

describe('who is near', () => {
  it('is measured on foot, nearest first', async () => {
    const s = newGame(); for (const id of Object.keys(s.houses)) if (!['home', 'oda-house'].includes(id)) { delete s.houses[id]; for (const r of Object.values(s.residents)) if (r.home === id) delete s.residents[r.id]; }
    neighbour(s, 'noor', 'b7'); neighbour(s, 'finn', 'b5');
    const g = await start(s), near = g.m.at('b1')!.near.filter((n) => ['oda-house', 'noor-house', 'finn-house'].includes(n.house));
    expect(near.map((n) => n.house)).toEqual(['oda-house', 'noor-house', 'finn-house']); expect(near[0].metres).toBeLessThanOrEqual(NEXT_DOOR);
    expect(g.m.at('b4')!.near.length).toBe(Object.keys(g.s.houses).length); expect(g.m.all().every((m) => m.name && m.about && m.quiet >= 0 && m.quiet <= 1)).toBe(true);
    expect(neighbours(g.s, near)).toMatch(/^Oda next door, Noor (a|two|three) minutes? away\.$/); expect([10, 32, 64, 100].map(away)).toEqual(['next door', 'a minute away', 'two minutes away', 'three minutes away']);
  });
  it('fades smoothly from next door to the far side', async () => {
    let last = closenessAt(0); expect(last).toBe(1);
    for (let m = 1; m < 220; m++) { const c = closenessAt(m); expect(last - c).toBeGreaterThanOrEqual(0); expect(last - c).toBeLessThan(0.04); last = c; }
    expect(last).toBe(0);
    const s = newGame(); neighbour(s, 'noor', 'b7'); const g = await start(s), far = g.m.closeness('home', 'noor-house');
    expect(g.m.closeness('home', 'oda-house')).toBe(1); expect(g.m.closeness('noor-house', 'home')).toBe(far); expect(far).toBeLessThan(0.7);
    g.moor('b8'); expect(g.m.closeness('home', 'noor-house')).toBeGreaterThan(far); expect(g.m.closeness('home', 'gone')).toBe(0);
  });
  it('gives a little more rest somewhere quiet and a little more company somewhere busy', async () => {
    const after = async (berth: Id) => { const s = newGame(); s.houses.home.berth = berth; s.settings.reduceMotion = true; const g = await start(s); g.game.setMode('harbour'); for (const r of ['mara', 'ellis']) g.sim.hold(r, 'test'); g.game.store.dispatch('sim.write', { apply: (d) => { d.residents.ellis.needs = { rest: 60, company: 60, purpose: 60 }; } }); await g.run(180); return g.s.residents.ellis.needs; };
    const quiet = await after('b5'), busy = await after('b7');
    expect(quiet.rest - busy.rest).toBeGreaterThan(1); expect(busy.company - quiet.company).toBeGreaterThan(1);
    // Mild: three hours of it is worth less than a cup of tea.
    expect(quiet.rest - busy.rest).toBeLessThan(4); expect(quiet.rest).toBeLessThan(60);
  }, 30_000);
});

describe('the tow', () => {
  it('takes between ten and sixteen seconds and changes the save once, at the end', async () => {
    expect(TOTAL).toBeGreaterThanOrEqual(10); expect(TOTAL).toBeLessThanOrEqual(16);
    const g = await start(newGame(), true); let done: boolean | null = null;
    void g.m.tow('b3').then((ok) => { done = ok; });
    expect(g.m.towing()).toMatchObject({ house: 'home', from: 'b1', to: 'b3', swap: null }); expect(g.m.problem('b6')).toBe('One tow at a time.');
    await g.run(8); expect(g.s.houses.home.berth).toBe('b1'); expect(g.seen.some((q) => q.id === 'home' && q.at)).toBe(true); expect(g.m.towing()!.part).toBeGreaterThan(0.4);
    await g.run(12, () => done !== null); expect(done).toBe(true); expect(g.log).toEqual(['start b1>b3', 'moor', 'end b3']);
    expect(g.s.houses.home.berth).toBe('b3'); expect(g.seen.at(-1)).toMatchObject({ id: 'home', at: null }); expect(g.m.towing()).toBe(null);
  });
  it('can be skipped, is instant without a view or with less movement, and refuses what the rules refuse', async () => {
    const g = await start(newGame(), true); let done: boolean | null = null;
    void g.m.tow('b2').then((ok) => { done = ok; }); await g.run(3); g.m.skip(); await g.run(0.2);
    expect(done).toBe(true); expect(g.s.houses['oda-house'].berth).toBe('b1'); expect(g.seen.slice(-2)).toEqual([{ id: 'home', at: null }, { id: 'oda-house', at: null }]);
    const blind = await start(); expect(await blind.m.tow('b6')).toBe(true); expect(blind.s.houses.home.berth).toBe('b6'); expect(await blind.m.tow('b6')).toBe(false); expect(blind.log).toEqual(['start b1>b6', 'moor', 'end b6']);
    const s = newGame(); s.settings.reduceMotion = true; const calm = await start(s, true); expect(await calm.m.tow('b7')).toBe(true); expect(calm.seen).toEqual([]);
  });
  it('is finished on the spot when the app closes part way, and forgotten when another save is opened', async () => {
    const g = await start(newGame(), true); void g.m.tow('b8'); await g.run(4); g.game.bus.emit('save.before', {}); expect(g.s.houses.home.berth).toBe('b8'); expect(g.m.towing()).toBe(null);
    let done: boolean | null = null; void g.m.tow('b5').then((ok) => { done = ok; }); await g.run(2); g.game.store.replace(newGame()); await g.run(0.2);
    expect(done).toBe(false); expect(g.s.houses.home.berth).toBe('b1'); expect(g.m.towing()).toBe(null);
  });
  it('has somebody of the household wave, and lets them get on with their day', async () => {
    const g = await start(newGame(), true); void g.m.tow('b5'); await g.run(1);
    const waver = [...g.game.actors.values()].find((a) => a.held === 'tow'); expect(waver).toMatchObject({ anim: 'wave', house: 'home' });
    await g.run(18); expect([...g.game.actors.values()].some((a) => a.held)).toBe(false);
  });
});

describe('everybody else, while a house is under way', () => {
  const settled = (): GameState => { const s = newGame(); s.clock.minute = 13 * 60 + 10; for (const r of Object.values(s.residents)) r.needs = { rest: 75, company: 75, purpose: 75 }; return s; };
  it('waits on the jetty and then finds the new gangway', async () => {
    const g = await start(settled(), true);
    g.sim.place('ellis', null, { x: 1.3, y: 0.62, z: -30 }); let home: boolean | null = null;
    void g.sim.goTo('ellis', 'home', { x: 8, z: 10.6, y: 0 }).then((ok) => { home = ok; }); await g.run(3);
    void g.m.tow('b5'); await g.run(6);
    const a = g.game.actors.get('ellis')!; expect(a.house).toBe(null); expect(a.doing).toMatch(/^Watching/); expect(a.speed).toBe(0);
    await g.run(10, () => !g.m.towing()); await g.run(90, () => home !== null);
    expect(home).toBe(true); expect(a.house).toBe('home'); expect(g.s.houses.home.berth).toBe('b5');
  });
  it('never walks on water: everybody ashore stays on planks or a gangway', async () => {
    const g = await start(settled(), true), { WALKWAYS } = await import('@/world/berths'), a = () => g.game.actors.get('mara')!;
    let there: boolean | null = null; void g.sim.goTo('mara', 'oda-house', { x: 8, z: 9.6, y: 0 }).then((ok) => { there = ok; });
    await g.run(40, () => a().house === null);
    void g.m.tow('b2');
    for (let i = 0; i < 900 && there === null; i++) {
      await g.run(0.1); const p = a();
      if (p.house !== null) continue;
      const dry = WALKWAYS.some((w) => p.x > w.x0 - 0.1 && p.x < w.x1 + 0.1 && p.z > w.z0 - 0.1 && p.z < w.z1 + 0.1) || Object.values(g.s.houses).some((h) => { const e = BERTHS[h.berth], q = toWorld(h, gangwayOf(h)); return p.x > Math.min(q.x, e.jetty.x) - 0.9 && p.x < Math.max(q.x, e.jetty.x) + 0.9 && Math.abs(p.z - e.z) < 1.3; });
      expect(dry, `${p.x.toFixed(1)}, ${p.z.toFixed(1)} ${p.doing}`).toBe(true);
    }
    expect(there).toBe(true); expect(a().house).toBe('oda-house'); expect(g.s.houses['oda-house'].berth).toBe('b1');
  });
  it('takes a visitor along for the ride, who walks home from the new mooring', async () => {
    const s = settled(); neighbour(s, 'finn', 'b3'); const g = await start(s, true); let there = false; void g.sim.goTo('finn', 'home', { x: 8, z: 10.6, y: 0 }).then(() => { there = true; });
    await g.run(120, () => there); expect(g.game.actors.get('finn')!.house).toBe('home');
    void g.m.tow('b4'); await g.run(2); let back: boolean | null = null; void g.sim.goTo('finn', 'finn-house', { x: 7, z: 9.4, y: 0 }).then((ok) => { back = ok; });
    await g.run(9); expect(g.game.actors.get('finn')!.house).toBe('home');
    await g.run(160, () => back !== null); expect(back).toBe(true); expect(g.game.actors.get('finn')!.house).toBe('finn-house');
  });
});
