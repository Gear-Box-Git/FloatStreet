import type { Look } from '@/core/types';
import { Registry } from '@/core/registry';
import type { HeadSurf } from './head';
import { Buf, rgb, tint, type RGB, type W } from './buf';
import { B } from './rig';
import { hairline } from './hairline';
import { rng } from '@/core/util';
import { add, cross, dot, len, mad, mix, mul, norm, num, path, sat, step, sub, type V3 } from './vec';

/**
 * Grows hair in head centimetres (chin at 0, crown at 24). Most styles are pelts: one smooth sheet that follows
 * the way the hair is combed, with soft grooves between strands. Ropes make locs, tails and buns, plaits are three
 * ropes over and under each other, and locks add loose ends. Shells follow the skull for curls and clippers.
 */
export type Place = (p: V3) => V3;
/** One column of a pelt. h is 0 in the groove between two strands and 1 on top of one, r is that strand's own chance. */
export interface Strand { u: number; h: number; r: number }
/** Middle of the head: directions are measured from here. */
export const MID: V3 = [0, 13, -0.8];
export interface Under { /** Bare body points and faces, in metres. */ p: V3[]; quads: number[][]; /** Cloth on top of it, in centimetres. */ pad: number }
type Mat = 'straight' | 'curly' | 'plaited';
interface Paint { mat?: Mat; colour?: (t: number, s: Strand, p: V3) => RGB; w?: (p: V3) => W }
export class Barber {
  readonly straight = new Buf(); readonly curly = new Buf(); /** Fine braiding, drawn by its own surface. */ readonly plaited = new Buf();
  readonly root: RGB; readonly main: RGB; readonly tip: RGB; /** The tie, bead or clip. */ readonly tie: RGB;
  constructor(readonly head: HeadSurf, readonly look: Look, private defaults: Record<string, number>, readonly skin: RGB, tag: number, private squash: { front: number; back: number; out: number; open?: boolean } | null, private under: Under | null = null, /** Share of the usual detail. */ private fine = 1) {
    this.main = rgb(look.c[0]); this.tip = rgb(look.c[1]); this.root = tint(this.main, [0, 0, 0], 0.45); this.tie = rgb(look.c[2]); this.straight.tag = this.curly.tag = this.plaited.tag = tag * 4;
  }
  s(id: string): number { return this.look.shape[id] ?? this.defaults[id] ?? 0.5; }

