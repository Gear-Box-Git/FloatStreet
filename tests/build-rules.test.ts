import './support/stubItems';
import { beforeEach, describe, expect, it } from 'vitest';
import { newGame } from '@/app/newGame';
import '@/build';
import { accessLegs } from '@/build/access';
import { overlaps } from '@/build/boxes';
import { PLINTH, STOREY, type BuildOutcome } from '@/build/contracts';
import { deriveLayout, itemBox, roomFloorY, roomRect, stairBox } from '@/build/layout';
import { makeRoom, addRoom } from '@/build/rooms';
import { doorsBlocked, itemProblem, restingOn, roomPrice } from '@/build/rules';
import { houseReport, legBox, raisedDoors } from '@/build/wayUp';
import { Store } from '@/core/store';
import type { Access, GameState, House, PlacedItem, Turn } from '@/core/types';
import { items, rooms } from '@/data/defs';
import { look } from '@/data/palette';

let st: Store;
const home = () => st.state.houses.home as House, oda = () => st.state.houses['oda-house'] as House;
const edit = (fn: (s: GameState) => void) => { st.dispatch('sim.write', { apply: fn }); };
const lend = () => edit((s) => { s.facts['lend.oda-house'] = true; });
const value = (r: ReturnType<Store['dispatch']>) => { if (!r.ok) throw new Error(r.reason); return r.value as BuildOutcome & { id: string }; };
const why = (r: ReturnType<Store['dispatch']>) => (r.ok ? 'ok' : r.reason);
const at = (x: number, z: number, more = {}) => ({ x, z, rot: 0 as Turn, level: 0 as 0 | 1, raised: false, ...more });
/** Nothing may be inside out: every item has its room, and what it stands on. */
function sound(h: House) {
  for (const i of Object.values(h.items)) {
    if (i.at.kind === 'room') expect(h.rooms[i.at.id], i.id).toBeTruthy();
    if (i.on) expect(h.items[i.on], i.id).toBeTruthy();
  }
}
beforeEach(() => { st = new Store(newGame()); });

describe('furnished rooms', () => {
  for (const def of rooms.all()) for (const rot of [0, 1] as Turn[]) it(`${def.id} turned ${rot} comes with everything in a good place`, () => {
    const h: House = { ...structuredClone(home()), rooms: {}, items: {}, raft: { w: 13, d: 12, maxRooms: 12 } };
    addRoom(h, makeRoom(def.id, { x: 2, z: 2, rot }, true, 'r'));
    expect(Object.keys(h.items).length).toBe(def.furniture.length);
    for (const i of Object.values(h.items)) expect(`${i.def}: ${itemProblem(h, i) ?? 'fine'}`).toBe(`${i.def}: fine`);
    expect(doorsBlocked(h)).toBe(0);
  });
  it('covers every kind', () => expect(new Set(rooms.all().map((r) => r.kind)).size).toBe(12));
});

describe('starting houses', () => {
  it('have nothing overlapping and no blocked doorways', () => {
    for (const h of [home(), oda()]) {
      for (const i of Object.values(h.items)) expect(`${i.def}: ${itemProblem(h, i) ?? 'fine'}`).toBe(`${i.def}: fine`);
      expect(doorsBlocked(h)).toBe(0);
    }
  });
});

