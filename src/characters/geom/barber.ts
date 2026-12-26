import type { Look } from '@/core/types';
import { Registry } from '@/core/registry';
import type { HeadSurf } from './head';
import { Buf, rgb, tint, type RGB, type W } from './buf';
import { B } from './rig';
import { add, cross, dot, mad, mul, norm, num, sat, step, sub, type V3 } from './vec';

/**
 * Grows hair in head centimetres (chin at 0, crown at 24). Styles are built from shells that follow the
 * skull and locks: tapered, folded ribbons that give edges, shine and movement.
 */
export type Place = (p: V3) => V3;
export class Barber {
  readonly straight = new Buf(); readonly curly = new Buf();
  readonly root: RGB; readonly main: RGB; readonly tip: RGB;
  private table: number[] = [];
  constructor(readonly head: HeadSurf, readonly look: Look, private defaults: Record<string, number>, readonly skin: RGB, tag: number, private squash: { front: number; back: number; out: number } | null) {
    this.main = rgb(look.c[0]); this.tip = rgb(look.c[1]); this.root = tint(this.main, [0, 0, 0], 0.45); this.straight.tag = this.curly.tag = tag * 4;
    for (let i = 0; i < 24 * 12; i++) this.table.push(0);
    for (let a = 0; a < 48; a++) for (let y = 1; y < 24; y += 0.75) { const p = this.skull((a / 48) * Math.PI * 2, y), [i, j, r] = this.bin(p); this.table[j * 24 + i] = Math.max(this.table[j * 24 + i], r); }
  }
  s(id: string): number { return this.look.shape[id] ?? this.defaults[id] ?? 0.5; }
  private bin(p: V3): [number, number, number] { const x = p[0], y = p[1] - 13, z = p[2] + 0.8, r = Math.hypot(x, y, z) || 1; return [Math.floor(((Math.atan2(x, z) / (Math.PI * 2) + 1) % 1) * 24) % 24, Math.min(11, Math.floor((Math.acos(y / r) / Math.PI) * 12)), r]; }

  /** Skull point in head centimetres. */
  skull(a: number, y: number, out = 0): V3 { const p = this.head.skull(a, Math.min(23.7, y), out * 0.01 * (this.head.scale / 0.01)), o = this.head.place([0, 0, 0]), k = this.head.scale; return [(p[0] - o[0]) / k, (p[1] - o[1]) / k, (p[2] - o[2]) / k]; }
  /** Like `skull`, but below the ears it falls straight down instead of following the neck. */
  fall(a: number, y: number, out: number): V3 {
    if (y >= 11) return this.skull(a, y, out);
    const p = this.skull(a, 11, out); return [p[0], y, p[2]];
  }
  private press(p: V3): V3 {
    const q = this.squash; if (!q) return p;
    const line = num(q.front, q.back, sat((8 - p[2]) / 17)), k = step(line - 2.2, line + 0.2, p[1]); if (!k) return p;
    const [i, j, r] = this.bin(p), lim = (this.table[j * 24 + i] || r) + q.out; if (r <= lim) return p;
    const s = num(1, lim / r, k); return [p[0] * s, 13 + (p[1] - 13) * s, (p[2] + 0.8) * s - 0.8];
  }
  /** Hair hangs from the head, then rests on neck and shoulders. */
  private bones = (p: V3): W => { const n = step(1.5, -5, p[1]) * 0.8; return n ? [[B.head, 1 - n], [B.neck, n * 0.45], [B.chest, n * 0.55]] : [[B.head, 1]]; };
  beardBones = (p: V3): W => { const j = step(7.4, 3.4, p[1]); return [[B.jaw, j], [B.head, 1 - j]]; };

  vert(p: V3, c: RGB, uv: [number, number], curly = false, w: (p: V3) => W = this.bones): number { const q = this.press(p); return (curly ? this.curly : this.straight).v(this.head.place(q), c, w(q), uv); }

