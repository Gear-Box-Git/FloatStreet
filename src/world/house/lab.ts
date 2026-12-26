import { Color, Matrix4, Mesh, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, type Scene } from 'three';
import { exterior, newGame } from '@/app/newGame';
import { addLabView } from '@/app/labViews';
import { nightUniform } from '@/art/materials';
import type { ArtService } from '@/art/contracts';
import { DECK_H } from '@/build/contracts';
import { addRoom, makeRoom } from '@/build/rooms';
import { Bus } from '@/core/events';
import type { Game } from '@/core/game';
import { Services } from '@/core/services';
import type { Access, Exterior, FlagId, House, Side } from '@/core/types';
import { look } from '@/data/palette';
import * as defs from '@/data/defs';
import { createHouseView, setHoist, styleSample, type StyleKind } from './index';

const gameWith = (art: ArtService, flag: string | null): Game => {
  const services = new Services();
  services.provide('art', art);
  if (flag) services.provide('sim', { flagOf: () => flag as FlagId } as never);
  return { services, bus: new Bus() } as unknown as Game;
};
/** The lab frames things from `yaw`; walls need the same camera to know which of them are near. */
const cameraAt = (q: URLSearchParams): PerspectiveCamera => {
  const c = new PerspectiveCamera(), a = (Number(q.get('yaw') ?? 30) * Math.PI) / 180;
  c.position.set(Math.sin(a), 0.6, Math.cos(a)); c.lookAt(0, 0, 0); c.updateMatrixWorld();
  return c;
};
const dress = (h: House, q: URLSearchParams): void => {
  const x = h.exterior as unknown as Record<string, unknown>;
  for (const key of ['roof', 'porch', 'siding', 'deck', 'railing']) { const v = q.get(key); if (v) x[key] = v.startsWith(key) || (key === 'railing' && v.startsWith('rail')) ? v : `${key === 'railing' ? 'rail' : key}-${v}`; }
};

/** Add &nofloor for water. ?house=home&cut=open|closed&level=0|1&yaw=25&night=1&access=ramp|hoist&hoist=0.5&flag=heart&roof=hip ... */
addLabView('house', (into, q, { art, scene }) => {
  const state = newGame(), id = q.get('house') ?? 'home', house = id === 'tall' ? tallHouse(q.get('shape') ?? 'l') : state.houses[id];
  dress(house, q);
  const kind = q.get('access');
  if (kind) {
    const was = Object.values(house.access)[0];
    house.access = { a: { id: 'a', kind: kind as Access['kind'], look: kind === 'hoist' ? look('slate', 'chalk', 'sun') : look('oak', 'oak', 'white'), x: was.x, z: was.z, dir: 's', width: 1.2, rail: q.get('rail') !== '0', legs: [{ length: 1.6, turn: 0 }, { length: 4.6, turn: Number(q.get('turn') ?? -1) as 1 }] } };
  }
  const view = createHouseView(house, gameWith(art, q.get('flag'))), cam = cameraAt(q);
  if (q.has('hoist')) setHoist(house.id, Number(q.get('hoist')));
  into.add(view.group); view.setCut((q.get('cut') ?? 'open') as 'open', Number(q.get('level') ?? 0) as 0);
  night(q, scene);
  for (const h of (q.get('hide') ?? '').split(',').filter(Boolean)) view.setHidden(h, true);
  view.group.updateMatrixWorld(true);
  return (dt) => view.update(dt, cam, nightUniform.value);
});
/** A stand-in harbour: flat teal water, and dusk if asked for. */
function night(q: URLSearchParams, scene: Scene): void {
  const water = new Mesh(new PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: '#1f7f9c', roughness: 0.35 }));
  water.position.y = -DECK_H; water.receiveShadow = true; scene.add(water); scene.background = new Color('#c9dfe6');
  nightUniform.value = Number(q.get('night') ?? 0);
  if (nightUniform.value) { scene.background = new Color('#4a3a5c'); scene.environmentIntensity = 0.16; for (const c of scene.children) if ('isLight' in c) (c as unknown as { intensity: number }).intensity *= 0.12; }
}

/** Two storeys over an awkward outline, for roofs. */
function tallHouse(shape: string): House {
  const h: House = { id: 'tall', name: 'Tall', raft: { w: 12, d: 12, maxRooms: 9 }, rooms: {}, items: {}, access: {}, exterior: exterior({ roofLook: look('navy', 'white', 'brick'), sidingLook: look('sage', 'white') }), berth: 'b', owner: 'player' };
  const put = (def: string, x: number, z: number, level: 0 | 1 = 0) => addRoom(h, makeRoom(def, { x, z, level }, true, `t.${def}${x}${z}${level}`));
  put('living', 1, 1); put('kitchen', 1, 5); put('bedroom', 6, 5);
  if (shape === 'l') { put('bedroom', 1, 5, 1); }
  if (shape === 'u') { put('bedroom', 1, 1, 1); put('study', 1, 5, 1); put('bathroom', 6, 5, 1); }
  if (shape === 't') { delete h.rooms['t.bedroom650']; put('study', 6, 2); put('bathroom', 5, 1, 1); put('bedroom', 1, 1, 1); }
  return h;
}

