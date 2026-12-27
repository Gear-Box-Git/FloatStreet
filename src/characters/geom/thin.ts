import type { BufferGeometry } from 'three';

/**
 * Takes triangles out where nobody will miss them. Points slide onto a neighbour, the cheapest anywhere on the
 * person first, and every point taken out is remembered: it may never end up further than `cap` from the surface that
 * replaced it. Seams and edges only shorten along themselves, on both sides at once, so no gap can open.
 */
export interface Lean { g: BufferGeometry; /** How much more a slip shows at a height and depth than it does on cloth. */ care?: (y: number, z: number) => number; /** How much it matters that the pattern stays put. */ thread?: number }
/** What a wrong colour, bone or thread is worth in metres. */
const HUE = 0.02, BONE = 0.02;

class Mesh {
  readonly P: ArrayLike<number>; private C: ArrayLike<number>; private U: ArrayLike<number>; private J: ArrayLike<number>; private W: ArrayLike<number>; private N: ArrayLike<number>;
  readonly index: Uint32Array; readonly alive: Uint8Array; /** Points in one place are one knot. */ readonly knot: Int32Array; private members = new Map<number, number[]>(); readonly at: number[][]; private lock: Uint8Array; /** Points already gone, by the triangle that lies over them. */ private gone: (number[] | undefined)[]; readonly stamp: Uint32Array; private care: Float32Array; private base: Uint8Array | undefined; private thread: number;
  private map = new Map<number, number>(); private fan: number[] = []; private dead: number[] = []; private put: [number, number][] = [];
  constructor(o: Lean) {
    const g = o.g, a = g.attributes, n = a.position.count; this.P = a.position.array; this.C = a.color.array; this.U = a.uv.array; this.J = a.skinIndex.array; this.W = a.skinWeight.array; this.N = a.normal.array; this.index = Uint32Array.from(g.index!.array); const T = this.index.length / 3; this.thread = o.thread ?? 0.04; this.base = g.userData.base; this.care = new Float32Array(n).fill(1); if (o.care) for (let i = 0; i < n; i++) this.care[i] = o.care(this.P[i * 3 + 1], this.P[i * 3 + 2]);
    this.alive = new Uint8Array(T).fill(1); this.knot = new Int32Array(n); this.lock = new Uint8Array(n); this.stamp = new Uint32Array(n); this.gone = new Array(T); this.at = Array.from({ length: n }, () => []); const seen = new Map<string, number>(), P = this.P;
    for (let i = 0; i < n; i++) { const k = `${Math.round(P[i * 3] * 2e4)},${Math.round(P[i * 3 + 1] * 2e4)},${Math.round(P[i * 3 + 2] * 2e4)}`, j = seen.get(k); if (j === undefined) { seen.set(k, i); this.knot[i] = i; this.members.set(i, [i]); } else { this.knot[i] = j; this.members.get(j)!.push(i); } }
    for (const m of g.morphAttributes.position ?? []) for (let i = 0; i < n; i++) if (Math.abs(m.getX(i)) + Math.abs(m.getY(i)) + Math.abs(m.getZ(i)) > 2e-5) this.lock[this.knot[i]] = 1;
    for (let t = 0; t < T; t++) for (let k = 0; k < 3; k++) this.at[this.knot[this.index[t * 3 + k]]].push(t);
  }
  /** Knots next to this one, with how many triangles lie on the way there. */
  ring(u: number): Map<number, number> { const m = new Map<number, number>(); for (const t of this.at[u]) for (let k = 0; k < 3; k++) { const v = this.knot[this.index[t * 3 + k]]; if (v !== u) m.set(v, (m.get(v) ?? 0) + 1); } return m; }
  free(u: number): boolean { return this.knot[u] === u && !this.lock[u] && this.at[u].length > 0; }
  private normal(a: number, b: number, c: number, out: Float64Array): number {
    const P = this.P, ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2];
    out[0] = uy * vz - uz * vy; out[1] = uz * vx - ux * vz; out[2] = ux * vy - uy * vx; const l = Math.hypot(out[0], out[1], out[2]); if (l > 1e-14) { out[0] /= l; out[1] /= l; out[2] /= l; } return l / 2;
  }
  private n0 = new Float64Array(3); private n1 = new Float64Array(3);
  /** Quick guess at what moving `u` onto `v` costs: how far `v` lies off the planes round `u`. */
  guess(u: number, v: number): number { const P = this.P; let e = 0; for (const t of this.at[u]) { const i = t * 3, a = this.index[i]; if (this.normal(a, this.index[i + 1], this.index[i + 2], this.n0) < 1e-12) continue; const d = Math.abs((P[v * 3] - P[a * 3]) * this.n0[0] + (P[v * 3 + 1] - P[a * 3 + 1]) * this.n0[1] + (P[v * 3 + 2] - P[a * 3 + 2]) * this.n0[2]); if (d > e) e = d; } return e * 0.5 * this.care[u] + 1e-4 * Math.hypot(P[u * 3] - P[v * 3], P[u * 3 + 1] - P[v * 3 + 1], P[u * 3 + 2] - P[v * 3 + 2]); }
  private hit: [number, number, number, number] = [0, 0, 0, 0];
  /** Nearest place on a triangle: distance squared and shares of its corners. */
  private near(q: number, a: number, b: number, c: number): void {
    const P = this.P, h = this.hit, ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2], x0 = P[b * 3] - ax, x1 = P[b * 3 + 1] - ay, x2 = P[b * 3 + 2] - az, y0 = P[c * 3] - ax, y1 = P[c * 3 + 1] - ay, y2 = P[c * 3 + 2] - az, p0 = P[q * 3] - ax, p1 = P[q * 3 + 1] - ay, p2 = P[q * 3 + 2] - az;
    const xx = x0 * x0 + x1 * x1 + x2 * x2, xy = x0 * y0 + x1 * y1 + x2 * y2, yy = y0 * y0 + y1 * y1 + y2 * y2, px = p0 * x0 + p1 * x1 + p2 * x2, py = p0 * y0 + p1 * y1 + p2 * y2, den = xx * yy - xy * xy; let s = -1, t = -1; if (den > 1e-18) { s = (px * yy - py * xy) / den; t = (py * xx - px * xy) / den; }
    if (s < 0 || t < 0 || s + t > 1) { let best = Infinity, bs = 0, bt = 0; const go = (i: number, j: number) => { const d = (p0 - i * x0 - j * y0) ** 2 + (p1 - i * x1 - j * y1) ** 2 + (p2 - i * x2 - j * y2) ** 2; if (d < best) { best = d; bs = i; bt = j; } }, cl = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x); go(xx ? cl(px / xx) : 0, 0); go(0, yy ? cl(py / yy) : 0); const l = xx + yy - 2 * xy, k = l ? cl((py - px - xy + xx) / l) : 0; go(1 - k, k); s = bs; t = bt; }
    h[0] = (p0 - s * x0 - t * y0) ** 2 + (p1 - s * x1 - t * y1) ** 2 + (p2 - s * x2 - t * y2) ** 2; h[1] = 1 - s - t; h[2] = s; h[3] = t;
  }
  private other(q: number, c: ArrayLike<number>, f: [number, number, number, number]): number {
    let hue = 0, bone = 0; const { C, U, J, W } = this; for (let k = 0; k < 3; k++) hue = Math.max(hue, Math.abs(C[q * 3 + k] - f[1] * C[c[0] * 3 + k] - f[2] * C[c[1] * 3 + k] - f[3] * C[c[2] * 3 + k]));
    const uv = Math.hypot(U[q * 2] - f[1] * U[c[0] * 2] - f[2] * U[c[1] * 2] - f[3] * U[c[2] * 2], U[q * 2 + 1] - f[1] * U[c[0] * 2 + 1] - f[2] * U[c[1] * 2 + 1] - f[3] * U[c[2] * 2 + 1]);
    for (let k = 0; k < 4; k++) { const b = J[q * 4 + k], w = W[q * 4 + k]; if (!w) continue; let o = 0; for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) if (J[c[j] * 4 + i] === b) o += W[c[j] * 4 + i] * f[j + 1]; bone += Math.abs(w - o); }
    return hue * HUE + bone * BONE + uv * this.thread;
  }
  /** Trimmings lie a hair above the cloth, so cloth would rather sink and trimmings would rather rise: the other way counts for more. */
  private tilt(q: number, c: number[], f: number[]): number { const { P, N } = this; let s = 0; for (let k = 0; k < 3; k++) s += (P[q * 3 + k] - f[1] * P[c[0] * 3 + k] - f[2] * P[c[1] * 3 + k] - f[3] * P[c[2] * 3 + k]) * N[q * 3 + k]; return this.base && (this.base[q] ? s < 0 : s > 0) ? 3 : 1; }
  /** Works out the slip if `u` moves onto `v`, or Infinity if it must not. Leaves the plan ready for `go`. */
  plan(u: number, v: number, cap: number): number {
    const { knot, index, map, fan, dead, put } = this, ru = this.ring(u), way = ru.get(v); if (!way) return Infinity;
    // An odd number of triangles on the way means an edge: points there may only move along it.
    const rim: number[] = []; for (const [w, c] of ru) if (c !== 2) rim.push(w); if (rim.length && (rim.length !== 2 || way === 2)) return Infinity;
    let both = 0; const rv = this.ring(v); for (const w of ru.keys()) if (rv.has(w)) both++; if (both !== way) return Infinity;
    map.clear(); fan.length = dead.length = put.length = 0;
    for (const t of this.at[u]) { let a = -1, b = -1; for (let k = 0; k < 3; k++) { const i = index[t * 3 + k]; if (knot[i] === u) a = i; else if (knot[i] === v) b = i; } if (b < 0) fan.push(t); else { dead.push(t); const m = map.get(a); if (m !== undefined && m !== b) return Infinity; map.set(a, b); } }
    const { n0, n1, N, hit } = this, cs: number[][] = [];
    for (const t of fan) {
      const c = [index[t * 3], index[t * 3 + 1], index[t * 3 + 2]], was = this.normal(c[0], c[1], c[2], n0); for (let k = 0; k < 3; k++) if (knot[c[k]] === u) { const m = map.get(c[k]); if (m === undefined) return Infinity; c[k] = m; }
      if (this.normal(c[0], c[1], c[2], n1) < 1e-9 || (was > 1e-12 && n0[0] * n1[0] + n0[1] * n1[1] + n0[2] * n1[2] < 0.7)) return Infinity; let l = 0; for (const i of c) l += N[i * 3] * n1[0] + N[i * 3 + 1] * n1[1] + N[i * 3 + 2] * n1[2]; if (l < 1) return Infinity; cs.push(c);
    }
    if (!fan.length) return Infinity; let worst = 0; const lim = cap / this.care[u];
    if (rim.length) { const w = rim[0] === v ? rim[1] : rim[0]; this.near(u, v, w, w); worst = Math.sqrt(hit[0]) * 1.5; if (worst > lim) return Infinity; }
    const lay = (q: number): boolean => { let best = Infinity, to = 0; const f: [number, number, number, number] = [0, 0, 0, 0]; for (let i = 0; i < cs.length; i++) { this.near(q, cs[i][0], cs[i][1], cs[i][2]); if (hit[0] < best) { best = hit[0]; to = i; for (let k = 0; k < 4; k++) f[k] = hit[k]; } } const e = Math.sqrt(best) * this.tilt(q, cs[to], f) + this.other(q, cs[to], f) * (this.members.get(knot[q])!.length > 1 ? 0.5 : 1); if (e > worst) worst = e; put.push([q, fan[to]]); return e <= lim; };
    if (!lay(u)) return Infinity; for (const list of [fan, dead]) for (const t of list) for (const q of this.gone[t] ?? []) if (!lay(q)) return Infinity;
    return worst * this.care[u];
  }
  /** Carries out the last plan. Gives back how many triangles went. */
  go(u: number, v: number): number {
    const { index, knot, map, fan, dead, at } = this; for (const w of this.ring(u).keys()) this.stamp[w]++;
    for (const t of dead) { this.alive[t] = 0; this.gone[t] = undefined; for (let k = 0; k < 3; k++) { const x = knot[index[t * 3 + k]]; if (x !== u) at[x] = at[x].filter((o) => o !== t); } }
    for (const t of fan) { this.gone[t] = undefined; for (let k = 0; k < 3; k++) { const m = map.get(index[t * 3 + k]); if (m !== undefined && knot[index[t * 3 + k]] === u) index[t * 3 + k] = m; } at[v].push(t); }
    for (const [q, t] of this.put) (this.gone[t] ??= []).push(q); at[u] = []; return dead.length;
  }
  write(g: BufferGeometry): void { const keep: number[] = [], kept: number[] = [], tags = g.userData.tags as Uint8Array; for (let t = 0; t < this.alive.length; t++) if (this.alive[t]) { keep.push(this.index[t * 3], this.index[t * 3 + 1], this.index[t * 3 + 2]); kept.push(tags[t]); } g.setIndex(keep); g.userData.tags = Uint8Array.from(kept); }
}

