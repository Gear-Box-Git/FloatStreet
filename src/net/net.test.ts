import { describe, expect, it } from 'vitest';
import { atAddress } from './nearby';
import { newGame } from '@/app/newGame';
import { newId, rng } from '@/core/util';
import type { GameState } from '@/core/types';
import { items } from '@/data/defs';
import { look } from '@/data/palette';
import { World, type Player } from '../../tests/support/net';
import * as check from './check';
import { pack, readSdp, unpack, writeSdp } from './code';
import { applyOps, diff, graft, same } from './diff';
import { FRAME, Wire, type Link } from './link';
import { drift } from './lantern';

const firstItem = (p: Player) => Object.keys(p.s.houses.home.items)[0];
const red = look('red', 'white', 'soot');
/** What a friend sees of a house, against what its owner has. */
const agrees = (seen: GameState, by: Player) => { const a = seen.houses[by.full('home')], b = by.s.houses.home; expect(a.rooms).toEqual(b.rooms); expect(a.items).toEqual(b.items); expect(a.exterior).toEqual(b.exterior); expect(a.access).toEqual(b.access); };

describe('diff', () => {
  it('turns any tree into any other, and keeps what did not change', () => {
    const r = rng(7);
    const tree = (n: number): unknown => { const q = r(); if (n === 0 || q < 0.3) return Math.floor(r() * 4); if (q < 0.4) return [1, 2, Math.floor(r() * 3)]; if (q < 0.45) return null; return Object.fromEntries(Array.from({ length: Math.floor(r() * 5) }, () => ['abcdef'[Math.floor(r() * 6)], tree(n - 1)])); };
    for (let i = 0; i < 500; i++) {
      const a = { v: tree(4) }, b = { v: tree(4) }, ops = JSON.parse(JSON.stringify(diff(a, b)));
      expect(applyOps(a, ops)).toEqual(b);
      expect(graft(a, structuredClone(a))).toBe(a);
      expect(graft(a, b)).toEqual(b);
      expect(same(a, b)).toBe(diff(a, b).length === 0);
    }
  });
  it('will not reach into the language', () => {
    expect(() => applyOps({}, [[['__proto__', 'x'], 1]])).toThrow();
    expect(() => applyOps({}, [[['a', 'b'], 1]])).toThrow();
    expect(({} as Record<string, unknown>).x).toBeUndefined();
  });
});

describe('codes', () => {
  const sdp = ['v=0', 'a=ice-ufrag:aB+/', 'a=ice-pwd:abcdefghijklmnopqrstuv+/', `a=fingerprint:sha-256 ${Array.from({ length: 32 }, (_, i) => (i * 7 % 256).toString(16).padStart(2, '0').toUpperCase()).join(':')}`,
    'a=candidate:1 1 udp 2122260223 192.168.1.24 51234 typ host generation 0', 'a=candidate:2 1 udp 2122194687 0b1f7a52-7b7e-4c3e-9d6b-0d6f5a1c2b3d.local 51235 typ host', 'a=candidate:4 1 tcp 1518280447 192.168.1.24 9 typ host tcptype active',
    'a=candidate:3 1 udp 1686052607 81.2.69.142 40000 typ srflx raddr 0.0.0.0 rport 0', ''].join('\r\n');
  it('survive the trip, even pasted with a greeting or folded lines', () => {
    const t = readSdp(sdp, 'offer', 4660), code = pack(t);
    expect(t.at).toHaveLength(3);
    expect(unpack(code)).toEqual(t);
    expect(unpack(`Come and moor with me! ${code} See you soon`)).toEqual(t);
    expect(unpack(`${code.slice(0, 60)}\n${code.slice(60)}`)).toEqual(t);
    expect(readSdp(writeSdp(t), 'offer', 4660)).toEqual(t);
    expect(code.length).toBeLessThan(260);
  });
  it('take a real address in place of a hidden one', () => {
    const code = pack(readSdp(sdp, 'offer', 9)), at = (ip: string | null) => unpack(atAddress(code, ip)).at.map((a) => a.ip);
    expect(at('192.168.1.77')).toEqual(['192.168.1.24', '192.168.1.77', '81.2.69.142']);
    expect(atAddress(code, null)).toBe(code); expect(atAddress(code, 'somewhere.local')).toBe(code);
  });
  it('say so when they are cut short or wrong', () => {
    const code = pack(readSdp(sdp, 'offer', 1));
    expect(() => unpack(code.slice(0, -5))).toThrow(/not complete/);
    expect(() => unpack('hello')).toThrow(/does not look like/);
  });
});

