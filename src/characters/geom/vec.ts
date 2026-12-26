/** Small helpers for the arithmetic that shapes people. Everything is plain arrays, so it runs without a screen. */
export type V3 = [number, number, number];
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
export const mad = (a: V3, b: V3, s: number): V3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: V3): number => Math.hypot(a[0], a[1], a[2]);
export const norm = (a: V3): V3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const mix = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const num = (a: number, b: number, t: number): number => a + (b - a) * t;
export const sat = (t: number): number => (t < 0 ? 0 : t > 1 ? 1 : t);
/** 0 at a, 1 at b, eased. */
export const step = (a: number, b: number, x: number): number => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const bell = (x: number, r: number): number => { const t = 1 - (x / r) ** 2; return t <= 0 ? 0 : t * t; };
/** Slider 0..1 to -1..1. */
export const pm = (v: number | undefined): number => (v ?? 0.5) * 2 - 1;

/** Smooth curve through rows of numbers at rising positions, without overshooting. */
export function curve(keys: [number, ...number[]][]): (x: number) => number[] {
  const n = keys.length, w = keys[0].length - 1;
  const slope = keys.map((_, i) => Array.from({ length: w }, (_, k) => {
    const d = (a: number, b: number) => (keys[b][k + 1] - keys[a][k + 1]) / (keys[b][0] - keys[a][0]);
    if (i === 0) return d(0, 1); if (i === n - 1) return d(n - 2, n - 1);
    const a = d(i - 1, i), b = d(i, i + 1);
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  }));
  return (x) => {
    let i = 0; while (i < n - 2 && x > keys[i + 1][0]) i++;
    const A = keys[i], Z = keys[i + 1], h = Z[0] - A[0], t = sat((x - A[0]) / h), t2 = t * t, t3 = t2 * t, a = 2 * t3 - 3 * t2 + 1, b = (t3 - 2 * t2 + t) * h, c = 3 * t2 - 2 * t3, d = (t3 - t2) * h, out = new Array<number>(w);
    for (let k = 0; k < w; k++) out[k] = a * A[k + 1] + b * slope[i][k] + c * Z[k + 1] + d * slope[i + 1][k];
    return out;
  };
}
/** Point and direction along a smooth line through points, t 0..1. */
export function path(pts: V3[], t: number): { p: V3; d: V3 } {
  const n = pts.length - 1, f = sat(t) * n, i = Math.min(n - 1, Math.floor(f)), u = f - i;
  const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(n, i + 2)], p: V3 = [0, 0, 0], q: V3 = [0, 0, 0];
  for (let k = 0; k < 3; k++) {
    const m0 = (c[k] - a[k]) / 2, m1 = (d[k] - b[k]) / 2, u2 = u * u, u3 = u2 * u;
    p[k] = (2 * u3 - 3 * u2 + 1) * b[k] + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * c[k] + (u3 - u2) * m1;
    q[k] = (6 * u2 - 6 * u) * b[k] + (3 * u2 - 4 * u + 1) * m0 + (6 * u - 6 * u2) * c[k] + (3 * u2 - 2 * u) * m1;
  }
  return { p, d: norm(q) };
}
/** Cheap lumpy noise, about -1..1. */
export const lumps = (x: number, y: number, z: number): number =>
  (Math.sin(x * 1.7 + y * 2.3 + 1.1) + Math.sin(y * 1.9 - z * 2.7 + 2.3) + Math.sin(z * 2.1 + x * 1.3 + 4.2) + Math.sin((x + y + z) * 3.1)) / 4;
