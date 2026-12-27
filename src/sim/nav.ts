/**
 * Where people can walk in one house. Obstacles are kept as exact shapes, and the grid stores each
 * cell's distance to the nearest one, so a body or a wheelchair fits exactly where it looks as if it
 * would. Pure: no three.js, no save writes.
 */
import type { House, Id, PlacedItem, Side } from '@/core/types';
import { PLINTH, STOREY, type HouseLayout, type Stair, type WallSegment } from '@/build/contracts';
import { accessLegs, accessSlope, type AccessLeg } from '@/build/access';
import { DIR, OPPOSITE } from '@/build/boxes';
import { deriveLayout, roomFloorY, roomToHouse } from '@/build/layout';
import { items as itemDefs, rooms as roomDefs } from '@/data/defs';
import type { NavPoint } from './contracts';
import { gangwayOf } from './gangway';

export const CELL = 0.2;
/** Half-widths of a person and of a wheelchair. A 0.9 m gap always leaves a chair a line of cells. */
const BODY = { walk: 0.2, wheels: 0.335 };
export const MIN_WIDTH = 0.895;
export const MAX_SLOPE = 0.1001;
const FAR = 1.2;

export interface ItemBox { id: Id; def: string; x: number; z: number; rot: number; w: number; d: number; room: Id | null; level: 0 | 1; y: number }
interface Seg { x0: number; z0: number; x1: number; z1: number; r: number; tag: 'wall' | 'raft' | 'drop' | 'way' }
interface Box { x: number; z: number; cos: number; sin: number; hw: number; hd: number; item?: Id }
export interface Way { id: Id; kind: 'steps' | 'ramp' | 'hoist'; pieces: AccessLeg[]; slope: number; width: number; foot: { x: number; z: number; dir: Side }; room: Id | null }

interface Layer {
  /** Distance to structure, to furniture, and to things only a wheelchair minds. */
  hard: Float32Array; soft: Float32Array; wheels: Float32Array;
  segs: Seg[]; boxes: Box[]; wheelBoxes: Box[];
  /** Connected areas per profile, from 1. 0 = cannot stand here. */
  parts: { walk?: Int32Array; wheels?: Int32Array };
}

/** Position, size and turn of an item in house space. */
export function itemBox(house: House, it: PlacedItem): ItemBox | null {
  const def = itemDefs.find(it.def);
  if (!def || it.at.kind === 'roof') return null;
  const size = def.sizeFor?.({ ...Object.fromEntries((def.sliders ?? []).map((s) => [s.id, s.def])), ...it.look.shape }) ?? def.size;
  if (it.at.kind === 'deck') return { id: it.id, def: it.def, x: it.x, z: it.z, rot: it.rot, w: size.w, d: size.d, room: null, level: 0, y: it.y };
  const room = house.rooms[it.at.id];
  if (!room || !roomDefs.has(room.def)) return null;
  const p = roomToHouse(room, it.x, it.z);
  return { id: it.id, def: it.def, x: p.x, z: p.z, rot: it.rot + p.rot, w: size.w, d: size.d, room: room.id, level: room.level, y: roomFloorY(room) + it.y };
}
/** Item-local metres to house space. Turns are anticlockwise seen from above. */
export const fromItem = (b: { x: number; z: number; rot: number }, lx: number, lz: number): { x: number; z: number } => {
  const c = Math.cos(b.rot), s = Math.sin(b.rot);
  return { x: b.x + lx * c + lz * s, z: b.z - lx * s + lz * c };
};
const blocksFloor = (it: PlacedItem): boolean => !it.on && (itemDefs.find(it.def)?.mount ?? 'rug') === 'floor';