describe('rooms', () => {
  const big = () => edit((s) => { s.houses.home.raft = { w: 16, d: 14, maxRooms: 8 }; s.shells = 9000; });
  it('only lets you change your own house, or one you have been lent', () => {
    const go = () => st.dispatch('room.move', { house: 'oda-house', room: 'oda.bed', ...at(0, 3, { raised: true }) });
    expect(why(go())).toMatch(/not your house/);
    lend(); expect(why(go())).toBe('ok');
  });
  it('charges for a room, and undo gives it all back', () => {
    big(); const before = st.state;
    const id = value(st.dispatch('room.add', { house: 'home', def: 'study', furnished: true, ...at(12, 1) })).id;
    expect(st.state.shells).toBe(9000 - rooms.get('study').price);
    expect(Object.values(home().items).filter((i) => i.at.kind === 'room' && i.at.id === id).length).toBe(rooms.get('study').furniture.length);
    st.undo(); expect(st.state).toEqual(before);
  });
  it('refuses with a plain reason', () => {
    const add = (x: number, z: number, m = {}) => why(st.dispatch('room.add', { house: 'home', def: 'study', furnished: false, ...at(x, z, m) }));
    expect(add(8, 1)).toBe('ok'); expect(add(8, 1)).toMatch(/holds five rooms/);
    big();
    expect(add(14, 1)).toMatch(/over the water/); expect(add(12, 10)).toMatch(/metre clear along the front/); expect(add(9, 3)).toMatch(/kitchen is in the way/);
    expect(add(12, 1, { level: 1 })).toMatch(/rooms underneath/); expect(add(12.5, 1)).toMatch(/grid/);
    edit((s) => { s.shells = 3; }); expect(add(12, 1)).toMatch(/shells/);
  });
  it('carries its furniture and its people', () => {
    big(); edit((s) => { s.residents.ellis.spot = { house: 'home', x: 7, z: 6, y: 0, heading: 0 }; });
    const inside = JSON.stringify(Object.values(home().items).filter((i) => i.at.kind === 'room' && i.at.id === 'home.kitchen'));
    value(st.dispatch('room.move', { house: 'home', room: 'home.kitchen', ...at(10, 5) }));
    expect(JSON.stringify(Object.values(home().items).filter((i) => i.at.kind === 'room' && i.at.id === 'home.kitchen'))).toBe(inside);
    expect(st.state.residents.ellis.spot.x).toBe(11);
  });
  it('moves deck things aside, and stores them when the deck is full', () => {
    edit((s) => { s.houses.home.raft.d = 14; });
    const planter = Object.values(home().items).find((i) => i.def === 'planter-box')!;
    const out = value(st.dispatch('room.move', { house: 'home', room: 'home.living', ...at(1, 8) }));
    expect(out.moved).toContain(planter.id); expect(out.notes.join()).toMatch(/moved aside/);
    for (const i of Object.values(home().items)) if (i.at.kind === 'deck') expect(itemProblem(home(), i)).toBeNull();
    sound(home());
    st.replace(newGame());
    edit((s) => { const h = s.houses.home; h.raft = { w: 10, d: 7, maxRooms: 4 }; h.rooms = {}; h.items = {}; addRoom(h, makeRoom('living', { x: 0, z: 0 }, false, 'a')); addRoom(h, makeRoom('living', { x: 5, z: 0 }, false, 'b'));
      for (let i = 0; i < 2; i++) h.items[`w${i}`] = { id: `w${i}`, def: 'wardrobe', look: look('oak'), at: { kind: 'deck' }, x: 3, z: 4.6 + i * 0.7, y: 0, rot: 0 }; h.raft.d = 7; });
    const full = value(st.dispatch('room.move', { house: 'home', room: 'a', ...at(0, 2) }));
    expect(full.moved.length + full.stored.length).toBe(2);
    expect(Object.keys(home().items).length + Object.keys(st.state.storage).length).toBe(2);
  });
  it('keeps furniture when a room goes, and never makes a profit', () => {
    const count = Object.values(home().items).filter((i) => i.at.kind === 'room' && i.at.id === 'home.kitchen').length;
    big(); const shells = st.state.shells;
    value(st.dispatch('room.remove', { house: 'home', room: 'home.kitchen', keep: true }));
    expect(Object.keys(st.state.storage).length).toBe(count); expect(st.state.shells - shells).toBeLessThan(roomPrice('kitchen', true) - 0); sound(home());
    for (const id of ['home.bath', 'home.bed']) value(st.dispatch('room.remove', { house: 'home', room: id, keep: false }));
    expect(why(st.dispatch('room.remove', { house: 'home', room: 'home.living', keep: true }))).toMatch(/at least one room/);
  });
  it('will not wall a room in', () => {
    edit((s) => { const h = s.houses.home; h.raft = { w: 9, d: 9, maxRooms: 9 }; h.rooms = {}; h.items = {}; s.shells = 9999;
      addRoom(h, makeRoom('study', { x: 0, z: 0 }, false, 'corner')); });
    // Rooms of another height do not join, so this one would close off both of its ways out.
    value(st.dispatch('room.add', { house: 'home', def: 'bedroom', furnished: false, ...at(3, 0, { raised: true }) }));
    expect(why(st.dispatch('room.add', { house: 'home', def: 'bedroom', furnished: false, ...at(0, 4, { raised: true }) }))).toMatch(/shut the study in/);
  });
});

