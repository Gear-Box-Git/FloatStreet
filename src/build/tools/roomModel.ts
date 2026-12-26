import { Group, type Object3D } from 'three';
import type { ArtService, Surface } from '@/art/contracts';
import type { PlacedItem, Room, Side } from '@/core/types';
import { items as itemDefs, openings as openingDefs, rooms as roomDefs } from '@/data/defs';
import { look } from '@/data/palette';
import { WALL_H, WALL_T } from '../contracts';

const KERB = 0.3, LIP = 0.2, WHITE = 'white';
const surfaceFor = (style: string, floor: boolean): Surface => (/brick/.test(style) ? 'brick' : /tile|check|stone/.test(style) ? 'tile' : /plank|board|parquet|panel/.test(style) || floor ? 'plank' : 'paint');
type Pt = [number, number];
/** Turn that carries an xy drawing (+z outwards) on to each of the room's own walls. */
const OUTWARD: Record<Side, number> = { s: 0, e: Math.PI / 2, n: Math.PI, w: -Math.PI / 2 };

/**
 * One whole room with everything in it, free of its house, for hanging on the crane. Its origin is the
 * middle of its floor. Walls in `low` drop to a kerb, the way the open house shows them.
 */
export function roomModel(art: ArtService, room: Room, things: PlacedItem[], low: Set<Side>): { group: Group; dispose(): void } {
  const def = roomDefs.get(room.def), { w, d } = def, kit = art.kit(look(WHITE)), group = new Group(), inner = new Group();
  const wallSurface = surfaceFor(room.wallStyle, false), floorSurface = surfaceFor(room.floorStyle, true);
  kit.box([w - 0.02, 0.05, d - 0.02], [w / 2, -0.025, d / 2], { surface: floorSurface, colour: room.floor.c[0], round: 0 });
  kit.box([w + WALL_T, LIP, d + WALL_T], [w / 2, -0.05 - LIP / 2, d / 2], { surface: 'paint', colour: WHITE, round: 0.03 });
  group.add(inner);
  for (const side of ['n', 'e', 's', 'w'] as Side[]) {
    const flat = side === 'n' || side === 's', len = flat ? w : d, sunk = low.has(side), h = sunk ? KERB : WALL_H;
    const mine = Object.values(room.openings).filter((o) => o.side === side && openingDefs.has(o.def));
    // Drawn seen from outside, so +x along the drawing runs backwards on the north and east walls.
    const along = (t: number) => (side === 'n' || side === 'e' ? len / 2 - t : t - len / 2);
    const reach = len / 2 + WALL_T / 2, at: [number, number, number] = side === 'n' ? [w / 2, 0, 0] : side === 's' ? [w / 2, 0, d] : side === 'w' ? [0, 0, d / 2] : [w, 0, d / 2];
    const rot: [number, number, number] = [0, OUTWARD[side], 0], out: Pt = side === 'n' ? [0, -1] : side === 's' ? [0, 1] : side === 'w' ? [-1, 0] : [1, 0];
    const place = (depth: number): [number, number, number] => [at[0] + out[0] * depth, 0, at[2] + out[1] * depth];
    let stretches: Pt[] = [[-reach, reach]];
    const holes: Pt[][] = [];
    for (const o of mine) {
      const q = openingDefs.get(o.def), c = along(o.t), a = c - q.w / 2, b = c + q.w / 2;
      if (q.sill < h && (sunk || q.sill === 0)) stretches = stretches.flatMap(([p, r]): Pt[] => (q.sill > 0 ? [[p, r]] : b <= p || a >= r ? [[p, r]] : [[p, a], [b, r]]));
      else holes.push([[a, q.sill], [a, q.sill + q.h], [b, q.sill + q.h], [b, q.sill]]);
      if (!sunk && q.sill === 0) kit.box([q.w, h - q.h, WALL_T], [...lift(place(0), c, q.h + (h - q.h) / 2, side)], { surface: 'paint', colour: WHITE, rot, round: 0 });
      if (sunk) continue;
      const frame = art.toObject(art.drawOpening(o.def, o.look, WALL_T, 0).parts);
      frame.position.set(...lift(place(0), c, q.sill, side)); frame.rotation.y = OUTWARD[side];
      inner.add(frame);
    }
    for (const [a, b] of stretches) {
      if (b - a < 0.02) continue;
      const outline: Pt[] = [[a, 0], [b, 0], [b, h], [a, h]], cut = holes.filter((q) => q[0][0] > a && q[2][0] < b);
      kit.extrude(outline, WALL_T, place(0), { surface: 'paint', colour: WHITE, rot, holes: cut });
      if (!sunk) kit.extrude([[a + (a === -reach ? WALL_T : 0), 0], [b - (b === reach ? WALL_T : 0), 0], [b - (b === reach ? WALL_T : 0), h - 0.05], [a + (a === -reach ? WALL_T : 0), h - 0.05]], 0.012, place(-WALL_T / 2 - 0.005), { surface: wallSurface, colour: room.wall.c[0], rot, holes: cut });
      if (!sunk) kit.box([b - a - WALL_T, 0.12, 0.02], lift(place(-WALL_T / 2 - 0.018), (a + b) / 2, 0.06, side), { surface: 'paint', colour: WHITE, rot, round: 0.004 });
    }
  }
  const parts = kit.finish().parts;
  inner.add(art.toObject(parts));
  for (const it of things) {
    if (!itemDefs.has(it.def) || (it.wall && low.has(it.wall))) continue;
    const o = art.itemObject(it.def, it.look);
    o.position.set(it.x, it.y, it.z); o.rotation.y = it.rot;
    inner.add(o);
  }
  inner.position.set(-w / 2, 0, -d / 2);
  return { group, dispose: () => parts.forEach((p) => p.geometry.dispose()) };
}
/** Slide a point along the drawing's own x axis and up. */
function lift(p: [number, number, number], along: number, y: number, side: Side): [number, number, number] {
  const a = OUTWARD[side];
  return [p[0] + Math.cos(a) * along, y, p[2] - Math.sin(a) * along];
}
export const quiet = (o: Object3D): Object3D => { o.traverse((m) => { m.raycast = () => {}; }); return o; };