const segDist = (s: Seg, x: number, z: number): number => {
  const dx = s.x1 - s.x0, dz = s.z1 - s.z0, l = dx * dx + dz * dz;
  const t = l ? Math.max(0, Math.min(1, ((x - s.x0) * dx + (z - s.z0) * dz) / l)) : 0;
  return Math.hypot(x - s.x0 - dx * t, z - s.z0 - dz * t) - s.r;
};
const boxDist = (b: Box, x: number, z: number): number => {
  const px = x - b.x, pz = z - b.z, lx = Math.abs(px * b.cos - pz * b.sin) - b.hw, lz = Math.abs(px * b.sin + pz * b.cos) - b.hd;
  return lx > 0 || lz > 0 ? Math.hypot(Math.max(lx, 0), Math.max(lz, 0)) : Math.max(lx, lz);
};
const legLength = (p: AccessLeg): number => Math.hypot(p.b.x - p.a.x, p.b.z - p.a.z);
const pieceBox = (p: AccessLeg): Box => {
  const w = p.a.w / 2, half = legLength(p) / 2, along = p.dir === 'n' || p.dir === 's';
  return { x: (p.a.x + p.b.x) / 2, z: (p.a.z + p.b.z) / 2, cos: 1, sin: 0, hw: along ? w : half, hd: along ? half : w };
};
const SIDES: Side[] = ['n', 'e', 's', 'w'];
const boxEdge = (b: Box, s: Side): Seg => {
  const [l, r, t, m] = [b.x - b.hw, b.x + b.hw, b.z - b.hd, b.z + b.hd];
  return s === 'n' ? { x0: l, z0: t, x1: r, z1: t, r: 0, tag: 'way' } : s === 's' ? { x0: l, z0: m, x1: r, z1: m, r: 0, tag: 'way' }
    : s === 'w' ? { x0: l, z0: t, x1: l, z1: m, r: 0, tag: 'way' } : { x0: r, z0: t, x1: r, z1: m, r: 0, tag: 'way' };
};
/** A wall with gaps cut out of it. Gaps are [from, to] in metres along it. */
function cutWall(w: { x0: number; z0: number; x1: number; z1: number; length: number }, gaps: [number, number][], r: number, tag: Seg['tag']): Seg[] {
  const ux = (w.x1 - w.x0) / w.length, uz = (w.z1 - w.z0) / w.length, out: Seg[] = [];
  let at = 0;
  // Ends are pulled in by the wall's half thickness so the gap keeps its full width.
  const add = (a: number, b: number) => { const a2 = a > 0 ? a + r : a, b2 = b < w.length ? b - r : b; if (b2 >= a2) out.push({ x0: w.x0 + ux * a2, z0: w.z0 + uz * a2, x1: w.x0 + ux * b2, z1: w.z0 + uz * b2, r, tag }); };
  for (const [a, b] of [...gaps].sort((p, q) => p[0] - q[0])) { if (a > at) add(at, a); at = Math.max(at, b); }
  if (at < w.length) add(at, w.length);
  return out;
}

export class HouseNav {
  readonly layout: HouseLayout;
  readonly w: number; readonly d: number;
  readonly layers: Layer[];
  readonly boxes = new Map<Id, ItemBox>();
  readonly ways: Way[] = [];
  readonly gangway: NavPoint;
  private stairs: Stair[];
  private reached = new Map<string, boolean>();
  private links: Map<number, number> | null = null;

  constructor(readonly house: House) {
    this.layout = deriveLayout(house);
    this.stairs = this.layout.stairs;
    this.w = Math.ceil(house.raft.w / CELL - 1e-6); this.d = Math.ceil(house.raft.d / CELL - 1e-6);
    for (const it of Object.values(house.items)) { const b = itemBox(house, it); if (b) this.boxes.set(it.id, b); }
    const upstairs = this.layout.floors.some((f) => f.level === 1);
    this.collectWays();
    this.layers = upstairs ? [this.makeLayer(0), this.makeLayer(1)] : [this.makeLayer(0)];
    this.gangway = gangwayOf(house);
  }

  private collectWays(): void {
    for (const a of Object.values(this.house.access)) {
      const pieces = accessLegs(this.house, a), end = pieces.at(-1)!, door = this.doorAt(a);
      this.ways.push({ id: a.id, kind: a.kind, pieces, slope: accessSlope(a), width: a.width, foot: { x: end.b.x, z: end.b.z, dir: end.dir }, room: door?.room ?? null });
    }
  }
  /** The raised outside door that a way up starts from. */
  private doorAt(a: { x: number; z: number; dir: Side; width: number }): WallSegment | undefined {
    return this.layout.walls.find((w) => {
      if (w.other || w.level !== 0 || w.y < 0.1 || w.side !== a.dir) return false;
      const across = w.side === 'n' || w.side === 's' ? a.z - w.z0 : a.x - w.x0;
      if (Math.abs(across) > 0.35) return false;
      const t = a.x - w.x0 + a.z - w.z0 - across;
      return w.openings.some((o) => o.kind === 'door' && Math.abs(o.t - t) < a.width / 2 + o.w / 2 - 0.4);
    });
  }