describe('wire', () => {
  it('cuts long messages up and puts them together, whatever the alphabet', () => {
    const line: Link = { onFrame: null, onClose: null, open: true, backlog: 0, send: (f) => { expect(f.length).toBeLessThanOrEqual(FRAME + 1); expect(/^[\x00-\x7f]*$/.test(f)).toBe(true); line.onFrame?.(f); }, close: () => {} };
    let got: unknown;
    const w = new Wire(line, () => 0, (m) => { got = m; }, () => {}), msg = { t: 'x', text: 'Ægir’s 🛶 '.repeat(8000) };
    w.send(msg);
    expect(got).toEqual(msg);
  });
});

describe('checks', () => {
  it('know a good house from a bad one', () => {
    const h = { ...newGame().houses.home, owner: 'guest' as const };
    expect(check.house(h)).toBe(true);
    const id = Object.keys(h.items)[0];
    const bad = (f: (q: typeof h) => void) => { const q = structuredClone(h); f(q); return check.house(q); };
    expect(bad((q) => { q.items[id].def = 'no-such-thing'; })).toBe(false);
    expect(bad((q) => { q.items[id].x = NaN; })).toBe(false);
    expect(bad((q) => { q.items[id].at = { kind: 'room', id: 'nowhere' }; })).toBe(false);
    expect(bad((q) => { q.items[id].look.c = ['a', 'b'] as never; })).toBe(false);
    expect(bad((q) => { q.name = 'x'.repeat(5000); })).toBe(false);
    expect(bad((q) => { q.raft.w = 400; })).toBe(false);
  });
});

