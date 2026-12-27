/** Ways the first review found to break a save, a mooring or an undo. */
import { describe, expect, it, vi } from 'vitest';
import { newGame } from '@/app/newGame';
import { newId } from '@/core/util';
import { defineCommand, reject } from '@/core/store';
import type { GameState } from '@/core/types';
import { items } from '@/data/defs';
import { look } from '@/data/palette';
import { World, type Player } from '../../tests/support/net';
import * as check from './check';
import { pack, readSdp, unpack } from './code';

const fake = vi.hoisted(() => ({ link: null as unknown }));
/** Same behaviour as rtc.ts once the channel is open: accept always gives the one link, cancel does nothing. */
vi.mock('./rtc', () => ({ canConnect: () => true, makeInvitation: async () => ({ code: 'x', cancel() {}, accept: async () => fake.link }), answerInvitation: async () => ({ reply: 'y', cancel() {}, link: Promise.resolve(fake.link) }) }));

const red = look('red', 'white', 'soot'), sun = look('sun', 'white', 'soot'), sea = look('navy', 'white', 'soot');
const first = (p: Player) => Object.keys(p.s.houses.home.items)[0];
const pot = (id: string, extra = {}) => ({ id, def: items.has('plant-spiky') ? 'plant-spiky' : items.all()[0].id, look: red, at: { kind: 'deck' as const }, x: 11, y: 0, z: 10.3, rot: 0, ...extra });
const cut = (p: Player) => { p.line!.close(); p.line!.other.drop(); };
const help = async (w: World, owner: Player, helper: Player) => { owner.friends.allowHelp(helper.id, true); await w.run(0.3); };
const write = (p: Player, apply: (s: GameState) => void) => p.game.store.dispatch('sim.write', { apply });
const dusk = (p: Player) => write(p, (s) => { s.clock.day = 5; s.clock.minute = 19 * 60; });
const paper = { style: 'box', look: red };
const item = (p: Player, id: string) => p.s.houses.home.items[id];

describe('lifecycle', () => {
  it('nobody is left guessing about a no, being sent home or being untied', async () => {
    const w = new World(), [ann, bo] = await w.party('Ann', 'Bo');
    bo.friends.askToHelp(ann.id); await w.run(0.3); ann.friends.declineHelp(bo.id); await w.run(0.3);
    expect(bo.toasts.at(-1)).toBe('Ann would rather do it alone for now.');
    const who = Object.values(bo.s.residents).find((r) => r.home === bo.s.player.house)!, at = bo.game.actors.get(who.id)!;
    Object.assign(at, { house: ann.full('home'), x: 1, y: 0, z: 1 }); await w.run(0.5);
    ann.friends.sendHome(bo.full(who.id)); await w.run(0.3);
    expect(bo.toasts.at(-1)).toBe(`Ann has sent ${who.name} home for now.`); expect(at.house).toBe('home');
    const { id } = bo; ann.friends.untie(id); await w.run(0.3);
    expect(ann.events.at(-1)).toEqual({ type: 'friends.left', e: { friend: id, name: 'Bo', untied: true } });
  });
  it('a guest let in after 70 s of knocking stays moored', async () => {
    const w = new World(), [ann] = await w.party('Ann'), bo = await w.player('Bo');
    const [a, b] = w.line(); bo.line = a; ann.friends.receive(b, false);
    const p = bo.friends.dial(a).then(() => 'in', (e: Error) => e.message);
    await w.run(70, 0.1);
    expect(bo.friends.state).toBe('waiting');
    ann.friends.letIn((ann.events.at(-1)!.e as { friend: string }).friend, true);
    await w.run(3);
    expect(await p).toBe('in'); expect(bo.friends.state).toBe('moored');
  });
  it('pressing accept twice does not cut the guest off', async () => {
    const w = new World(), [ann] = await w.party('Ann'), bo = await w.player('Bo');
    const [a, b] = w.line(); bo.line = a;
    fake.link = b; const inv = await ann.friends.invite(), both = Promise.all([inv.accept('y'), inv.accept('y')]);
    await w.run(0.5); void bo.friends.dial(a).catch(() => {});
    await w.run(20, 0.1); await both;
    expect(bo.friends.state).toBe('moored');
  });
  it('cancel works while the host is making up their mind', async () => {
    const w = new World(), [ann] = await w.party('Ann'), bo = await w.player('Bo'), [a, b] = w.line();
    ann.friends.receive(b, false); fake.link = a;
    const j = await bo.friends.join('x', { far: false }); await w.run(0.5); expect(bo.friends.state).toBe('waiting');
    j.cancel(); await w.run(0.5);
    ann.friends.letIn((ann.events.at(-1)!.e as { friend: string }).friend, true); await w.run(1);
    expect(bo.friends.state).toBe('alone');
  });
  it('a door opened while the line was cut is seen open', async () => {
    const w = new World(), [ann, bo] = await w.party('Ann', 'Bo');
    bo.friends.setDoor(false); await w.run(0.3); cut(bo); await w.run(1);
    bo.friends.setDoor(true); await bo.joinTo(ann); await w.run(1);
    expect(bo.friends.friends()[0].doorOpen).toBe(true);
    expect(ann.friends.canVisit(bo.full('home'))).toBe(true);
  });
  it('permission withdrawn while the line was cut is seen withdrawn', async () => {
    const w = new World(), [ann, bo] = await w.party('Ann', 'Bo');
    await help(w, ann, bo); cut(bo); await w.run(1);
    ann.friends.allowHelp(bo.id, false); await bo.joinTo(ann); await w.run(1);
    expect(bo.friends.friends().find((f) => f.id === ann.id)!.weMayHelp).toBe(false);
  });
  it('after a crash and rejoin nobody still thinks they may help', async () => {
    const w = new World(), [ann, bo] = await w.party('Ann', 'Bo');
    await help(w, bo, ann); const left = structuredClone(bo.s) as GameState; bo.awake = false; cut(bo); await w.run(1);
    const again = await w.player('Bo', left); await again.joinTo(ann); await w.run(1);
    expect(again.friends.friends().find((f) => f.id === ann.id)!.theyMayHelp).toBe(false);
    expect(ann.friends.friends().find((f) => f.id === again.id)!.weMayHelp).toBe(false);
  });
});

