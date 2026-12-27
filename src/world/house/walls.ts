import { Matrix4 } from 'three';
import type { ArtService } from '@/art/contracts';
import { STOREY, WALL_H, WALL_T, type HouseLayout, type WallOpening, type WallSegment } from '@/build/contracts';
import { roomRect, type Rect } from '@/build/layout';
import type { House, Look, Side } from '@/core/types';
import { hash } from '@/core/util';
import { openings as openingDefs, wallStyles } from '@/data/defs';
import { rectMinus } from './cells';
import { PLAIN } from './finishes';
import { FEEL, tone, type Mesher, type RGB, type V2, type V3 } from './mesher';
import { floorShapes, sidingShapes, skin, wallShapes } from './styles';

/** Wall groups that sink together. See materials.ts. */
export const SLOT_OF: Record<Side, number> = { n: 1, e: 2, s: 3, w: 4 };
/** Added when the wall would hide another room further back. */
export const SLOT_BEHIND = 4;
export const SLOT_INNER = 9;
export const NEAR_H = 0.3;
export const LOW_H = 1.05;
const T2 = WALL_T / 2, WHITE = 'white', TRIM = `h:${PLAIN}`;
const DOOR_TURN: Record<Side, number> = { s: 0, e: Math.PI / 2, n: Math.PI, w: -Math.PI / 2 };

/** One face of a wall: metres along it and up from its foot, to house space. */
export class Face {
  constructor(readonly seg: Pick<WallSegment, 'x0' | 'z0' | 'side'>, readonly y: number, readonly sign: 1 | -1, readonly off: number) {}
  get flat(): boolean { return this.seg.side === 'n' || this.seg.side === 's'; }
  at(u: number, v: number, out = this.off): V3 {
    const o = this.sign * out;
    return this.flat ? [this.seg.x0 + u, this.y + v, this.seg.z0 + o] : [this.seg.x0 + o, this.y + v, this.seg.z0 + u];
  }
  /** Corners in the order that makes the face look outwards. */
  rect(m: Mesher, key: string, u0: number, u1: number, v0: number, v1: number, col: RGB, ink?: RGB, out = this.off): void {
    if (u1 - u0 < 1e-4 || v1 - v0 < 1e-4) return;
    const base = this.flat ? this.seg.x0 : this.seg.z0;
    const pts: V3[] = [this.at(u0, v0, out), this.at(u1, v0, out), this.at(u1, v1, out), this.at(u0, v1, out)], uv: V2[] = [[base + u0, v0], [base + u1, v0], [base + u1, v1], [base + u0, v1]];
    if (this.flat !== this.sign > 0) { pts.reverse(); uv.reverse(); }
    m.poly(key, pts, uv, col, ink);
  }
  /** A strip of trim standing `proud` of the face. */
  strip(m: Mesher, u0: number, u1: number, v0: number, v1: number, proud: number, col: RGB, ink: RGB = FEEL.paint, from = this.off - 0.01): void {
    const a = this.at(u0, v0, from), b = this.at(u1, v1, this.off + proud);
    m.box(TRIM, [Math.min(a[0], b[0]), a[1], Math.min(a[2], b[2])], [Math.max(a[0], b[0]), b[1], Math.max(a[2], b[2])], col, ink);
  }
  /** Shade fading up from the floor, or away from a corner. */
  shadeUp(m: Mesher, u0: number, u1: number, v0: number, reach: number, strength: number): void {
    if (u1 > u0) this.shaded(m, [[u0, v0], [u1, v0], [u1, v0 + reach], [u0, v0 + reach]], (u, v) => [u, v], [(u0 + u1) / 2, v0 - 1], [50, 1], reach, strength);
  }
  shadeDown(m: Mesher, u0: number, u1: number, v1: number, reach: number, strength: number): void {
    if (u1 > u0) this.shaded(m, [[u0, v1 - reach], [u1, v1 - reach], [u1, v1], [u0, v1]], (u, v) => [u, v], [(u0 + u1) / 2, v1 + 1], [50, 1], reach, strength);
  }
  shadeSide(m: Mesher, u: number, way: 1 | -1, v0: number, v1: number, reach: number, strength: number): void {
    const a = Math.min(u, u + way * reach), b = Math.max(u, u + way * reach);
    this.shaded(m, [[a, v0], [b, v0], [b, v1], [a, v1]], (p, q) => [p, q], [u - way, 0], [1, 50], reach, strength);
  }
  private shaded(m: Mesher, pts: V2[], uv: (u: number, v: number) => V2, centre: V2, half: V2, soft: number, strength: number): void {
    const c = pts.map(([u, v]) => ({ p: this.at(u, v, this.off + 0.004), uv: uv(u, v) }));
    if (this.flat !== this.sign > 0) c.reverse();
    m.shade(c, centre, half, soft, strength);
  }
  /** Shade on the floor along the foot of the wall. */
  shadeFloor(m: Mesher, u0: number, u1: number, y: number, reach: number, strength: number): void {
    if (u1 - u0 < 0.02) return;
    const c = [[u0, 0], [u1, 0], [u1, reach], [u0, reach]].map(([u, d]) => { const p = this.at(u, 0, this.off + d); p[1] = y; return { p, uv: [u, d] as V2 }; });
    if (this.flat === this.sign > 0) c.reverse();
    m.shade(c, [(u0 + u1) / 2, -1], [50, 1], reach, strength);
  }
}