describe('mooring', () => {
  it('shows four houses to four players, each at its own berth', async () => {
    const w = new World(), all = await w.party('Ann', 'Bo', 'Cy', 'Dee');
    for (const p of all) {
      expect(p.friends.state).toBe('moored');
      expect(p.friends.friends().map((f) => f.name).sort()).toEqual(['Ann', 'Bo', 'Cy', 'Dee']);
      expect(p.friends.friends()[0].me).toBe(true);
      expect(Object.values(p.s.houses).filter((h) => h.owner !== 'neighbour').map((h) => h.berth).sort()).toEqual(['f1', 'f2', 'f3', 'f4']);
      for (const q of all) if (q !== p) { agrees(p.s, q); expect(p.s.residents[q.full('mara')].home).toBe(q.full('home')); }
      expect(p.s.residents[all.find((q) => q !== p)!.full('oda')]).toBeUndefined();
    }
  });
  it('turns a fifth house away', async () => {
    const w = new World(), [host] = await w.party('Ann', 'Bo', 'Cy', 'Dee'), late = await w.player('Eve');
    await expect(late.joinTo(host)).rejects.toThrow(/full/);
    expect(late.friends.state).toBe('alone');
    expect(late.s.houses.home.berth).toBe('b1');
  });
  it('asks the host about somebody who was not invited', async () => {
    const w = new World(), [host] = await w.party('Ann'), bo = await w.player('Bo'), cy = await w.player('Cy');
    const tryBo = bo.joinTo(host, false).then(() => 'in', (e: Error) => e.message);
    await w.run(0.5);
    expect(bo.friends.state).toBe('waiting');
    host.friends.letIn((host.events.at(-1)!.e as { friend: string }).friend, true);
    expect(await tryBo).toBe('in');
    const tryCy = cy.joinTo(host, false).then(() => 'in', (e: Error) => e.message);
    await w.run(0.5);
    host.friends.letIn((host.events.filter((e) => e.type === 'friends.knock').at(-1)!.e as { friend: string }).friend, false);
    expect(await tryCy).toMatch(/not taking visitors/);
  });
  it('refuses a game with different furniture', async () => {
    const w = new World(), [host] = await w.party('Ann'), [a, b] = w.line(), got: unknown[] = [];
    const wire = new Wire(a, w.clock, (m) => got.push(m), () => {});
    host.friends.receive(b, true);
    wire.send({ t: 'hello', v: 1, catalogue: 5, uid: 'abcdef', name: 'Old', pass: '' });
    await w.run(0.3);
    expect(got).toMatchObject([{ t: 'no', why: expect.stringMatching(/newer/) }]);
  });
  it('keeps two copies of the same save apart', async () => {
    const w = new World(), s = newGame(); s.facts['net.uid'] = 'samesame';
    const a = await w.player('Tablet', s), b = await w.player('Phone', s);
    a.friends.host(); await b.joinTo(a); await w.run(1);
    expect(a.id).not.toBe(b.id);
    agrees(a.s, b); agrees(b.s, a);
  });
  it('passes on every change, and undo too', async () => {
    const w = new World(), [ann, bo, cy] = await w.party('Ann', 'Bo', 'Cy'), id = firstItem(bo);
    bo.game.store.dispatch('item.look', { house: 'home', item: id, look: red });
    await w.run(0.4);
    for (const p of [ann, cy]) { agrees(p.s, bo); expect(p.s.houses[bo.full('home')].items[id].look).toEqual(red); }
    bo.game.store.undo(); await w.run(0.4);
    for (const p of [ann, cy]) agrees(p.s, bo);
  });
  it('only redraws what changed', async () => {
    const w = new World(), [ann, bo] = await w.party('Ann', 'Bo'), id = firstItem(bo), before = ann.s.houses[bo.full('home')];
    bo.game.store.dispatch('item.look', { house: 'home', item: id, look: red });
    await w.run(0.4);
    const after = ann.s.houses[bo.full('home')];
    expect(after.rooms).toBe(before.rooms); expect(after.exterior).toBe(before.exterior); expect(after.items[id]).not.toBe(before.items[id]);
    for (const k of Object.keys(after.items)) if (k !== id) expect(after.items[k]).toBe(before.items[k]);
  });
  it('leaves every save as it was when people untie', async () => {
    const w = new World(), [ann, bo, cy] = await w.party('Ann', 'Bo', 'Cy');
    const mara = bo.game.actors.get('mara')!; Object.assign(mara, { house: ann.full('home'), x: 2, z: 2 });
    bo.friends.leave(); await w.run(0.5);
    expect(mara.house).toBe('home');
    expect(ann.friends.friends()).toHaveLength(2);
    expect(Object.keys(ann.s.houses)).not.toContain('bo');
    ann.friends.leave(); await w.run(0.5);
    expect(cy.friends.state).toBe('alone'); expect(cy.toasts.at(-1)).toMatch(/Ann has cast off/);
    for (const p of [ann, bo, cy]) {
      const fresh = newGame();
      expect(Object.keys(p.s.houses)).toEqual(Object.keys(fresh.houses)); expect(Object.keys(p.s.residents)).toEqual(Object.keys(fresh.residents));
      expect(p.s.houses).toEqual(fresh.houses);
      expect(Object.keys(p.s.facts).filter((k) => k !== 'net.uid' && k !== 'net.pass')).toEqual([]);
      expect([...p.game.actors.keys()].every((k) => !k.includes('~'))).toBe(true);
    }
  });
  it('clears up a save that was closed while moored', async () => {
    const w = new World(), [ann, bo] = await w.party('Ann', 'Bo');
    const left = structuredClone(bo.s) as GameState; left.residents.mara.spot.house = ann.full('home');
    const again = await w.player('Bo', left);
    expect(Object.keys(again.s.houses)).toEqual(Object.keys(newGame().houses));
    expect(again.s.houses.home.berth).toBe('b1'); expect(again.s.residents.mara.spot.house).toBe('home');
  });
  it('unties when another save is opened', async () => {
    const w = new World(), [ann, bo] = await w.party('Ann', 'Bo');
    bo.game.store.replace(newGame(3)); await w.run(0.5);
    expect(bo.friends.state).toBe('alone'); expect(ann.friends.friends()).toHaveLength(1);
    expect(Object.keys(bo.s.houses)).toEqual(Object.keys(newGame().houses)); expect(bo.s.seed).toBe(3);
  });
});