describe('save', () => {
  it('friends’ prints do not stay behind', async () => {
    const w = new World(), ann = await w.player('Ann'), bo = await w.player('Bo');
    write(bo, (s) => { s.prints.fish = { size: 8, data: 'AAAA' }; s.houses.home.exterior.flagLook = { ...red, print: 'fish' }; });
    ann.friends.host(); await bo.joinTo(ann); await w.run(1);
    ann.friends.leave(); await w.run(0.5);
    expect(ann.s.prints).toEqual({});
  });
  it('feelings about friends’ people go when they do', async () => {
    const w = new World(), [ann, bo] = await w.party('Ann', 'Bo');
    write(ann, (s) => { s.residents.mara.bonds[bo.full('ellis')] = { like: 5, love: 0, met: true }; });
    ann.friends.leave(); expect(Object.keys(ann.s.residents.mara.bonds)).toEqual(['ellis']);
  });
  it('owner undo cannot leave a friend’s things in a room that is gone', async () => {
    const w = new World(), [ann, bo] = await w.party('Ann', 'Bo'); await help(w, ann, bo);
    const table = newId('item'), cup = newId('item');
    ann.game.store.dispatch('item.add', { house: 'home', item: pot(table) }); await w.run(0.4);
    bo.game.store.dispatch('item.add', { house: ann.full('home'), item: pot(cup, { x: 9, z: 10.3 }) }); await w.run(0.5);
    expect(item(ann, cup)).toBeDefined();
    write(ann, (s) => { s.houses.home.items[cup].on = table; }); await w.run(0.3);
    ann.game.store.undo(); await w.run(3);
    expect(check.house({ ...ann.s.houses.home, owner: 'guest' })).toBe(true);
    expect(bo.s.houses[ann.full('home')].items).toEqual(ann.s.houses.home.items);
  });
  it('owner undo keeps what a friend spent in between spent', async () => {
    const w = new World(), [ann, bo] = await w.party('Ann', 'Bo'); await help(w, ann, bo);
    const start = ann.s.shells, a = newId('item'), b = newId('item');
    ann.game.store.dispatch('item.add', { house: 'home', item: pot(a) }); const price = start - ann.s.shells; await w.run(0.3);
    bo.game.store.dispatch('item.add', { house: ann.full('home'), item: pot(b, { x: 9, z: 10.3 }) }); await w.run(0.5);
    ann.game.store.undo();
    expect(item(ann, b)).toBeDefined(); expect(item(ann, a)).toBeUndefined();
    expect(ann.s.shells).toBe(start - price);
  });
  it('junk a helper adds is not kept in the save', async () => {
    const w = new World(), [ann, bo] = await w.party('Ann', 'Bo'); await help(w, ann, bo);
    const before = JSON.stringify(ann.s.houses.home).length;
    for (let i = 0; i < 3; i++) bo.friends.jetty!.post({ t: 'help.do', n: i + 1, cmd: 'exterior.set', args: { house: ann.full('home'), patch: { [`junk${i}`]: 'x'.repeat(1_000_000) } } }, ann.id);
    await w.run(1); bo.friends.leave(); await w.run(1); ann.friends.leave();
    expect(JSON.stringify(ann.s.houses.home).length).toBeLessThan(before + 1000);
  });
  it('a recipe brings only itself', async () => {
    const w = new World(), [ann, bo] = await w.party('Ann', 'Bo');
    const send = (junk: string) => bo.friends.jetty!.post({ t: 'recipe', recipe: { id: 'r', name: 'Nice', maker: 'Bo', createdDay: 1, look: red, junk }, prints: Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`p${i}`, { size: 8, data: 'AAAA' }])) }, ann.id);
    send('x'.repeat(500_000)); await w.run(0.5);
    ann.friends.takeRecipe(ann.friends.offered()[0].id, true);
    expect(JSON.stringify(ann.s.recipes)).not.toContain('junk'); expect(Object.keys(ann.s.prints)).toEqual([]);
  });
  it('a night begun in one save does not count in another', async () => {
    const w = new World(), p = await w.player('Ann'); dusk(p); p.lantern.open(); p.lantern.make(paper);
    p.game.store.replace(newGame(3)); await w.run(0.3);
    p.lantern.close();
    expect(p.s.seed).toBe(3); expect(p.s.facts['lantern.made']).toBeUndefined();
  });
  it('a __proto__ patch does not break the owner’s house', async () => {
    const w = new World(), [ann, bo] = await w.party('Ann', 'Bo'); await help(w, ann, bo);
    bo.friends.jetty!.post({ t: 'help.do', n: 1, cmd: 'exterior.set', args: { house: ann.full('home'), patch: JSON.parse('{"__proto__":{"a":1}}') } }, ann.id); await w.run(0.5);
    ann.game.store.dispatch('exterior.set', { house: 'home', patch: { hullLook: red } });
    expect(ann.s.houses.home.exterior.hullLook).toEqual(red); expect(Object.getPrototypeOf(ann.s.houses.home.exterior)).toBe(Object.prototype);
  });
});