export interface Hole { u0: number; u1: number; v0: number; v1: number }
/** Wall face with square holes. */
export function panel(m: Mesher, f: Face, key: string, u0: number, u1: number, v0: number, v1: number, holes: Hole[], col: RGB, ink?: RGB): void {
  let u = u0;
  for (const h of [...holes].sort((a, b) => a.u0 - b.u0)) {
    const a = Math.max(h.u0, u), b = Math.min(h.u1, u1);
    if (b <= a || h.v1 <= v0 || h.v0 >= v1) continue;
    f.rect(m, key, u, a, v0, v1, col, ink);
    f.rect(m, key, a, b, v0, Math.max(v0, h.v0), col, ink); f.rect(m, key, a, b, Math.min(v1, h.v1), v1, col, ink);
    u = b;
  }
  f.rect(m, key, u, u1, v0, v1, col, ink);
}
export const holesOf = (list: WallOpening[], lift = 0): Hole[] => list.filter((o) => !openingDefs.find(o.def)?.flush).map((o) => ({ u0: o.t - o.w / 2, u1: o.t + o.w / 2, v0: o.sill + lift, v1: o.sill + o.h + lift }));
/** What is left of [a, b] once the doors are taken out. */
export function between(a: number, b: number, doors: WallOpening[]): V2[] {
  const out: V2[] = [];
  for (const d of [...doors].sort((p, q) => p.t - q.t)) { if (d.t - d.w / 2 > a) out.push([a, d.t - d.w / 2]); a = Math.max(a, d.t + d.w / 2); }
  if (b > a) out.push([a, b]);
  return out;
}

export function drawOpening(m: Mesher, art: ArtService, seg: WallSegment, o: WallOpening, y = seg.y): void {
  if (!openingDefs.has(o.def)) return;
  const flat = seg.side === 'n' || seg.side === 's', mat = new Matrix4().makeRotationY(DOOR_TURN[seg.side]);
  mat.setPosition(seg.x0 + (flat ? o.t : 0), y + o.sill, seg.z0 + (flat ? 0 : o.t));
  m.pick({ kind: 'opening', id: o.id, room: o.room });
  for (const p of art.drawOpening(o.def, o.look, WALL_T, 0).parts) m.part(p, mat, { trim: true, glow: (hash(o.id) % 100) / 100, leaf: o.kind === 'door' ? o.w / 2 - 0.02 : 0 });
}

/** Room across an outside wall that stands at a different height, so the layout does not join them. */
const across = (house: House, seg: WallSegment, reach: number): boolean => {
  const mx = (seg.x0 + seg.x1) / 2, mz = (seg.z0 + seg.z1) / 2, half = seg.length / 2 - 0.1;
  return Object.values(house.rooms).some((r) => {
    if (r.id === seg.room || r.level !== seg.level) return false;
    const q = roomRect(r), [px, pz] = seg.side === 'n' ? [mx, mz - reach / 2] : seg.side === 's' ? [mx, mz + reach / 2] : seg.side === 'e' ? [mx + reach / 2, mz] : [mx - reach / 2, mz];
    const [hw, hd] = seg.side === 'n' || seg.side === 's' ? [half, reach / 2] : [reach / 2, half];
    return px + hw > q.x + 0.01 && px - hw < q.x + q.w - 0.01 && pz + hd > q.z + 0.01 && pz - hd < q.z + q.d - 0.01;
  });
};
/** Is this really an outside wall, or the join between a raised room and one at deck height? */
export const isOutside = (house: House, seg: WallSegment): boolean => !seg.other && !across(house, seg, 0.4);
export function slotOf(house: House, seg: WallSegment): number {
  if (seg.other || !isOutside(house, seg)) return SLOT_INNER;
  return SLOT_OF[seg.side] + (across(house, seg, 7) ? SLOT_BEHIND : 0);
}