describe('a bad connection', () => {
  it('catches up after a long delay', async () => {
    const w = new World(), [ann, bo] = await w.party('Ann', 'Bo'), id = firstItem(bo);
    w.lag = 1.5;
    for (let i = 0; i < 20; i++) { bo.game.store.dispatch('item.look', { house: 'home', item: id, look: i % 2 ? red : look('sun', 'white', 'soot') }); await w.run(0.2); }
    await w.run(4);
    agrees(ann.s, bo);
  });
  it('keeps the berth of a friend whose line was cut, and catches them up', async () => {
    const w = new World(), [ann, bo, cy] = await w.party('Ann', 'Bo', 'Cy'), seat = bo.friends.friends()[0].seat, was = bo.id;
    bo.line!.close(); bo.line!.other.drop(); await w.run(1);
    expect(bo.friends.state).toBe('lost');
    expect(ann.friends.friends().find((f) => f.id === was)!.state).toBe('away');
    expect(ann.s.houses[`${was}~home`]).toBeDefined();
    ann.game.store.dispatch('exterior.set', { house: 'home', patch: { sidingLook: red } });
    bo.game.store.dispatch('exterior.set', { house: 'home', patch: { hullLook: red } });
    await w.run(20);
    await bo.joinTo(ann); await w.run(1);
    expect(bo.id).toBe(was); expect(bo.friends.friends()[0].seat).toBe(seat);
    for (const p of [ann, cy]) agrees(p.s, bo);
    agrees(bo.s, ann); agrees(bo.s, cy);
  });
  it('gives the berth up in the end', async () => {
    const w = new World(), [ann, bo] = await w.party('Ann', 'Bo');
    bo.line!.close(); bo.line!.other.drop(); await w.run(200, 0.5);
    expect(ann.friends.friends()).toHaveLength(1); expect(bo.friends.state).toBe('alone');
  });
  it('shows a sleeping friend as away, then lets them carry on', async () => {
    const w = new World(), [ann, bo] = await w.party('Ann', 'Bo');
    const asleep = bo.line!.onFrame; bo.awake = false; bo.line!.onFrame = null;
    await w.run(20);
    expect(ann.friends.friends()[1].state).toBe('away');
    bo.line!.onFrame = asleep; bo.awake = true; bo.friends.woke(); await w.run(3);
    expect(ann.friends.friends()[1].state).toBe('here'); expect(bo.friends.state).toBe('moored');
  });
  it('asks again when a change goes missing', async () => {
    const w = new World(), [ann, bo] = await w.party('Ann', 'Bo'), id = firstItem(bo), f = bo.line!, send = f.send.bind(f);
    f.send = (x) => { if (!x.includes('"ops"')) send(x); };
    bo.game.store.dispatch('item.look', { house: 'home', item: id, look: red }); await w.run(0.5);
    f.send = send;
    bo.game.store.dispatch('exterior.set', { house: 'home', patch: { hullLook: red } }); await w.run(1);
    agrees(ann.s, bo);
  });
  it('shrugs off nonsense', async () => {
    const w = new World(), [ann, bo, cy] = await w.party('Ann', 'Bo', 'Cy'), before = structuredClone(ann.s.houses), r = rng(4), post = bo.friends.jetty!;
    const junk: unknown[] = [null, 1, 'x', [], {}, { __proto__: 1 }, NaN, -1, [[['house', 'items']]], [[['house', 'raft', 'w'], 900]], [['a']], { house: { id: 'home' } }, 'home', ann.full('home'), true];
    const pick = () => junk[Math.floor(r() * junk.length)];
    for (let i = 0; i < 600; i++) { for (const t of ['doc', 'ops', 'pose', 'say', 'door', 'home', 'help.do', 'help.undo', 'help.ack', 'help.may', 'recipe', 'lantern.make', 'lantern.float', 'lantern.night', 'joined', 'left', 'no', 'welcome', 'toString']) if (t !== 'door') post.post({ t, rev: pick(), doc: pick(), ops: pick(), a: pick(), who: pick(), text: pick(), n: pick(), cmd: pick(), args: pick(), recipe: pick(), lantern: pick(), night: pick(), id: pick(), yes: pick() }, i % 3 ? undefined : ann.id); if (i % 20 === 0) await w.run(0.1); }
    await w.run(3);
    expect(ann.s.houses.home).toEqual(before.home);
    for (const p of [ann, cy]) { expect(p.friends.friends()).toHaveLength(3); agrees(p.s, bo); }
  });
});