describe('undo', () => {
  const paint = (p: Player, o: Player, l: typeof red, merge?: string) => p.game.store.dispatch('item.look', { house: o.full('home'), item: first(o), look: l }, merge ? { merge } : {});
  it('a refused change that is undone at once does not undo an older one', async () => {
    const w = new World(), [ann, bo] = await w.party('Ann', 'Bo'); await help(w, ann, bo);
    paint(bo, ann, sun); await w.run(0.5); write(ann, (s) => { s.shells = 0; });
    const r = bo.game.store.dispatch('item.add', { house: ann.full('home'), item: pot(newId('item')) }); expect(r.ok).toBe(true);
    bo.game.store.undo(); await w.run(1);
    expect(item(ann, first(ann)).look).toEqual(sun);
  });
  it('after the owner takes a change back, the helper’s undo does not take an older one', async () => {
    const w = new World(), [ann, bo] = await w.party('Ann', 'Bo'); await help(w, ann, bo);
    paint(bo, ann, sun); await w.run(0.3); paint(bo, ann, sea); await w.run(0.5);
    ann.friends.undoHelp(bo.id); await w.run(0.5); expect(item(ann, first(ann)).look).toEqual(sun);
    bo.game.store.undo(); await w.run(0.5);
    expect(item(ann, first(ann)).look).toEqual(sun);
  });
  it('no changes can be made there while the line is cut', async () => {
    const w = new World(), [ann, bo] = await w.party('Ann', 'Bo'); await help(w, ann, bo);
    paint(bo, ann, sun); await w.run(0.5); cut(bo); await w.run(0.5);
    expect(paint(bo, ann, sea)).toMatchObject({ ok: false, reason: expect.stringMatching(/come back/) }); await bo.joinTo(ann); await w.run(1);
    expect(item(ann, first(ann)).look).toEqual(sun); expect(bo.s.houses[ann.full('home')].items[first(ann)].look).toEqual(sun);
  });
  it('a drag comes back whole although the owner was building too', async () => {
    const w = new World(), [ann, bo] = await w.party('Ann', 'Bo'); await help(w, ann, bo);
    const was = item(ann, first(ann)).look;
    for (let i = 0; i < 6; i++) { paint(bo, ann, { ...red, shape: { w: i / 6 } }, 'slide'); await w.run(0.1); if (i === 3) ann.game.store.dispatch('exterior.set', { house: 'home', patch: { hullLook: red } }); }
    await w.run(0.5); bo.game.store.undo(); await w.run(0.5);
    expect(item(ann, first(ann)).look).toEqual(was);
  });
});

