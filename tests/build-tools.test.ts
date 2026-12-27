import './support/stubItems';
import { beforeEach, describe, expect, it } from 'vitest';
import { createGame } from '@/app/createGame';
import { newGame } from '@/app/newGame';
import { createArt } from '@/art';
import { itemDrawers } from '@/art/contracts';
import { buildSystem } from '@/build';
import type { BuildService } from '@/build/contracts';
import type { System } from '@/core/game';
import type { House } from '@/core/types';
import { items } from '@/data/defs';
import { fakeWorld } from './support/fakeWorld';

for (const d of items.all()) if (!itemDrawers.has(d.id)) itemDrawers.add({ id: d.id, draw: (k) => void k.box([0.3, 0.3, 0.3], [0, 0.15, 0], { surface: 'paint', colour: 0 }) });

let game: Awaited<ReturnType<typeof createGame>>, b: BuildService, fake: ReturnType<typeof fakeWorld>, toasts: string[], heard: string[];
const home = () => game.store.state.houses.home as House, oda = () => game.store.state.houses['oda-house'] as House;
const wait = (s: number) => { for (let t = 0; t < s; t += 1 / 30) game.tick(1 / 30); };
async function start(screen = true) {
  fake = fakeWorld();
  const stage: System = { id: 'stage', init(g) { if (screen) { g.services.provide('world', fake.world); g.services.provide('art', createArt()); } } };
  const s = newGame(); s.houses.home.raft = { w: 15, d: 13, maxRooms: 9 }; s.shells = 9000; s.facts['lend.oda-house'] = true;
  game = await createGame(s, [stage, buildSystem]); b = game.services.get('build'); toasts = []; heard = [];
  game.bus.on('toast', (t) => toasts.push(t.text)); game.bus.on('crane.lift', () => heard.push('lift')); game.bus.on('crane.drop', () => heard.push('drop')); game.bus.on('crane.away', () => heard.push('away'));
  game.setMode('build', { house: 'home' });
}
beforeEach(() => start());
/** Nothing left behind in the scene, nothing left hidden. */
const clean = () => { expect([...fake.hidden]).toEqual([]); for (const [, g] of fake.groups) expect(g.children.length).toBe(0); };
const floorOf = (room: string) => ({ kind: 'floor' as const, house: 'home', id: room, room });

describe('the crane', () => {
  it('lifts the selected room when it is dragged, and sets it down with one undo', () => {
    fake.finger.tap(floorOf('home.kitchen')); expect(b.selection()).toEqual({ kind: 'room', house: 'home', id: 'home.kitchen' });
    expect(fake.finger.down([8, 7], floorOf('home.kitchen'))).toBe(true); fake.finger.move([8.1, 7]);
    expect(heard).toEqual(['lift']); expect(fake.hidden.has('home.kitchen')).toBe(true);
    fake.finger.move([10.2, 7.1]); wait(0.5);
    expect(b.dragLabel()).toMatchObject({ title: 'Kitchen block', text: 'Let go to drop it in', ok: true });
    fake.finger.up(); expect(home().rooms['home.kitchen']).toMatchObject({ x: 8, z: 5 }); expect(heard).toEqual(['lift']);
    wait(2); expect(heard).toEqual(['lift', 'drop']); clean();
    game.store.undo(); expect(home().rooms['home.kitchen'].x).toBe(6); expect(game.store.canUndo).toBe(false);
  });
  it('lifts any room that is held', () => {
    expect(fake.finger.hold([2, 2], floorOf('home.bed'))).toBe(true); expect(heard).toEqual(['lift']);
    fake.finger.up(); wait(2); expect(home().rooms['home.bed']).toMatchObject({ x: 1, z: 1 }); clean();
  });
  it('puts a room back when it cannot stay', () => {
    fake.finger.hold([3, 7], floorOf('home.living')); fake.finger.move([1, 13]); wait(0.2);
    expect(b.dragLabel()!.ok).toBe(false); fake.finger.up(); wait(2);
    expect(toasts.length).toBe(1); expect(home().rooms['home.living']).toMatchObject({ x: 1, z: 5 }); clean();
  });
  it('leaves the camera alone unless something is selected', () => expect(fake.finger.down([8, 7], floorOf('home.kitchen'))).toBe(false));
  it('turns a room in the air', () => {
    fake.finger.hold([12, 7], floorOf('home.bath')); fake.finger.move([13, 9]); b.rotate(); wait(0.3); fake.finger.cancel(); wait(2);
    expect(home().rooms['home.bath']).toMatchObject({ x: 5, z: 1, rot: 0 }); clean();
  });
  it('finds a place for a tile that is tapped', () => {
    expect(b.placeForMe({ kind: 'room', def: 'study', furnished: true })).toBe(true); wait(2.5);
    const id = (b.selection() as { id: string }).id; expect(home().rooms[id].def).toBe('study'); expect(b.selectionBox()!.w).toBeGreaterThan(20); clean();
    expect(b.placeForMe({ kind: 'item', def: 'armchair' })).toBe(true); wait(0.5); expect(home().items[(b.selection() as { id: string }).id].def).toBe('armchair'); clean();
    expect(b.placeForMe({ kind: 'opening', def: 'win-small' })).toBe(true); expect(b.selection()!.kind).toBe('opening');
  });
  it('makes a doorway by shifting a shelf, never the kitchen sink', () => {
    game.store.dispatch('sim.write', { apply: (s) => { s.houses.home.raft = { w: 13, d: 12, maxRooms: 9 }; } });
    const sink = Object.values(home().items).find((i) => i.def === 'counter-sink')!;
    b.placeForMe({ kind: 'room', def: 'studio', furnished: true }); expect(home().items[sink.id]).toEqual(sink); expect(toasts.join()).not.toMatch(/sink/);
  });
  it('sets a raised room on the deck when it is put down on its own', () => {
    game.setMode('build', { house: 'oda-house', task: 'move' });
    const on = { kind: 'floor' as const, house: 'oda-house', id: 'oda.bed', room: 'oda.bed' };
    fake.finger.hold([3, 5, 0.54], on); fake.finger.move([2, 5, 0.54]); expect(b.dragLabel()).toMatchObject({ text: 'Let go to set it on the deck', ok: true });
    fake.finger.up(); wait(2); expect(oda().rooms['oda.bed']).toMatchObject({ x: 0, z: 3, raised: false }); game.store.undo();
  });
  it('lowers joined rooms together with one button', () => {
    game.setMode('build', { house: 'oda-house', task: 'move' }); b.select({ kind: 'room', house: 'oda-house', id: 'oda.bed' }); expect(b.raised!()).toBe(true);
    b.setRaised!(false); expect(b.raised!()).toBe(false); expect(oda().rooms['oda.kitchen'].raised).toBe(false); expect(oda().access).toEqual({}); expect(toasts.join()).toMatch(/steps led nowhere/);
    expect(b.accessReport('oda-house').ok).toBe(true); game.store.undo(); expect(b.raised!()).toBe(true);
  });
  it('carries people with their room, and back again on undo', () => {
    game.actors.set('mara', { id: 'mara', house: 'home', x: 8, y: 0, z: 6, heading: 0, anim: 'idle', using: null, doing: '', speed: 0, held: null });
    b.select({ kind: 'room', house: 'home', id: 'home.kitchen' });
    fake.finger.down([8, 7], floorOf('home.kitchen')); fake.finger.move([8, 7]); fake.finger.move([10, 7]); fake.finger.up();
    expect(game.actors.get('mara')!.x).toBeCloseTo(10); game.store.undo(); expect(game.actors.get('mara')!.x).toBeCloseTo(8);
  });
});

