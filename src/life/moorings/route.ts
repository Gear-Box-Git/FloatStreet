/**
 * A way over the water for a floating house. Rafts are turned rectangles, jetties and moored
 * houses are too, so the search runs over place and heading together and nothing is ever clipped.
 */
import { overlaps, type Box } from '@/build/boxes';
import { clamp } from '@/core/util';
import { berthOrigin, BERTHS, WALKWAYS, type Raft } from '@/world/berths';
import type { Pose } from './contracts';

/** Fenders, posts and white caps stick out a little, so keep this much water all round. */
export const MARGIN = 0.4;
/** Skippers like more than that when there is room. */
const COMFORT = 2.4;
const TURNS = 24, TURN = (Math.PI * 2) / TURNS;

export function berthPose(berth: string, raft: Raft): Pose {
  const o = berthOrigin(BERTHS[berth] ?? BERTHS.b1, raft), c = Math.cos(o.rot), s = Math.sin(o.rot);
  return { x: o.x + c * raft.w / 2 + s * raft.d / 2, z: o.z - s * raft.w / 2 + c * raft.d / 2, rot: o.rot };
}
export const boxAt = (p: Pose, raft: Raft, more = 0): Box => ({ x: p.x, z: p.z, w: raft.w + more * 2, d: raft.d + more * 2, rot: p.rot });
export const JETTIES: Box[] = WALKWAYS.map((w) => ({ x: (w.x0 + w.x1) / 2, z: (w.z0 + w.z1) / 2, w: w.x1 - w.x0, d: w.z1 - w.z0, rot: 0 }));

/** Out past here lie the far shore's own moorings and a few sleeping yachts. Nobody tows through somebody's breakfast. */
const SHORES: Box[] = [{ x: -30, z: -111, w: 420, d: 40, rot: 0 }, { x: -115, z: -10, w: 44, d: 200, rot: 0 }];

export interface Route { points: (Pose & { s: number })[]; length: number }
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const mix = (a: Pose, b: Pose, t: number): Pose => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, rot: a.rot + wrap(b.rot - a.rot) * t });

class Waters {
  constructor(private raft: Raft, private solid: Box[]) { this.reach = Math.hypot(raft.w, raft.d) / 2; this.far = solid.map((o) => Math.hypot(o.w, o.d) / 2); }
  private reach: number; private far: number[];
  clear(p: Pose, room = MARGIN): boolean {
    const me = boxAt(p, this.raft, room);
    for (let i = 0; i < this.solid.length; i++) {
      const o = this.solid[i], near = this.reach + room * 1.5 + this.far[i];
      if ((o.x - p.x) ** 2 + (o.z - p.z) ** 2 < near * near && overlaps(me, o, 0)) return false;
    }
    return true;
  }
  /** Effort of a straight stretch, or Infinity if it is blocked. Tight water and going crabwise both cost more. */
  effort(a: Pose, b: Pose): number {
    const d = Math.hypot(b.x - a.x, b.z - a.z), spin = Math.abs(wrap(b.rot - a.rot)), n = Math.max(1, Math.ceil(Math.max(d / 0.35, spin * this.reach / 0.35)));
    let tight = 0;
    for (let i = 1; i <= n; i++) { const p = mix(a, b, i / n); if (!this.clear(p)) return Infinity; if (!this.clear(p, COMFORT)) tight++; }
    const off = d > 0.01 ? Math.abs(Math.sin(2 * (Math.atan2(b.x - a.x, b.z - a.z) - (a.rot + wrap(b.rot - a.rot) / 2)))) : 0;
    return d * (1 + 0.25 * off + 0.9 * tight / n) + spin * 3.5;
  }
}

class Heap {
  private k: number[] = []; private f: number[] = [];
  get size(): number { return this.k.length; }
  push(key: number, f: number): void {
    let i = this.k.length; this.k.push(key); this.f.push(f);
    while (i) { const p = (i - 1) >> 1; if (this.f[p] <= f) break; this.k[i] = this.k[p]; this.f[i] = this.f[p]; i = p; }
    this.k[i] = key; this.f[i] = f;
  }
  pop(): number {
    const top = this.k[0], key = this.k.pop()!, f = this.f.pop()!, n = this.k.length;
    if (n) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= n) break; if (c + 1 < n && this.f[c + 1] < this.f[c]) c++; if (this.f[c] >= f) break; this.k[i] = this.k[c]; this.f[i] = this.f[c]; i = c; } this.k[i] = key; this.f[i] = f; }
    return top;
  }
}