  /** Skull point in head centimetres. */
  skull(a: number, y: number, out = 0): V3 { const p = this.head.skull(a, Math.min(23.7, y), out * 0.01 * (this.head.scale / 0.01)), o = this.head.place([0, 0, 0]), k = this.head.scale; return [(p[0] - o[0]) / k, (p[1] - o[1]) / k, (p[2] - o[2]) / k]; }
  /** Like `skull`, but below the ears it falls straight down instead of following the neck. */
  fall(a: number, y: number, out: number): V3 {
    if (y >= 11) return this.skull(a, y, out);
    const p = this.skull(a, 11, out); return [p[0], y, p[2]];
  }
  private radii: Float64Array | null = null;
  /** The skull as a distance from MID in every direction, worked out once: 37 columns round, 26 rows up from -60 degrees. */
  private measure(): Float64Array {
    const T = new Float64Array(37 * 26), rad = Math.PI / 180;
    for (let i = 0; i < 36; i++) for (let j = 0; j < 26; j++) {
      const az = i * 10 * rad, el = (j * 6 - 60) * rad; let a = az, y = 13 + 10 * Math.sin(el), r = 10;
      for (let k = 0; k < 7; k++) { const p = this.skull(a, y), x = p[0], z = p[2] - MID[2]; r = Math.hypot(x, p[1] - 13, z); a += Math.atan2(Math.sin(az - Math.atan2(x, z)), Math.cos(az - Math.atan2(x, z))); y = Math.max(0.6, 13 + Math.sin(el) * r); }
      T[j * 37 + i] = r;
    }
    // Every column meets at the crown, so the last rows are eased into one height.
    for (let i = 0; i < 36; i++) for (let j = 22; j < 26; j++) T[j * 37 + i] = num(T[21 * 37 + i], 10.9, step(21, 25, j));
    for (let j = 0; j < 26; j++) T[j * 37 + 36] = T[j * 37]; return T;
  }
  private reach(d: V3): number {
    const T = (this.radii ??= this.measure()), i = (((Math.atan2(d[0], d[2]) / (Math.PI * 2)) % 1) + 1) % 1 * 36, j = sat((Math.asin(Math.max(-1, Math.min(1, d[1]))) * 57.29578 + 60) / 150) * 25, i0 = Math.min(35, Math.floor(i)), j0 = Math.min(24, Math.floor(j)), u = i - i0, v = j - j0, at = (a: number, b: number) => T[(j0 + b) * 37 + i0 + a];
    return (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v;
  }
  /** Skull point in a direction from MID. */
  on(d: V3, out = 0): V3 { const n = norm(d); return mad(MID, n, this.reach(n) + out); }
  /** Direction of a point on the skull by angle from the front and height. */
  to(a: number, y: number): V3 { return norm(sub(this.skull(a, y), MID)); }

  private field: Float64Array | null | undefined;
  /** Front and back of the shoulders on a grid of whole centimetres. */
  private torso(): Float64Array | null {
    if (this.field !== undefined) return this.field; const u = this.under; if (!u) return (this.field = null);
    const F = new Float64Array(61 * 41 * 2).fill(NaN), o = this.head.place([0, 0, 0]), k = this.head.scale, pts = u.p.map((p) => [(p[0] - o[0]) / k, (p[1] - o[1]) / k, (p[2] - o[2]) / k] as V3);
    for (const q of u.quads) {
      const c = q.map((i) => pts[i]); if (!c.some((p) => p[1] > -36 && Math.abs(p[0]) < 30)) continue;
      for (let a = 0; a <= 1; a += 0.2) for (let b = 0; b <= 1; b += 0.2) { const p = mix(mix(c[0], c[1], a), mix(c[3], c[2], a), b), i = Math.round(p[0]) + 30, j = Math.round(p[1]) + 36; if (i < 0 || i > 60 || j < 0 || j > 40) continue; const n = (j * 61 + i) * 2; if (!(F[n] > p[2])) F[n] = p[2]; if (!(F[n + 1] < p[2])) F[n + 1] = p[2]; }
    }
    return (this.field = F);
  }
  /** How far a point must move to be out of the body at some height, 0 if it is clear. */
  private sunk(F: Float64Array, p: V3, drop: number, gap: number): number {
    let f = 0, b = 0, w = 0; const x = p[0] + 30, y = p[1] - drop + 36, i = Math.floor(x), j = Math.floor(y);
    for (const [a, c] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { if (i + a < 0 || i + a > 60 || j + c < 0 || j + c > 40) continue; const n = ((j + c) * 61 + i + a) * 2, s = (a ? x - i : 1 - x + i) * (c ? y - j : 1 - y + j) + 1e-6; if (Number.isNaN(F[n])) continue; f += F[n] * s; b += F[n + 1] * s; w += s; }
    if (w < 0.02) return 0; f = f / w + gap; b = b / w - gap; return p[2] >= f || p[2] <= b ? 0 : (p[2] > -1.8 ? f : b) - p[2];
  }
  /** Lays hair on the chest or the back instead of letting it sink in. It starts to give way a little above the shoulder. */
  clear(p: V3, gap = 0.4): V3 {
    if (p[1] > 4) return p; const F = this.torso(); if (!F) return p; let m = 0;
    for (const [drop, k] of [[0, 1], [1.2, 0.9], [2.4, 0.62], [3.6, 0.3]]) { const d = this.sunk(F, p, drop, gap + this.under!.pad) * k; if (Math.abs(d) > Math.abs(m)) m = d; }
    return m ? [p[0], p[1], p[2] + m] : p;
  }

  /** Height of the hat line at this depth. */
  private brow(p: V3): number { const q = this.squash!; return num(q.front, q.back, sat((8 - p[2]) / 17)); }
  /** Well up inside a closed crown, where no one can look. */
  private capped(p: V3): boolean { return !!this.squash && !this.squash.open && p[1] > this.brow(p) + 1.8; }
  private press(p: V3): V3 {
    const q = this.squash; if (!q) return p;
    // An open band only grips what it goes round: hair springs back above it.
    const line = this.brow(p), k = step(line - 4.5, line - 0.4, p[1]) * (q.open ? step(line + 4.2, line + 1.6, p[1]) : 1); if (!k) return p;
    const d = sub(p, MID), r = len(d) || 1, lim = this.reach(mul(d, 1 / r)) + q.out; if (r <= lim) return p;
    return mad(MID, d, num(1, lim / r, k));
  }
  /** Hair hangs from the head, then rests on neck and shoulders. */
  private bones = (p: V3): W => { const n = step(1.5, -5, p[1]) * 0.8; return n ? [[B.head, 1 - n], [B.neck, n * 0.45], [B.chest, n * 0.55]] : [[B.head, 1]]; };
  beardBones = (p: V3): W => { const j = step(7.4, 3.4, p[1]); return [[B.jaw, j], [B.head, 1 - j]]; };

  vert(p: V3, c: RGB, uv: [number, number], curly = false, w: (p: V3) => W = this.bones): number { const q = this.press(p); return this.put(curly ? this.curly : this.straight, q, c, w(q), uv); }
  private put(b: Buf, q: V3, c: RGB, w: W, uv: [number, number]): number { const i = b.v(this.head.place(q), c, w, uv); if (this.capped(q)) b.verts[i].out = true; return i; }

  /** Sheet of hair. `at(q, a)` places it: q runs 0 at the edge to 1 at the crown. */
  shell(cols: number[], rows: number, at: (q: number, a: number) => V3, o: { curly?: boolean; colour?: (q: number, a: number, p: V3) => RGB; w?: (p: V3) => W; flip?: boolean; keep?: (q: number, a: number) => boolean } = {}): number[][] {
    if (this.fine < 1) { const n = Math.max(16, Math.round((cols.length - 1) * this.fine)), all = cols; if (n < all.length - 1) cols = Array.from({ length: n + 1 }, (_, i) => all[Math.round((i / n) * (all.length - 1))]); rows = Math.max(Math.min(rows, 5), Math.round(rows * this.fine)); }
    const out: number[][] = [];
    for (let r = 0; r <= rows; r++) { const q = r / rows; out.push(cols.map((a) => { const p = at(q, a); return this.vert(p, o.colour?.(q, a, p) ?? tint(this.root, this.main, step(0, 0.35, q)), o.curly ? this.crownUv(p) : [a * 0.085, q * 0.2 + Math.sin(a * 5) * 0.03], o.curly, o.w); })); }
    // Close the crown, where every column meets.
    const crown = Array.from({ length: 16 }, (_, i) => at(1, (i / 16) * Math.PI * 2)), mid = crown.reduce<V3>((s, p) => mad(s, p, 1 / 16), [0, 0, 0]);
    if (mid[1] > 20) { const p: V3 = [mid[0], mid[1] + 0.12, mid[2]], id = this.vert(p, o.colour?.(1, 0, p) ?? this.main, o.curly ? this.crownUv(p) : [0, 0.2], o.curly, o.w); out.push(cols.map(() => id)); }
    (o.curly ? this.curly : this.straight).sheet(out, o.flip, o.keep && ((r, c) => o.keep!(r / rows, cols[c]))); return out;
  }
  /** Mostly triangles facing out: works out which way round a sheet has been laid. */
  private lay(mat: Mat, rows: number[][], P: V3[][], from: (r: number) => V3): void {
    let s = 0; for (let r = 0; r + 1 < P.length; r++) for (let c = 0; c + 1 < P[r].length; c += 2) s += dot(cross(sub(P[r][c + 1], P[r][c]), sub(P[r + 1][c], P[r][c])), sub(P[r][c], from(r)));
    this[mat].sheet(rows, s < 0);
  }
  /**
   * A combed sheet: each strand runs from root (t 0) to tip (t 1). `tuck` turns the far end inwards, so the edge looks
   * as thick as hair and not like paper. `close` gathers every root into one point.
   */
  pelt(ss: Strand[], ts: number[] | number, at: (s: Strand, t: number) => V3, o: Paint & { tuck?: number; close?: boolean; shade?: number; fade?: number; gap?: number } = {}): void {
    if (typeof ts === 'number') ts = Math.max(Math.min(ts, 5), Math.round(ts * this.fine));
    const N = ts, T = typeof N === 'number' ? Array.from({ length: N + 1 }, (_, i) => i / N) : N, mat = o.mat ?? 'straight', P = T.map((t) => ss.map((s) => this.clear(at(s, t), o.gap))), wide = P[P.length >> 1], us = [0], vs = ss.map(() => 0), rows: number[][] = [];
    for (let i = 1; i < ss.length; i++) us.push(us[i - 1] + len(sub(wide[i], wide[i - 1])) * 0.01);
    // Braided and matted sheets are drawn one strand to a repeat.
    const fine = mat === 'plaited' ? 62 : 1; if (mat === 'plaited') { let n = 0; ss.forEach((s, i) => { us[i] = s.h ? n + 0.5 : n++ ? n - 1 : 0; }); }
    if (o.tuck) { const e = P.at(-1)!, b = P.at(-2)!; P.push(e.map((p, i) => { const l = Math.hypot(p[0], p[2] + 1) || 1, up = norm(sub(b[i], p)), k = o.tuck! * Math.min(1, Math.min(i, e.length - 1 - i) * 0.15); return [p[0] * (1 - k / l) + up[0] * 0.2, p[1] + up[1] * 0.35, p[2] - ((p[2] + 1) / l) * k + up[2] * 0.2] as V3; })); }
    if (o.close) { const m = P[0].reduce<V3>((s, p) => mad(s, p, 1 / ss.length), [0, 0, 0]); P.unshift(ss.map(() => add(m, [0, 0.06, 0]))); }
    P.forEach((row, r) => {
      const k = r - (o.close ? 1 : 0), t = k < 0 ? 0 : T[Math.min(k, T.length - 1)], inside = k >= T.length;
      rows.push(row.map((p, i) => { if (r) vs[i] += len(sub(p, P[r - 1][i])) * 0.01; const c = o.colour?.(t, ss[i], p) ?? this.hue(t, ss[i], o.shade, o.fade); return this.lay1(mat, p, inside ? tint(c, [0, 0, 0], 0.55) : c, [us[i], vs[i] * fine], o.w); }));
    });
    this.lay(mat, rows, P, (r) => [0, num(12, P[r][0][1], 0.6), -1]);
  }
  private lay1(mat: Mat, p: V3, c: RGB, uv: [number, number], w: (p: V3) => W = this.bones): number { return this.put(this[mat], this.press(p), c, w(p), uv); }
  /** Colour along a strand: darker at the root and in the grooves, tips in their own colour. `fade` lets skin show through at the root. */
  hue(t: number, s: Strand, shade = 0.45, fade = 0): RGB {
    const c = tint(tint(this.root, this.main, step(-0.1, 0.22, t)), this.tip, step(0.45, 0.95, t)), tone = (s.r - 0.5) * 0.2, lit = tone > 0 ? tint(c, [1, 0.94, 0.86], tone * 0.35) : tint(c, [0, 0, 0], -tone);
    const d = tint(lit, [0, 0, 0], shade * (1 - s.h) * step(0, 0.15, t)); return fade ? tint(this.skin, d, num(1 - fade, 1, step(0, 0.012, t))) : d;
  }
  /** A round, closed length of hair. `out` keeps its flat side turned away from the head, `r` is the radius along it. */
  rope(pts: V3[], r: number | ((t: number) => number), o: Paint & { sides?: number; seg?: number; /** Depth against width. */ flat?: number; bump?: (t: number, g: number) => number; out?: (p: V3) => V3; /** `tip` rounds off the far end only. */ ends?: boolean | 'tip'; uv?: [number, number]; gap?: number } = {}): void {
    const n = Math.max(Math.min(4, o.seg ?? 8), Math.round((o.seg ?? 8) * this.fine)), m = Math.max(Math.min(4, o.sides ?? 6), Math.round((o.sides ?? 6) * this.fine)), R = typeof r === 'number' ? () => r : r, mat = o.mat ?? 'straight', P: V3[][] = [], C: V3[] = [], rows: number[][] = [], V: number[] = [], T: number[] = [];
    const cen = Array.from({ length: n + 1 }, (_, i) => { const p = path(pts, i / n).p; return this.clear(p, R(i / n) * (o.flat ?? 1) + (o.gap ?? 0.1)); }); let l = 0;
    const ring = (c: V3, i: number, k: number, t: number) => {
      const d = norm(sub(cen[Math.min(n, i + 1)], cen[Math.max(0, i - 1)])), rad = o.out ? o.out(c) : sub(c, [0, Math.min(13, c[1]), -1.5]), out = norm(sub(rad, mul(d, dot(rad, d)))), side = cross(d, out);
      P.push(Array.from({ length: m + 1 }, (_, g) => { const a = (g / m) * Math.PI * 2, q = R(t) * k * (o.bump ? 1 + o.bump(t, g % m) : 1); return add(mad(c, side, Math.sin(a) * q), mul(out, Math.cos(a) * q * (o.flat ?? 1))); })); C.push(c); V.push(l); T.push(t);
    };
    for (let i = 0; i <= n; i++) {
      const c = cen[i], t = i / n; if (i) l += len(sub(c, cen[i - 1])) * 0.01;
      if (o.ends !== false && o.ends !== 'tip' && i === 0) ring(mad(c, norm(sub(cen[1], c)), -R(0) * 0.55), 0, 0.02, 0);
      ring(c, i, 1, t);
      if (o.ends !== false && i === n) { l += R(1) * 0.006; ring(mad(c, norm(sub(c, cen[n - 1])), R(1) * 0.6), n, 0.02, 1); }
    }
    const [ku, kv] = o.uv ?? [R(0.5) * 0.0628, 1], hash = Math.abs(Math.sin(pts[0][0] * 12.9 + pts[0][1] * 7.7 + pts[0][2] * 3.1));
    P.forEach((row, i) => rows.push(row.map((p, g) => this.lay1(mat, p, o.colour?.(T[i], { u: g / m, h: o.bump ? o.bump(T[i], g % m) : 0.8, r: hash }, p) ?? this.hue(0.12 + T[i] * 0.88, { u: g / m, h: 0.85, r: hash }), [(g / m) * ku + (mat === 'plaited' ? 0.5 : hash), V[i] * kv + hash], o.w))));
    this.lay(mat, rows, P, (i) => C[i]);
  }
  /** Three strands over and under each other. `r` is half the width of the whole plait. */
  plait(pts: V3[], r: number | ((t: number) => number), o: Paint & { out?: (p: V3) => V3; sides?: number; /** Samples for each crossing. */ fine?: number; gap?: number; turns?: number } = {}): void {
    const R = typeof r === 'number' ? () => r : r, cm = pts.slice(1).reduce((s, p, i) => s + len(sub(p, pts[i])), 0), turns = o.turns ?? Math.max(1, Math.round(cm / (R(0.4) * 3.6))), n = Math.round(turns * (o.fine ?? 7)), face = o.out ?? ((p: V3): V3 => sub(p, [0, Math.min(13, p[1]), -1.5]));
    const spine = Array.from({ length: n + 1 }, (_, i) => { const { p, d } = path(pts, i / n), c = this.clear(p, R(i / n) * 0.75 + (o.gap ?? 0.1)), f = face(c), out = norm(sub(f, mul(d, dot(f, d)))); return { c, d, out, side: cross(d, out) }; });
    for (let k = 0; k < 3; k++) {
      const ph = (k / 3) * Math.PI * 2, line = spine.map((s, i) => { const a = (i / n) * turns * Math.PI * 2 + ph, q = R(i / n); return add(mad(s.c, s.side, Math.sin(a) * q * 0.52), mul(s.out, Math.sin(a * 2) * q * 0.33)); });
      const P: V3[][] = [], m = o.sides ?? 6, rows: number[][] = []; let l = 0;
      line.forEach((c, i) => { const s = spine[i], d = norm(sub(line[Math.min(n, i + 1)], line[Math.max(0, i - 1)])), out = norm(sub(s.out, mul(d, dot(s.out, d)))), side = cross(d, out), q = R(i / n); P.push(Array.from({ length: m + 1 }, (_, g) => { const a = (g / m) * Math.PI * 2; return add(mad(c, side, Math.sin(a) * q * 0.5), mul(out, Math.cos(a) * q * 0.42)); })); });
      P.forEach((row, i) => { const t = i / n, a = t * turns * Math.PI * 2 + ph, deep = 0.5 - 0.5 * Math.sin(a * 2); if (i) l += len(sub(line[i], line[i - 1])) * 0.01; rows.push(row.map((p, g) => this.lay1(o.mat ?? 'straight', p, o.colour?.(t, { u: g / m, h: 1 - deep, r: k / 2 }, p) ?? tint(this.hue(0.12 + 0.88 * t, { u: 0, h: 1, r: 0.5 }), [0, 0, 0], 0.42 * deep + 0.2 * (1 - Math.cos((g / m) * Math.PI * 2)) * 0.5), [(g / m) * R(0.5) * 0.03, l], o.w))); });
      this.lay(o.mat ?? 'straight', rows, P, (i) => line[i]);
    }
  }
  /** A ring round a tail or a bun, in the colour of the tie. */
  band(c: V3, axis: V3, R: number, r: number, colour: RGB = this.tie, n = 14, flat = 1, w?: (p: V3) => W): void {
    const d = norm(axis), x = norm(cross(d, Math.abs(d[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0])), y = cross(d, x), P = Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI * 2, o = add(mul(x, Math.cos(a)), mul(y, Math.sin(a))); return Array.from({ length: 6 }, (_, j) => { const e = (j / 5) * Math.PI * 2; return add(mad(c, o, R + Math.cos(e) * r), mul(d, Math.sin(e) * r * flat)); }); });
    this.lay('straight', P.map((row, i) => row.map((p, j) => this.lay1('straight', p, tint(colour, [0, 0, 0], j === 2 || j === 3 ? 0.35 : 0), [i * 0.004, j * 0.002], w))), P, (i) => { const a = (i / n) * Math.PI * 2; return add(c, mul(add(mul(x, Math.cos(a)), mul(y, Math.sin(a))), R)); });
  }
  /** A coiled bun: a squashed ball whose grooves wind in to the middle. */
  bun(c: V3, axis: V3, R: number, o: { deep?: number; arms?: number; wind?: number; cols?: number; rows?: number; tall?: number } = {}): void {
    const d = norm(axis), x = norm(cross(d, Math.abs(d[1]) > 0.8 ? [0, 0, 1] : [0, 1, 0])), y = cross(d, x), N = o.cols ?? 26, M = o.rows ?? 10, deep = o.deep ?? 0.11, P: V3[][] = [], rows: number[][] = [];
    for (let j = 0; j <= M; j++) {
      const th = 0.02 + (j / M) * Math.PI * 0.86, row: V3[] = [], ids: number[] = [];
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * Math.PI * 2, h = 0.5 + 0.5 * Math.cos(a * (o.arms ?? 2) + th * (o.wind ?? 3.4)), g = h ** 0.6, q = R * (1 - deep + deep * g * step(0, 0.5, th)), p = add(add(mul(x, Math.cos(a) * Math.sin(th) * q), mul(y, Math.sin(a) * Math.sin(th) * q)), mul(d, (Math.cos(th) - (th < 0.4 ? 0.12 * (1 - th / 0.4) : 0)) * q * (o.tall ?? 0.78)));
        row.push(add(c, p)); ids.push(this.lay1('straight', row[i], tint(tint(this.main, this.tip, 0.6), [0, 0, 0], 0.5 * (1 - g) + 0.3 * step(1.9, 2.7, th)), [th * R * 0.01, (i / N) * R * 0.05]));
      }
      P.push(row); rows.push(ids);
    }
    this.lay('straight', rows, P, () => c);
  }
  /** A round cloud of curls. */
  puff(c: V3, R: V3, size = 2.6, cols = 26, nr = 15, fold = 1.5): void {
    const P: V3[][] = [], rows: number[][] = [];
    for (let j = 0; j <= nr; j++) { const th = (j / nr) * Math.PI, row = around(cols).map((a): V3 => { const n: V3 = [Math.sin(th) * Math.sin(a), Math.cos(th), Math.sin(th) * Math.cos(a)], p: V3 = [c[0] + n[0] * R[0], c[1] + n[1] * R[1], c[2] + n[2] * R[2]]; return mad(p, n, (curls(p, size) - 0.5) * fold); }); P.push(row); rows.push(row.map((p) => { const q = curls(p, size), t = Math.max(0, p[1] - c[1]) / R[1], h = Math.hypot(p[0] - c[0], p[2] - c[2]) || 1, k = (th * R[0] * 0.01) / h; return this.lay1('curly', p, tint(tint(this.main, this.tip, 0.5 * sat(t)), [0, 0, 0], 0.6 - 0.6 * q), [(p[0] - c[0]) * k, (p[2] - c[2]) * k]); })); }
    this.lay('curly', rows, P, () => c);
  }