type Join = { ext: number; stop: number; /** The wall it meets. */ meets?: WallSegment };
/** How a wall ends: butt into another, turn a corner, or carry straight on. */
function endOf(all: WallSegment[], seg: WallSegment, start: boolean): Join {
  const flat = seg.side === 'n' || seg.side === 's', x = start ? seg.x0 : seg.x1, z = start ? seg.z0 : seg.z1;
  let straight = false, before = false, after = false, meets: WallSegment | undefined;
  for (const o of all) {
    if (o === seg || o.kind !== 'wall' || o.level !== seg.level) continue;
    const oFlat = o.side === 'n' || o.side === 's';
    if (oFlat === flat) { if ((o.x0 === x && o.z0 === z) || (o.x1 === x && o.z1 === z)) if (start ? (flat ? o.x1 === x : o.z1 === z) : (flat ? o.x0 === x : o.z0 === z)) straight = true; continue; }
    const on = oFlat ? o.z0 === z && x >= o.x0 && x <= o.x1 : o.x0 === x && z >= o.z0 && z <= o.z1;
    if (!on) continue;
    meets = o;
    const p = oFlat ? x : z, a = oFlat ? o.x0 : o.z0, b = oFlat ? o.x1 : o.z1;
    if (p > a) before = true;
    if (p < b) after = true;
  }
  if (straight) return { ext: 0, stop: 0 };
  if (before && after) return { ext: T2 - 0.004, stop: -T2, meets };
  if (before || after) return { ext: T2, stop: -T2, meets };
  return { ext: 0, stop: 0 };
}

const lookOf = (look: Look) => ({ a: tone(look.c[0]), b: tone(look.c[1]) });