describe('furniture', () => {
  const at = (def: string) => Object.values(home().items).find((i) => i.def === def)!;
  const on = (id: string) => ({ kind: 'item' as const, house: 'home', id });
  beforeEach(() => game.setMode('decorate', { house: 'home' }));
  it('drags the selected piece with what stands on it', () => {
    const table = at('coffee-table'), book = at('book-mug'); fake.finger.tap(on(table.id));
    expect(fake.finger.down([1 + table.x, 5 + table.z], on(table.id))).toBe(true); fake.finger.move([1 + table.x, 5 + table.z]); fake.finger.move([1 + table.x + 1.5, 5 + table.z + 0.4]); wait(0.3);
    expect(b.dragLabel()).toMatchObject({ ok: true }); fake.finger.up(); wait(0.6);
    const now = home().items[table.id]; expect(now.x).toBeCloseTo(table.x + 1.5, 0); expect(home().items[book.id].x - now.x).toBeCloseTo(book.x - table.x); clean();
    game.store.undo(); expect(home().items[table.id]).toEqual(table);
  });
  it('goes freely with a second finger, and by steps with one', () => {
    const rug = Object.values(home().items).find((i) => i.def === 'rug-check')!; b.select({ kind: 'item', house: 'home', id: rug.id });
    fake.finger.down([rug.x, rug.z], on(rug.id)); fake.finger.move([rug.x, rug.z]); fake.finger.move([rug.x + 0.537, rug.z], 2); fake.finger.up();
    expect(home().items[rug.id].x).toBeCloseTo(rug.x + 0.537, 2);
    fake.finger.down([rug.x + 0.537, rug.z], on(rug.id)); fake.finger.move([rug.x + 0.537, rug.z]); fake.finger.move([rug.x + 1.0, rug.z]); fake.finger.up();
    expect((home().items[rug.id].x * 10) % 1).toBeCloseTo(0, 5);
  });
  it('turns by 45 degrees, or 15 when snapping is off', () => {
    const stool = at('plant-spiky'); b.select({ kind: 'item', house: 'home', id: stool.id });
    b.rotate(); expect(home().items[stool.id].rot).toBeCloseTo(Math.PI / 4);
    game.store.dispatch('sim.write', { apply: (s) => { s.settings.snap = false; } }); b.rotate(); expect(home().items[stool.id].rot).toBeCloseTo(Math.PI / 3);
  });
  it('makes another and packs away', () => {
    const chair = at('armchair'), n = Object.keys(home().items).length; b.select({ kind: 'item', house: 'home', id: chair.id });
    b.duplicate(); wait(0.5); expect(Object.keys(home().items).length).toBe(n + 1); b.store(); expect(Object.keys(home().items).length).toBe(n); expect(b.selection()).toBeNull(); clean();
  });
  it('tells you what a tap means in each mode', () => {
    fake.finger.tap(floorOf('home.bath')); expect(b.selection()).toMatchObject({ kind: 'floor', id: 'home.bath' });
    fake.finger.tap({ kind: 'wall', house: 'home', id: 'home.bath', room: 'home.bath' }); expect(b.selection()!.kind).toBe('wall');
    fake.finger.tap({ kind: 'exterior', house: 'home', id: 'hullLook' }); expect(b.selection()).toMatchObject({ kind: 'exterior', part: 'hullLook' });
    fake.finger.tap({ kind: 'water' }); expect(b.selection()).toBeNull();
    game.setMode('live'); expect(fake.finger.tap(floorOf('home.bath'))).toBe(false);
  });
});