/** Places a metre apart; headings 15 degrees apart. `turning` off keeps the start's heading, which is quick and nearly always enough. */
function search(w: Waters, from: Pose, to: Pose, bounds: { x0: number; z0: number; x1: number; z1: number }, turning: boolean, patience = Infinity): Pose[] | null | 'tired' {
  const step = 1, nx = Math.ceil((bounds.x1 - bounds.x0) / step) + 1, nz = Math.ceil((bounds.z1 - bounds.z0) / step) + 1, nr = turning ? TURNS : 1;
  const i0 = Math.round((from.x - bounds.x0) / step), j0 = Math.round((from.z - bounds.z0) / step);
  const at = (k: number): Pose => { const r = k % nr, c = (k - r) / nr, i = c % nx, j = (c - i) / nx; return { x: from.x + (i - i0) * step, z: from.z + (j - j0) * step, rot: from.rot + r * TURN }; };
  const total = nx * nz * nr, cost = new Float32Array(total).fill(Infinity), back = new Int32Array(total).fill(-1), done = new Uint8Array(total);
  // 0 unknown, 1 blocked, 2 tight, 3 open water.
  const known = new Uint8Array(total);
  const kind = (k: number): number => known[k] || (known[k] = w.clear(at(k)) ? (w.clear(at(k), COMFORT) ? 3 : 2) : 1);
  const heap = new Heap(), start = (j0 * nx + i0) * nr, guess = (p: Pose) => Math.hypot(p.x - to.x, p.z - to.z) + Math.abs(wrap(to.rot - p.rot)) * 3;
  cost[start] = 0; known[start] = 2; heap.push(start, guess(from));
  while (heap.size) {
    const k = heap.pop();
    if (done[k]) continue;
    done[k] = 1;
    if (--patience < 0) return 'tired';
    const p = at(k);
    if (Math.hypot(p.x - to.x, p.z - to.z) < 1.1 && Math.abs(wrap(p.rot - to.rot)) < TURN * 0.6 && w.effort(p, to) < Infinity) {
      const line = [to];
      for (let q = k; q >= 0; q = back[q]) line.push(at(q));
      return line.reverse();
    }
    const r = k % nr, c = (k - r) / nr, i = c % nx, j = (c - i) / nx;
    const visit = (n: number, d: number, off: number, between: number) => {
      const kd = done[n] ? 1 : kind(n);
      if (kd === 1) return;
      // In tight water a corner can catch half way between two good places.
      if (kd === 2 || known[k] === 2) { const q = at(n); for (let m = 1; m <= between; m++) if (!w.clear(mix(p, q, m / (between + 1)))) return; }
      const g = cost[k] + d * (1 + 0.25 * off + (kd === 2 ? 0.9 : 0));
      if (g < cost[n] - 1e-4) { cost[n] = g; back[n] = k; heap.push(n, g + guess(at(n))); }
    };
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      if ((!di && !dj) || i + di < 0 || j + dj < 0 || i + di >= nx || j + dj >= nz) continue;
      visit(((j + dj) * nx + i + di) * nr + r, Math.hypot(di, dj) * step, Math.abs(Math.sin(2 * (Math.atan2(di, dj) - p.rot))), 3);
    }
    if (turning) for (const dr of [1, nr - 1]) visit(c * nr + ((r + dr) % nr), TURN * 3.5, 0, 6);
  }
  return null;
}

/** Pull the line tight, then round its corners off as wide as the water allows. */
function smooth(w: Waters, line: Pose[]): Pose[] {
  const kept = [line[0]];
  for (let i = 0; i < line.length - 1;) {
    let to = i + 1, spent = w.effort(line[i], line[i + 1]);
    let sum = spent;
    for (let j = i + 2; j < line.length; j++) { sum += w.effort(line[j - 1], line[j]); const e = w.effort(line[i], line[j]); if (e <= sum * 1.02 + 0.01) { to = j; spent = e; } else if (j > to + 24) break; }
    kept.push(line[to]); i = to;
  }
  const out: Pose[] = [kept[0]];
  for (let i = 1; i < kept.length - 1; i++) {
    const p = kept[i], a = kept[i - 1], b = kept[i + 1], la = Math.hypot(p.x - a.x, p.z - a.z), lb = Math.hypot(b.x - p.x, b.z - p.z);
    let bend: Pose[] | null = null;
    for (let r = Math.min(11, la * 0.5, lb * 0.5); r > 0.3 && !bend; r *= 0.7) {
      const q0 = mix(p, a, r / la), q1 = mix(p, b, r / lb), n = Math.max(4, Math.ceil(r * 5));
      const arc = Array.from({ length: n + 1 }, (_, k) => mix(mix(q0, p, k / n), mix(p, q1, k / n), k / n));
      if (arc.every((q) => w.clear(q)) && w.effort(out.at(-1)!, arc[0]) < Infinity) bend = arc;
    }
    out.push(...(bend ?? [p]));
  }
  out.push(kept.at(-1)!);
  return out;
}