  /** Sheet of hair. `at(q, a)` places it: q runs 0 at the edge to 1 at the crown. */
  shell(cols: number[], rows: number, at: (q: number, a: number) => V3, o: { curly?: boolean; colour?: (q: number, a: number, p: V3) => RGB; w?: (p: V3) => W; flip?: boolean; keep?: (q: number, a: number) => boolean } = {}): number[][] {
    const out: number[][] = [];
    const far = cols.map(() => 0), last: (V3 | null)[] = cols.map(() => null);
    for (let r = 0; r <= rows; r++) { const q = r / rows; out.push(cols.map((a, k) => { const p = at(q, a); if (last[k]) far[k] += Math.hypot(...sub(p, last[k]!)) * 0.01; last[k] = p; const len0 = far[k]; return this.vert(p, o.colour?.(q, a, p) ?? tint(this.root, this.main, step(0, 0.35, q)), o.curly ? [a * 0.105, 0.3 + len0] : [a * 0.085, q * 0.2 + Math.sin(a * 5) * 0.03], o.curly, o.w); })); }
    (o.curly ? this.curly : this.straight).sheet(out, o.flip, o.keep && ((r, c) => o.keep!(r / rows, cols[c]))); return out;
  }
  /** One lock along a path. Wide in the middle, folded down its length, sharp at the tip. */
  lock(pts: V3[], width: number, o: { thick?: number; curly?: boolean; seg?: number; tipAt?: number; blunt?: number; shade?: number; centre?: V3; w?: (p: V3) => W } = {}): void {
    const n = o.seg ?? 6, th = o.thick ?? 0.35, c0 = o.centre ?? [0, 12, -1], b = o.curly ? this.curly : this.straight, rows: number[][] = [], h = Math.abs(Math.sin(pts[0][0] * 12.9 + pts[0][1] * 7.7 + pts[0][2] * 3.1)), tone = (o.shade ?? 0) + (h - 0.5) * 0.24;
    const at = (t: number): V3 => { const f = t * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), u = f - i, q = (k: number) => pts[Math.max(0, Math.min(pts.length - 1, k))]; return [0, 1, 2].map((k) => 0.5 * (2 * q(i)[k] + (q(i + 1)[k] - q(i - 1)[k]) * u + (2 * q(i - 1)[k] - 5 * q(i)[k] + 4 * q(i + 1)[k] - q(i + 2)[k]) * u * u + (3 * q(i)[k] - q(i - 1)[k] - 3 * q(i + 1)[k] + q(i + 2)[k]) * u ** 3)) as V3; };
    for (let i = 0; i <= n; i++) {
      const t = i / n, p = at(t), d = norm(sub(at(Math.min(1, t + 0.05)), at(Math.max(0, t - 0.05)))), rad = sub(p, c0), out = norm(sub(rad, mul(d, dot(rad, d)))), side = cross(d, out);
      const w = width * (0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, t * 1.25 + 0.12)) ** 0.7) * (t > 0.7 ? num(1, o.blunt ?? 0.08, ((t - 0.7) / 0.3) ** 1.6) : 1) * 0.5;
      const c = tint(tint(this.root, this.main, step(0, 0.3, t)), this.tip, step(0.5, 1, t)), col = tone > 0 ? tint(c, [1, 0.95, 0.9], tone * 0.22) : tint(c, [0, 0, 0], -tone * 1.4), edge = tint(col, [0, 0, 0], 0.3);
      rows.push([[-1, -0.7], [-0.3, 0.45], [0.35, 0.4], [1, -0.7]].map(([x, y]) => this.vert(add(mad(p, side, x * w), mul(out, y * th)), Math.abs(x) === 1 ? edge : col, [0.02 + x * w * 0.01 + h, t * 0.2], o.curly, o.w)));
    }
    b.sheet(rows, true);
  }
  /** Spiral curl standing off the head. */
  coil(o: V3, dir: V3, length: number, r: number, thick: number, turns = 1.6, w?: (p: V3) => W): void {
    const d = norm(dir), u = norm(cross(d, Math.abs(d[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0])), v = cross(d, u), n = Math.round(turns * 6), rows: number[][] = [], b = this.curly, h = Math.abs(Math.sin(o[0] * 9.1 + o[1] * 5.3)) * 6.28;
    for (let i = 0; i <= n; i++) {
      const t = i / n, a = t * turns * Math.PI * 2 + h, rr = r * (0.5 + 0.5 * Math.sin(Math.PI * Math.min(1, t + 0.25))), c = add(mad(o, d, t * length), add(mul(u, Math.cos(a) * rr), mul(v, Math.sin(a) * rr))), tan = norm(add(mul(d, length / (turns * 6.28 * r)), add(mul(u, -Math.sin(a)), mul(v, Math.cos(a))))), s = norm(cross(tan, d)), q = cross(tan, s), k = thick * (t > 0.75 ? num(1, 0.35, (t - 0.75) / 0.25) : 1);
      rows.push([0, 1, 2, 3, 4].map((j) => { const e = (j / 4) * Math.PI * 2; return this.vert(add(c, add(mul(s, Math.cos(e) * k), mul(q, Math.sin(e) * k))), tint(tint(this.root, this.main, 0.4 + 0.6 * t), this.tip, t * 0.4), [j * 0.006, t * 0.04], true, w); }));
    }
    b.sheet(rows);
  }
}
/** Natural hairline: height where hair starts, by angle from the front. */
export function hairline(a: number): number {
  const x = Math.abs(((a + Math.PI) % (Math.PI * 2)) - Math.PI), keys = [[0, 18.6], [0.45, 18.3], [0.8, 16.4], [1.02, 13.4], [1.22, 10.2], [1.36, 9.4], [1.48, 13.4], [1.72, 14.2], [1.95, 11.2], [2.2, 7], [2.7, 4.6], [Math.PI, 4.2]];
  let i = 0; while (i < keys.length - 2 && x > keys[i + 1][0]) i++;
  const t = sat((x - keys[i][0]) / (keys[i + 1][0] - keys[i][0])); return num(keys[i][1], keys[i + 1][1], t * t * (3 - 2 * t));
}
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
export interface HairStyle { id: string; grow(b: Barber): void; /** Ears and scalp hidden enough to leave out. */ covers?: boolean }
export const hairStyles = new Registry<HairStyle>('hairStyles');
