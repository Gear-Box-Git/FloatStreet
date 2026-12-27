import type { Object3D } from 'three';
import { WALL_T } from '@/build/contracts';
import { makeRoom } from '@/build/rooms';
import type { Game } from '@/core/game';
import type { Access, Exterior, House, Look } from '@/core/types';
import { look } from '@/data/palette';
import { wallStyles } from '@/data/defs';
import { deriveLayout } from '@/build/layout';
import { Mesher, tone } from './mesher';
import { buildAccess, buildHoistPlatform, buildRaft } from './raft';
import { buildShell } from './shell';
import { deckShapes, floorShapes, railShapes, skin, wallShapes } from './styles';
import { Face, laid } from './walls';

export type StyleKind = 'roof' | 'porch' | 'siding' | 'deck' | 'railing' | 'hull' | 'wall' | 'floor' | 'access' | 'opening';

/** A small model of one style for the tray pictures: a cottage for roofs and porches, a corner of a room for walls and floors. */
export function styleSample(kind: StyleKind, id: string, colours: Look, game: Game): Object3D {
  const art = game.services.get('art'), m = new Mesher(art, null);
  if (kind === 'opening') return art.toObject(art.drawOpening(id, colours, WALL_T, 0).parts);
  if (kind === 'wall' || kind === 'floor') {
    const wall = wallShapes.get(kind === 'wall' ? id : 'paint'), wc = kind === 'wall' ? colours : look('cream'), floor = floorShapes.get(kind === 'floor' ? id : 'plank'), size = 2;
    laid(m, kind === 'floor' ? skin(floor, colours) : `h:${floor.finish}`, { x: 0, z: 0, w: size, d: size }, 0, kind === 'floor' ? colours : look('oak'), floor.boards);
    for (const side of ['n', 'w'] as const) {
      const f = new Face({ x0: 0, z0: 0, side }, 0, 1, 0), split = wall.wainscot?.height ?? 0, high = 1.7;
      if (wall.wainscot) { f.rect(m, `h:${wall.wainscot.finish}`, 0, size, 0, split, tone(wc.c[1]), tone(wc.c[0])); f.strip(m, 0, size, split - 0.03, split + 0.03, 0.026, tone(wc.c[1])); }
      f.rect(m, skin(wall, wc), 0, size, split, high, tone(wc.c[0]), tone(wc.c[wall.print ? wallStyles.find(id)?.printSlot ?? 1 : 1]));
      f.strip(m, 0, size, 0, 0.11, 0.016, tone('white')); f.strip(m, -0.05, size, high, high + 0.04, 0.02, tone('white'), undefined, -0.08);
      f.shadeUp(m, 0, size, 0.11, 0.5, 0.2); f.shadeSide(m, 0, 1, 0, high, 0.5, 0.2); f.shadeFloor(m, 0, size, 0.004, 0.5, 0.4);
    }
    return m.finish();
  }
  const x: Exterior = {
    roof: 'roof-gable', roofLook: look('ink', 'white', 'brick'), porch: 'porch-none', porchLook: look('ink', 'white'), siding: 'siding-board', sidingLook: look('white', 'white'),
    deck: 'deck-plank', deckLook: look('oak'), hullLook: look('navy', 'white', 'soot'), railing: 'rail-none', railingLook: look('white', 'oak', 'pebble'), flagLook: look('sun', 'red'),
  };
  if (kind === 'hull') x.hullLook = colours; else if (kind !== 'access') { x[kind] = id; x[`${kind}Look`] = colours; }
  const house: House = { id: 'sample', name: '', raft: { w: 3, d: 3, maxRooms: 1 }, rooms: {}, items: {}, access: {}, exterior: x, berth: '', owner: 'guest' };
  if (kind === 'railing') { laid(m, `h:${deckShapes.get('deck-plank').finish}`, { x: 0, z: 0, w: 2.4, d: 0.9 }, 0, x.deckLook, true); railShapes.get(id).draw(m, colours, [0.06, 0, 0.1], [2.34, 0, 0.1]); return m.finish(); }
  if (kind === 'deck' || kind === 'hull') { buildRaft(m, house); return m.finish(); }
  if (kind === 'access') {
    const a: Access = { id: 'a', kind: id as Access['kind'], look: colours, x: 0, z: 0, dir: 's', width: 1.1, rail: true, legs: [{ length: 1.2, turn: 0 }, { length: 2, turn: 1 }] };
    house.access = { a }; buildAccess(m, house);
    if (a.kind === 'hoist') buildHoistPlatform(m, a);
    return m.finish();
  }
  const { room } = makeRoom('study', { x: 0, z: 0 }, false, 'sample.room');
  room.openings = { d: { side: 's', def: 'door-panel', t: 1.5, look: look('orange', 'white', 'sun') }, w: { side: 'e', def: 'win-sash', t: 2, look: look('white', 'ink', 'white') } };
  house.rooms = { [room.id]: room }; house.raft = { w: 3, d: 6, maxRooms: 1 };
  buildShell(m, art, house, deriveLayout(house), 'roof');
  return m.finish();
}