  /** One lock along a path. Wide in the middle, folded down its length, sharp at the tip. */
  lock(pts: V3[], width: number, o: { thick?: number; curly?: boolean; seg?: number; tipAt?: number; blunt?: number; shade?: number; /** Width where it starts, 0 to 1. */ root?: number; centre?: V3; w?: (p: V3) => W } = {}): void {
    const n = o.seg ?? 6, th = o.thick ?? 0.35, c0 = o.centre ?? [0, 12, -1], b = o.curly ? this.curly : this.straight, rows: number[][] = [], h = Math.abs(Math.sin(pts[0][0] * 12.9 + pts[0][1] * 7.7 + pts[0][2] * 3.1)), tone = (o.shade ?? 0) + (h - 0.5) * 0.24;
    const at = (t: number): V3 => { const f = t * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), u = f - i, q = (k: number) => pts[Math.max(0, Math.min(pts.length - 1, k))]; return [0, 1, 2].map((k) => 0.5 * (2 * q(i)[k] + (q(i + 1)[k] - q(i - 1)[k]) * u + (2 * q(i - 1)[k] - 5 * q(i)[k] + 4 * q(i + 1)[k] - q(i + 2)[k]) * u * u + (3 * q(i)[k] - q(i - 1)[k] - 3 * q(i + 1)[k] + q(i + 2)[k]) * u ** 3)) as V3; };
    for (let i = 0; i <= n; i++) {
      const t = i / n, p = at(t), d = norm(sub(at(Math.min(1, t + 0.05)), at(Math.max(0, t - 0.05)))), rad = sub(p, c0), out = norm(sub(rad, mul(d, dot(rad, d)))), side = cross(d, out);
      const w = width * (0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, t * 1.25 + 0.12)) ** 0.7) * (t > 0.7 ? num(1, o.blunt ?? 0.08, ((t - 0.7) / 0.3) ** 1.6) : 1) * 0.5 * num(o.root ?? 1, 1, step(0, 0.3, t));
      const c = tint(tint(this.root, this.main, step(0, 0.3, t)), this.tip, step(0.5, 1, t)), col = tone > 0 ? tint(c, [1, 0.95, 0.9], tone * 0.22) : tint(c, [0, 0, 0], -tone * 1.4), edge = tint(col, [0, 0, 0], 0.3);
      rows.push([[-1, -0.7], [-0.3, 0.45], [0.35, 0.4], [1, -0.7]].map(([x, y]) => this.vert(add(mad(p, side, x * w), mul(out, y * th)), Math.abs(x) === 1 ? edge : col, [0.02 + x * w * 0.01 + h, t * 0.2], o.curly, o.w)));
    }
    b.sheet(rows);
  }
  /** Coils have no grain, so they are mapped outwards from the crown: no seam, little stretch. */
  private crownUv(p: V3): [number, number] { const x = p[0], y = p[1] - 13, z = p[2] + 1, h = Math.hypot(x, z) || 1, t = Math.acos(y / Math.hypot(h, y)) * 0.115; return [(x / h) * t, (z / h) * t]; }
}
export { hairline };
/** Lumps the size of curls: 0 in the creases, 1 on top. */
export function curls(p: V3, size: number): number {
  const q = p.map((x) => x / size), c = q.map(Math.floor); let best = 9;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
    const g = [c[0] + i, c[1] + j, c[2] + k], h = Math.sin(g[0] * 127.1 + g[1] * 311.7 + g[2] * 74.7) * 43758.5, r = (n: number) => { const v = h * n; return v - Math.floor(v); };
    best = Math.min(best, Math.hypot(q[0] - g[0] - r(1), q[1] - g[1] - r(1.37), q[2] - g[2] - r(1.93)));
  }
  return step(0.25, 0.95, 1 - best * best * 1.05);
}
export const around = (n: number, from = 0, to = Math.PI * 2): number[] => Array.from({ length: n + 1 }, (_, i) => num(from, to, i / n));
export interface HairStyle { id: string; grow(b: Barber): void; /** Ears and scalp hidden enough to leave out. */ covers?: boolean; /** Leaves the scalp in place, for heads that show it. */ bare?: boolean }
export const hairStyles = new Registry<HairStyle>('hairStyles');

