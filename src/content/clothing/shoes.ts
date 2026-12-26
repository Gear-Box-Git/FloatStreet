import { B } from '@/characters/geom/rig';
import { cobble, lace, sew } from '@/characters/geom/cobbler';
import { blendW, type W } from '@/characters/geom/buf';
import { garments, type Ink, type Tailor } from '@/characters/geom/tailor';
import { curve, num, step, type V3 } from '@/characters/geom/vec';
import { clothing } from '@/data/defs';
import { look } from '@/data/palette';

clothing.add(
  { id: 'shoes-trainers', name: 'Trainers', layer: 'shoes', parts: ['Uppers', 'Soles', 'Laces'], look: look('white', 'chalk', 'ink'), price: 34, tags: ['everyday'], sliders: [{ id: 'sock', name: 'Socks', def: 0.3, low: 'Hidden', high: 'Long' }] },
  { id: 'shoes-loafers', name: 'Loafers', layer: 'shoes', parts: ['Leather', 'Soles', 'Strap'], look: look('soot', 'ink', 'ink'), price: 38, tags: ['everyday', 'work', 'party'], sliders: [{ id: 'sock', name: 'Socks', def: 0.4, low: 'Hidden', high: 'Long' }] },
  { id: 'shoes-boots', name: 'Boots', layer: 'shoes', parts: ['Leather', 'Soles', 'Laces'], look: look('brick', 'bark', 'ink'), price: 48, warmth: 1, tags: ['work', 'cold', 'everyday'], sliders: [{ id: 'height', name: 'Height', def: 0.35, low: 'Ankle', high: 'Tall' }] },
);
interface Last { sole: number; /** Collar height above the ankle line. */ top: number; toe: number; wide: number; heel: number; surface: Ink['surface']; vamp: number }
const N = 16;
/** One pair on the same last. Rings start level round the ankle and swing upright to the toe, like the foot inside. */
function pair(t: Tailor, o: Last, extra: (side: 0 | 1, s: number, on: (z: number, a: number, lift: number) => V3, w: (p: V3) => W) => void): void {
  const { m } = t, { k, g } = m, top = m.ankle / k + o.top, z1 = 0.206 + o.toe;
  // front y, front z, back y, back z, half width
  const f = curve([
    [0, top + 0.006, 0.030, top + 0.004, -0.056, 0.040], [1, 0.078 + o.vamp, 0.040, 0.055, -0.067, 0.041], [2, 0.074 + o.vamp, 0.054, 0.024, -0.070, 0.042], [3, 0.068 + o.vamp, 0.072, o.sole, -0.062, 0.042], [4, 0.060 + o.vamp * 0.8, 0.096, o.sole, -0.022, 0.0425],
    [5, 0.052 + o.vamp * 0.6, 0.124, o.sole, 0.04, 0.048], [6, 0.046 + o.vamp * 0.4, 0.156, o.sole, 0.1, 0.052], [7, 0.041 + o.vamp * 0.3, 0.182, o.sole, 0.15, 0.049], [8, 0.030 + o.sole * 0.4, z1 - 0.003, o.sole, 0.192, 0.040], [9, 0.016 + o.sole * 0.5, z1 + 0.004, o.sole - 0.002, 0.2, 0.024],
  ]);
  for (const side of [0, 1] as const) {
    const s = side ? -1 : 1, S = side ? 'R' : 'L', cx = s * m.hip[0] * 0.96 + s * 0.003, w = (p: V3): W => blendW(blendW([[B[`foot${S}`], 1]], [[B[`toe${S}`], 1]], step(0.085 * k, 0.13 * k, p[2])), [[B[`shin${S}`], 1]], step(m.ankle + 0.02, m.ankle + 0.075, p[1]) * 0.9);
    const pt = (u: number, a: number, lift = 0): V3 => {
      const [fy, fz, by, bz, hw] = f(u), c = -Math.cos(a), sn = Math.sin(a), q = (sn + 1) / 2, n = 2.4, x = Math.sign(c) * Math.abs(c) ** (2 / n), lead = u > 5 ? -c * 0.012 * (u - 5) / 4 : 0, up = u > 3.5 ? Math.abs(sn) ** (2 / n) * Math.sign(sn) * 0.5 + 0.5 : q;
      return [cx + s * x * (hw * o.wide + lift) * g + s * (u > 4 ? 0.004 : 0), (num(by, fy, up) + lift * (sn > 0 ? sn : 0)) * k, (num(bz, fz, u > 3.5 ? up : q) + lead + lift * (u > 7 ? 1 : u < 3 && sn < 0 ? -1 : 0)) * k];
    };
    const ink: Ink = { colour: 0, surface: o.surface }, us = [0, 0.8, 1.8, 3, 4.2, 5.6, 7, 8.2, 9], rows = us.map((u) => Array.from({ length: N + 1 }, (_, i) => pt(u, (i / N) * Math.PI * 2)));
    const end = rows[rows.length - 1], tip: V3 = [cx + s * 0.005, end[0][1], end[Math.round(N / 4)][2] + 0.002]; rows.push(end.map(() => [...tip] as V3)); t.grid(rows, w, ink, side === 0);
    // Rolled collar
    t.cord(Array.from({ length: 13 }, (_, i) => pt(0, (i / 12) * Math.PI * 2)), 0.004 * k, w, { ...ink, shade: -0.12 }, 4, 14);
    t.grid([Array.from({ length: N + 1 }, (_, i) => pt(0, (i / N) * Math.PI * 2)), Array.from({ length: N + 1 }, (_, i) => { const p = pt(0.6, (i / N) * Math.PI * 2, -0.004); return [p[0], p[1] - 0.004, p[2]] as V3; })], w, { colour: 'soot', surface: o.surface }, side === 1);
    // Sole: the footprint, a little wider than the shoe, with a heel.
    const print = (y: number, out: number) => Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * Math.PI * 2, z = num(-0.072 - out, z1 + 0.006 + out, (1 - Math.cos(a)) / 2), q = (z + 0.072) / (z1 + 0.078), hw = (num(0.036, 0.047, step(0.15, 0.7, q)) - 0.004 * step(0.3, 0.45, q) * step(0.62, 0.45, q)) * o.wide + out, x = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.62 * hw; return [cx + s * (x * g + (q > 0.4 ? 0.004 : 0) - (q > 0.75 ? (q - 0.75) * 0.03 : 0)), y * k, z * k] as V3; });
    const cup = (y: number) => [...print(y, 0)].map((p) => [cx, p[1], num(p[2], 0.06, 0.6)] as V3), sole: Ink = { colour: 1, surface: o.surface };
    t.grid([cup(0.001), print(0.001, -0.002), print(o.sole * 0.75, 0.0035), print(o.sole + 0.003, 0.0015), print(o.sole + 0.004, -0.004), cup(o.sole + 0.002)], w, sole, side === 0);
    extra(side, s, pt, w);
    t.covers.push((q, y) => q === (side ? 'legR' : 'legL') && y < m.ankle + (o.top - 0.012) * k);
  }
}
function socks(t: Tailor, high: number, from: number, colour: string): void {
  if (high < 0.03) return;
  for (const side of [0, 1] as const) {
    const y1 = t.m.ankle + from * t.m.k + high * 0.2 * t.m.k, y0 = t.m.ankle - 0.004, rows = Array.from({ length: 5 }, (_, i) => Array.from({ length: 23 }, (_, c) => { const s = t.limb('leg', side, num(y0, y1, i / 4), c), h = i === 4 ? 0.001 : i > 2 ? 0.0045 : 0.003; return [s.p[0] + s.n[0] * h, s.p[1], s.p[2] + s.n[2] * h] as V3; }));
    if (t.hidden(side ? 'legR' : 'legL', y1, 3)) continue; // under trousers
    t.grid(rows, (p) => t.limb('leg', side, p[1], 4).w, { colour }, side === 1);
  }
}
garments.add(
  { id: 'shoes-trainers', cut(t) {
    pair(t, { sole: 0.024, top: 0.012, toe: 0.012, wide: 1.06, heel: 0, surface: 'plastic', vamp: 0.008 }, (_side, _s, on, w) => {
      for (let i = 0; i < 4; i++) { const u = 1.9 + i * 0.95; t.cord([1.05, 1.3, 1.57, 1.84, 2.09].map((a) => on(u, a, 0.004)), 0.0032, w, { colour: 2, surface: 'plastic' }, 4, 4); }
      t.cord([on(1.2, 1.2, 0.006), on(1.1, 1.57, 0.014), on(1.2, 1.94, 0.006)], 0.0032, w, { colour: 2, surface: 'plastic' }, 4, 4);
    });
    socks(t, t.s('sock'), 0.012, 'white');
  } },
  { id: 'shoes-loafers', cut(t) {
    pair(t, { sole: 0.016, top: 0.0, toe: 0.01, wide: 1.0, heel: 0.01, surface: 'plastic', vamp: 0 }, (side, _s, on, w) => {
      const strip = (us: number[], a0: number, a1: number, lift: number, ink: Ink) => { const e = us.length - 1, row = (u: number, h: number) => Array.from({ length: 9 }, (_, i) => on(u, num(a0, a1, i / 8), i % 8 ? h : -0.002)); t.grid([row(us[0], -0.002), ...us.map((u) => row(u, lift)), row(us[e], -0.002)], w, ink, side === 0); };
      strip([4.7, 5.9, 7.1], 0.75, Math.PI - 0.75, 0.0022, { colour: 0, shade: 0.05, surface: 'plastic' });
      strip([3.0, 3.6, 4.4], 0.15, Math.PI - 0.15, 0.004, { colour: 2, surface: 'plastic' });
    });
    socks(t, t.s('sock'), 0.0, 'chalk');
  } },
  { id: 'shoes-boots', cut(t) {
    const h = num(0.045, 0.16, t.s('height')), stay: Ink = { colour: 0, shade: -0.1 }, half = (v: number) => num(0.5, 0.36, step(0.6, 1.6, v));
    cobble(t, { sole: 0.018, rise: 0.012, toe: 0.19, wide: 1.13, box: 0.047, mouth: { z: 0.036, front: 0.1, back: 0.084, side: 0.09, wide: 0.036 }, shaft: h, slack: [0.009, 0.007], welt: 0.005 }, (b) => {
      // Toe cap, tongue between two eyelet stays, and a padded collar.
      sew(t, b, [-1.15, 1.15], (q) => [0.02, num(0.36, 0.52, Math.sin(q * Math.PI))], 0.0016, stay, 10, 2);
      sew(t, b, (v) => [-half(v), half(v)], [0.7, 1.97], 0.001, { colour: 0, shade: -0.32 }, 4, 5);
      for (const s of [1, -1]) sew(t, b, (v) => [s * (half(v) - 0.05), s * (half(v) + 0.32)], [0.66, 1.98], 0.0028, stay, 2, 5);
      sew(t, b, [Math.PI - 0.3, Math.PI + 0.3], [0.05, 1.95], 0.0018, stay, 2, 5); lace(t, b, 0.8, 1.86, 5, half, { colour: 2 });
    });
  } },
);
