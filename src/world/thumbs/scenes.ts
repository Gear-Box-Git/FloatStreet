import { BoxGeometry, Group, Matrix4, Shape, ShapeGeometry, Path, Vector2, type Object3D } from 'three';
import type { ArtService, Drawn, Kit, Surface } from '@/art/contracts';
import { STOREY, WALL_H, WALL_T, type WallOpening } from '@/build/contracts';
import { makeRoom } from '@/build/rooms';
import type { Look, PlacedItem, Room, Side } from '@/core/types';
import { floorStyles, items, openings, rooms, wallStyles } from '@/data/defs';
import { EMBLEMS } from '@/data/emblems';
import { pennant } from '@/world/house/pennant';

/** Little sets for pictures: a furnished room with two walls, and stand-ins for parts of a house. */
type FullKit = Kit & { finish(): { parts: Drawn[] } };
const SURFACES: readonly string[] = ['paint', 'wood', 'brick', 'tile', 'plank', 'siding', 'shingle', 'fabric', 'paper'] satisfies Surface[];
/** Style ids are mostly surface names, sometimes with a prefix ("wall-brick"). Anything else is painted. */
export const surfaceOf = (style: string): Surface => (SURFACES.find((s) => style === s || style.split('-').includes(s)) ?? (/board|clap/.test(style) ? 'siding' : 'paint')) as Surface;

/** A wall as a sheet with holes, in its own plane: x along the wall, y up. */
function sheet(length: number, height: number, holes: WallOpening[]): ShapeGeometry {
  const s = new Shape([new Vector2(0, 0), new Vector2(length, 0), new Vector2(length, height), new Vector2(0, height)]);
  for (const o of holes) { const a = o.t - o.w / 2, b = o.t + o.w / 2, y = Math.max(0.001, o.sill); s.holes.push(new Path([new Vector2(a, y), new Vector2(a, y + o.h), new Vector2(b, y + o.h), new Vector2(b, y)])); }
  return new ShapeGeometry(s);
}
/** Where a room's own side runs, as a transform from sheet space. The sheet's front faces into the room. */
const sideMatrix = (side: Side, w: number, d: number, inset: number): Matrix4 => {
  if (side === 'n') return new Matrix4().makeTranslation(0, 0, inset);
  if (side === 'w') return new Matrix4().makeRotationY(Math.PI / 2).setPosition(inset, 0, d);
  if (side === 's') return new Matrix4().makeRotationY(Math.PI).setPosition(w, 0, d - inset);
  return new Matrix4().makeRotationY(-Math.PI / 2).setPosition(w - inset, 0, 0);
};