describe('trust', () => {
  it('a closed door keeps a stubborn visitor out', async () => {
    const w = new World(), [ann, bo] = await w.party('Ann', 'Bo'); ann.friends.setDoor(false); await w.run(0.3);
    (bo.friends as unknown as { canVisit(): boolean }).canVisit = () => true;
    bo.game.actors.get('mara')!.house = ann.full('home'); await w.run(3);
    expect(ann.friends.visitors()).toEqual([]);
  });
  it('asking for the house over and over does not flood the owner', async () => {
    const w = new World(), [ann, bo] = await w.party('Ann', 'Bo'), out = bo.line!.other, before = out.sent;
    for (let i = 0; i < 1000; i++) bo.friends.jetty!.post({ t: 'need' }, ann.id);
    await w.run(0.5); expect(out.sent - before).toBeLessThan(500_000);
  });
  it('a very deep message does not throw', async () => {
    const w = new World(), [ann, bo] = await w.party('Ann', 'Bo'), doc = structuredClone(bo.friends['sent']) as unknown as { house: object };
    const deep = '{"a":'.repeat(20000) + '1' + '}'.repeat(20000), text = JSON.stringify({ t: 'doc', rev: 1, doc, to: ann.id }).replace('"house":{', `"house":{"zz":${deep},`);
    for (let i = 0; i < text.length; i += 16000) bo.line!.send((i + 16000 < text.length ? '+' : '.') + text.slice(i, i + 16000));
    await w.run(1); expect(ann.friends.state).toBe('moored');
  });
  it('things standing on each other in a ring are not accepted', () => {
    const h = structuredClone({ ...newGame().houses.home, owner: 'guest' as const }), [a, b] = ['a', 'b']; h.items[a] = pot(a); h.items[b] = pot(b, { on: a }); expect(check.house(h)).toBe(true); h.items[a].on = b;
    expect(check.house(h)).toBe(false);
  });
});