describe('visiting', () => {
  it('walks a friend’s people through our house', async () => {
    const w = new World(), [ann, bo, cy] = await w.party('Ann', 'Bo', 'Cy'), mara = bo.game.actors.get('mara')!;
    Object.assign(mara, { house: ann.full('home'), x: 2, y: 0, z: 10, anim: 'walk', speed: 1 });
    await w.run(0.6);
    const seen = ann.game.actors.get(bo.full('mara'))!, xs: number[] = [];
    for (let i = 0; i < 40; i++) { mara.x += 0.05; await w.run(0.05); xs.push(seen.x); }
    expect(seen).toMatchObject({ house: 'home', anim: 'walk', held: 'friend' });
    expect(cy.game.actors.get(bo.full('mara'))!.house).toBe(ann.full('home'));
    const steps = xs.slice(5).map((x, i) => x - xs[i + 4]);
    expect(Math.min(...steps)).toBeGreaterThan(0.01); expect(Math.max(...steps)).toBeLessThan(0.12);
    expect(ann.friends.visitors()).toEqual([bo.full('mara')]);
    ann.friends.sendHome(bo.full('mara')); await w.run(0.6);
    expect(mara.house).toBe('home'); expect(ann.friends.visitors()).toEqual([]);
  });
  it('respects a closed door', async () => {
    const w = new World(), [ann, bo] = await w.party('Ann', 'Bo'), mara = bo.game.actors.get('mara')!;
    mara.house = ann.full('home'); await w.run(0.5);
    ann.friends.setDoor(false); await w.run(1.5);
    expect(bo.friends.canVisit(ann.full('home'))).toBe(false); expect(mara.house).toBe('home');
  });
  it('carries what people say', async () => {
    const w = new World(), [ann, bo] = await w.party('Ann', 'Bo');
    bo.game.bus.emit('resident.says', { resident: 'mara', text: 'Ahoy! Got the kettle on?' }); await w.run(0.3);
    expect(ann.events.at(-1)).toEqual({ type: 'resident.says', e: { resident: bo.full('mara'), text: 'Ahoy! Got the kettle on?' } });
  });
});