  private makeLayer(level: 0 | 1): Layer {
    const n = this.w * this.d, segs: Seg[] = [], boxes: Box[] = [], wheelBoxes: Box[] = [];
    const { raft } = this.house;
    if (level === 0) {
      for (const [x0, z0, x1, z1] of [[0, 0, raft.w, 0], [0, raft.d, raft.w, raft.d], [0, 0, 0, raft.d], [raft.w, 0, raft.w, raft.d]]) segs.push({ x0, z0, x1, z1, r: 0.05, tag: 'raft' });
    }
    for (const w of this.layout.walls) {
      if (w.level !== level || w.kind === 'open') continue;
      const doors = w.openings.filter((o) => o.kind === 'door');
      segs.push(...cutWall(w, doors.map((o) => [o.t - o.w / 2, o.t + o.w / 2]), 0.06, 'wall'));
      // A doorway with a drop outside it is only open where a way up meets it.
      if (!w.other && w.y > 0.1) for (const o of doors) {
        const from = o.t - o.w / 2, ux = (w.x1 - w.x0) / w.length, uz = (w.z1 - w.z0) / w.length;
        const gaps = level ? [] : Object.values(this.house.access).filter((a) => this.doorAt(a) === w).map((a): [number, number] => { const t = (a.x - w.x0) * ux + (a.z - w.z0) * uz; return [t - a.width / 2 - from, t + a.width / 2 - from]; });
        segs.push(...cutWall({ x0: w.x0 + ux * from, z0: w.z0 + uz * from, x1: w.x0 + ux * (from + o.w), z1: w.z0 + uz * (from + o.w), length: o.w }, gaps, 0, 'drop'));
      }
    }
    if (level === 0) for (const way of this.ways) {
      for (const [i, p] of way.pieces.entries()) {
        const b = pieceBox(p), next = way.pieces[i + 1];
        const open: Side[] = [OPPOSITE[p.dir], next && next.dir !== p.dir ? next.dir : p.dir];
        for (const s of SIDES) if (!open.includes(s)) segs.push(boxEdge(b, s));
        // The top of a way up that misses the door leads nowhere.
        if (i === 0 && !way.room) segs.push(boxEdge(b, OPPOSITE[p.dir]));
      }
      // The side of a turned leg must stay open where its landing joins it; `open` above does that.
      if (way.kind === 'steps' || way.width < MIN_WIDTH || way.slope > MAX_SLOPE) for (const p of way.pieces) wheelBoxes.push(pieceBox(p));
    }
    for (const it of Object.values(this.house.items)) {
      const b = this.boxes.get(it.id);
      if (b && b.level === level && blocksFloor(it)) boxes.push({ x: b.x, z: b.z, cos: Math.cos(b.rot), sin: Math.sin(b.rot), hw: b.w / 2, hd: b.d / 2, item: it.id });
    }
    for (const s of this.stairs) {
      const [ux, uz] = DIR[s.dir], along = ux ? 'x' : 'z';
      boxes.push({ x: s.x + ux * s.run / 2, z: s.z + uz * s.run / 2, cos: 1, sin: 0, hw: (along === 'x' ? s.run : s.width) / 2, hd: (along === 'x' ? s.width : s.run) / 2 });
    }
    const layer: Layer = { hard: new Float32Array(n).fill(FAR), soft: new Float32Array(n).fill(FAR), wheels: new Float32Array(n).fill(FAR), segs, boxes, wheelBoxes, parts: {} };
    for (const s of segs) this.stamp(layer.hard, Math.min(s.x0, s.x1), Math.min(s.z0, s.z1), Math.max(s.x0, s.x1), Math.max(s.z0, s.z1), (x, z) => segDist(s, x, z));
    for (const [list, field] of [[boxes, layer.soft], [wheelBoxes, layer.wheels]] as const) {
      for (const b of list) { const r = Math.hypot(b.hw, b.hd); this.stamp(field, b.x - r, b.z - r, b.x + r, b.z + r, (x, z) => boxDist(b, x, z)); }
    }
    // Upstairs, only floors are floor.
    if (level === 1) for (let i = 0; i < n; i++) if (!this.roomAt((i % this.w + 0.5) * CELL, (Math.floor(i / this.w) + 0.5) * CELL, 1)) layer.hard[i] = -1;
    return layer;
  }
  private stamp(field: Float32Array, x0: number, z0: number, x1: number, z1: number, dist: (x: number, z: number) => number): void {
    const a = Math.max(0, Math.floor((x0 - FAR) / CELL)), b = Math.min(this.w - 1, Math.floor((x1 + FAR) / CELL));
    const c = Math.max(0, Math.floor((z0 - FAR) / CELL)), e = Math.min(this.d - 1, Math.floor((z1 + FAR) / CELL));
    for (let j = c; j <= e; j++) for (let i = a; i <= b; i++) {
      const k = j * this.w + i, v = dist((i + 0.5) * CELL, (j + 0.5) * CELL);
      if (v < field[k]) field[k] = v;
    }
  }

  roomAt(x: number, z: number, level: 0 | 1 = 0): Id | null {
    return this.layout.floors.find((f) => f.level === level && x > f.x && x < f.x + f.w && z > f.z && z < f.z + f.d)?.room ?? null;
  }
  wayAt(x: number, z: number): { way: Way; piece: AccessLeg } | null {
    for (const way of this.ways) for (const piece of way.pieces) {
      const b = pieceBox(piece);
      if (Math.abs(x - b.x) <= b.hw + 1e-6 && Math.abs(z - b.z) <= b.hd + 1e-6) return { way, piece };
    }
    return null;
  }
  /** Height of the floor underfoot. */
  heightAt(x: number, z: number, level: 0 | 1 = 0): number {
    if (level === 1) return this.layout.floors.find((q) => q.level === 1 && x >= q.x && x <= q.x + q.w && z >= q.z && z <= q.z + q.d)?.y ?? STOREY;
    const f = this.layout.floors.find((q) => q.level === 0 && x > q.x && x < q.x + q.w && z > q.z && z < q.z + q.d);
    if (f) return f.y;
    const on = this.wayAt(x, z);
    if (!on) return 0;
    const { piece: p } = on, [ux, uz] = DIR[p.dir], t = Math.max(0, Math.min(1, ((x - p.a.x) * ux + (z - p.a.z) * uz) / Math.max(legLength(p), 0.01)));
    // A hoist platform waits at the bottom; the lift itself is a ride, not a slope.
    return on.way.kind === 'hoist' ? 0 : p.a.y + (p.b.y - p.a.y) * t;
  }
  levelOf(y: number): 0 | 1 { return this.layers.length > 1 && y > STOREY - 0.6 ? 1 : 0; }