describe('lanterns', () => {
  it('a night already counted is not counted again after a cut line', async () => {
    const w = new World(), [ann, bo] = await w.party('Ann', 'Bo'); dusk(ann); dusk(bo); ann.lantern.open(); await w.run(0.3);
    bo.lantern.make(paper); await w.run(0.3); bo.lantern.close(); expect(bo.s.facts['lantern.nights']).toBe(1);
    cut(bo); await w.run(1); await bo.joinTo(ann); await w.run(0.5); ann.lantern.close(); await w.run(0.5);
    expect(bo.s.facts['lantern.nights']).toBe(1); expect(bo.s.facts['lantern.made']).toBe(1);
  });
  it('a night alone and a night together in one week count once', async () => {
    const w = new World(), [ann, bo] = await w.party('Ann', 'Bo'); dusk(bo); write(ann, (s) => { s.clock.day = 5; s.clock.minute = 19 * 60; s.facts['lantern.day'] = 5; s.facts['lantern.nights'] = 1; });
    expect(ann.lantern.due()).toBe(false); bo.lantern.open(); await w.run(0.3); ann.lantern.make(paper); await w.run(0.3); ann.lantern.close();
    expect(ann.s.facts['lantern.nights']).toBe(1);
  });
  it('a shared night on our Tuesday uses up that week', async () => {
    const w = new World(), [ann, bo] = await w.party('Ann', 'Bo'); dusk(ann); write(bo, (s) => { s.clock.day = 1; }); ann.lantern.open(); await w.run(0.3);
    bo.lantern.make(paper); await w.run(0.3); ann.lantern.close(); await w.run(0.3); expect(bo.s.facts['lantern.nights']).toBe(1);
    dusk(bo); expect(bo.lantern.due()).toBe(false);
  });
  it('lanterns made alone are not lost on joining a jetty with its own night', async () => {
    const w = new World(), [ann] = await w.party('Ann'), bo = await w.player('Bo'); dusk(ann); dusk(bo);
    ann.lantern.open(); bo.lantern.open(); bo.lantern.make(paper); bo.lantern.make(paper);
    await bo.joinTo(ann); await w.run(0.5); ann.lantern.close(); await w.run(0.5);
    expect(bo.s.facts['lantern.made']).toBe(2);
  });
});

it('a folded code with words after it is read', () => {
  const sdp = ['a=ice-ufrag:aB+/', 'a=ice-pwd:abcdefghijklmnopqrstuv+/', `a=fingerprint:sha-256 ${Array(32).fill('AB').join(':')}`, 'a=candidate:1 1 udp 2122260223 192.168.1.24 51234 typ host'].join('\r\n');
  const t = readSdp(sdp, 'offer', 4660), c = pack(t);
  expect(unpack(`${c.slice(0, 60)}\n${c.slice(60)}\nSee you soon`)).toEqual(t);
});