export const TAU = Math.PI * 2;
/** Angle measured from the front, 0 to π either way. */
export const fromFront = (a: number): number => Math.abs(((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI);
export const aim = (az: number, el: number): V3 => [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
/** Direction by how far to the side and how far over the top from the front: lines run straight back over the head. */
export const lane = (side: number, over: number): V3 => [Math.sin(side), Math.cos(side) * Math.sin(over), Math.cos(side) * Math.cos(over)];
/** The hairline without sideburns, for hair that is pulled back over the tops of the ears. */
export const tidy = (a: number): number => { const x = fromFront(a); return x > 1.02 && x < 1.5 ? Math.max(hairline(a), 12.7 + 14 * (x - 1.16) ** 2) : hairline(a); };
/** Columns for a pelt: n strands of uneven width, each with a groove on either side. */
export function strands(n: number, seed: number, per = 3, from = 0, to = 1): Strand[] {
  const r = rng(seed), w = Array.from({ length: n }, () => 0.72 + r() * 0.56), sum = w.reduce((a, b) => a + b), out: Strand[] = [], shape = per === 2 ? [[0, 0], [0.5, 1]] : per === 3 ? [[0, 0], [0.3, 0.9], [0.7, 0.9]] : [[0, 0], [0.2, 0.75], [0.5, 1], [0.8, 0.75]]; let u = 0;
  for (const x of w) { const own = r(); for (const [f, h] of shape) out.push({ u: num(from, to, (u + x * f) / sum), h, r: own }); u += x; }
  out.push({ u: to, h: 0, r: out[0].r }); return out;
}
/** Bends smoothly from one direction to another, by way of a third if a straight line would cross the face. */
export function bend(p: V3, q: V3, t: number, by?: V3): V3 { const m = by ?? mul(add(p, q), 1 / Math.max(0.35, 1 + dot(p, q))), a = (1 - t) ** 2, b = 2 * t * (1 - t), c = t * t; return norm([0, 1, 2].map((k) => p[k] * a + m[k] * b + q[k] * c) as V3); }

export interface Comb {
  /** Where the parting starts, as an angle from the front, and the direction it ends in. */ part: number; back?: V3; /** Instead of starting at the hairline, for hair with no parting. */ front?: V3;
  /** Angles where the front edges land, on either side of the face. */ open: [number, number];
  /** Height each strand reaches on the head, by angle. */ to?: (a: number) => number;
  /** Where it ends if it hangs down from there. */ drop?: (a: number, s: Strand) => number;
  /** Distance off the scalp: t runs over the head, y is the height. */ out: (a: number, t: number, y: number, s: Strand) => number;
  wave?: (a: number, y: number, s: Strand) => V3; /** How much shorter grooves and some strands are. */ jag?: number;
}
/** Hair combed away from a parting, all the way round. Gives the place of any strand at t, where 0.5 is where it leaves the head if it hangs. */
export function comb(b: Barber, o: Comb): (s: Strand, t: number) => V3 {
  const front = o.front ?? b.to(o.part, hairline(o.part) + 0.1), back = o.back ?? aim(Math.PI + o.part * 0.5, 0.95), [r, l] = o.open;
  return (s, t) => {
    const u = s.u, v = Math.min(1, 2.7 * Math.min(u, 1 - u)), root = bend(front, back, v), a = num(r, TAU - l, u), jag = 1 - (o.jag ?? 0) * (0.45 * (1 - s.h) + 0.55 * s.r);
    if (!o.drop) { const k = t * jag, e = b.to(a, o.to?.(a) ?? 12), d = bend(root, e, k); return b.on(d, o.out(a, k, 13, s)); }
    const e = aim(a, 0), k = Math.min(1, t * 2), d = bend(root, e, k); if (t <= 0.5) { const p = b.on(d, o.out(a, k, 13 + 10 * d[1], s)), w = o.wave?.(a, p[1], s); return w ? add(p, w) : p; }
    const y1 = o.drop(a, s), y = num(13, y1 + (o.jag ?? 0) * 6 * (0.45 * (1 - s.h) + 0.55 * s.r), (t - 0.5) * 2), p = b.on(e, o.out(a, 1, y, s)), w = o.wave?.(a, y, s); return w ? [p[0] + w[0], y + w[1], p[2] + w[2]] : [p[0], y, p[2]];
  };
}
/** Hair pulled from a closed line to one spot, as for a tail or a bun. */
export function gather(b: Barber, line: (u: number) => V3, knot: V3, o: { n: number; seed: number; thick: (t: number, s: Strand) => number; by?: V3; /** `by` only matters to strands that start in front. */ stop?: number; ts?: number[]; mat?: Mat; per?: number; fade?: number; deep?: number; from?: number; to?: number }): void {
  const stop = (o.stop ?? 1.3) / 10.5, k = norm(knot);
  b.pelt(strands(o.n, o.seed, o.per ?? 3, o.from, o.to), o.ts ?? [0, 0.025, 0.1, 0.25, 0.42, 0.6, 0.8, 1], (s, t) => { const p = line(s.u), a = Math.acos(Math.max(-1, Math.min(1, dot(p, k)))), m = o.by && mix(mul(add(p, k), 1 / Math.max(0.35, 1 + dot(p, k))), o.by, step(-0.55, 0.45, p[2])); return b.on(bend(p, k, t * Math.max(0.05, 1 - stop / Math.max(stop, a)), m), 0.07 + (o.thick(t, s) - (o.deep ?? 0.22) * (1 - s.h)) * step(-0.02, 0.1, t)); }, { mat: o.mat, fade: o.fade ?? 0.6 });
}
/** Close, faded cover from the hairline to the crown. `dark` is how much hair shows over skin, by height and angle. */
export function cap(b: Barber, o: { thick?: (a: number, y: number) => number; dark?: (a: number, y: number) => number; line?: (a: number) => number; cols?: number; rows?: number; mat?: 'hair' | 'curl'; soft?: number }): void {
  const line = o.line ?? hairline;
  b.shell(around(o.cols ?? 40), o.rows ?? 8, (q, a) => { const y = num(line(a), 23.75, Math.sin(q * Math.PI * 0.5) ** 1.1); /* The nape curves under, so a sheet needs to stand off further there to clear it. */ return b.skull(a, y, 0.05 + 0.14 * step(10, 7, y) * step(1.7, 2.2, fromFront(a)) + (o.thick?.(a, y) ?? 0.05) * step(-0.05, 0.2, q)); }, { curly: o.mat === 'curl', colour: (q, a, p) => tint(b.skin, tint(b.root, b.main, 0.5), (o.dark?.(a, p[1]) ?? 0.95) * num(o.soft ?? 0.35, 1, step(0, 0.16, q))) });
}
/** A fringe: strands from the crown down over the forehead, between two angles. `lean` combs them sideways. */
export function fringe(b: Barber, o: { from: V3; arc: [number, number]; end: (a: number) => number; out: (t: number, a: number) => number; n: number; seed: number; lean?: number; jag?: number; per?: number; nt?: number; tuck?: number; edge?: number }): void {
  const [a0, a1] = o.arc;
  b.pelt(strands(o.n, o.seed, o.per ?? 3, a0, a1), o.nt ?? 8, (s, t) => { const j = 1 - (o.jag ?? 0.05) * (0.6 * (1 - s.h) + 0.7 * s.r), side = Math.min(1, Math.min(s.u - a0, a1 - s.u) / 0.12), k = t * j; return b.on(bend(o.from, b.to(s.u + (o.lean ?? 0) * k * k, o.end(s.u)), k), o.out(k, s.u) - 0.2 * (1 - s.h) * step(0, 0.3, t) - (o.edge ?? 0.5) * (1 - step(0, 1, side))); }, { tuck: o.tuck ?? 0.35 });
}
/** What shows under hair that is pulled back: full cover, thinning to a soft shadow where sideburns would be. */
export const under = (b: Barber, thick = 0): void => cap(b, { cols: 38, rows: 5, thick: () => thick, dark: (a, y) => num(0.12, 0.9, step(tidy(a) - 1.2, tidy(a) + 0.5, y)) });
/** Edge of one half of the head: up a middle parting from the nape, then round the hairline and back. */
export const half = (b: Barber, side: number) => (u: number): V3 => {
  if (u < 0.42) { const p = bend(b.to(Math.PI, 4.4), b.to(0, hairline(0) + 0.1), u / 0.42, [0, 1.9, -0.45]); return [side * 0.012, p[1], p[2]]; }
  const a = num(0.02, Math.PI - 0.02, (u - 0.42) / 0.58) * side; return b.to(a, tidy(a) + 0.15);
};
