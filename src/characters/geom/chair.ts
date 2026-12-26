import { B, CASTER, WHEEL } from './rig';
import type { W } from './buf';
import type { Ink, Tailor } from './tailor';
import { bell, num, type V3 } from './vec';

export const CHAIR_SEAT = 0.475, CHAIR_Z = -0.05;
/** A wheelchair someone chose: big spoked wheels, a swept frame, a proper cushion. It lives in the same meshes as its owner. */
export function wheelchair(t: Tailor): void {
  const f: Ink = { colour: 0, surface: 'plastic' }, ty: Ink = { colour: 1, surface: 'plastic' }, pad: Ink = { colour: 2 }, steel: Ink = { colour: 'chalk', surface: 'plastic' }, on = (b: string) => { const w: W = [[B[b], 1]]; return () => w; }, ch = on('chair');
  const hoop = (x: number, y: number, z: number, r: number, thick: number, w: () => W, ink: Ink, sides = 7, seg = 28) => t.cord(Array.from({ length: seg + 1 }, (_, i) => { const a = (i / seg) * Math.PI * 2; return [x, y + Math.cos(a) * r, z + Math.sin(a) * r] as V3; }), thick, w, ink, sides, seg);
  const back = CHAIR_Z - 0.2, half = 0.215, seat = CHAIR_SEAT;
  for (const s of [1, -1]) {
    const S = s > 0 ? 'L' : 'R', wx = s * WHEEL.x, wh = on(`wheel${S}`), cs = on(`cast${S}`), cx = s * CASTER.x;
    hoop(wx, WHEEL.r, WHEEL.z, WHEEL.r - 0.02, 0.02, wh, ty, 8, 30); hoop(wx + s * 0.03, WHEEL.r, WHEEL.z, WHEEL.r - 0.055, 0.0085, wh, f, 6, 26); hoop(wx, WHEEL.r, WHEEL.z, WHEEL.r - 0.043, 0.0075, wh, steel, 5, 26);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, b = a + (i % 2 ? 0.16 : -0.16), r = WHEEL.r - 0.045; t.cord([[wx + s * (i % 2 ? 0.018 : -0.01), WHEEL.r + Math.cos(b) * 0.03, WHEEL.z + Math.sin(b) * 0.03], [wx, WHEEL.r + Math.cos(a) * r, WHEEL.z + Math.sin(a) * r]], 0.0028, wh, steel, 4, 1); }
    t.cord([[wx - s * 0.045, WHEEL.r, WHEEL.z], [wx + s * 0.034, WHEEL.r, WHEEL.z]], (q) => 0.034 - 0.012 * Math.abs(q - 0.4), wh, f, 12, 3); t.disc({ p: [wx + s * 0.034, WHEEL.r, WHEEL.z], n: [s, 0, 0], w: wh() }, 0.022, 0.006, ty);
    hoop(cx, CASTER.r, CASTER.z, CASTER.r - 0.018, 0.018, cs, ty, 7, 18); t.cord([[cx - 0.02, CASTER.r, CASTER.z], [cx + 0.02, CASTER.r, CASTER.z]], 0.02, cs, steel, 8, 1);
    t.cord([[cx + s * 0.026, CASTER.r, CASTER.z], [cx + s * 0.026, CASTER.r + 0.1, CASTER.z], [cx, CASTER.r + 0.13, CASTER.z - 0.005]], 0.009, ch, f, 6, 6);
    // Frame: one sweep from the push handle, down the back, along the seat and down to the footplate.
    t.cord([[s * half, 0.93, back - 0.13], [s * half, 0.935, back - 0.06], [s * half, 0.9, back - 0.03], [s * half, 0.7, back - 0.012], [s * half, seat + 0.05, back], [s * half, seat - 0.05, back + 0.05], [s * half, seat - 0.055, 0.1], [s * half, seat - 0.08, 0.24], [s * (half + 0.005), 0.32, 0.33], [s * (half - 0.02), 0.16, 0.4], [s * (half - 0.05), 0.095, 0.44]], 0.0135, ch, f, 8, 34);
    t.cord([[s * half, 0.93, back - 0.145], [s * half, 0.932, back - 0.055]], 0.019, ch, ty, 8, 3);
    t.cord([[s * half, seat - 0.05, back + 0.05], [s * half, WHEEL.r, WHEEL.z], [s * half, 0.2, 0.12], [s * half, 0.22, 0.28], [s * (half + 0.004), 0.3, 0.335]], 0.011, ch, f, 7, 16); t.cord([[s * half, WHEEL.r, WHEEL.z], [wx - s * 0.03, WHEEL.r, WHEEL.z]], 0.014, ch, steel, 7, 1);
    // Arm rest
    t.cord([[s * half, 0.72, back - 0.012], [s * (half + 0.01), 0.725, back + 0.06], [s * (half + 0.012), 0.722, 0.08], [s * (half + 0.008), 0.68, 0.14], [s * half, seat - 0.03, 0.15]], 0.011, ch, f, 7, 16); t.cord([[s * (half + 0.011), 0.738, back + 0.03], [s * (half + 0.012), 0.74, 0.09]], (q) => 0.021 * (0.75 + 0.25 * bell(q - 0.5, 0.8)), ch, ty, 8, 5, 0.65);
  }
  t.cord([[-half, WHEEL.r - 0.02, 0.02], [half, seat - 0.07, 0.03]], 0.008, ch, steel, 6, 1); t.cord([[half, WHEEL.r - 0.02, 0.02], [-half, seat - 0.07, 0.03]], 0.008, ch, steel, 6, 1);
  // Cushion and back: soft-cornered pads.
  const slab = (at: (u: number, v: number, h: number) => V3, thick: number) => {
    const n = 8, face = (h: number) => Array.from({ length: n + 1 }, (_, r) => Array.from({ length: n + 1 }, (_, c) => { const q = (i: number) => { const x = (i / n) * 2 - 1; return Math.sign(x) * Math.abs(x) ** 0.8; }, u = q(c), v = q(r); return at(u, v, h * thick * (0.45 + 0.55 * Math.min(1, 3.2 * (1 - Math.abs(u) ** 6)) * Math.min(1, 3.2 * (1 - Math.abs(v) ** 6)))); }));
    const top = face(1), bot = face(-1), rim = (g: V3[][]) => [...g[0], ...g.slice(1).map((r) => r[n]), ...[...g[n]].reverse().slice(1), ...[...g].reverse().slice(1).map((r) => r[0])];
    t.grid(top, ch, pad); t.grid(bot, ch, pad, true); t.grid([rim(bot), rim(top)], ch, pad);
  };
  slab((u, v, h) => [u * 0.2, seat - 0.022 + h - 0.008 * bell(u, 1), CHAIR_Z + 0.03 - v * 0.215], 0.026);
  slab((u, v, h) => [u * 0.205, 0.7 + v * 0.2, back + 0.012 - (v + 1) * 0.008 + h - 0.012 * bell(u, 1)], 0.02);
  // Footplate
  t.grid([[-1, 0.075, 0.4], [-1, 0.09, 0.395], [-1, 0.102, 0.5], [-1, 0.088, 0.51], [-1, 0.075, 0.4]].map(([, y, z]) => [-0.17, -0.165, 0, 0.165, 0.17].map((x) => [x, y, z] as V3)), ch, f, true);
  for (const s of [1, -1]) t.disc({ p: [s * 0.17, 0.088, 0.45], n: [s, 0, 0], w: ch() }, 0.012, 0.002, f);
  void num;
}
/** Behind-the-ear hearing aid with a clear tube, in any colour its owner likes. */
export function hearingAid(t: Tailor): void {
  const P = t.head.place, w = (): W => [[B.head, 1]], s = 1, k = t.head.scale;
  t.cord([P([s * 7.75, 13.0, -0.9]), P([s * 8.0, 13.3, -2.0]), P([s * 8.05, 11.9, -3.0]), P([s * 7.8, 10.0, -3.1])], (q) => k * (0.22 + 0.42 * bell(q - 0.65, 0.6)), w, { colour: 0, surface: 'plastic' }, 8, 10);
  t.cord([P([s * 7.75, 13.0, -0.9]), P([s * 8.2, 12.2, 0.0]), P([s * 8.05, 10.9, 0.2])], k * 0.09, w, { colour: 1, surface: 'plastic' }, 5, 7); t.disc({ p: P([s * 7.95, 10.7, 0.1]), n: [s, 0, 0.3], w: w() }, k * 0.42, k * 0.2, { colour: 2, surface: 'plastic' });
}