/** Walls, floors, doors and windows of one storey, seen from inside with the roof off. */
export function buildInside(m: Mesher, art: ArtService, house: House, layout: HouseLayout, level: 0 | 1): void {
  const walls = layout.walls.filter((w) => w.level === level && w.kind === 'wall');
  const siding = sidingShapes.get(house.exterior.siding), outer = tone(house.exterior.sidingLook.c[0]), white = tone(WHITE);
  for (const seg of walls) {
    const room = house.rooms[seg.room], outside = isOutside(house, seg), slot = slotOf(house, seg), mine = seg.side === 's' || seg.side === 'e' ? -1 : 1;
    const a = endOf(walls, seg, true), b = endOf(walls, seg, false), L = seg.length, doors = seg.openings.filter((o) => o.kind === 'door');
    m.cut = [slot, seg.y, -1, 0];
    for (const sign of [mine, -mine] as (1 | -1)[]) {
      const owner = sign === mine ? room : seg.other ? house.rooms[seg.other] : null, f = new Face(seg, seg.y, sign, T2), u0 = -a.stop, u1 = L + b.stop;
      if (!owner) {
        if (!outside) continue;
        m.pick({ kind: 'exterior', id: 'siding' });
        const drop = seg.y - level * STOREY;
        if (drop > 0.01) { m.cut[2] = -1; panel(m, new Face(seg, 0, sign, T2), `h:${siding.finish}`, u0 - 2 * T2, u1 + 2 * T2, 0, drop, [], outer, tone(house.exterior.sidingLook.c[0], -0.3)); }
        panel(m, f, `h:${siding.finish}`, u0, u1, 0, WALL_H, holesOf(seg.openings), outer, tone(house.exterior.sidingLook.c[0], -0.3));
        for (const [p, q] of between(-a.ext, L + b.ext, doors)) f.strip(m, p, q, 0, NEAR_H + 0.05, 0.022, white);
        if (level === 0) for (const [p, q] of between(0, L, doors)) f.shadeFloor(m, p, q, 0.01, 0.55, 0.42);
        continue;
      }
      const style = wallShapes.get(owner.wallStyle), c = lookOf(owner.wall), split = style.wainscot?.height ?? 0;
      m.pick({ kind: 'wall', id: owner.id, room: owner.id });
      if (style.wainscot) {
        panel(m, f, `h:${style.wainscot.finish}`, u0, u1, 0, split, holesOf(seg.openings), c.b, c.a);
        for (const [p, q] of between(u0, u1, seg.openings.filter((o) => o.sill < split))) f.strip(m, p, q, split - 0.03, split + 0.03, 0.026, c.b);
      }
      panel(m, f, skin(style, owner.wall), u0, u1, split, WALL_H, holesOf(seg.openings), c.a, style.print && owner.wall.print ? tone(owner.wall.c[wallStyles.find(owner.wallStyle)?.printSlot ?? 1]) : c.b);
      for (const [p, q] of between(u0, u1, doors)) { f.strip(m, p, q, 0, 0.11, 0.016, white); f.shadeUp(m, p, q, 0.11, 0.55, 0.2); f.shadeFloor(m, p, q, seg.y + 0.012, 0.6, 0.42); }
      for (const [e, u, way] of [[a, u0, 1], [b, u1, -1]] as [Join, number, 1 | -1][]) {
        if (!e.meets) continue;
        // The shade in a corner sinks with the wall that casts it.
        if (slot !== SLOT_INNER) m.cut = [slotOf(house, e.meets), seg.y, -1, 0];
        f.shadeSide(m, u, way, 0, WALL_H, 0.5, 0.2);
        m.cut = [slot, seg.y, -1, 0];
      }
    }
    m.pick({ kind: 'wall', id: room.id, room: room.id });
    // Wall ends, the inside of each hole, and the white cap that every cut wall wears.
    const face = new Face(seg, seg.y, 1, T2);
    for (const [e, u, way] of [[a, -a.ext, -1], [b, L + b.ext, 1]] as [Join, number, 1 | -1][]) {
      upright(m, face, u, way, 0, WALL_H, white);
      // At a corner the wall next door may be lower, so the post has to look right from all sides.
      if (e.ext === T2) for (const s of [1, -1] as const) new Face(seg, seg.y, s, T2).rect(m, TRIM, Math.min(u, u - way * WALL_T), Math.max(u, u - way * WALL_T), 0, WALL_H, white, FEEL.paint);
    }
    for (const h of holesOf(seg.openings)) {
      upright(m, face, h.u0, 1, h.v0, h.v1, white); upright(m, face, h.u1, -1, h.v0, h.v1, white);
      lying(m, face, h.u0, h.u1, h.v0, 1, white); lying(m, face, h.u0, h.u1, h.v1, -1, white);
    }
    const cap = (u0: number, u1: number, foot: number) => {
      m.cut = [slot, seg.y, foot, 1];
      const p = face.at(u0, WALL_H, -T2 - 0.014), q = face.at(u1, WALL_H + 0.035, T2 + 0.014);
      m.box(TRIM, p, q, white, FEEL.paint);
    };
    for (const [p, q] of between(-a.ext - 0.014, L + b.ext + 0.014, doors)) cap(p, q, -1);
    for (const d of doors) cap(d.t - d.w / 2, d.t + d.w / 2, d.h);
    m.cut = [0, seg.y, -1, 0];
    for (const d of doors) {
      const p = face.at(d.t - d.w / 2, 0, -T2 - 0.03), q = face.at(d.t + d.w / 2, 0.016, T2 + 0.03);
      m.box(TRIM, [p[0], p[1] - 0.02, p[2]], q, tone(outside ? 'oak' : room.floor.c[0], -0.25), FEEL.wood, 'd');
    }
    m.cut = [slot, seg.y, -1, 0];
    for (const o of seg.openings) drawOpening(m, art, seg, o);
  }
  m.cut = [0, 0, -1, 0];
  const wells = layout.stairs.map((s) => stairWell(s));
  for (const p of layout.floors.filter((f) => f.level === level)) {
    const room = house.rooms[p.room], style = floorShapes.get(room.floorStyle);
    m.pick({ kind: 'floor', id: p.room, room: p.room });
    for (const r of level === 1 ? rectMinus(p, wells) : [p]) {
      laid(m, skin(style, room.floor), r, p.y, room.floor, style.boards);
      if (p.y > 0.01) m.box(TRIM, [r.x, p.y - 0.14, r.z], [r.x + r.w, p.y - 0.01, r.z + r.d], white, FEEL.paint, 'u');
    }
  }
  for (const s of layout.stairs) if (house.rooms[s.from]?.level === level) drawStair(m, s);
  m.pick(null);
  if (level === 1) for (const s of layout.stairs) drawWell(m, s, layout.floors.filter((f) => f.level === 1));
}