/** Room with full walls at the back and left and a white kerb at the front and right, like a slice of doll's house. */
export function roomSet(art: ArtService, def: string, given?: { room: Room; items: PlacedItem[] }, hide: Side[] = []): Object3D {
  const d = rooms.get(def), g = new Group(), { room, items: placed } = given ?? makeRoom(def, { x: 0, z: 0 }, true, 'thumb');
  const floor = art.kit(room.floor) as FullKit, shell = art.kit(room.wall) as FullKit, T = WALL_T / 2;
  floor.geometry(new BoxGeometry(d.w, 0.02, d.d), { surface: surfaceOf(room.floorStyle), colour: 0, print: true, matrix: new Matrix4().makeTranslation(d.w / 2, -0.01, d.d / 2) });
  const boards = floor.finish().parts; boards.forEach(metreFloor); g.add(art.toObject(boards));
  const white = { surface: 'paint', colour: 'white', round: 0.012 } as const;
  shell.box([d.w + 0.2, 0.13, d.d + 0.2], [d.w / 2, -0.09, d.d / 2], white).box([d.w + 0.12, 0.12, d.d + 0.12], [d.w / 2, -0.2, d.d / 2], { ...white, shade: -0.06 });
  for (const side of ['n', 'w', 'e', 's'] as Side[]) {
    if (hide.includes(side)) continue;
    const along = side === 'n' || side === 's' ? d.w : d.d, tall = side === 'n' || side === 'w', at = sideMatrix(side, d.w, d.d, T);
    if (!tall) { shell.box([along + 0.12, 0.2, WALL_T], [along / 2, 0.1, -T], { ...white, matrix: at }); shell.box([along + 0.16, 0.03, WALL_T + 0.04], [along / 2, 0.21, -T], { ...white, matrix: at }); continue; }
    // t runs along +x or +z; from inside, the west sheet runs the other way.
    const holes = Object.entries(room.openings).filter(([, o]) => o.side === side).map(([id, o]): WallOpening => { const q = openings.get(o.def); return { id, kind: q.kind, def: o.def, look: o.look, t: side === 'w' ? along - o.t : o.t, w: q.w, h: q.h, sill: q.sill, auto: false, room: room.id }; });
    shell.geometry(sheet(along, WALL_H, holes), { surface: surfaceOf(room.wallStyle), colour: 0, print: true, matrix: at });
    shell.geometry(sheet(along, WALL_H, holes), { ...white, matrix: at.clone().multiply(new Matrix4().makeRotationY(Math.PI).setPosition(along, 0, -WALL_T)) });
    shell.box([along + 0.14, 0.05, WALL_T + 0.05], [along / 2, WALL_H + 0.02, -T], { ...white, matrix: at }).box([along, 0.11, 0.02], [along / 2, 0.055, 0.01], { ...white, matrix: at });
    for (const s of side === 'n' ? [1] : [0]) shell.box([0.01, WALL_H, WALL_T], [s * along, WALL_H / 2, -T], { ...white, round: 0, matrix: at });
    for (const o of holes) { const m = art.toObject(art.drawOpening(o.def, o.look, WALL_T, 0).parts); m.applyMatrix4(at.clone().multiply(new Matrix4().makeRotationY(Math.PI).setPosition(o.t, o.sill, -T))); g.add(m); }
  }
  g.add(art.toObject(shell.finish().parts));
  for (const it of placed) {
    if (it.wall && hide.includes(it.wall)) continue;
    const o = art.itemObject(it.def, it.look), out = it.wall ? T : 0;
    o.position.set(it.x + Math.sin(it.rot) * out, it.y, it.z + Math.cos(it.rot) * out); o.rotation.y = it.rot; g.add(o);
  }
  return g;
}
/** Floor boards run left to right whatever the room's shape. */
function metreFloor(p: Drawn): void { const a = p.geometry.attributes, uv = a.uv; for (let i = 0; i < uv.count; i++) if (Math.abs(a.normal.getY(i)) > 0.5) uv.setXY(i, a.position.getX(i), a.position.getZ(i)); }

/** Everything on show for one item, stood in a way that makes sense for a picture. */
export function itemSet(art: ArtService, def: string, l: Look): Object3D {
  const g = new Group(), o = art.itemObject(def, l);
  // A hanging lamp is mostly cord, so picture only the part worth seeing.
  if (items.get(def).mount === 'ceiling') { o.scale.setScalar(1); o.position.y = -1.2; o.userData.top = 0.95; }
  g.add(o); return g;
}