describe('upstairs', () => {
  beforeEach(() => edit((s) => { s.houses.home.raft.maxRooms = 8; s.shells = 9000; }));
  const up = (def = 'bedroom', x = 1, z = 5) => st.dispatch('room.add', { house: 'home', def, furnished: true, ...at(x, z, { level: 1 }) });
  it('gets stairs by itself, with nothing standing on them', () => {
    const out = value(up()), l = deriveLayout(home());
    expect(l.stairs.length).toBe(1); expect(l.stairs[0]).toMatchObject({ to: out.id, rise: STOREY, y: 0 });
    const s = stairBox(l.stairs[0]);
    for (const i of Object.values(home().items)) if (i.at.kind === 'room' && !i.on && !i.wall && items.get(i.def).mount === 'floor' && [l.stairs[0].from, l.stairs[0].to].includes(i.at.id)) expect(`${i.def} ${overlaps(itemBox(home(), i), s)}`).toBe(`${i.def} false`);
    sound(home());
  });
  it('shares one flight between rooms that touch', () => {
    value(up()); value(up('study', 5, 5)); expect(deriveLayout(home()).stairs.length).toBe(1);
  });
  it('holds up what stands on it', () => {
    value(up());
    expect(why(st.dispatch('room.move', { house: 'home', room: 'home.living', ...at(1, 6) }))).toMatch(/upstairs is standing on it/);
    expect(why(st.dispatch('room.remove', { house: 'home', room: 'home.living', keep: true }))).toMatch(/upstairs is standing on it/);
  });
  it('never opens a door onto thin air', () => {
    const id = value(up('kitchen', 1, 5)).id;
    expect(deriveLayout(home()).walls.filter((w) => w.room === id && !w.other).flatMap((w) => w.openings).some((o) => o.kind === 'door')).toBe(false);
  });
  it('goes up and down with the house', () => {
    value(up()); value(st.dispatch('room.raise', { house: 'home', room: 'home.living', raised: true }));
    expect(Object.values(home().rooms).every((r) => r.raised)).toBe(true);
    expect(Object.values(home().access).length).toBe(1); expect(raisedDoors(home()).length).toBeGreaterThan(0);
    st.undo(); expect(Object.values(home().rooms).some((r) => r.raised)).toBe(false);
  });
});

describe('items', () => {
  const thing = (def: string, more: Partial<PlacedItem>): PlacedItem => ({ id: `t.${def}`, def, look: structuredClone(items.get(def).look), at: { kind: 'room', id: 'home.living' }, x: 2, z: 2, y: 0, rot: 0, ...more });
  const add = (i: PlacedItem, stored?: string) => st.dispatch('item.add', { house: 'home', item: i, ...(stored ? { stored } : {}) });
  it('stay in their room, off each other and out of doorways', () => {
    expect(why(add(thing('wardrobe', { x: 4.9 })))).toMatch(/through the wall/);
    expect(why(add(thing('wardrobe', { x: 1.8, z: 0.6 })))).toMatch(/sofa is in the way/);
    expect(why(add(thing('wardrobe', { at: { kind: 'deck' }, x: 0.2, z: 11 })))).toMatch(/over the water/);
    expect(why(add(thing('wardrobe', { at: { kind: 'deck' }, x: 3, z: 8 })))).toMatch(/living room is in the way/);
    // The kitchen's own front door opens at x = 6.8 on the deck.
    expect(why(add(thing('wardrobe', { at: { kind: 'deck' }, x: 6.8, z: 9.35 })))).toMatch(/block a doorway/);
  });
  it('follow their own rules on walls, tables and floors', () => {
    expect(why(add(thing('book-mug', { x: 4.5, z: 3 })))).toMatch(/table or a shelf/);
    expect(why(add(thing('picture-abstract', { x: 0, z: 2, y: 1.2, wall: 'w' })))).toMatch(/window there/);
    expect(why(add(thing('picture-abstract', { x: 5, z: 2, y: 1.2, wall: 'e' })))).toMatch(/no wall there/);
    expect(why(add(thing('picture-abstract', { x: 2, z: 2, y: 1.2, wall: 'w' })))).toMatch(/needs a wall/);
    expect(why(add(thing('rug-check', { x: 2.3, z: 2 })))).toMatch(/is in the way/);
  });
  it('carry what stands on them', () => {
    const table = Object.values(home().items).find((i) => i.def === 'coffee-table' && i.at.kind === 'room')!, book = restingOn(home(), table.id)[0];
    const r = st.dispatch('item.move', { house: 'home', item: table.id, at: table.at, x: table.x + 0.2, y: 0, z: table.z + 0.05, rot: Math.PI / 2 });
    expect(why(r)).toBe('ok');
    const now = home().items[book.id]; expect(now.x).toBeCloseTo(book.x + 0.2 - 0, 0); expect(now.rot).toBeCloseTo(book.rot + Math.PI / 2); expect(now.on).toBe(table.id);
    value(st.dispatch('item.store', { house: 'home', item: table.id })); expect(home().items[book.id]).toBeUndefined(); expect(Object.keys(st.state.storage).length).toBe(2);
  });
  it('cost their price once, and come out of storage free', () => {
    const s0 = st.state.shells, i = thing('side-table', { x: 4.6, z: 3.4 });
    expect(why(add(i))).toBe('ok'); expect(st.state.shells).toBe(s0 - items.get('side-table').price);
    value(st.dispatch('item.store', { house: 'home', item: i.id }));
    expect(why(add({ ...i, id: 'again' }, i.id))).toBe('ok'); expect(st.state.shells).toBe(s0 - items.get('side-table').price); expect(st.state.storage).toEqual({});
  });
  it('merge a drag into one undo', () => {
    const i = Object.values(home().items).find((q) => q.def === 'rug-check')!;
    for (let k = 1; k < 5; k++) expect(why(st.dispatch('item.move', { house: 'home', item: i.id, at: i.at, x: i.x + k * 0.1, y: 0, z: i.z, rot: 0 }, { merge: 'd1' }))).toBe('ok');
    st.undo(); expect(home().items[i.id].x).toBe(i.x);
  });
  it('do not walk off with the neighbours’ things', () => {
    lend(); const i = Object.values(oda().items).find((q) => q.at.kind === 'deck')!;
    expect(why(st.dispatch('item.store', { house: 'oda-house', item: i.id }))).toMatch(/belongs here/);
    expect(why(st.dispatch('room.remove', { house: 'oda-house', room: 'oda.bed', keep: true }))).toMatch(/belongs at/);
  });
});