describe('helping', () => {
  const plant = (id: string) => ({ house: '', item: { id, def: items.has('plant-spiky') ? 'plant-spiky' : items.all()[0].id, look: red, at: { kind: 'deck' as const }, x: 11, y: 0, z: 10.3, rot: 0 } });
  it('changes nothing without permission', async () => {
    const w = new World(), [ann, bo] = await w.party('Ann', 'Bo'), before = ann.s.houses.home;
    bo.game.store.dispatch('exterior.set', { house: ann.full('home'), patch: { hullLook: red } });
    bo.friends.jetty!.post({ t: 'help.do', n: 1, cmd: 'exterior.set', args: { house: ann.full('home'), patch: { hullLook: red } } }, ann.id);
    await w.run(1);
    expect(ann.s.houses.home).toBe(before); agrees(bo.s, ann);
  });
  it('builds at a friend’s, on the friend’s shells, and takes it back', async () => {
    const w = new World(), [ann, bo, cy] = await w.party('Ann', 'Bo', 'Cy'), id = newId('item'), shells = [ann.s.shells, bo.s.shells];
    bo.friends.askToHelp(ann.id); await w.run(0.2);
    expect(ann.events.at(-1)).toMatchObject({ type: 'friends.ask', e: { name: 'Bo' } });
    ann.friends.allowHelp(bo.id, true); await w.run(0.2);
    expect(bo.friends.friends().find((f) => f.name === 'Ann')!.weMayHelp).toBe(true);
    expect(bo.game.store.dispatch('item.add', { ...plant(id), house: ann.full('home') }).ok).toBe(true);
    await w.run(0.5);
    expect(ann.s.houses.home.items[id]).toBeDefined(); agrees(bo.s, ann); agrees(cy.s, ann);
    expect(ann.s.shells).toBeLessThan(shells[0]); expect(bo.s.shells).toBe(shells[1]);
    expect(ann.game.store.canUndo).toBe(false);
    ann.game.store.dispatch('exterior.set', { house: 'home', patch: { hullLook: red } }); await w.run(0.3);
    bo.game.store.undo(); await w.run(0.5);
    expect(ann.s.houses.home.items[id]).toBeUndefined(); expect(ann.s.shells).toBe(shells[0]); expect(ann.s.houses.home.exterior.hullLook).toEqual(red);
    agrees(bo.s, ann);
    bo.game.store.redo(); await w.run(0.5);
    expect(ann.s.houses.home.items[id]).toBeDefined();
    expect(ann.friends.undoHelp(bo.id)).toBe(true); await w.run(0.5);
    expect(ann.s.houses.home.items[id]).toBeUndefined(); agrees(bo.s, ann);
  });
  it('takes a whole drag back in one go', async () => {
    const w = new World(), [ann, bo] = await w.party('Ann', 'Bo'), id = firstItem(ann), was = ann.s.houses.home.items[id].look;
    ann.friends.allowHelp(bo.id, true); await w.run(0.2);
    for (let i = 0; i < 12; i++) { bo.game.store.dispatch('item.look', { house: ann.full('home'), item: id, look: { ...red, shape: { w: i / 12 } } }, { merge: 'slide' }); await w.run(0.05); }
    await w.run(0.5); expect(ann.s.houses.home.items[id].look.shape.w).toBeCloseTo(11 / 12);
    bo.game.store.undo(); await w.run(0.5);
    expect(ann.s.houses.home.items[id].look).toEqual(was); agrees(bo.s, ann);
  });
  it('puts things right when the owner’s game says no', async () => {
    const w = new World(), [ann, bo] = await w.party('Ann', 'Bo'), id = newId('item');
    ann.game.store.dispatch('sim.write', { apply: (s) => { s.shells = 0; } });
    ann.friends.allowHelp(bo.id, true); await w.run(0.2);
    bo.game.store.dispatch('item.add', { ...plant(id), house: ann.full('home') });
    expect(bo.s.houses[ann.full('home')].items[id]).toBeDefined();
    await w.run(0.5);
    expect(bo.toasts.at(-1)).toMatch(/more shells/); agrees(bo.s, ann); expect(bo.game.store.canUndo).toBe(false);
  });
  it('stops the moment it is not wanted', async () => {
    const w = new World(), [ann, bo] = await w.party('Ann', 'Bo');
    ann.friends.allowHelp(bo.id, true); await w.run(0.2); ann.friends.allowHelp(bo.id, false);
    bo.game.store.dispatch('exterior.set', { house: ann.full('home'), patch: { hullLook: red } }); await w.run(0.5);
    expect(ann.s.houses.home.exterior.hullLook).not.toEqual(red); agrees(bo.s, ann);
    expect(bo.s.facts[`lend.${ann.full('home')}`]).toBeUndefined();
  });
  it('never lets a helper take anything away', async () => {
    const w = new World(), [ann, bo] = await w.party('Ann', 'Bo'), id = firstItem(ann), before = ann.s.houses.home;
    ann.friends.allowHelp(bo.id, true); await w.run(0.2);
    for (const cmd of ['item.store', 'item.remove', 'room.remove', 'net.unmoor', 'sim.write', 'nonsense']) bo.friends.jetty!.post({ t: 'help.do', n: 9, cmd, args: { house: ann.full('home'), item: id } }, ann.id);
    bo.friends.jetty!.post({ t: 'help.do', n: 9, cmd: 'exterior.set', args: { house: ann.full('home'), patch: { hullLook: { c: 'no' }, junk: 5 } } }, ann.id);
    await w.run(0.5);
    expect(ann.s.houses.home).toEqual(before);
  });
});

describe('recipes', () => {
  it('go across with their print, under the maker’s name', async () => {
    const w = new World(), [ann, bo] = await w.party('Ann', 'Bo');
    ann.game.store.dispatch('sim.write', { apply: (s) => { s.prints.fish = { size: 8, data: 'AAAA' }; s.recipes.r1 = { id: 'r1', name: 'Sunday best', maker: 'Ann', createdDay: 2, look: { ...red, print: 'fish' } }; } });
    expect(ann.friends.offerRecipe('r1', bo.id)).toBe(true); await w.run(0.3);
    const [g] = bo.friends.offered();
    expect(g).toMatchObject({ name: 'Ann', recipe: { name: 'Sunday best' } });
    bo.friends.takeRecipe(g.id, true);
    expect(Object.values(bo.s.recipes)).toMatchObject([{ name: 'Sunday best', maker: 'Ann' }]); expect(bo.s.prints.fish).toEqual({ size: 8, data: 'AAAA' }); expect(bo.friends.offered()).toEqual([]);
  });
});

