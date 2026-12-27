import type { BodySurf } from './body';
import { blendW, tidy, type Buf, type Vert, type W } from './buf';
import { B, type Measures } from './rig';
import { num, step, type V3 } from './vec';

/**
 * How layers stay in order. Once a garment is cut, the cloth of its outside is measured as a radius by height and
 * angle, round the trunk and along each arm. Everything cut after it is eased inside that, takes its bones from it so
 * the two move as one, and is left out where nobody could see it. Below a hem the inner cloth swings back to its own shape.
 */
const TURN = Math.PI * 2, STEP = 0.01, FAR = 0.24;
/** Room kept between two layers, and the depth everything that would stick out is folded into, in metres. */
const GAP = 0.009, FOLD = 0.012;
/** How far past a hem the inner cloth is still held, so that a face which crosses the hem cannot cut through it. */
const HOLD = 0.015;
const ARMS = [0, 1].map((s) => new Set(['swing', 'upper', 'fore', 'twist', 'hand'].map((b) => B[b + (s ? 'R' : 'L')])));
const armShare = (w: W, s: 0 | 1): number => w.reduce((n, [b, k]) => n + (ARMS[s].has(b) ? k : 0), 0);
/** A straight line to measure from. `u` is where angle 0 points and `v` a quarter turn on. */
interface Axis { o: V3; d: V3; u: V3; v: V3; from: number; to: number; cols: number; /** Skirts swing, so they get this much more room by the knee. */ swing: number; hip: number }
export interface Facing { buf: Buf; /** Which triangles, as places in its list. */ from: number; to: number; arm?: 0 | 1 }