  private cellOf(x: number, z: number): number {
    const i = Math.floor(x / CELL), j = Math.floor(z / CELL);
    return i < 0 || j < 0 || i >= this.w || j >= this.d ? -1 : j * this.w + i;
  }
  private centre(k: number): { x: number; z: number } { return { x: (k % this.w + 0.5) * CELL, z: (Math.floor(k / this.w) + 0.5) * CELL }; }
  private room(l: Layer, k: number, wheels: boolean): number { return Math.min(l.hard[k], l.soft[k], wheels ? l.wheels[k] : FAR) - (wheels ? BODY.wheels : BODY.walk); }

  /** How much space there is around a point beyond the body, in metres. Negative means it does not fit. */
  clearance(p: NavPoint, wheels = false): number {
    const l = this.layers[this.levelOf(p.y)], x = p.x / CELL - 0.5, z = p.z / CELL - 0.5, i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j;
    const at = (a: number, b: number) => this.room(l, Math.max(0, Math.min(this.d - 1, b)) * this.w + Math.max(0, Math.min(this.w - 1, a)), wheels);
    if (p.x < 0 || p.z < 0 || p.x > this.house.raft.w || p.z > this.house.raft.d) return -1;
    return (at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fz) + (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fz;
  }

  private parts(level: 0 | 1, wheels: boolean): Int32Array {
    const l = this.layers[level], key = wheels ? 'wheels' : 'walk', done = l.parts[key];
    if (done) return done;
    const out = new Int32Array(this.w * this.d), stack: number[] = [];
    let id = level * 100000;
    for (let s = 0; s < out.length; s++) {
      if (out[s] || this.room(l, s, wheels) < 0) continue;
      out[s] = ++id; stack.push(s);
      while (stack.length) {
        const k = stack.pop()!, i = k % this.w;
        for (const n of [i > 0 ? k - 1 : -1, i < this.w - 1 ? k + 1 : -1, k - this.w, k + this.w]) if (n >= 0 && n < out.length && !out[n] && this.room(l, n, wheels) >= 0) { out[n] = id; stack.push(n); }
      }
    }
    return (l.parts[key] = out);
  }
  /** Which connected area a point is in, following stairs. 0 = nowhere. */
  areaOf(p: NavPoint, wheels = false): number {
    const k = this.cellOf(p.x, p.z);
    if (k < 0) return 0;
    const a = this.parts(this.levelOf(p.y), wheels)[k];
    return wheels ? a : this.joined().get(a) ?? a;
  }
  /** Areas that a flight of stairs makes into one: each maps to the lowest it joins. */
  private joined(): Map<number, number> {
    if (this.links) return this.links;
    const links = new Map<number, number>(), root = (a: number): number => (links.has(a) ? root(links.get(a)!) : a);
    for (const s of this.stairs) {
      const [lo, hi] = this.stairEnds(s).map((e) => { const n = this.nearest(e, false, 0.8); return n ? this.parts(this.levelOf(n.y), false)[this.cellOf(n.x, n.z)] : 0; });
      const [a, b] = [root(lo), root(hi)];
      if (lo && hi && a !== b) links.set(Math.max(a, b), Math.min(a, b));
    }
    return (this.links = new Map([...links.keys()].map((a) => [a, root(a)])));
  }
  private stairEnds(s: Stair): [NavPoint, NavPoint] {
    const [ux, uz] = DIR[s.dir];
    return [{ x: s.x - ux * 0.35, z: s.z - uz * 0.35, y: s.y }, { x: s.x + ux * (s.run + 0.35), z: s.z + uz * (s.run + 0.35), y: s.y + s.rise }];
  }

  /** Someone stopped halfway up the stairs carries on to the nearer end, instead of being stuck between floors. */
  private offStairs(p: NavPoint): NavPoint {
    for (const s of this.stairs) {
      if (p.y < s.y + 0.1 || p.y > s.y + s.rise - 0.1) continue;
      const [ux, uz] = DIR[s.dir], t = (p.x - s.x) * ux + (p.z - s.z) * uz;
      if (t > -0.4 && t < s.run + 0.4 && Math.abs((p.x - s.x) * uz) + Math.abs((p.z - s.z) * ux) < s.width / 2 + 0.1) return this.stairEnds(s)[this.levelOf(p.y)];
    }
    return p;
  }

  /** Nearest place to stand, optionally in the same area as a given one, or passing a test. */
  nearest(p: NavPoint, wheels = false, reach = 3, area = 0, ok?: (x: number, z: number) => boolean): NavPoint | null {
    p = this.offStairs(p);
    const level = this.levelOf(p.y), l = this.layers[level], parts = area || ok ? this.parts(level, wheels) : null;
    const k0 = this.cellOf(p.x, p.z);
    if (k0 >= 0 && this.room(l, k0, wheels) >= 0 && this.clearance(p, wheels) >= 0 && (!area || this.areaOf(p, wheels) === area) && (!ok || ok(p.x, p.z))) return { x: p.x, z: p.z, y: this.heightAt(p.x, p.z, level) };
    let best: NavPoint | null = null, least = reach;
    const r = Math.ceil(reach / CELL), ci = Math.floor(p.x / CELL), cj = Math.floor(p.z / CELL);
    for (let j = Math.max(0, cj - r); j <= Math.min(this.d - 1, cj + r); j++) for (let i = Math.max(0, ci - r); i <= Math.min(this.w - 1, ci + r); i++) {
      const k = j * this.w + i, c = this.centre(k), far = Math.hypot(c.x - p.x, c.z - p.z);
      if (far >= least || this.room(l, k, wheels) < 0) continue;
      if (parts && area && this.areaOf({ ...c, y: level * STOREY }, wheels) !== area) continue;
      if (ok && !ok(c.x, c.z)) continue;
      least = far; best = { ...c, y: this.heightAt(c.x, c.z, level) };
    }
    return best;
  }
  /** True if no wall or edge crosses the straight line. Furniture does not count. */
  openLine(a: NavPoint, b: NavPoint): boolean {
    const l = this.layers[this.levelOf(a.y)];
    const side = (x0: number, z0: number, x1: number, z1: number, x: number, z: number) => (x1 - x0) * (z - z0) - (z1 - z0) * (x - x0);
    return !l.segs.some((s) => side(s.x0, s.z0, s.x1, s.z1, a.x, a.z) * side(s.x0, s.z0, s.x1, s.z1, b.x, b.z) < 0 && side(a.x, a.z, b.x, b.z, s.x0, s.z0) * side(a.x, a.z, b.x, b.z, s.x1, s.z1) < 0);
  }

  private clearLine(a: NavPoint, b: NavPoint, wheels: boolean, avoid: Crowd | null): boolean {
    const far = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(far / 0.09);
    for (let i = 1; i < n; i++) {
      const p = { x: a.x + (b.x - a.x) * i / n, z: a.z + (b.z - a.z) * i / n, y: a.y };
      if (this.clearance(p, wheels) < 0.01) return false;
      if (avoid && i > 3 && i < n - 3 && avoid.some((c) => Math.hypot(c.x - p.x, c.z - p.z) < c.r)) return false;
    }
    return true;
  }

  /**
   * A* over the grid, pulled straight and rounded at corners. `through` ignores furniture, which is
   * how canReach finds out what is in the way.
   */
  path(from: NavPoint, to: NavPoint, wheels: boolean, avoid: Crowd | null = null, through = false): NavPoint[] | null {
    const a = this.levelOf(from.y), b = this.levelOf(to.y);
    if (a !== b) {
      if (wheels) return null;
      for (const s of this.stairs) {
        const [lo, hi] = this.stairEnds(s), [first, second] = a === 0 ? [lo, hi] : [hi, lo];
        const p = this.path(from, first, false, avoid), q = p && this.path(second, to, false, avoid);
        if (p && q) return [...p, ...q];
      }
      return null;
    }
    const start = this.nearest(from, wheels, 0.7), end = through ? to : this.nearest(to, wheels, 0.7);
    if (!start || !end) return null;
    if (!through && this.parts(a, wheels)[this.cellOf(start.x, start.z)] !== this.parts(a, wheels)[this.cellOf(end.x, end.z)]) return null;
    const cells = this.search(a, this.cellOf(start.x, start.z), this.cellOf(end.x, end.z), wheels, avoid, through);
    if (!cells) return null;
    const pts: NavPoint[] = cells.map((k) => { const c = this.centre(k); return { ...c, y: this.heightAt(c.x, c.z, a) }; });
    pts[0] = start; pts[pts.length - 1] = end;
    if (pts.length === 1) pts.unshift(start);
    if (through) return pts;
    return this.shape(this.round(this.pull(pts, wheels, avoid), wheels), a);
  }

  private search(level: 0 | 1, s: number, e: number, wheels: boolean, avoid: Crowd | null, through: boolean): number[] | null {
    const l = this.layers[level], n = this.w * this.d, g = new Float32Array(n).fill(Infinity), came = new Int32Array(n).fill(-1), shut = new Uint8Array(n);
    const ei = e % this.w, ej = Math.floor(e / this.w), heap = new Heap();
    const guess = (k: number) => { const dx = Math.abs(k % this.w - ei), dz = Math.abs(Math.floor(k / this.w) - ej); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
    const free = (k: number) => (through ? Math.min(l.hard[k], wheels ? l.wheels[k] : FAR) - (wheels ? BODY.wheels : BODY.walk) : this.room(l, k, wheels)) >= 0 || k === e || k === s;
    const cost = (k: number) => {
      const room = this.room(l, k, wheels);
      let c = through && room < 0 ? 12 : room < 0.15 ? 0.8 : room < 0.3 ? 0.25 : 0;
      if (avoid) { const p = this.centre(k); for (const o of avoid) if (Math.hypot(o.x - p.x, o.z - p.z) < o.r) c += 6; }
      return c;
    };
    g[s] = 0; heap.push(s, guess(s));
    while (heap.size) {
      const k = heap.pop();
      if (k === e) { const out = [k]; while (came[out[0]] >= 0) out.unshift(came[out[0]]); return out; }
      if (shut[k]) continue;
      shut[k] = 1;
      const i = k % this.w, j = Math.floor(k / this.w);
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if ((!dx && !dz) || i + dx < 0 || j + dz < 0 || i + dx >= this.w || j + dz >= this.d) continue;
        const m = (j + dz) * this.w + i + dx;
        if (shut[m] || !free(m) || (dx && dz && (!free(j * this.w + i + dx) || !free((j + dz) * this.w + i)))) continue;
        const v = g[k] + (dx && dz ? 1.414 : 1) + cost(m);
        if (v < g[m]) { g[m] = v; came[m] = k; heap.push(m, v + guess(m)); }
      }
    }
    return null;
  }

  private pull(pts: NavPoint[], wheels: boolean, avoid: Crowd | null): NavPoint[] {
    const out = [pts[0]];
    let i = 0;
    while (i < pts.length - 1) {
      let j = i + 1;
      // Look far ahead first in growing strides, then settle on the furthest point in plain sight.
      for (let k = i + 2; k < pts.length; k++) { if (this.clearLine(pts[i], pts[k], wheels, avoid)) j = k; else if (k - j > 10) break; }
      out.push(pts[j]); i = j;
    }
    return out;
  }
  private round(pts: NavPoint[], wheels: boolean): NavPoint[] {
    const out = [pts[0]];
    for (let i = 1; i < pts.length - 1; i++) {
      const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]], la = Math.hypot(b.x - a.x, b.z - a.z), lc = Math.hypot(c.x - b.x, c.z - b.z);
      let done = false;
      for (const r of [0.45, 0.25, 0.12]) {
        const ra = Math.min(r, la / 2), rc = Math.min(r, lc / 2);
        if (ra < 0.03 || rc < 0.03) break;
        const p = { x: b.x + (a.x - b.x) * ra / la, z: b.z + (a.z - b.z) * ra / la }, q = { x: b.x + (c.x - b.x) * rc / lc, z: b.z + (c.z - b.z) * rc / lc };
        const curve = [0, 0.25, 0.5, 0.75, 1].map((t) => ({ x: (1 - t) ** 2 * p.x + 2 * t * (1 - t) * b.x + t * t * q.x, z: (1 - t) ** 2 * p.z + 2 * t * (1 - t) * b.z + t * t * q.z, y: b.y }));
        if (curve.every((v) => this.clearance(v, wheels) >= 0)) { out.push(...curve); done = true; break; }
      }
      if (!done) out.push(b);
    }
    out.push(pts.at(-1)!);
    return out;
  }
  /** Give every point its height, adding points where the slope changes, and turn hoist crossings into rides. */
  private shape(pts: NavPoint[], level: 0 | 1): NavPoint[] {
    const out: NavPoint[] = [];
    const push = (p: NavPoint) => { const l = out.at(-1); if (!l || Math.hypot(l.x - p.x, l.z - p.z) > 1e-4 || Math.abs(l.y - p.y) > 1e-4) out.push(p); };
    let riding: Way | null = null, last: NavPoint | null = null;
    const visit = (x: number, z: number) => {
      const y = this.heightAt(x, z, level), on = level === 0 ? this.wayAt(x, z) : null;
      const inside = y < 0.01 && on?.way.kind === 'hoist' ? on.way : null;
      if (inside) { riding = inside; return; }
      if (riding) {
        const b = pieceBox(riding.pieces[0]), from = last?.y ?? 0;
        push({ x: b.x, z: b.z, y: from });
        if (Math.abs(y - from) > 0.2) push({ x: b.x, z: b.z, y });
        riding = null;
      }
      push({ x, z, y }); last = { x, z, y };
    };
    visit(pts[0].x, pts[0].z);
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.1));
      for (let k = 1; k <= n; k++) visit(a.x + (b.x - a.x) * k / n, a.z + (b.z - a.z) * k / n);
    }
    if (riding) { const b = pieceBox((riding as Way).pieces[0]); push({ x: b.x, z: b.z, y: (last as NavPoint | null)?.y ?? 0 }); }
    // Drop points that sit on the straight line between their neighbours.
    return out.filter((p, i) => {
      const a = out[i - 1], c = out[i + 1];
      if (!a || !c) return true;
      const la = Math.hypot(p.x - a.x, p.z - a.z), lc = Math.hypot(c.x - p.x, c.z - p.z);
      if (la < 1e-4 || lc < 1e-4) return true;
      const bend = Math.abs((p.x - a.x) * (c.z - p.z) - (p.z - a.z) * (c.x - p.x)) / (la * lc);
      return bend > 0.002 || Math.abs((p.y - a.y) / la - (c.y - p.y) / lc) > 0.004;
    });
  }

  /** Free places to stand in a room, at least one of them connected to `area`. */
  roomReachable(room: Id, area: number, wheels: boolean): boolean {
    const key = `${room}:${area}:${wheels}`, known = this.reached.get(key);
    if (known !== undefined) return known;
    const f = this.layout.floors.find((q) => q.room === room);
    let n = 0;
    if (f && area) for (let z = f.z + CELL / 2; z < f.z + f.d && n < 6; z += CELL) for (let x = f.x + CELL / 2; x < f.x + f.w; x += CELL) if (this.areaOf({ x, z, y: f.level * STOREY }, wheels) === area) n++;
    this.reached.set(key, n >= 6);
    return n >= 6;
  }
  /** Where a visitor from the jetty starts. */
  landing(wheels: boolean): NavPoint | null { return this.nearest(this.gangway, wheels, 2.5); }

  canReach(room: Id, wheels: boolean): { ok: boolean; why?: string } {
    const f = this.layout.floors.find((q) => q.room === room);
    if (!f) return { ok: false, why: 'That room is not here any more.' };
    const start = this.landing(wheels), name = this.nameOf(room);
    if (!start) return { ok: false, why: 'The gangway is blocked. Clear a space where it meets the deck.' };
    if (this.roomReachable(room, this.areaOf(start, wheels), wheels)) return { ok: true };
    return { ok: false, why: this.explain(room, f, start, wheels, name) };
  }
  private nameOf(room: Id): string { return (roomDefs.find(this.house.rooms[room]?.def)?.name ?? 'room').toLowerCase(); }

  private explain(room: Id, f: { x: number; z: number; w: number; d: number; y: number; level: 0 | 1 }, start: NavPoint, wheels: boolean, name: string): string {
    if (f.level === 1 && wheels) return `The ${name} is upstairs, and there is no lift.`;
    if (f.level === 1 && !this.stairs.length) return `There are no stairs up to the ${name}.`;
    if (f.level === 1) return `Furniture is blocking the stairs up to the ${name}.`;
    const mid = this.nearestHard(f, wheels);
    const raised = f.y > 0.1 && f.level === 0;
    // Which raised rooms can be walked between, ignoring the way up?
    const direct = mid && this.path(start, mid, wheels, null, true);
    if (direct) {
      const at = direct.find((p) => this.blocker(p, wheels)), box = at && this.blocker(at, wheels), on = at && !this.roomAt(at.x, at.z) ? this.wayAt(at.x, at.z) : null;
      const what = box && this.house.items[box] ? (itemDefs.find(this.house.items[box].def)?.name ?? 'furniture').toLowerCase() : null;
      return what && on ? `The ${what} is standing in the way of the ${on.way.kind}.` : what ? `The ${what} is in the way of the ${name}. Try moving it along a little.` : `It is too tight a squeeze into the ${name}.`;
    }
    if (raised) {
      const ways = this.ways;
      if (!ways.length) return 'There is a 54 cm drop at the door and no way up it.';
      const met = ways.filter((w) => w.room);
      const good = wheels ? met.filter((w) => w.kind !== 'steps') : met;
      if (!good.length) {
        const loose = ways.find((w) => !w.room);
        if (loose) return `The ${loose.kind} doesn’t meet the front door. Slide it along until they line up.`;
        return 'There are three steps up to the door.';
      }
      const reasons = good.map((w) => this.faultOf(w, wheels)).filter((r): r is string => !!r);
      if (reasons.length === good.length) return reasons[0];
      const cut = good.find((w) => !this.path(start, { x: w.foot.x + DIR[w.foot.dir][0] * 0.5, z: w.foot.z + DIR[w.foot.dir][1] * 0.5, y: 0 }, wheels));
      if (cut) return `The ${cut.kind} shuts off its own bottom end from the gangway. Turn it the other way, or leave a metre to get round.`;
    }
    const stray = !raised && this.ways.find((w) => !w.room);
    if (stray) return `The old ${stray.kind} ${stray.kind === 'steps' ? 'are' : 'is'} still in front of the door. Take ${stray.kind === 'steps' ? 'them' : 'it'} away.`;
    if (wheels) {
      const narrow = this.layout.walls.filter((w) => w.room === room || w.other === room).flatMap((w) => w.openings).find((o) => o.kind === 'door' && o.w < 0.9);
      if (narrow) return `The doorway into the ${name} is ${Math.round(narrow.w * 100)} cm wide. A chair needs 90.`;
    }
    return `There is no doorway through to the ${name}.`;
  }
  private faultOf(w: Way, wheels: boolean): string | null {
    if (wheels && w.kind === 'ramp') {
      if (w.width < MIN_WIDTH) return `The ramp is ${Math.round(w.width * 100)} cm wide. A chair needs 90.`;
      if (w.slope > MAX_SLOPE) {
        const run = PLINTH / w.slope, more = Math.ceil((PLINTH / 0.1 - run) * 10) / 10;
        return `The ramp is 1 in ${Math.max(1, Math.round((1 / w.slope) * 10) / 10)}, which is too steep. Make it ${more} m longer.`;
      }
    }
    if (wheels && w.kind === 'hoist' && w.width < MIN_WIDTH) return `The hoist is ${Math.round(w.width * 100)} cm wide. A chair needs 90.`;
    const { raft } = this.house;
    for (const p of w.pieces) { const b = pieceBox(p); if (b.x - b.hw < -0.01 || b.z - b.hd < -0.01 || b.x + b.hw > raft.w + 0.01 || b.z + b.hd > raft.d + 0.01) return `The ${w.kind} runs off the edge of the raft. Try a turn.`; }
    const [ux, uz] = DIR[w.foot.dir];
    for (const p of w.pieces) for (let t = 0; t <= 1; t += 0.05) {
      const id = this.blocker({ x: p.a.x + (p.b.x - p.a.x) * t, z: p.a.z + (p.b.z - p.a.z) * t, y: 0 }, wheels);
      if (id) return `The ${(itemDefs.find(this.house.items[id]?.def)?.name ?? 'furniture').toLowerCase()} is standing in the way of the ${w.kind}.`;
    }
    for (const t of [0.3, 0.6, 0.9]) {
      const p = { x: w.foot.x + ux * t, z: w.foot.z + uz * t, y: 0 }, id = this.blocker(p, wheels);
      if (id) return `The ${(itemDefs.find(this.house.items[id]?.def)?.name ?? 'furniture').toLowerCase()} is blocking the foot of the ${w.kind}.`;
    }
    const foot = { x: w.foot.x + ux * 0.45, z: w.foot.z + uz * 0.45, y: 0 };
    if (this.clearance(foot, wheels) < -0.02) return `There is no room to turn at the foot of the ${w.kind}. Leave about a metre clear.`;
    return null;
  }
  /** A spot in the room that would be free with the furniture gone. */
  private nearestHard(f: { x: number; z: number; w: number; d: number; y: number; level: 0 | 1 }, wheels: boolean): NavPoint | null {
    const l = this.layers[f.level], r = wheels ? BODY.wheels : BODY.walk;
    let best: NavPoint | null = null, far = Infinity;
    for (let z = f.z + CELL / 2; z < f.z + f.d; z += CELL) for (let x = f.x + CELL / 2; x < f.x + f.w; x += CELL) {
      const k = this.cellOf(x, z), v = Math.hypot(x - f.x - f.w / 2, z - f.z - f.d / 2) + (l.soft[k] < r ? 2 : 0);
      if (l.hard[k] >= r && v < far) { far = v; best = { x, z, y: f.y }; }
    }
    return best;
  }
  private blocker(p: NavPoint, wheels: boolean): Id | null {
    const r = wheels ? BODY.wheels : BODY.walk;
    return this.layers[this.levelOf(p.y)].boxes.find((b) => b.item && boxDist(b, p.x, p.z) < r)?.item ?? null;
  }
}
/** Other people to walk around, not through. */
export type Crowd = { x: number; z: number; r: number }[];