/** Even points along a line of poses, with how far along each one is. A turn on the spot counts as a little distance. */
export function measured(line: Pose[], step = 0.5): Route {
  const points: Route['points'] = [{ ...line[0], s: 0 }];
  let s = 0, rot = line[0].rot;
  for (let i = 1; i < line.length; i++) {
    const a = { ...line[i - 1], rot }, b = line[i], d = Math.hypot(b.x - a.x, b.z - a.z) + Math.abs(wrap(b.rot - a.rot)) * 3, n = Math.max(1, Math.ceil(d / step));
    if (d < 1e-6) continue;
    for (let k = 1; k <= n; k++) points.push({ ...mix(a, b, k / n), s: s + d * k / n });
    s += d; rot = points.at(-1)!.rot;
  }
  return { points, length: s };
}
export function along(r: Route, s: number): Pose {
  const p = r.points;
  let lo = 0, hi = p.length - 1;
  if (s <= 0 || !hi) return p[0];
  if (s >= r.length) return p[hi];
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (p[m].s <= s) lo = m; else hi = m; }
  return mix(p[lo], p[hi], (s - p[lo].s) / Math.max(1e-6, p[hi].s - p[lo].s));
}

/**
 * From one mooring to another round everything in `solid` (jetties are added here). Null when the
 * house is hemmed in, which only the very largest rafts ever are.
 */
export function route(from: Pose, to: Pose, raft: Raft, solid: Box[]): Route | null {
  const all = [...JETTIES, ...solid], w = new Waters(raft, [...all, ...SHORES]), pad = 24;
  const bounds = {
    x0: Math.min(from.x, to.x, ...all.map((o) => o.x - o.w / 2)) - pad, x1: Math.max(from.x, to.x, ...all.map((o) => o.x + o.w / 2)) + pad,
    z0: Math.min(from.z, to.z, ...all.map((o) => o.z - o.d / 2)) - pad, z1: Math.max(from.z, to.z, ...all.map((o) => o.z + o.d / 2)) + pad,
  };
  const flip = (l: Pose[] | null | 'tired') => (l && l !== 'tired' ? l.reverse() : null);
  let line = Math.abs(wrap(from.rot - to.rot)) < 0.01 ? search(w, from, to, bounds, false) ?? flip(search(w, to, from, bounds, false)) : null;
  if (!line) {
    // A tight mooring is quick to give up on from the inside and slow from the outside, so try both ends in turn.
    line = search(w, from, to, bounds, true, 30_000);
    if (line === 'tired') { const back = search(w, to, from, bounds, true, 30_000); line = back === 'tired' ? search(w, from, to, bounds, true) ?? flip(search(w, to, from, bounds, true)) : flip(back); }
  }
  if (!line || line === 'tired') return null;
  const r = measured(smooth(w, line));
  sway(r, w);
  return r;
}

/** Out on open water a towed house swings its front a little into the turn. Back at a mooring it lies straight. */
function sway(r: Route, w: Waters): void {
  const p = r.points, want = p.map((q, i) => {
    const a = p[Math.max(0, i - 5)], b = p[Math.min(p.length - 1, i + 5)], dx = b.x - a.x, dz = b.z - a.z;
    if (Math.hypot(dx, dz) < 0.5) return 0;
    const ease = clamp(Math.min(q.s, r.length - q.s) / 10);
    // Towards the way it is going, but only so far; going backwards it swings its stern instead.
    const off = wrap(Math.atan2(dx, dz) - q.rot);
    return Math.sin(off) * (Math.cos(off) >= -0.2 ? 1 : -1) * 0.62 * ease * ease;
  });
  // Rafts are slow to swing, so spread each one out.
  const soft = want.map((_, i) => { let sum = 0, n = 0; for (let k = -12; k <= 12; k++) { const v = want[i + k]; if (v !== undefined) { sum += v; n++; } } return sum / n; });
  p.forEach((_, i) => { soft[i] *= Math.min(1, i / 8, (p.length - 1 - i) / 8); });
  for (let lean = 1; lean > 0.05; lean *= 0.7) {
    if (!p.every((q, i) => w.clear({ x: q.x, z: q.z, rot: q.rot + soft[i] * lean }))) continue;
    p.forEach((q, i) => { q.rot += soft[i] * lean; });
    return;
  }
}
export const free = (p: Pose, raft: Raft, solid: Box[], room = 0): boolean => new Waters(raft, [...JETTIES, ...solid, ...SHORES]).clear(p, room);