/** Outside of one garment round one axis. */
export class Wrap {
  readonly rows: number; readonly R: Float32Array; readonly tri: Int32Array; private bary: Float32Array; private src: Int32Array; /** How many steps of cloth lie below each place that is well covered on its other sides, plus one. */ private deep: Uint8Array; private any = false; private faces: Vert[] = [];
  constructor(readonly x: Axis) { const n = (this.rows = Math.ceil((x.to - x.from) / STEP)) * x.cols; this.R = new Float32Array(n); this.tri = new Int32Array(n).fill(-1); this.bary = new Float32Array(n * 2); this.src = new Int32Array(n).fill(-1); this.deep = new Uint8Array(n); }
  polar(p: V3): [number, number, number] { const { o, d, u, v } = this.x, x = p[0] - o[0], y = p[1] - o[1], z = p[2] - o[2], a = x * u[0] + y * u[1] + z * u[2], b = x * v[0] + y * v[1] + z * v[2]; return [x * d[0] + y * d[1] + z * d[2], (Math.atan2(b, a) / TURN + 1) % 1, Math.hypot(a, b)]; }
  add(a: Vert, b: Vert, c: Vert): void {
    const { cols, from } = this.x, q = [a, b, c].map((v) => { const [h, t, r] = this.polar(v.p); return [(h - from) / STEP - 0.5, t * cols - 0.5, r]; });
    for (const i of [1, 2]) q[i][1] -= Math.round((q[i][1] - q[0][1]) / cols) * cols; const [A, B2, C] = q, lo = Math.min(A[1], B2[1], C[1]), hi = Math.max(A[1], B2[1], C[1]); if (hi - lo > cols / 4) return;
    const area = (B2[0] - A[0]) * (C[1] - A[1]) - (B2[1] - A[1]) * (C[0] - A[0]); if (Math.abs(area) < 1e-9) return; const id = this.faces.length; let used = false;
    for (let i = Math.max(0, Math.ceil(Math.min(A[0], B2[0], C[0]))); i <= Math.min(this.rows - 1, Math.max(A[0], B2[0], C[0])); i++) for (let j = Math.ceil(lo); j <= hi; j++) {
      const s = ((B2[0] - i) * (C[1] - j) - (B2[1] - j) * (C[0] - i)) / area, t = ((C[0] - i) * (A[1] - j) - (C[1] - j) * (A[0] - i)) / area; if (s < -1e-6 || t < -1e-6 || s + t > 1 + 1e-6) continue;
      const n = i * cols + ((j % cols) + cols) % cols, r = s * A[2] + t * B2[2] + (1 - s - t) * C[2]; if (r > this.R[n]) { this.R[n] = r; this.tri[n] = id; this.bary[n * 2] = s; this.bary[n * 2 + 1] = t; used = true; }
    }
    if (used) { this.faces.push(a, b, c); this.any = true; }
  }
  /** Works out the nearest cloth for every empty place, and which places are so far inside that nothing there can be seen. */
  close(o: { high: number; side: number }): boolean {
    if (!this.any) return false; const { cols, from, hip } = this.x, { rows, src, tri } = this, wrap = (j: number) => ((j % cols) + cols) % cols;
    const far = new Float32Array(src.length).fill(FAR + STEP), reach = Math.ceil(FAR / STEP); let r0 = rows, r1 = 0; for (let n = 0; n < src.length; n++) if (tri[n] >= 0) { src[n] = n; const i = Math.floor(n / cols); if (i < r0) r0 = i; if (i > r1) r1 = i; }
    r0 = Math.max(0, r0 - reach); r1 = Math.min(rows - 1, r1 + reach);
    const near = (n: number, i: number, i2: number, j2: number) => { if (i2 < 0 || i2 >= rows) return; const s = src[i2 * cols + wrap(j2)]; if (s < 0 || s === src[n]) return; const g = this.gap(n, s, i); if (g < far[n]) { far[n] = g; src[n] = s; } };
    for (let k = 0; k < 2; k++) for (const dir of [1, -1]) for (let e = r0; e <= r1; e++) { const i = dir > 0 ? e : r0 + r1 - e; for (let f = 0; f < cols * 2; f++) { const j = wrap(dir > 0 ? f : -f), n = i * cols + j; if (tri[n] >= 0) continue; near(n, i, i - dir, j); near(n, i, i - dir, j - 1); near(n, i, i - dir, j + 1); near(n, i, i, j - dir); } }
    const top = Math.round(o.high / STEP);
    for (let j = 0; j < cols; j++) for (let i = 0, up = 0; i < rows - top; i++) {
      const n = i * cols + j; if (tri[n] < 0) { up = 0; continue; } up++; const w = Math.min(cols >> 2, Math.ceil((from + i * STEP < hip - 0.1 ? 0.012 : o.side) / (this.R[n] * TURN / cols))); let ok = true;
      for (let a = 1; ok && a <= top; a++) ok = tri[n + a * cols] >= 0; for (let b = 1; ok && b <= w; b++) ok = tri[i * cols + wrap(j - b)] >= 0 && tri[i * cols + wrap(j + b)] >= 0; this.deep[n] = ok ? up : 0;
    }
    return true;
  }
  /** Middle height of its lowest edge. */
  hem(): number | null { const { cols, from } = this.x, low: number[] = []; for (let j = 0; j < cols; j++) for (let i = 0; i < this.rows; i++) if (this.tri[i * cols + j] >= 0) { low.push(from + i * STEP); break; } low.sort((a, b) => a - b); return low.length ? low[low.length >> 1] : null; }
  private gap(n: number, s: number, i: number): number { const { cols } = this.x, dj = Math.abs((n % cols) - (s % cols)), up = i - Math.floor(s / cols); return Math.hypot(up * STEP * (up > 0 ? 3 : 1), Math.min(dj, cols - dj) * (this.R[s] * TURN) / cols); }
  private bones(s: number): W { const f = this.tri[s], u = this.bary[s * 2], v = this.bary[s * 2 + 1], w: W = []; [u, v, 1 - u - v].forEach((k, i) => { for (const [b, x] of this.faces[f + i].w) w.push([b, x * k]); }); return tidy(w); }
  /** How far a face can cut across a bend: its corners turn with their bones, but it stays flat between them. */
  private sag(s: number): number { const f = this.tri[s], k = [this.bary[s * 2], this.bary[s * 2 + 1], 0]; k[2] = 1 - k[0] - k[1]; let e = 0; for (const [i, j] of [[0, 1], [1, 2], [0, 2]]) { const a = this.faces[f + i], b = this.faces[f + j]; let d = 0; for (const [n, w] of a.w) d += Math.abs(w - (b.w.find((x) => x[0] === n)?.[1] ?? 0)); for (const [n, w] of b.w) if (!a.w.some((x) => x[0] === n)) d += w; e += k[i] * k[j] * d * 0.5 * Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1], a.p[2] - b.p[2]); } return e; }
  /** Whether a place is under at least this many steps of cloth. */
  under(p: V3, more: number): boolean { const { cols, from } = this.x, [h, t, r] = this.polar(p), i = Math.floor((h - from) / STEP), n = i * cols + (Math.floor(t * cols) % cols); return i >= 0 && i < this.rows && this.deep[n] > more && r < this.R[n]; }
  /** Brings one point inside. */
  ease(v: Vert, body: Wrap | null): void {
    const { cols, from, o, d } = this.x, [h, t, r] = this.polar(v.p), fi = (h - from) / STEP - 0.5, fj = t * cols - 0.5, i = Math.round(fi), n = i * cols + ((Math.round(fj) % cols) + cols) % cols; if (i < 0 || i >= this.rows) return;
    const s = this.src[n]; if (s < 0) return; const off = s === n ? 0 : this.gap(n, s, i); if (off > FAR) return;
    // Between places the outline is a straight line, so nothing inside catches on a step.
    let R = this.R[s]; if (!off) { const i0 = Math.floor(fi), j0 = Math.floor(fj), a = fi - i0, b = fj - j0; let sum = 0, k = 0; for (const [x, y, w] of [[0, 0, (1 - a) * (1 - b)], [1, 0, a * (1 - b)], [0, 1, (1 - a) * b], [1, 1, a * b]]) { const m = (i0 + x) * cols + (((j0 + y) % cols) + cols) % cols; if (i0 + x < 0 || i0 + x >= this.rows || this.tri[m] < 0) continue; sum += this.R[m] * w; k += w; } if (k > 0.3) R = sum / k; }
    // It never goes into the body, however little room there is.
    const skin = body && i < body.rows && body.tri[n] >= 0 ? body.R[n] + 0.002 : 0, most = Math.max(skin + 0.0015, R - GAP - this.sag(s) - this.x.swing * step(this.x.hip, this.x.hip - 0.3, h)), lim = Math.max(skin, most - FOLD), fold = most - lim, over = r - lim, free = off ? step(HOLD, Math.min(FAR, HOLD + 0.1 + Math.max(0, over - fold) * 0.7), off) : 0;
    if (over > 0) { const q = num((lim + fold * (1 - Math.exp(-over / fold))) / r, 1, free), m: V3 = [o[0] + d[0] * h, o[1] + d[1] * h, o[2] + d[2] * h]; v.p = [num(m[0], v.p[0], q), num(m[1], v.p[1], q), num(m[2], v.p[2], q)]; }
    const share = off ? step(HOLD + 0.1, HOLD, off) : 1; if (share > 0.01) v.w = blendW(v.w, this.bones(s), share);
    // Between two striding legs the layers lie edge to edge, so long skirts and trouser legs start at the very hem that hangs over them.
    if (this.deep[n] > (h < this.x.hip - 0.1 ? 0 : 3)) v.out = true;
  }
}
const upright = (m: Measures): Axis => ({ o: [0, 0, -0.01], d: [0, 1, 0], u: [0, 0, 1], v: [1, 0, 0], from: 0, to: m.pit + 0.12, cols: 72, swing: 0.012, hip: m.hip[1] });
/** The bare trunk and legs, measured the same way. */
export function bodyWrap(bs: BodySurf): Wrap {
  const w = new Wrap(upright(bs.m)), V = bs.p.map((p, i): Vert => ({ p, w: bs.w[i], c: p, uv: [0, 0] })); for (const q of bs.quads) { if (q.some((i) => armShare(bs.w[i], 0) + armShare(bs.w[i], 1) > 0.5)) continue; w.add(V[q[0]], V[q[1]], V[q[2]]); w.add(V[q[0]], V[q[2]], V[q[3]]); } return w;
}
export class Shell {
  private trunk: Wrap | null; private arms: (Wrap | null)[];
  constructor(m: Measures, faces: Facing[], axis: (s: 0 | 1) => V3, private body: Wrap) {
    const trunk = new Wrap(upright(m));
    const arms = ([0, 1] as const).map((s) => { const d = axis(s), u: V3 = [0, 0, 1], v: V3 = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]]; return new Wrap({ o: [(s ? -1 : 1) * m.shoulder[0], m.shoulder[1], m.shoulder[2]], d, u, v, from: -0.05, to: m.upper + m.fore + 0.08, cols: 24, swing: 0, hip: 0 }); });
    for (const f of faces) for (let t = f.from; t < f.to; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => f.buf.verts[f.buf.tris[t + k]]);
      if (f.arm !== undefined) arms[f.arm].add(a, b, c); else { trunk.add(a, b, c); for (const s of [0, 1] as const) if (armShare(a.w, s) + armShare(b.w, s) + armShare(c.w, s) > 1.2) arms[s].add(a, b, c); }
    }
    this.trunk = trunk.close({ high: 0.05 * m.k, side: 0.05 }) ? trunk : null; this.arms = arms.map((w) => (w.close({ high: 0.05, side: 0.03 }) ? w : null));
  }
  /** Height of the hem, if it has one below the waist. */
  get hem(): number | null { return this.trunk?.hem() ?? null; }
  /** Skin of the trunk or an arm that this layer covers whatever the pose. */
  covers(p: V3, w: W): boolean { const s = armShare(w, 0) > 0.5 ? 0 : armShare(w, 1) > 0.5 ? 1 : -1; return s < 0 ? !!this.trunk?.under(p, 6) : !!this.arms[s]?.under(p, 4); }
  /** Eases these points in. */
  hold(verts: Vert[], from: number): void { for (let i = from; i < verts.length; i++) { const v = verts[i], s = armShare(v.w, 0) > 0.5 ? 0 : armShare(v.w, 1) > 0.5 ? 1 : -1; if (s < 0) this.trunk?.ease(v, this.body); else this.arms[s]?.ease(v, null); } }
}