describe('Lantern Night', () => {
  const dusk = (p: Player) => p.game.store.dispatch('sim.write', { apply: (s) => { s.clock.day = 5; s.clock.minute = 19 * 60; } });
  const paper = { style: 'box', look: red };
  it('works alone, once a week', async () => {
    const w = new World(), p = await w.player('Ann');
    expect(p.lantern.open().ok).toBe(false); dusk(p);
    expect(p.lantern.open().ok).toBe(true);
    const made = p.lantern.make(paper); if (!made.ok) throw new Error(made.reason);
    await w.run(100, 0.5); expect(p.lantern.tally()).toEqual({ made: 40, goal: 40 });
    p.lantern.make(paper); await w.run(1); expect(p.events.filter((e) => e.type === 'lantern.goal')).toHaveLength(1);
    expect(p.lantern.float(made.id)).toBe(true); expect(p.lantern.float(made.id)).toBe(false);
    p.lantern.close(); expect(p.lantern.due()).toBe(false); expect(p.s.facts['lantern.made']).toBe(2);
    p.game.store.dispatch('sim.write', { apply: (s) => { s.clock.day = 12; } }); expect(p.lantern.due()).toBe(true);
  });
  it('is one night for everybody moored', async () => {
    const w = new World(), all = await w.party('Ann', 'Bo', 'Cy', 'Dee'), [ann, bo] = all;
    dusk(bo); expect(bo.lantern.open().ok).toBe(true); await w.run(0.3);
    for (const p of all) p.lantern.make({ ...paper, maker: p.name });
    await w.run(0.4);
    for (const p of all) p.lantern.float(p.lantern.mine()[0].id);
    await w.run(0.4);
    const want = Object.values(ann.lantern.night()!.lanterns);
    expect(want.map((l) => l.maker).sort()).toEqual(['Ann', 'Bo', 'Cy', 'Dee']); expect(want.every((l) => l.floated !== null)).toBe(true);
    for (const p of all) { expect(p.lantern.night()).toEqual(ann.lantern.night()); expect(p.lantern.tally()).toEqual(ann.lantern.tally()); expect(Math.abs(p.lantern.elapsed() - ann.lantern.elapsed())).toBeLessThan(0.15); }
    ann.lantern.close(); await w.run(0.3);
    for (const p of all) expect(p.lantern.night()).toBeNull();
  });
  it('welcomes latecomers and survives a cut line and a host who leaves', async () => {
    const w = new World(), [ann, bo] = await w.party('Ann', 'Bo'), cy = await w.player('Cy');
    dusk(ann); ann.lantern.open(); ann.lantern.make(paper); await w.run(5);
    await cy.joinTo(ann); await w.run(0.3);
    expect(cy.lantern.night()).toEqual(ann.lantern.night());
    bo.line!.close(); bo.line!.other.drop(); await w.run(1);
    const m = bo.lantern.make(paper); if (m.ok) bo.lantern.float(m.id);
    await bo.joinTo(ann); await w.run(0.5);
    expect(Object.keys(ann.lantern.night()!.lanterns)).toHaveLength(2); expect(ann.lantern.night()!.lanterns[(m as { id: string }).id].floated).not.toBeNull();
    ann.friends.leave(); await w.run(0.5);
    expect(bo.friends.state).toBe('alone'); expect(bo.lantern.mine()).toHaveLength(1); expect(Object.keys(bo.lantern.night()!.lanterns)).toHaveLength(2);
    expect(bo.lantern.make(paper).ok).toBe(true); bo.lantern.close(); expect(bo.s.facts['lantern.made']).toBe(2);
  });
  it('drifts the same way everywhere', () => {
    const l = { id: 'lantern_1', by: 'a', maker: 'A', style: 'box', look: red, floated: 0, lane: 0.3 };
    expect(drift(l, 30)).toEqual(drift(l, 30)); expect(drift(l, 200).out).toBeGreaterThan(drift(l, 1).out);
    for (let t = 0; t < 600; t += 7) { const d = drift(l, t); expect(d.out).toBeGreaterThan(0.5); expect(Math.abs(d.along)).toBeLessThanOrEqual(1); }
  });
});