/** Smallest first. */
class Heap {
  private k: number[] = []; private v: number[] = []; get size(): number { return this.k.length; }
  push(k: number, v: number): void { const K = this.k, V = this.v; let i = K.length; K.push(k); V.push(v); while (i) { const p = (i - 1) >> 1; if (K[p] <= k) break; K[i] = K[p]; V[i] = V[p]; i = p; } K[i] = k; V[i] = v; }
  pop(): [number, number] { const K = this.k, V = this.v, k = K[0], v = V[0], a = K.pop()!, b = V.pop()!, n = K.length; if (n) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= n) break; if (c + 1 < n && K[c + 1] < K[c]) c++; if (K[c] >= a) break; K[i] = K[c]; V[i] = V[c]; i = c; } K[i] = a; V[i] = b; } return [k, v]; }
}

/** Brings all of these down to `target` triangles between them, or as near as `cap` metres allows. Gives back the largest slip. */
export function thin(list: Lean[], target: number, cap: number): number {
  const ms = list.map((o) => new Mesh(o)); let left = ms.reduce((n, m) => n + m.alive.length, 0), most = 0; if (left <= target) return 0;
  // Each point waits with its best move. If that turns out to be impossible, the next one takes its place.
  const heap = new Heap(), jobs: { m: number; u: number; s: number; moves: [number, number][]; at: number; sure: boolean }[] = [];
  const next = (id: number) => { const j = jobs[id], mv = j.moves[++j.at]; j.sure = false; if (mv && mv[1] < cap) heap.push(mv[1], id); };
  const offer = (m: number, u: number) => { const M = ms[m]; if (!M.free(u)) return; const moves: [number, number][] = []; for (const v of M.ring(u).keys()) moves.push([v, M.guess(u, v)]); moves.sort((a, b) => a[1] - b[1]); next(jobs.push({ m, u, s: M.stamp[u], moves, at: -1, sure: false }) - 1); };
  ms.forEach((m, i) => { for (let u = 0; u < m.knot.length; u++) offer(i, u); });
  while (left > target && heap.size) {
    const [cost, id] = heap.pop(), j = jobs[id], { m, u } = j, M = ms[m]; if (M.stamp[u] !== j.s || !M.free(u)) continue; const v = j.moves[j.at][0];
    const e = M.plan(u, v, cap); if (e > cap) { next(id); continue; }
    // Dearer than it looked: it goes back in the queue, unless another move now looks better.
    if (!j.sure && e > cost * 1.3 + 5e-5) { const o = j.moves[j.at + 1]; if (o && o[1] < e) { j.moves.push([v, e]); j.moves.sort((a, b) => a[1] - b[1]); j.moves.splice(j.moves.findIndex((x) => x[0] === v && x[1] === cost), 1); j.at--; next(id); } else { j.moves[j.at][1] = e; j.sure = true; heap.push(e, id); } continue; }
    const near = [...M.ring(u).keys()]; left -= M.go(u, v); most = Math.max(most, e); for (const w of near) offer(m, w);
  }
  ms.forEach((m, i) => m.write(list[i].g)); return most;
}