/* ---------- From the second look ---------- */
const seen = (p: Player, o: Player) => p.s.houses[o.full('home')];
const spot = { x: 9, z: 10.3 };
it('choosing what is already chosen does not freeze the view of a friend’s house', async () => {
  const w = new World(), [ann, bo] = await w.party('Ann', 'Bo'); await help(w, ann, bo);
  bo.game.store.dispatch('exterior.set', { house: ann.full('home'), patch: { roof: ann.s.houses.home.exterior.roof } }); await w.run(0.5);
  ann.game.store.dispatch('exterior.set', { house: 'home', patch: { hullLook: red } }); await w.run(3);
  expect(seen(bo, ann).exterior.hullLook).toEqual(red);
});
it('redo does not hand out things that cannot be paid for', async () => {
  const w = new World(), ann = await w.player('Ann'), id = newId('item'), price = items.get(pot('any').def).price; expect(price).toBeGreaterThan(0);
  ann.game.store.dispatch('item.add', { house: 'home', item: pot(id) }); ann.game.store.undo();
  write(ann, (s) => { s.shells = 0; }); ann.game.store.redo();
  expect(item(ann, id)).toBeUndefined();
});
it('with a friend spending', async () => {
  const w = new World(), [ann, bo] = await w.party('Ann', 'Bo'); await help(w, ann, bo); const price = items.get(pot('any').def).price, id = newId('item'), b = newId('item');
  write(ann, (s) => { s.shells = price; });
  ann.game.store.dispatch('item.add', { house: 'home', item: pot(id) }); ann.game.store.undo();
  bo.game.store.dispatch('item.add', { house: ann.full('home'), item: pot(b, spot) }); await w.run(0.5);
  expect(ann.s.shells).toBe(0); ann.game.store.redo();
  expect([item(ann, id), item(ann, b)].filter(Boolean)).toHaveLength(1);
});
it('a long house name does not stop friends helping', async () => {
  const w = new World(), [ann, bo] = await w.party('Ann', 'Bo'); write(ann, (s) => { s.houses.home.name = 'K'.repeat(61); }); await help(w, ann, bo);
  bo.game.store.dispatch('exterior.set', { house: ann.full('home'), patch: { hullLook: red } }); await w.run(0.5);
  expect(ann.s.houses.home.exterior.hullLook).toEqual(red);
});
it('junk in at.id is not kept', async () => {
  const w = new World(), [ann, bo] = await w.party('Ann', 'Bo'); await help(w, ann, bo);
  bo.friends.jetty!.post({ t: 'help.do', n: 1, step: 1, cmd: 'item.add', args: { house: ann.full('home'), item: pot('p1', { at: { kind: 'deck', id: 'x'.repeat(1_000_000) } }) } }, ann.id);
  await w.run(1); expect(JSON.stringify(ann.s.houses.home).length).toBeLessThan(100_000);
});
it('junk in a ramp is not kept', async () => {
  defineCommand('access.set', { undo: true }, (s, a) => { s.houses[a.house].access[a.access.id] = a.access; });
  const w = new World(), [ann, bo] = await w.party('Ann', 'Bo'); await help(w, ann, bo); const big = 'x'.repeat(500_000);
  bo.friends.jetty!.post({ t: 'help.do', n: 1, step: 1, cmd: 'access.set', args: { house: ann.full('home'), access: { id: 'r', kind: 'ramp', look: red, x: 1, z: 1, dir: 's', width: 1, rail: big, legs: [{ length: 1, turn: 0, junk: big }] } } }, ann.id);
  await w.run(1); expect(JSON.stringify(ann.s.houses.home).length).toBeLessThan(100_000);
});
it('a print two friends share stays while one of them does', async () => {
  const w = new World(), all = [await w.player('Ann'), await w.player('Bo'), await w.player('Cy')], [ann, bo, cy] = all;
  for (const p of [bo, cy]) write(p, (s) => { s.prints.fish = { size: 8, data: 'AAAA' }; s.houses.home.exterior.flagLook = { ...red, print: 'fish' }; });
  ann.friends.host(); await bo.joinTo(ann); await cy.joinTo(ann); await w.run(1); expect(ann.s.prints.fish).toBeDefined();
  bo.friends.leave(); await w.run(3);
  expect(seen(ann, cy).exterior.flagLook.print).toBe('fish'); expect(ann.s.prints.fish).toBeDefined();
});
it('a helper’s own print arrives with what they made', async () => {
  const w = new World(), [ann, bo] = await w.party('Ann', 'Bo'); await help(w, ann, bo);
  write(bo, (s) => { s.prints.fish = { size: 8, data: 'AAAA' }; });
  bo.game.store.dispatch('exterior.set', { house: ann.full('home'), patch: { flagLook: { ...red, print: 'fish' } } }); await w.run(1);
  expect(ann.s.houses.home.exterior.flagLook.print).toBe('fish'); expect(ann.s.prints.fish).toBeDefined();
});
it('a room id in use is not written over', async () => {
  defineCommand('room.add', { undo: true }, (s, a) => { const h = s.houses[a.house], old = Object.values(h.rooms)[0]; h.rooms[a.id!] = { ...old, id: a.id!, def: a.def, x: a.x, z: a.z }; });
  const w = new World(), [ann, bo] = await w.party('Ann', 'Bo'); await help(w, ann, bo); const was = ann.s.houses.home.rooms['home.kitchen'];
  bo.friends.jetty!.post({ t: 'help.do', n: 1, step: 1, cmd: 'room.add', args: { house: ann.full('home'), def: 'bedroom', id: 'home.kitchen', x: 1, z: 1, rot: 0, level: 0, raised: false, furnished: false } }, ann.id); await w.run(1);
  expect(ann.s.houses.home.rooms['home.kitchen']).toEqual(was);
});
it('undo while the line is cut settles after coming back', async () => {
  const w = new World(), [ann, bo] = await w.party('Ann', 'Bo'); await help(w, ann, bo); const h = ann.full('home');
  bo.game.store.dispatch('exterior.set', { house: h, patch: { hullLook: red } }); await w.run(0.5); cut(bo); await w.run(0.5);
  bo.game.store.undo(); await w.run(10); await bo.joinTo(ann); await w.run(1);
  expect(seen(bo, ann).exterior).toEqual(ann.s.houses.home.exterior);
});
it('lanterns: leaving then coming back to the same night counts each once', async () => {
  const w = new World(), [ann, bo] = await w.party('Ann', 'Bo'); dusk(ann); dusk(bo); ann.lantern.open(); await w.run(0.3);
  bo.lantern.make(paper); await w.run(0.3); bo.friends.leave(); await w.run(0.3); bo.lantern.make(paper); bo.lantern.close();
  await bo.joinTo(ann); await w.run(0.5); bo.lantern.make(paper); await w.run(0.3); ann.lantern.close(); await w.run(0.3);
  expect(bo.s.facts['lantern.nights']).toBe(1); expect(bo.s.facts['lantern.made']).toBe(3);
});
it('the owner takes back a drag halfway, and the helper’s undo takes the rest', async () => {
  const w = new World(), [ann, bo] = await w.party('Ann', 'Bo'); await help(w, ann, bo); const id = first(ann), was = item(ann, id).look;
  const go = (v: number) => bo.game.store.dispatch('item.look', { house: ann.full('home'), item: id, look: { ...red, shape: { w: v } } }, { merge: 'm' });
  go(0.1); go(0.2); await w.run(0.4); ann.friends.undoHelp(bo.id); await w.run(0.4); go(0.3); await w.run(0.4); bo.game.store.undo(); await w.run(0.5);
  expect(item(ann, id).look).toEqual(was); expect(seen(bo, ann).items[id].look).toEqual(was); 
});