/** A floor or deck. Boards run left to right; the `turn` slider runs them front to back. */
export function laid(m: Mesher, key: string, r: Rect, y: number, look: Look, boards?: boolean): void {
  const turn = (look.shape.turn ?? 0) > 0.5, uv = (x: number, z: number): V2 => (turn ? [z, x] : [x, z]);
  const x1 = r.x + r.w, z1 = r.z + r.d;
  m.poly(key, [[r.x, y, z1], [x1, y, z1], [x1, y, r.z], [r.x, y, r.z]], [uv(r.x, z1), uv(x1, z1), uv(x1, r.z), uv(r.x, r.z)], tone(look.c[0]), boards ? tone(look.c[0], -0.4) : tone(look.c[1]));
}
function upright(m: Mesher, f: Face, u: number, way: 1 | -1, v0: number, v1: number, col: RGB): void {
  const pts: V3[] = [f.at(u, v0, -T2), f.at(u, v0, T2), f.at(u, v1, T2), f.at(u, v1, -T2)];
  if (f.flat === way > 0) pts.reverse();
  m.quad(TRIM, pts[0], pts[1], pts[2], pts[3], col, FEEL.paint);
}
function lying(m: Mesher, f: Face, u0: number, u1: number, v: number, way: 1 | -1, col: RGB): void {
  const pts: V3[] = [f.at(u0, v, T2), f.at(u1, v, T2), f.at(u1, v, -T2), f.at(u0, v, -T2)];
  if (f.flat !== way > 0) pts.reverse();
  m.quad(TRIM, pts[0], pts[1], pts[2], pts[3], col, FEEL.paint);
}

type Stair = HouseLayout['stairs'][number];
const WAYS: Record<Side, V2> = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
function stairWell(s: Stair): Rect {
  const [dx, dz] = WAYS[s.dir], ex = s.x + dx * s.run, ez = s.z + dz * s.run, h = s.width / 2;
  return { x: Math.min(s.x, ex) - (dx ? 0 : h), z: Math.min(s.z, ez) - (dz ? 0 : h), w: dx ? s.run : s.width, d: dz ? s.run : s.width };
}
/**
 * Seen from upstairs: the flight going down between plain walls, since the rooms below are not drawn
 * then, and a rail round every open side but the one people step off at.
 */
function drawWell(m: Mesher, s: Stair, floors: Rect[]): void {
  drawStair(m, s);
  const w = stairWell(s), y = s.y + s.rise, white = tone(WHITE), [x0, z0, x1, z1] = [w.x, w.z, w.x + w.w, w.z + w.d];
  m.quad(TRIM, [x0, s.y + 0.01, z1], [x1, s.y + 0.01, z1], [x1, s.y + 0.01, z0], [x0, s.y + 0.01, z0], tone('oak', -0.3), FEEL.wood);
  const sides: [Side, V2, V2][] = [['n', [x0, z0], [x1, z0]], ['s', [x1, z1], [x0, z1]], ['w', [x0, z1], [x0, z0]], ['e', [x1, z0], [x1, z1]]];
  for (const [side, a, b] of sides) {
    m.quad(TRIM, [a[0], s.y, a[1]], [b[0], s.y, b[1]], [b[0], y, b[1]], [a[0], y, a[1]], tone(WHITE, -0.12), FEEL.paint);
    const [ox, oz] = WAYS[side], mx = (a[0] + b[0]) / 2 + ox * 0.25, mz = (a[1] + b[1]) / 2 + oz * 0.25;
    if (side === s.dir || !floors.some((f) => mx > f.x && mx < f.x + f.w && mz > f.z && mz < f.z + f.d)) continue;
    const at = (t: number, h: number): V3 => [a[0] + (b[0] - a[0]) * t + ox * 0.03, y + h, a[1] + (b[1] - a[1]) * t + oz * 0.03], n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.14));
    for (let i = 0; i <= n; i++) { const post = i === 0 || i === n; m.beam(TRIM, at(i / n, 0), at(i / n, post ? 0.96 : 0.86), post ? 0.07 : 0.025, post ? 0.07 : 0.025, white, FEEL.paint); }
    m.beam(TRIM, at(0, 0.88), at(1, 0.88), 0.06, 0.045, tone('oak'), FEEL.wood);
  }
}
function drawStair(m: Mesher, s: Stair): void {
  const n = Math.round(s.rise / 0.187), [dx, dz] = WAYS[s.dir], h = s.width / 2, tread = tone('oak'), white = tone(WHITE);
  for (let i = 0; i < n; i++) {
    const a = (i * s.run) / n, b = ((i + 1) * s.run) / n, y = s.y + ((i + 1) * s.rise) / n;
    const x = [s.x + dx * a - Math.abs(dz) * h, s.x + dx * b + Math.abs(dz) * h].sort((p, q) => p - q), z = [s.z + dz * a - Math.abs(dx) * h, s.z + dz * b + Math.abs(dx) * h].sort((p, q) => p - q);
    m.box(TRIM, [x[0], Math.max(s.y, y - 0.4), z[0]], [x[1], y - 0.03, z[1]], white, FEEL.paint);
    m.box(TRIM, [x[0] - 0.01, y - 0.03, z[0] - 0.01], [x[1] + 0.01, y, z[1] + 0.01], tread, FEEL.wood);
  }
}
