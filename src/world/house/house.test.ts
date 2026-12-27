import { Box3, Object3D, PerspectiveCamera, Raycaster, Vector3, type Intersection, type Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { newGame } from '@/app/newGame';
import { createArt } from '@/art';
import { makeRoom } from '@/build/rooms';
import { Bus } from '@/core/events';
import type { Game } from '@/core/game';
import { Services } from '@/core/services';
import type { House, PlacedItem } from '@/core/types';
import * as defs from '@/data/defs';
import { look } from '@/data/palette';
import { createHouseView, setHoist, styleSample, type Pick } from './index';
import { deckShapes, floorShapes, porchShapes, railShapes, roofShapes, sidingShapes, wallShapes } from './styles';

const services = new Services();
services.provide('art', createArt());
const game = { services, bus: new Bus() } as unknown as Game;
const home = (): House => newGame().houses.home;
/** Look from the front right, the way the game does. */
const camera = (yaw = 25): PerspectiveCamera => { const c = new PerspectiveCamera(), a = (yaw * Math.PI) / 180; c.position.set(6 + Math.sin(a) * 20, 14, 6 + Math.cos(a) * 20); c.lookAt(6, 0, 6); c.updateMatrixWorld(); return c; };
const settle = (v: ReturnType<typeof createHouseView>, c = camera()) => { v.group.updateMatrixWorld(true); for (let i = 0; i < 60; i++) v.update(1 / 30, c, 0); };
const pick = (v: ReturnType<typeof createHouseView>, at: [number, number, number], c = camera()): Pick | null => {
  v.group.updateMatrixWorld(true);
  const from = c.position.clone(), hits = new Raycaster(from, new Vector3(...at).sub(from).normalize()).intersectObject(v.group, true);
  return hits.length ? (hits[0].object.userData.pickAt as (i: Intersection) => Pick | null)(hits[0]) : null;
};
const meshes = (o: Object3D) => { const out = new Set<string>(); o.traverseVisible((m) => { if ((m as Mesh).isMesh) out.add((m as Mesh).geometry.uuid); }); return out; };
const sofa = (id: string, x: number, z: number, room = 'home.living'): PlacedItem => ({ id, def: 'sofa-three', look: look('mist', 'sun', 'bark'), at: { kind: 'room', id: room }, x, z, y: 0, rot: 0 });

describe('house styles', () => {
  it('has a drawing for every style on sale, and the ids saves already use', () => {
    for (const [registry, table] of [[defs.roofs, roofShapes], [defs.porches, porchShapes], [defs.sidings, sidingShapes], [defs.railings, railShapes], [defs.decks, deckShapes], [defs.wallStyles, wallShapes], [defs.floorStyles, floorShapes]] as const)
      expect(registry.all().map((d) => d.id).sort()).toEqual(table.ids().sort());
    for (const id of ['win-sash', 'win-small', 'door-panel', 'arch']) expect(defs.openings.has(id)).toBe(true);
    const x = home().exterior;
    expect([defs.roofs.has(x.roof), defs.porches.has(x.porch), defs.sidings.has(x.siding), defs.railings.has(x.railing), defs.decks.has(x.deck)]).toEqual([true, true, true, true, true]);
    expect(defs.openings.all().filter((o) => o.kind === 'window')).toHaveLength(8);
  });
  it('can make a sample of each for the trays', () => {
    const full = (o: Object3D) => expect(new Box3().setFromObject(o).isEmpty()).toBe(false);
    for (const d of defs.roofs.all()) full(styleSample('roof', d.id, d.look, game));
    for (const d of defs.wallStyles.all()) full(styleSample('wall', d.id, d.look, game));
    for (const d of defs.openings.all()) full(styleSample('opening', d.id, d.look, game));
    for (const d of defs.accessStyles.all()) full(styleSample('access', d.id, d.look, game));
  });
});

describe('house view', () => {
  it('opens, closes, and only rebuilds what changed', () => {
    const h = home(); h.items = { a: sofa('a', 2.5, 0.6), b: sofa('b', 2, 1.5, 'home.bed') };
    const v = createHouseView(h, game);
    v.setCut('open'); const before = meshes(v.group);
    v.sync(h); expect(meshes(v.group)).toEqual(before);
    v.sync({ ...h, items: { ...h.items, a: { ...h.items.a, x: 3 } } });
    const after = [...meshes(v.group)].filter((id) => !before.has(id)), parts = services.get('art').drawItem('sofa-three', h.items.a.look).parts.length;
    expect(after.length).toBe(parts + 2); // the living room's furniture, its shade, and the plain copy that casts its shadow
    v.setCut('closed'); v.setCut('open');
    expect([...meshes(v.group)].filter((id) => !before.has(id)).sort()).toEqual(after.sort());
    v.dispose(); expect(meshes(v.group).size).toBe(1); // only the empty picker
  });
  it('picks through walls that are down but not walls that are up', () => {
    const h = home(); h.items = { a: sofa('a', 2.5, 2.4) };
    const v = createHouseView(h, game);
    expect(pick(v, [3.5, 0.5, 7.4])?.kind).toBe('exterior');
    v.setCut('open'); settle(v);
    expect(pick(v, [3.5, 0.5, 7.4])).toEqual({ kind: 'item', id: 'a', room: 'home.living' });
    expect(pick(v, [5.4, 0, 8.4])).toEqual({ kind: 'floor', id: 'home.living', room: 'home.living' });
    expect(pick(v, [1.8, 2, 1])).toMatchObject({ kind: 'wall', id: 'home.bed' });
    expect(pick(v, [6.2, 0, 11])?.kind).toBe('deck');
    expect(pick(v, [3.2, 1.5, 1])).toMatchObject({ kind: 'opening', id: 'home.bed.o0', room: 'home.bed' });
    v.setHidden('a', true); expect(pick(v, [3.5, 0.5, 7.4])?.kind).toBe('floor');
    v.setHidden('a', false); expect(pick(v, [3.5, 0.5, 7.4])?.kind).toBe('item');
    // From behind, the back wall is the one in the way.
    settle(v, camera(200)); expect(pick(v, [2.9, 0.6, 1.8], camera(200))?.room).toBe('home.bed');
  });
  it('closes up behind a room on the crane', () => {
    const bare = home(); bare.items = {};
    const v = createHouseView(bare, game); v.setCut('open'); settle(v);
    v.setHidden('home.kitchen', true);
    expect(pick(v, [8, 0, 7])?.kind).toBe('deck');
    v.setHidden('home.kitchen', false); expect(pick(v, [8, 0, 7])?.kind).toBe('floor');
  });
  it('shows the upper floor over a closed ground floor', () => {
    const h = home(), { room } = makeRoom('bedroom', { x: 1, z: 5, level: 1 }, false, 'up'); h.rooms.up = room; h.items = {};
    const v = createHouseView(h, game);
    v.setCut('open', 1); settle(v);
    expect(pick(v, [3, 2.8, 7])).toEqual({ kind: 'floor', id: 'up', room: 'up' });
    v.setCut('open', 0); settle(v); expect(pick(v, [3, 0, 7])).toEqual({ kind: 'floor', id: 'home.living', room: 'home.living' });
  });
  it('lifts the hoist', () => {
    const h = newGame().houses['oda-house']; h.access = { a: { id: 'a', kind: 'hoist', look: look('slate', 'chalk', 'sun'), x: 5.8, z: 7, dir: 's', width: 1.1 } };
    const v = createHouseView(h, game), top = (y: number) => { setHoist(h.id, y); settle(v); const c = camera(0); c.position.set(5.8, 12, 7.8); return pick(v, [5.8, 0, 7.7], c); };
    expect(top(0)).toMatchObject({ kind: 'access', id: 'a' }); expect(top(1)).toMatchObject({ kind: 'access', id: 'a' });
    setHoist(h.id, 0);
  });
  it('keeps drawing when a save names something this version has never heard of', () => {
    const h = home(); h.exterior.roof = 'roof-from-the-future'; h.rooms['home.bed'].wallStyle = 'gold'; h.items.odd = { ...sofa('odd', 1, 1), def: 'hovercraft' };
    const v = createHouseView(h, game); v.setCut('open'); expect(meshes(v.group).size).toBeGreaterThan(5);
  });
});