/** Simple stand-ins for house parts, used until the owner of a style registers its own picture. */
export function styleSet(art: ArtService, kind: string, def: string, l: Look): Object3D {
  const k = art.kit(l, { printSlot: (kind === 'wall' ? wallStyles : floorStyles).find(def)?.printSlot ?? 1 }) as FullKit, white = { surface: 'paint', colour: 'white' } as const;
  if (/wall|floor|deck|siding/.test(kind)) {
    const s = kind === 'siding' ? 'siding' : kind === 'deck' ? 'plank' : surfaceOf(def), flat = /floor|deck/.test(kind);
    k.box(flat ? [1.7, 0.1, 1.7] : [1.6, 1.6, 0.12], [0, flat ? 0 : 0.8, 0], { surface: s, colour: 0, print: true, round: 0.004 });
    if (!flat) k.box([1.66, 0.05, 0.17], [0, 1.62, 0], white).box([1.62, 0.1, 0.15], [0, 0.05, 0], white);
  } else if (/rail/.test(kind)) {
    for (const x of [-0.8, 0, 0.8]) k.box([0.05, 0.95, 0.05], [x, 0.475, 0], { surface: 'paint', colour: 0 });
    k.box([1.75, 0.045, 0.08], [0, 0.97, 0], { surface: 'wood', colour: 1 });
    for (const y of [0.25, 0.48, 0.71]) k.cylinder(0.008, 0.008, 1.6, [0, y, 0], { surface: 'metal', colour: 2, rot: [0, 0, Math.PI / 2] });
  } else if (kind === 'hull') {
    k.box([2.4, 0.5, 1.8], [0, 0.25, 0], { surface: 'paint', colour: 0, round: 0.05 }).box([2.5, 0.1, 1.9], [0, 0.55, 0], { surface: 'paint', colour: 1, round: 0.03 }).box([2.36, 0.02, 1.76], [0, 0.605, 0], { surface: 'plank', colour: 'oak' });
    for (const x of [-0.8, 0, 0.8]) k.cylinder(0.08, 0.08, 0.42, [x, 0.34, 0.95], { surface: 'rubber', colour: 2, round: 0.03 });
    for (const z of [-0.5, 0.5]) k.cylinder(0.08, 0.08, 0.42, [1.25, 0.34, z], { surface: 'rubber', colour: 2, round: 0.03 });
  } else if (kind === 'flag') {
    k.cylinder(0.035, 0.04, 1.45, [-0.7, 1.4, 0], { surface: 'paint', colour: 2 }).sphere(0.07, [-0.7, 2.14, 0], { surface: 'metal', colour: 'sun' });
    const flying = art.toObject(k.finish().parts), g = new Group(); g.add(flying, pennant(l, EMBLEMS.find((e) => e.id === def) ?? EMBLEMS[0], [-0.67, 1.62, 0], 1.12)); return g;
  } else if (kind === 'access') {
    if (/hoist|lift/.test(def)) { k.box([1.1, 0.07, 1.2], [0, 0.3, 0], { surface: 'metal', colour: 0 }); for (const x of [-0.6, 0.6]) k.box([0.09, 1.9, 0.12], [x, 0.95, -0.55], { surface: 'metal', colour: 1 }).cylinder(0.022, 0.022, 0.9, [x, 0.95, 0.05], { surface: 'chrome', colour: 'chalk', rot: [Math.PI / 2, 0, 0] }); k.box([1.3, 0.16, 0.2], [0, 1.95, -0.55], { surface: 'metal', colour: 2 }); }
    else if (/ramp/.test(def)) { k.box([1.2, 0.07, 2.6], [0, 0.3, 0], { surface: 'plank', colour: 0, rot: [0.2, 0, 0] }); for (const x of [-0.62, 0.62]) { k.tube([[x, 0.98, 1.2], [x, 1.5, -1.25]], 0.028, { surface: 'metal', colour: 1 }); for (const z of [-1.2, 0, 1.2]) k.cylinder(0.022, 0.022, 0.92, [x, 0.77 - z * 0.21, z], { surface: 'metal', colour: 1 }); } }
    else for (let i = 0; i < 3; i++) k.box([1.5, 0.18 * (3 - i), 0.32], [0, 0.09 * (3 - i), -0.32 + i * 0.32], { surface: 'wood', colour: 0 });
  } else {
    const w = 2.6, d = 2.2, h = kind === 'porch' ? STOREY : 1.1, over = 0.18;
    k.box([w, h, d], [0, h / 2, 0], { surface: 'siding', colour: 'chalk', round: 0.004 });
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.box([0.12, h, 0.12], [x * w / 2, h / 2, z * d / 2], white);
    if (kind === 'porch') {
      if (!/none/.test(def)) { k.box([w + 0.3, 0.07, 1], [0, h * 0.86, d / 2 + 0.5], { surface: 'shingle', colour: 0, rot: [0.22, 0, 0] }); for (const x of [-1, -0.33, 0.33, 1]) k.box([0.08, h * 0.8, 0.08], [x * w / 2, h * 0.4, d / 2 + 0.9], { surface: 'paint', colour: 1 }); }
    } else if (/flat|terrace|deck/.test(def)) k.box([w + 0.1, 0.12, d + 0.1], [0, h + 0.06, 0], { surface: 'paint', colour: 1 }).box([w - 0.1, 0.02, d - 0.1], [0, h + 0.13, 0], { surface: 'plank', colour: 0 });
    else {
      const W = w / 2 + over, rise = 0.95, barrel = /barrel|curve|round/.test(def), hip = /hip|pyramid/.test(def), n = 14;
      const line: [number, number][] = barrel ? Array.from({ length: n + 1 }, (_, i) => [W * Math.cos((i / n) * Math.PI), rise * Math.sin((i / n) * Math.PI)]) : /shed|lean/.test(def) ? [[W, 0], [W, 0.1], [-W, rise], [-W, 0]] : [[W, 0], [0, rise], [-W, 0]];
      if (hip) k.cylinder(0.5, W * 1.36, rise, [0, h + rise / 2, 0], { surface: 'shingle', colour: 0, sides: 4, rot: [0, Math.PI / 4, 0], round: 0, matrix: new Matrix4().makeScale(1, 1, 0.88) });
      else { k.extrude(line, d + over * 2, [0, h, 0], { surface: 'shingle', colour: 0 }); k.extrude(line.map(([x, y]) => [x * 0.93, y * 0.9] as [number, number]), 0.02, [0, h, d / 2 + over + 0.01], { surface: 'siding', colour: 'chalk' }); }
    }
  }
  return art.toObject(k.finish().parts);
}

