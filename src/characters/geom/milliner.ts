import { sheet, type Ink, type Tailor } from './tailor';
import { B } from './rig';
import type { W } from './buf';
import { mad, norm, num, sub, type V3 } from './vec';

/**
 * Hats sit on a line round the skull that is higher in front than behind. Everything is measured in head
 * centimetres (chin 0, crown 24), so one pattern fits children and grown-ups. Angles run from the front.
 */
const TAU = Math.PI * 2, HW: W = [[B.head, 1]];
export const onHead = (): W => HW;
export const around = (n: number, a0 = 0, a1 = TAU): number[] => Array.from({ length: n + 1 }, (_, i) => num(a0, a1, i / n));
/** Height of the hat line for an angle. */
export const line = (front: number, back: number) => (a: number): number => num(front, back, (1 - Math.cos(a)) / 2);
/** Out from the middle of the head, level. */
const away = (p: V3, t: Tailor): V3 => { const c = t.head.place([0, 14, -0.8]); return [p[0] - c[0], 0, p[2] - c[2]]; };
/** The head's outline at the hat line, pushed out by `out` cm and up by `up` cm. */
export function rim(t: Tailor, a: number, y: number, out: number, up = 0): V3 { const p = t.head.skull(a, y, 0.004), k = t.head.scale, d = norm(away(p, t)); return [p[0] + d[0] * out * k, p[1] + up * k, p[2] + d[2] * out * k]; }
/** How far out the side of the head is at this height and depth, in head centimetres. */
export function flank(t: Tailor, y: number, z: number): number {
  const o = t.head.place([0, 0, 0]), k = t.head.scale; let lo = 0.2, hi = 2.9, x = 0;
  for (let i = 0; i < 14; i++) { const a = (lo + hi) / 2, p = t.head.skull(a, y); x = (p[0] - o[0]) / k; if ((p[2] - o[2]) / k > z) lo = a; else hi = a; }
  return x;
}
/** A sheet whose pattern spreads from the last row (the top) outwards, as if one round piece of cloth were laid over the head. */
export function dome(t: Tailor, pts: V3[][], ink: Ink): number[][] {
  const ids = sheet(t, pts, onHead, ink, t.head.place([0, 14, -0.8])), b = t.buf(ink), n = pts.length - 1, m = pts[0].length - 1, run = new Array<number>(m + 1).fill(0);
  for (let r = n; r >= 0; r--) for (let c = 0; c <= m; c++) { if (r < n) run[c] += Math.hypot(...sub(pts[r][c], pts[r + 1][c])); const a = (c / m) * TAU, k = run[0] ? run[c] : 0; b.verts[ids[r][c]].uv = [Math.sin(a) * k, Math.cos(a) * k]; }
  return ids;
}
/** Crown that follows the skull from the hat line to the top. `out` is in cm for q (0 edge, 1 top) and angle. */
export function crown(t: Tailor, y: (a: number) => number, out: (q: number, a: number) => number, ink: Ink, cols = 32, rows = 7, squash = 1.05): (q: number, a: number, lift?: number) => V3 {
  cols = t.n(cols, 20); rows = t.n(rows, 5);
  const at = (q: number, a: number, lift = 0): V3 => { if (q > 0.999) return t.head.place([0, 23.85 + out(1, 0) + lift, -1.2]); const h = num(y(a), 23.7, Math.sin(q * Math.PI * 0.5) ** squash); return t.head.skull(a, h, (out(q, a) + lift) * t.head.scale); };
  dome(t, around(rows, 0, 1).map((q) => around(cols).map((a) => at(q, a))), ink); return at;
}
/** A brim or peak with real thickness between two angles: `out(a)` cm wide, `drop(a, q)` cm of curve from the hat line at q 0 to the edge at q 1. */
export function brim(t: Tailor, y: (a: number) => number, o: { from?: number; to?: number; cols?: number; rows?: number; inset?: number; out: (a: number) => number; drop: (a: number, q: number) => number; thick?: number }, ink: Ink, under: Ink = { ...ink, shade: (ink.shade ?? 0) - 0.14 }): (a: number, q: number, lift?: number) => V3 {
  const A = around(t.n(o.cols ?? 36, 16), o.from ?? 0, o.to ?? TAU), Q = around(t.n(o.rows ?? 3, 2), 0, 1), th = o.thick ?? 0.28, at = (a: number, q: number, lift = 0): V3 => rim(t, a, y(a), num(-(o.inset ?? 0), o.out(a), q), o.drop(a, q) + lift), top = Q.map((q) => A.map((a) => at(a, q, th / 2))), low = Q.map((q) => A.map((a) => at(a, q, -th / 2)));
  sheet(t, top, onHead, ink, () => [0, 1, 0]); sheet(t, low, onHead, under, () => [0, -1, 0]);
  const e = Q.length - 1; sheet(t, [top[e], A.map((a) => rim(t, a, y(a), o.out(a) + th * 0.35, o.drop(a, 1))), low[e]], onHead, ink, (p) => away(p, t)); return at;
}
/** A band of cloth or ribbon round the hat, given as profile points [up, out]. */
export function wrap(t: Tailor, y: (a: number) => number, prof: [number, number][] | ((a: number) => [number, number][]), ink: Ink, cols = 36, a0 = 0, a1 = TAU): void {
  const A = around(cols > 48 ? cols : t.n(cols, 16), a0, a1), p = typeof prof === 'function' ? prof : () => prof; sheet(t, p(0).map((_, i) => A.map((a) => { const [u, o] = p(a)[i]; return rim(t, a, y(a) + u, o); })), onHead, ink, (q) => away(q, t));
}
/** Closes the hollow between a hat's edge and the head, which shows as daylight from low down or from the far side. `out` is how far the edge stands off. */
export function lining(t: Tailor, y: (a: number) => number, out: (a: number) => number, ink: Ink): void {
  const A = around(t.n(36, 16)), row = (f: number, up: number) => A.map((a) => rim(t, a, y(a), num(-0.75, out(a), f), up)); sheet(t, [row(0, 0.25), row(0.5, 0.05), row(1, 0)], onHead, { ...ink, shade: (ink.shade ?? 0) - 0.18 }, () => [0, -1, 0.6]);
}
/** Cord or seam through points given as (q, a) on a crown. */
export function seam(t: Tailor, at: (q: number, a: number, lift?: number) => V3, pts: [number, number][], r: number, ink: Ink, lift = 0.02): void { t.cord(pts.map(([q, a]) => at(q, a, lift)), r * t.head.scale, onHead, ink, 4, pts.length * 2 - 2); }
/** Head centimetres to a body-space tube. */
export function tube(t: Tailor, pts: V3[], r: number | ((q: number) => number), ink: Ink, sides = 6, seg = pts.length * 3, flat = 1): void { const k = t.head.scale; t.cord(pts.map(t.head.place), typeof r === 'number' ? r * k : (q) => r(q) * k, onHead, ink, sides, seg, flat); }
/** A flat sheet with a back, for ties, petals and knots of cloth. Points in body space. */
export function leaf(t: Tailor, pts: V3[][], face: V3, ink: Ink, thick = 0.0016): void {
  const n = norm(face); sheet(t, pts, onHead, ink, () => n); sheet(t, pts.map((r) => r.map((p) => mad(p, n, -thick))), onHead, { ...ink, shade: (ink.shade ?? 0) - 0.12 }, () => [-n[0], -n[1], -n[2]]);
}