describe('windows and doors', () => {
  const set = (room: string, side: 'n' | 'e' | 's' | 'w', def: string, t: number, id = 'new') => st.dispatch('opening.set', { house: 'home', room, id, opening: { side, def, t, look: look('white') } });
  it('fit the wall or say why not', () => {
    // Start from a bare front wall.
    for (const id of Object.keys(st.state.houses.home.rooms['home.living'].openings)) st.dispatch('opening.set', { house: 'home', room: 'home.living', id, opening: null });
    expect(why(set('home.living', 's', 'win-sash', 3.8))).toBe('ok');
    expect(why(set('home.living', 's', 'win-sash', 3.2, 'b'))).toMatch(/something there/);
    expect(why(set('home.living', 's', 'win-sash', 4.7, 'b'))).toMatch(/does not fit/);
    expect(why(set('home.living', 'e', 'win-small', 2, 'b'))).toMatch(/no wall there/);
    expect(why(set('home.bed', 's', 'win-small', 0.8, 'b'))).toMatch(/other side/);
    expect(why(st.dispatch('opening.set', { house: 'home', room: 'home.living', id: 'new', opening: null }))).toBe('ok');
  });
});

describe('ways up', () => {
  beforeEach(lend);
  const ramp = (legs: Access['legs'], more: Partial<Access> = {}): Access => ({ id: 'r', kind: 'ramp', look: look('oak'), x: 5.8, z: 7, dir: 's', width: 1, legs, rail: true, ...more });
  const report = (a: Access) => { value(st.dispatch('access.set', { house: 'oda-house', access: a })); return houseReport(oda()); };
  it('falls evenly and turns on flat squares', () => {
    const p = accessLegs(oda(), ramp([{ length: 1.4, turn: 0 }, { length: 4, turn: -1 }]));
    expect(p.map((q) => q.kind)).toEqual(['slope', 'landing', 'slope']);
    expect(p[1].a.y).toBeCloseTo(PLINTH * 4 / 5.4); expect(p[1].b.y).toBeCloseTo(p[1].a.y); expect(p[2].b.y).toBe(0);
    const [a, b, c] = p.map(legBox); expect(a.z + a.d / 2).toBeCloseTo(b.z - b.d / 2); expect(c.z).toBeCloseTo(b.z); expect(b.x - c.x).toBeCloseTo(0.5 + 2);
  });
  it('starts with steps, which are no good for wheels', () => expect(houseReport(oda())).toMatchObject({ ok: false, text: expect.stringMatching(/Three steps/) }));
  it('says what is wrong', () => {
    expect(report(ramp([{ length: 2.7, turn: 0 }]))).toMatchObject({ ok: false, text: 'Too steep: 1 in 5. It needs 1 in 10, so make it 2.7 m longer.', slope: 0.2 });
    expect(report(ramp([{ length: 5.4, turn: 0 }])).text).toMatch(/^It runs off the raft/);
    expect(report(ramp([{ length: 1.4, turn: 0 }, { length: 4, turn: -1 }], { width: 0.8 })).text).toMatch(/Too narrow: 0.8 m/);
    value(st.dispatch('access.remove', { house: 'oda-house', id: 'r' }));
    const planter = Object.values(oda().items).find((i) => i.def === 'planter-box')!;
    value(st.dispatch('item.move', { house: 'oda-house', item: planter.id, at: planter.at, x: 3, y: 0, z: 9, rot: 0 }));
    expect(report(ramp([{ length: 1.4, turn: 0 }, { length: 4, turn: -1 }])).text).toMatch(/planter.* is in the way/i);
  });
  it('leaves Oda at least three clearly different good ramps', () => {
    const good: [NonNullable<Access['legs']>, number][] = [
      [[{ length: 1.4, turn: 0 }, { length: 4, turn: -1 }], 1],                           // along the front, to the left
      [[{ length: 2.7, turn: 0 }, { length: 2.7, turn: 1 }], 1],                           // out, then round to the right
      [[{ length: 0.5, turn: 0 }, { length: 3.2, turn: -1 }, { length: 1.7, turn: 1 }], 0.9],  // slim: left, then out towards the front
    ];
    for (const [legs, width] of good) expect(report(ramp(legs, { width }))).toMatchObject({ ok: true });
  });
  it('takes a hoist by the door', () => {
    expect(report({ id: 'h', kind: 'hoist', look: look('white'), x: 7, z: 7, dir: 's', width: 1.1 }).text).toMatch(/1.2 m from the door/);
    expect(report({ id: 'h', kind: 'hoist', look: look('white'), x: 5.9, z: 7, dir: 's', width: 1.1 })).toMatchObject({ ok: true });
    expect(Object.keys(oda().access)).toEqual(['h']);
  });
  it('lets the rooms come down instead, and clears the steps away', () => {
    const out = value(st.dispatch('room.move', { house: 'oda-house', room: 'oda.kitchen', ...at(5, 3) }));
    expect(out.removed).toEqual(['oda.steps']); expect(out.notes.join()).toMatch(/led nowhere/);
    expect(houseReport(oda()).ok).toBe(false);
    value(st.dispatch('room.move', { house: 'oda-house', room: 'oda.bed', ...at(1, 3) }));
    expect(houseReport(oda())).toMatchObject({ ok: true, text: expect.stringMatching(/level with the deck/) });
    st.undo(); st.undo(); expect(oda().access['oda.steps']).toBeTruthy();
    value(st.dispatch('room.raise', { house: 'oda-house', room: 'oda.bed', raised: false }));
    expect(Object.values(oda().rooms).some((r) => r.raised)).toBe(false); expect(houseReport(oda()).ok).toBe(true);
  });
  it('moves with its room', () => {
    value(st.dispatch('room.move', { house: 'oda-house', room: 'oda.kitchen', ...at(5, 2, { raised: true }) }));
    expect(oda().access['oda.steps']).toMatchObject({ x: 5.8, z: 6 });
  });
});

