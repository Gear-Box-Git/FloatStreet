import { B, EYE } from '@/characters/geom/rig';
import type { W } from '@/characters/geom/buf';
import { flank } from '@/characters/geom/milliner';
import { garments, type Ink, type Tailor } from '@/characters/geom/tailor';
import { bell, lumps, num, step, type V3 } from '@/characters/geom/vec';
import { clothing } from '@/data/defs';
import { look } from '@/data/palette';
import { pm } from '@/characters/geom/vec';

clothing.add(
  { id: 'hat-hijab', name: 'Hijab', layer: 'hat', parts: ['Cloth', 'Print', 'Under scarf'], look: look('cream', 'sand', 'cream'), printable: true, price: 22, tags: ['everyday'], sliders: [{ id: 'drape', name: 'Drape', def: 0.5, low: 'Close', high: 'Full' }] },
  { id: 'hat-beanie', name: 'Beanie', layer: 'hat', parts: ['Wool', 'Print', 'Turn-up'], look: look('teal', 'cream', 'sun'), printable: true, price: 16, warmth: 1, tags: ['cold', 'everyday'], sliders: [{ id: 'slouch', name: 'Slouch', def: 0.35, low: 'Snug', high: 'Slouchy' }] },
  { id: 'hat-sunhat', name: 'Sun hat', layer: 'hat', parts: ['Straw', 'Print', 'Ribbon'], look: look('sand', 'cream', 'coral'), printable: true, price: 20, tags: ['swim', 'everyday'], sliders: [{ id: 'brim', name: 'Brim', def: 0.55, low: 'Narrow', high: 'Wide' }] },
  { id: 'scarf-knit', name: 'Knitted scarf', layer: 'scarf', parts: ['Wool', 'Print', 'Fringe'], look: look('coral', 'cream', 'cream'), printable: true, price: 18, warmth: 2, tags: ['cold'], sliders: [{ id: 'length', name: 'Tails', def: 0.5, low: 'Short', high: 'Long' }] },
  { id: 'glasses-round', name: 'Round glasses', layer: 'glasses', parts: ['Rims', 'Arms', 'Bridge'], look: look('ink', 'ink', 'ink'), price: 24, tags: ['everyday'], sliders: [{ id: 'size', name: 'Size', def: 0.45, low: 'Small', high: 'Big' }] },
);
const HW: W = [[B.head, 1]], headW = (): W => HW;
/** Dome over the skull from a tilted line up to the crown. */
function dome(t: Tailor, front: number, back: number, out: (q: number, a: number) => number, ink: Ink, rows = 8, top = 1): V3[] {
  const N = 32, line = (a: number) => num(front, back, (1 - Math.cos(a)) / 2), edge: V3[] = [], pts: V3[][] = [];
  for (let r = 0; r <= rows; r++) {
    const q = r / rows;
    pts.push(Array.from({ length: N + 1 }, (_, i) => { const a = (i / N) * Math.PI * 2, y = num(line(a), 23.7, Math.sin(q * Math.PI * 0.5) ** 1.05), p = t.head.skull(a, y, out(q, a) * 0.01); if (r === rows) { const c = t.head.place([0, 23.9 + out(1, 0) * top, -1.4]); return c; } return p; }));
    if (r === 0) edge.push(...pts[0]);
  }
  t.grid(pts, headW, ink); return edge;
}
garments.add(
  { id: 'hat-beanie', hair: { front: 16.6, back: 9.5, out: 0.7 }, cut(t) {
    const sl = t.s('slouch'), ink: Ink = { colour: 0, print: true };
    dome(t, 17.0, 9.8, (q, a) => 1.35 + sl * 2.4 * bell(q - 0.75, 0.7) * (1 + 0.5 * -Math.cos(a)) + 0.12 * Math.sin(a * 32) * (1 - q) + sl * 0.25 * lumps(a * 2, q * 7, 1), ink, 9, 0.6 + sl * 1.2);
    // Turn-up: a thick ribbed band.
    const N = 64, row = (dy: number, o: number) => Array.from({ length: N + 1 }, (_, i) => { const a = (i / N) * Math.PI * 2; return t.head.skull(a, num(16.3, 8.9, (1 - Math.cos(a)) / 2) + dy, (o + 0.1 * Math.cos(i * Math.PI)) * 0.01); });
    t.grid([row(0.1, 0.9), row(0.0, 1.55), row(1.4, 1.95), row(3.0, 1.95), row(3.5, 1.7), row(3.4, 1.2)], headW, { colour: 2 });
  } },
  { id: 'hat-sunhat', hair: { front: 17.4, back: 14.5, out: 0.6 }, cut(t) {
    const N = 40, brim = num(3.5, 12, t.s('brim')), ink: Ink = { colour: 0, print: true }, line = (a: number) => num(17.6, 14.6, (1 - Math.cos(a)) / 2);
    const base = Array.from({ length: N + 1 }, (_, i) => t.head.skull((i / N) * Math.PI * 2, line((i / N) * Math.PI * 2), 0.012)), k = t.head.scale, mid = t.head.place([0, 17, -0.8]);
    const ring = (out: number, up: number, wave = 0) => base.map((p, i) => { const a = (i / N) * Math.PI * 2, d: V3 = [p[0] - mid[0], 0, p[2] - mid[2]], l = Math.hypot(d[0], d[2]); return [p[0] + (d[0] / l) * out * k, p[1] + (up + wave * Math.sin(a * 3 + 1)) * k, p[2] + (d[2] / l) * out * k] as V3; });
    const top = (s: number, y: number) => base.map((p) => [mid[0] + (p[0] - mid[0]) * s, t.head.place([0, y, 0])[1], mid[2] + (p[2] - mid[2]) * s] as V3);
    t.grid([ring(0.1, 0), ring(0.15, 2.2), top(1.0, 22.4), top(0.93, 24.6), top(0.8, 25.5), top(0.5, 25.6), top(0.0, 25.5)], headW, ink);
    t.grid([ring(brim, -0.9, 0.3), ring(brim * 0.66, -0.3, 0.2), ring(brim * 0.33, 0.1), ring(0.1, 0.35)], headW, ink); t.grid([ring(0.1, 0.0), ring(brim * 0.33, -0.2), ring(brim * 0.66, -0.6, 0.2), ring(brim, -1.2, 0.3), ring(brim + 0.12, -1.0, 0.3), ring(brim, -0.9, 0.3)], headW, { colour: 0, shade: -0.08 });
    t.grid([ring(0.15, 0.3), ring(0.5, 0.4), ring(0.5, 2.6), ring(0.2, 2.7)], headW, { colour: 2 });
  } },
  { id: 'hat-hijab', hair: 'hide', cut(t) {
    const d = t.s('drape'), ink: Ink = { colour: 0, print: true }, C: V3 = [0, 11.2, -1], M = 30, R = 10;
    const clear = (p: V3, gap: number): V3 => {
      const o = t.head.place([0, 0, 0]), k = t.head.scale, at = Math.atan2(p[0], p[2] + 1), far = Math.hypot(p[0], p[2] + 1); if (p[1] < -0.4 || p[1] > 22.5) return t.head.place(p);
      let a = at, r = 0; for (let i = 0; i < 6; i++) { const s = t.head.skull(a, p[1], gap * k), x = (s[0] - o[0]) / k, z = (s[2] - o[2]) / k + 1; r = Math.hypot(x, z); a += Math.atan2(Math.sin(at - Math.atan2(x, z)), Math.cos(at - Math.atan2(x, z))); }
      const g = Math.max(1, r / far); return t.head.place([p[0] * g, p[1], (p[2] + 1) * g - 1]);
    };
    // Rings run from the edge around the face back to a point behind the crown.
    const ring = (q: number, inner = 0): V3[] => Array.from({ length: M + 1 }, (_, i) => {
      const a = (i / M) * Math.PI * 2, sx = Math.sin(a), cy = Math.cos(a), open = cy > 0 ? 6.1 : 11.7;
      // Quarter-turn from the face edge to the widest line, then round to the back.
      const w = q < 0.4 ? Math.sin((q / 0.4) * Math.PI * 0.5) : 1, b = q < 0.4 ? 0 : (q - 0.4) / 0.6, rx = num(6.15, 8.75, w) * Math.cos(b * Math.PI * 0.5), up = num(open, cy > 0 ? 13.9 : 12.2, w) * Math.cos(b * Math.PI * 0.5) ** (cy > 0 ? 0.8 : 0.55);
      const face = 9.25 - Math.abs(sx) ** 1.5 * 3.1 + (cy > 0 ? 0 : cy * 1.5), z = q < 0.4 ? num(face, -0.6, 1 - Math.cos((q / 0.4) * Math.PI * 0.5)) : num(-0.6, -11.6 - d * 0.7, Math.sin(b * Math.PI * 0.5));
      const fold = (0.1 + d * 0.16) * Math.sin(q * 26 + cy * 2.4 + sx * 1.2) * step(0.02, 0.2, q) * step(1, 0.8, q);
      // Fuller at the temples than an egg, and never inside the head it is wrapped round.
      const x = Math.sign(sx) * Math.abs(sx) ** (cy > 0 ? 0.86 : 1) * (rx + fold - inner), y = C[1] + cy * (up + fold - inner);
      return clear([x, y, z + (inner ? -0.6 : 0)], (inner ? 0.12 : 0.42) + 0.4 * step(7, 3, y) * step(0, 0.3, q));
    });
    t.grid(Array.from({ length: R + 1 }, (_, r) => ring(r / R)), headW, ink); t.grid([ring(0.08, 0.35), ring(0, 0.3), ring(0)], headW, { colour: 2, shade: -0.04 });
    cowl(t, 0.036 + d * 0.012, 3, ink, 0.012);
  } },
  { id: 'scarf-knit', cut(t) {
    const ink: Ink = { colour: 0, print: true }, { k } = t.m; cowl(t, 0.036, 2, ink, 0.016 + t.level);
    const L = num(0.16, 0.42, t.s('length')) * k;
    for (const s of [1, -1]) {
      const long = s > 0 ? L : L * 0.8, rows: V3[][] = [];
      for (let i = 0; i <= 8; i++) { const y = t.m.pit - 0.005 - (long * i) / 8, r = t.rowAtY(Math.max(y, t.m.crotch)), sp = t.torso(r, s * 2.6), z = Math.max(sp.p[2], 0.09 * t.m.g) + 0.02 + t.level + (s > 0 ? 0.008 : 0), x = s * num(0.028, 0.05, i / 8) * t.m.g; rows.push([-1, -0.92, 0, 0.92, 1].map((u, j) => [x + u * 0.036, y, z + (j === 0 || j === 4 ? -0.006 : 0.003 * Math.cos(u * 2)) - i * 0.0006] as V3)); }
      const w = (p: V3) => t.torso(t.rowAtY(Math.max(p[1], t.m.crotch)), s * 3).w; t.grid(rows, w, ink, true); t.grid(rows.map((r) => r.map((p) => [p[0], p[1], p[2] - 0.011] as V3)), w, { colour: 0, shade: -0.2 });
      const e = rows[8]; for (let i = 0; i < 6; i++) { const x = num(e[0][0] + 0.004, e[4][0] - 0.004, i / 5); t.cord([[x, e[2][1] + 0.004, e[2][2] - 0.004], [x + 0.001, e[2][1] - 0.02, e[2][2] - 0.004], [x - 0.001, e[2][1] - 0.04, e[2][2] - 0.005]], 0.0035, w, { colour: 2 }, 5, 3); }
    }
  } },
  { id: 'glasses-round', cut(t) {
    const r = num(1.75, 2.6, t.s('size')), gap = pm(t.body.face.eyeGap) * 0.28, ex = EYE.x * 24 + gap * 0.7, y = EYE.y * 24 - 0.12, z = (EYE.z + EYE.r) * 24 + 1.0, pl = 'plastic' as const, th = 0.16 * t.head.scale, P = t.head.place;
    for (const s of [1, -1]) {
      t.cord(Array.from({ length: 21 }, (_, i) => { const a = (i / 20) * Math.PI * 2, x = Math.cos(a) * r; return P([s * (ex + x), y + Math.sin(a) * r * 0.96, z - 0.045 * (x + ex) ** 1.3]); }), th, headW, { colour: 0, surface: pl }, 5, 24);
      const h = [s * (ex + r), y + 0.5, z - 0.045 * (ex + r) ** 1.3] as V3; t.cord([P(h), P([s * (ex + r + 0.55), y + 0.6, h[2] - 0.5]), ...[[0.7, 4.6], [0.75, 3], [0.7, 0.2], [-0.6, -1.6]].map(([u, d]) => P([s * (flank(t, y + u, d) + 0.34), y + u, d]))], th * 0.85, headW, { colour: 1, surface: pl }, 4, 8);
    }
    t.cord([P([ex - r, y + 0.35, z - 0.05]), P([0, y + 0.75, z + 0.5]), P([-(ex - r), y + 0.35, z - 0.05])], th, headW, { colour: 2, surface: pl }, 5, 5);
  } },
);
/** Soft loops of cloth round the neck. */
export function cowl(t: Tailor, r: number, loops: number, ink: Ink, off: number): void {
  const N = t.n(28, 18), M = t.n(7, 5), lo = (a: number): V3 => t.torso(t.row(1.1), (a / (Math.PI * 2)) * 36 | 0).p, { k } = t.m;
  for (let j = 0; j < loops; j++) {
    const rows: V3[][] = [], up = (loops - 1 - j) * r * 0.62, out = off + j * r * 0.34;
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2, f = (a / (Math.PI * 2)) * 36, i0 = Math.floor(f) % 36, p = lo(a), q = t.torso(t.row(1.1), i0 + 1).p, u = f - Math.floor(f), c: V3 = [num(p[0], q[0], u), num(p[1], q[1], u), num(p[2], q[2], u)], d: V3 = [Math.sin(a), 0, Math.cos(a)], sag = 0.012 * k * Math.cos(a) * j;
      const o: V3 = [c[0] + d[0] * (out + r * 0.25), t.m.pit + 0.032 * k + up - sag + 0.018 * k * -Math.cos(a), c[2] + d[2] * (out + r * 0.3) + 0.004]; const thick = r * (0.52 + 0.06 * Math.sin(a * 3 + j * 2));
      rows.push(Array.from({ length: M + 1 }, (_, m) => { const b = (m / M) * Math.PI * 2, rr = thick * (1 + 0.07 * Math.sin(b * 3 + a * 4 + j)); return [o[0] + d[0] * Math.cos(b) * rr, o[1] + Math.sin(b) * rr * 0.92, o[2] + d[2] * Math.cos(b) * rr] as V3; }));
    }
    t.grid(rows, () => [[B.neck, 0.55], [B.chest, 0.45]], ink, true);
  }
}