/** ?styles=wall|floor|roof|porch|siding|railing|deck|access|opening: every style of a kind in a row, as the trays show them. */
addLabView('styles', (into, q, { art }) => {
  const kind = q.get('styles') as StyleKind, table = { wall: defs.wallStyles, floor: defs.floorStyles, roof: defs.roofs, porch: defs.porches, siding: defs.sidings, railing: defs.railings, deck: defs.decks, access: defs.accessStyles, opening: defs.openings, hull: defs.decks }[kind];
  const gap = Number(q.get('gap') ?? 3), across = Number(q.get('across') ?? 4), game = gameWith(art, null);
  table.all().forEach((d, i) => { const o = styleSample(kind, d.id, d.look, game); o.position.set((i % across) * gap, 0, Math.floor(i / across) * gap * 1.3); into.add(o); });
});

/* ---------- Five ways ---------- */
/** One little two-storey house, 4 m wide, made directly so every window can be chosen. */
function littleHouse(id: string, x: Partial<Exterior>, o: { door: string; up: string; side: string; down: string; shutter?: string; flip?: boolean }): House {
  const h: House = { id, name: id, raft: { w: 6, d: 7, maxRooms: 4 }, rooms: {}, items: {}, access: {}, exterior: exterior({ railing: 'rail-none', ...x }), berth: id, owner: 'neighbour' };
  for (const level of [0, 1] as const) {
    const { room } = makeRoom('bedroom', { x: 1, z: 1, level }, false, `${id}.${level}`), at = (side: Side, def: string, t: number, c?: string) => ({ side, def, t, look: def.startsWith('door') ? look(c!, 'white', 'sun') : look('white', 'ink', o.shutter ?? 'white') });
    room.openings = level ? { [`${id}a`]: at('s', o.up, 1), [`${id}b`]: at('s', o.up, 3) } : { [`${id}d`]: at('s', 'door-panel', 1.05, o.door), [`${id}w`]: at('s', o.down, 2.85) };
    for (const [i, side] of (['e', 'w'] as const).entries()) for (const t of [1, 3]) room.openings[`${id}s${level}${i}${t}`] = at(side, o.side, t);
    h.rooms[room.id] = room;
  }
  const item = (def: string, px: number, pz: number) => { h.items[`${id}.${def}${px}`] = { id: `${id}.${def}${px}`, def, look: look('pebble', 'fern', 'sun'), at: { kind: 'deck' }, x: px, z: pz, y: 0, rot: 0 }; };
  item('planter-box', 3.9, 5.4);
  return h;
}
addLabView('ways', (into, q, { art, scene }) => {
  const roof = (r: string, a: string, c = 'brick') => ({ roof: r, roofLook: look(a, 'white', c), porchLook: look(a, 'white', 'white') });
  const list = [
    littleHouse('w1', { ...roof('roof-terrace', 'oak', 'oak'), porch: 'porch-none', sidingLook: look('white', 'white') }, { door: 'orange', up: 'win-tall', side: 'win-sash', down: 'win-sash' }),
    littleHouse('w2', { ...roof('roof-gable', 'navy'), sidingLook: look('sage', 'white') }, { door: 'harbour', up: 'win-shutter', side: 'win-shutter', down: 'win-sash', shutter: 'harbour' }),
    littleHouse('w3', { ...roof('roof-hip', 'bark'), sidingLook: look('navy', 'white') }, { door: 'sun', up: 'win-sash', side: 'win-sash', down: 'win-sash' }),
    littleHouse('w4', { ...roof('roof-gable', 'navy'), porch: 'porch-none', sidingLook: look('salmon', 'white') }, { door: 'tide', up: 'win-round', side: 'win-sash', down: 'win-sash' }),
    littleHouse('w5', { ...roof('roof-curve', 'bark'), sidingLook: look('marigold', 'white') }, { door: 'wine', up: 'win-sash', side: 'win-sash', down: 'win-sash' }),
  ].filter((_, i) => !q.get('ways') || q.get('ways')!.includes(String(i + 1)));
  const game = gameWith(art, q.get('flag')), cam = cameraAt(q);
  night(q, scene);
  const views = list.map((h, i) => { const v = createHouseView(h, game); v.group.applyMatrix4(new Matrix4().makeTranslation(i * 7.2, 0, 0)); into.add(v.group); return v; });
  return (dt) => views.forEach((v) => v.update(dt, cam, nightUniform.value));
});