it('survives a thousand random edits with nothing lost or trapped', () => {
  let seed = 7; const rnd = (n: number) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
  edit((s) => { s.houses.home.raft = { w: 14, d: 13, maxRooms: 8 }; s.shells = 1e6; });
  const total = () => Object.keys(home().items).length + Object.keys(st.state.storage).length;
  for (let i = 0; i < 1000; i++) {
    const ids = Object.keys(home().rooms), before = st.state, n = total();
    const spot = at(rnd(14), rnd(12), { rot: rnd(4), level: rnd(3) ? 0 : 1, raised: rnd(5) === 0 });
    const room = ids[rnd(ids.length)];
    const kind = rnd(6), r = kind < 4 ? st.dispatch('room.move', { house: 'home', room, ...spot }) : kind === 4 ? st.dispatch('room.add', { house: 'home', def: rooms.all()[rnd(12)].id, furnished: false, ...spot }) : rnd(4) ? st.dispatch('room.raise', { house: 'home', room, raised: !rnd(2) }) : st.dispatch('room.remove', { house: 'home', room, keep: true });
    if (!r.ok) { expect(st.state).toBe(before); continue; }
    expect(total()).toBe(n); sound(home());
    const l = deriveLayout(home()), up = Object.values(home().rooms).filter((q) => q.level === 1);
    if (up.length) expect(l.stairs.length).toBeGreaterThan(0);
    for (const q of Object.values(home().rooms)) { const b = roomRect(q); expect(b.x + b.w).toBeLessThanOrEqual(14); expect(roomFloorY(q)).toBeGreaterThanOrEqual(0); }
  }
});