describe('Oda’s way up', () => {
  it('begins too steep, and handles make it right', () => {
    b.designAccess('oda-house', 'ramp');
    expect(game.mode).toMatchObject({ id: 'build', args: { house: 'oda-house', task: 'ramp' } });
    expect(b.accessReport('oda-house')).toMatchObject({ ok: false, text: 'Too steep: 1 in 5. It needs 1 in 10, so make it 2.7 m longer.' }); expect(oda().access['oda.steps']).toBeUndefined();
    wait(0.1);
    const pull = (from: [number, number, number], ...to: [number, number, number][]) => { expect(fake.finger.down(from, { kind: 'deck', house: 'oda-house' })).toBe(true); to.forEach((t) => { fake.finger.move(t); game.tick(1 / 30); }); fake.finger.up(); };
    pull([5.8, 9.7, 0.12], [5.8, 9, 0.12], [4.9, 8.9, 0.12], [3, 8.9, 0.12], [1.3, 8.9, 0.12]);
    const ramp = Object.values(oda().access)[0]; expect(ramp.legs!.length).toBe(2); expect(b.accessReport('oda-house').ok).toBe(true);
    game.store.undo(); expect(Object.values(oda().access)[0].legs!.length).toBe(1);
  });
  it('can be done with buttons alone', () => {
    b.designAccess('oda-house', 'ramp'); for (const a of ['shorter', 'shorter', 'add-leg', 'longer', 'longer', 'longer', 'longer', 'longer', 'rail'] as const) b.ramp(a);
    expect(b.accessReport('oda-house')).toMatchObject({ ok: true }); expect(Object.values(oda().access)[0].rail).toBe(true);
    b.ramp('narrower'); b.ramp('narrower'); expect(b.accessReport('oda-house').text).toMatch(/Too narrow/);
  });
  it('turns a corner by itself when “Longer” runs out of deck', () => {
    b.designAccess('oda-house', 'ramp'); let taps = 0;
    for (; taps < 12 && !b.accessReport('oda-house').ok; taps++) b.ramp('longer');
    expect(b.accessReport('oda-house').ok).toBe(true); expect(taps).toBeLessThan(8); expect(Object.values(oda().access)[0].legs!.length).toBe(2);
    for (let i = 0; i < 14; i++) b.ramp('shorter');
    expect(Object.values(oda().access)[0].legs).toEqual([{ length: 0.5, turn: 0 }]);
  });
  it('folds a ramp that was dragged into the sea back onto the raft', () => {
    b.designAccess('oda-house', 'ramp'); const a = Object.values(oda().access)[0];
    game.store.dispatch('access.set', { house: 'oda-house', access: { ...a, legs: [{ length: 8, turn: 0 }] } }); expect(b.accessReport('oda-house').text).toMatch(/runs off the raft/);
    b.ramp('longer'); expect(b.accessReport('oda-house')).toMatchObject({ ok: true });
  });
  it('slides the hoist to the door', () => {
    b.designAccess('oda-house', 'hoist'); wait(0.1); const h = Object.values(oda().access)[0]; expect(b.accessReport('oda-house').text).toMatch(/Slide it across/);
    expect(fake.finger.down([h.x, 7.65, 0.95], { kind: 'access', house: 'oda-house', id: h.id })).toBe(true); fake.finger.move([6.5, 7.65, 0.95]); fake.finger.move([5.9, 7.65, 0.95]); fake.finger.up();
    expect(oda().access[h.id].x).toBeCloseTo(5.8); expect(b.accessReport('oda-house').ok).toBe(true);
  });
});

it('works with no screen at all', async () => {
  await start(false); expect(b.placeForMe({ kind: 'room', def: 'study', furnished: true })).toBe(true); expect(heard).toEqual(['lift', 'drop']);
  b.designAccess('oda-house', 'ramp'); expect(b.accessReport('oda-house').ok).toBe(false); expect(b.selectionBox()).toBeNull(); game.tick(0.1);
});