/* Last, because these change what the commands do for every test after them. */
describe('with the declared building commands', () => {
  it('a helper’s stored piece is not lost when used at a friend’s', async () => {
    // The declared meaning of item.add (build/contracts.ts): "Buys it, or takes it from storage when `stored` is set."
    defineCommand('item.add', { undo: true }, (s, a) => { if (a.stored) { if (!s.storage[a.stored]) return reject('gone'); delete s.storage[a.stored]; } s.houses[a.house].items[a.item.id] = a.item; });
    const w = new World(), [ann, bo] = await w.party('Ann', 'Bo'); await help(w, ann, bo);
    write(bo, (s) => { s.storage.gran = { def: 'plant-spiky', look: red }; });
    const id = newId('item');
    bo.game.store.dispatch('item.add', { house: ann.full('home'), item: pot(id), stored: 'gran' }); await w.run(1);
    expect(item(ann, id) !== undefined || bo.s.storage.gran !== undefined).toBe(true);
  });
  it('packing away at a friend’s does not copy their furniture into our chest', async () => {
    defineCommand('item.store', { undo: true }, (s, a) => { const it = s.houses[a.house].items[a.item]; s.storage[it.id] = { def: it.def, look: it.look }; delete s.houses[a.house].items[a.item]; });
    const w = new World(), [ann, bo] = await w.party('Ann', 'Bo'); await help(w, ann, bo);
    const id = first(ann); bo.game.store.dispatch('item.store', { house: ann.full('home'), item: id }); await w.run(1);
    expect(item(ann, id)).toBeDefined(); expect(bo.s.houses[ann.full('home')].items[id]).toBeDefined();
    expect(Object.keys(bo.s.storage)).toEqual([]);
  });
  it('taking back a friend’s gift that is already in the chest does not refund it', async () => {
    const w = new World(), [ann, bo] = await w.party('Ann', 'Bo'); await help(w, ann, bo);
    const id = newId('item'); let paid = 0;
    defineCommand('item.add', { undo: true }, (s, a) => { if (!s.facts[`lend.${a.house}`]) s.shells -= 50; s.houses[a.house].items[a.item.id] = a.item; });
    const start = ann.s.shells; bo.game.store.dispatch('item.add', { house: ann.full('home'), item: pot(id) }); await w.run(0.5); paid = start - ann.s.shells; expect(paid).toBe(50);
    write(ann, (s) => { s.storage[id] = { def: 'plant-spiky', look: red }; delete s.houses.home.items[id]; });
    ann.friends.undoHelp(bo.id);
    expect(ann.s.shells).toBe(start - paid);
  });
});