class Heap {
  private ks: number[] = []; private vs: number[] = [];
  get size(): number { return this.ks.length; }
  push(k: number, v: number): void {
    let i = this.ks.length; this.ks.push(k); this.vs.push(v);
    while (i) { const p = (i - 1) >> 1; if (this.vs[p] <= v) break; this.ks[i] = this.ks[p]; this.vs[i] = this.vs[p]; i = p; }
    this.ks[i] = k; this.vs[i] = v;
  }
  pop(): number {
    const top = this.ks[0], k = this.ks.pop()!, v = this.vs.pop()!, n = this.ks.length;
    if (n) {
      let i = 0;
      for (;;) { let c = i * 2 + 1; if (c >= n) break; if (c + 1 < n && this.vs[c + 1] < this.vs[c]) c++; if (this.vs[c] >= v) break; this.ks[i] = this.ks[c]; this.vs[i] = this.vs[c]; i = c; }
      this.ks[i] = k; this.vs[i] = v;
    }
    return top;
  }
}

/** Only what changes where people can walk. Recolouring a sofa keeps the old grid. */
const signature = (h: House): string => {
  let s = `${h.raft.w},${h.raft.d}`;
  for (const r of Object.values(h.rooms)) { s += `|${r.id},${r.def},${r.x},${r.z},${r.rot},${r.level},${r.raised ? 1 : 0}`; for (const o of Object.values(r.openings)) s += `,${o.side}${o.def}${o.t}`; }
  for (const i of Object.values(h.items)) s += `|${i.id},${i.def},${i.at.kind === 'room' ? i.at.id : i.at.kind},${i.x},${i.z},${i.rot},${i.on ?? ''},${itemDefs.find(i.def)?.sizeFor ? JSON.stringify(i.look.shape) : ''}`;
  for (const a of Object.values(h.access)) s += `|${a.id},${a.kind},${a.x},${a.z},${a.dir},${a.width},${JSON.stringify(a.legs ?? 0)}`;
  return s;
};
const byHouse = new WeakMap<House, HouseNav>();
const recent = new Map<string, HouseNav>();
/** The nav grid for a house as it stands. Houses in the save are never edited in place, so identity is the key. */
export function navOf(house: House): HouseNav {
  let nav = byHouse.get(house);
  if (nav) return nav;
  const key = `${house.id}:${signature(house)}`;
  nav = recent.get(key);
  if (!nav) {
    nav = new HouseNav(house);
    recent.set(key, nav);
    if (recent.size > 24) recent.delete(recent.keys().next().value!);
  }
  byHouse.set(house, nav);
  return nav;
}
