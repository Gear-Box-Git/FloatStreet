import { calf, cobble, hose, lace, sew, strapOn, buckle } from '@/characters/geom/cobbler';
import { sheet, garments, type Ink } from '@/characters/geom/tailor';
import { bell, num, step, type V3 } from '@/characters/geom/vec';
import { clothing } from '@/data/defs';
import { look } from '@/data/palette';

clothing.add(
  { id: 'shoes-hightops', name: 'Canvas high-tops', layer: 'shoes', parts: ['Canvas', 'Rubber', 'Laces'], look: look('red', 'white', 'white'), price: 36, tags: ['everyday'], sliders: [{ id: 'height', name: 'Height', def: 0.5, low: 'Low', high: 'High' }, { id: 'sock', name: 'Socks', def: 0.35, low: 'Hidden', high: 'Long' }] },
  { id: 'shoes-sandals', name: 'Sandals', layer: 'shoes', parts: ['Straps', 'Soles', 'Buckles'], look: look('walnut', 'sand', 'sun'), price: 26, tags: ['everyday', 'swim'], sliders: [{ id: 'straps', name: 'Straps', def: 0.45, low: 'Narrow', high: 'Broad' }, { id: 'sole', name: 'Soles', def: 0.3, low: 'Thin', high: 'Thick' }] },
  { id: 'shoes-flipflops', name: 'Flip-flops', layer: 'shoes', parts: ['Straps', 'Soles', 'Edging'], look: look('coral', 'lagoon', 'white'), price: 10, tags: ['swim'], sliders: [{ id: 'sole', name: 'Soles', def: 0.35, low: 'Thin', high: 'Thick' }] },
  { id: 'shoes-slippers', name: 'Slippers', layer: 'shoes', parts: ['Felt', 'Soles', 'Fluff'], look: look('plum', 'sand', 'cream'), price: 16, warmth: 1, tags: ['sleep', 'cold'], sliders: [{ id: 'fluff', name: 'Fluff', def: 0.55, low: 'Neat', high: 'Fluffy' }, { id: 'back', name: 'Back', def: 1, low: 'Open', high: 'Closed' }] },
  { id: 'shoes-clogs', name: 'Clogs', layer: 'shoes', parts: ['Leather', 'Wood', 'Studs'], look: look('teal', 'oak', 'sun'), price: 32, tags: ['work', 'everyday'], sliders: [{ id: 'sole', name: 'Soles', def: 0.45, low: 'Low', high: 'Chunky' }] },
  { id: 'shoes-wellies', name: 'Wellies', layer: 'shoes', parts: ['Rubber', 'Soles', 'Trim'], look: look('bottle', 'ink', 'sun'), price: 28, warmth: 1, tags: ['work', 'cold'], sliders: [{ id: 'height', name: 'Height', def: 0.6, low: 'Ankle', high: 'Knee' }] },
);
garments.add(
  { id: 'shoes-hightops', cut(t) {
    const h = num(0.012, 0.075, t.s('height')), half = (v: number) => num(0.5, 0.36, step(0.6, 1.6, v)), rubber: Ink = { colour: 1, surface: 'plastic' };
    hose(t, t.s('sock'), h, { colour: 'white' });
    cobble(t, { surface: 'fabric', sole: 0.022, toe: 0.2, wide: 1.03, box: 0.04, mouth: { z: 0.034, front: 0.092, back: 0.08, side: 0.084, wide: 0.0345 }, shaft: h, slack: [0.0095, 0.009], welt: 0.0035 }, (b) => {
      sew(t, b, [-1.25, 1.25], (q) => [0.01, num(0.24, 0.5, Math.sin(q * Math.PI) ** 0.8)], 0.0034, rubber, 10, 2); // rubber toe cap
      sew(t, b, (v) => [-half(v), half(v)], [0.64, 1.99], 0.001, { colour: 0, shade: 0.12, surface: 'fabric' }, 4, 4);
      for (const s of [1, -1]) sew(t, b, (v) => [s * (half(v) - 0.05), s * (half(v) + 0.3)], [0.6, 1.99], 0.0032, { colour: 0, shade: -0.12, surface: 'fabric' }, 2, 4);
      sew(t, b, [Math.PI - 0.2, Math.PI + 0.2], [0.05, 1.98], 0.004, rubber, 3, 4); lace(t, b, 0.72, 1.86, 4, half, { colour: 2 }, true, 0.0055, 0.003);
      if (h > 0.03) { const v = 1.42, c = b.on(-Math.PI / 2, v, 0.0035), o = b.on(-Math.PI / 2, v, 0.02), n: V3 = [o[0] - c[0], o[1] - c[1], o[2] - c[2]], l = Math.hypot(...n); t.disc({ p: c, n: [n[0] / l, n[1] / l, n[2] / l], w: b.w(c) }, 0.0165, 0.0022, rubber); }
      // The stripe round the rubber.
      const A = Array.from({ length: 25 }, (_, i) => (i / 24) * Math.PI * 2); t.cord(A.map((a) => b.print(a, 0.0165, 0.0037)), 0.0013, b.w, { colour: 0, surface: 'plastic' }, 3, 18);
    });
  } },
  { id: 'shoes-sandals', cut(t) {
    const w = num(0.012, 0.024, t.s('straps')), ink: Ink = { colour: 0 };
    cobble(t, { open: true, sole: num(0.013, 0.03, t.s('sole')), toe: 0.208, wide: 1.05, box: 0, mouth: { z: 0, front: 0, back: 0, side: 0 }, welt: 0.002 }, (b) => {
      const over = (j0: number, j1: number) => (q: number): [number, number] => [num(j0, j1, q), num(-3, 10.4, q)];
      strapOn(t, b, over(5.9, 5.5), w * 1.15, 0.004, ink); strapOn(t, b, over(4.6, 4.3), w * 1.15, 0.004, ink);
      strapOn(t, b, (q) => [num(1.5, 1.5, q) + 1.2 * Math.abs(q - 0.5) ** 2 * 4 * 0.4, num(-3.4, 10.4, q)], w, 0.0042, ink, 12); strapOn(t, b, (q) => [2.6 - 1.3 * bell(q - 0.5, 0.6), num(10, 19, q)], w * 0.9, 0.0042, ink, 8);
      for (const j of [5.55, 4.38, 1.62]) { const e = 1.0; strapOn(t, b, (q) => [j, num(7.4 - e * 0.35, 7.4 + e * 0.35, q)], w * 1.35, 0.0062, { colour: 2 }, 2); strapOn(t, b, (q) => [j, num(7.4 - e * 0.18, 7.4 + e * 0.18, q)], w * 0.95, 0.0074, { colour: 0, shade: -0.15 }, 1); }
    });
  } },
  { id: 'shoes-flipflops', cut(t) {
    const h = num(0.011, 0.028, t.s('sole'));
    cobble(t, { open: true, sole: h, toe: 0.21, wide: 1.09, box: 0, mouth: { z: 0, front: 0, back: 0, side: 0 }, welt: 0.002 }, (b) => {
      const { k, g } = t.m, cx = t.m.hip[0] * 0.96, y = h * k, post: V3 = [b.s * (cx + (0.003 - 0.016) * g), y + 0.014 * k, 0.166 * k], ink: Ink = { colour: 0 };
      t.cord([[post[0], y - 0.002, post[2] + 0.002], post], 0.0038, b.w, { ...ink, surface: 'plastic' }, 6, 1); t.disc({ p: [post[0], post[1] + 0.001, post[2]], n: [0, 0.8, 0.6], w: b.w(post) }, 0.0065, 0.003, { ...ink, surface: 'plastic' });
      for (const [c1, j1] of [[10.4, 3.3], [-3.2, 3.5]]) strapOn(t, b, (q) => [num(6.6, j1, q ** 0.85), num(0.9, c1, q ** 1.15)], 0.012, 0.0036, ink, 9);
      const A = Array.from({ length: 25 }, (_, i) => (i / 24) * Math.PI * 2); t.cord(A.map((a) => b.print(a, h * 0.55, 0.0015)), Math.min(0.0032, h * 0.18), b.w, { colour: 2, surface: 'plastic' }, 4, 24);
    });
  } },
  { id: 'shoes-slippers', cut(t) {
    const f = t.s('fluff'), back = t.s('back'), shut = back > 0.5, bk = shut ? num(0.045, 0.064, (back - 0.5) * 2) : 0.017;
    cobble(t, { bare: true, surface: 'fabric', sole: 0.012, toe: 0.197, wide: 1.12, box: 0.043, mouth: { z: 0.07, front: 0.076, back: bk, side: shut ? 0.052 : 0.046, wide: 0.0385 }, welt: 0.0025 }, (b) => {
      // Fluff: a fat lumpy roll round the opening.
      const M = 30, A = Array.from({ length: M + 1 }, (_, i) => (shut ? num(0, Math.PI * 2, i / M) : num(-1.95, 1.95, i / M))), r = num(0.0045, 0.0105, f);
      const rows = A.map((a, i) => { const c = b.on(a, 1, 0), n = b.on(a, 0.97, 0.01), e: V3 = [b.mid[0] - c[0], 0, 0.005 - c[2]], l = Math.hypot(e[0], e[2]) || 1; void n; return Array.from({ length: 8 }, (_, j) => { const u = (j / 7) * Math.PI * 2, rr = r * (1 + (0.1 + 0.22 * f) * Math.sin(i * 2.1 + j * 2.6) * (j % 7 ? 1 : 0)) * (shut ? 1 : Math.max(0.35, bell(a, 2.3) ** 0.3)); return [c[0] - (e[0] / l) * Math.cos(u) * rr, c[1] + Math.sin(u) * rr + r * 0.2, c[2] - (e[2] / l) * Math.cos(u) * rr] as V3; }); });
      if (shut) rows[M] = rows[0].map((p) => [...p] as V3); t.grid(rows, b.w, { colour: 2 }, b.s > 0);
    });
  } },
  { id: 'shoes-clogs', cut(t) {
    const h = num(0.016, 0.034, t.s('sole'));
    cobble(t, { bare: true, sole: h, rise: num(0.012, 0.024, t.s('sole')), toe: 0.204, wide: 1.12, box: 0.046, mouth: { z: 0.062, front: h + 0.072, back: h + 0.004, side: h + 0.03, wide: 0.0385 }, welt: 0.005 }, (b) => {
      const n = 11; for (let i = 0; i < n; i++) { const a = num(-1.75, 1.75, i / (n - 1)), c = b.on(a, 0.12, 0.0005), o = b.on(a, 0.12, 0.02), d: V3 = [o[0] - c[0], o[1] - c[1], o[2] - c[2]], l = Math.hypot(...d); t.disc({ p: c, n: [d[0] / l, d[1] / l, d[2] / l], w: b.w(c) }, 0.0036, 0.003, { colour: 2, surface: 'plastic' }); }
      sew(t, b, [-1.7, 1.7], [0.9, 0.995], 0.002, { colour: 0, shade: -0.15 }, 14, 1);
    });
  } },
  { id: 'shoes-wellies', tuck: true, cut(t) {
    const h = num(0.05, 0.27, t.s('height')), top = t.m.ankle + h * t.m.k; t.tuck = { y: top + 0.012, r: calf(t, 0, top)(Math.PI / 2) };
    cobble(t, { sole: 0.016, rise: 0.01, toe: 0.196, wide: 1.13, box: 0.05, mouth: { z: 0.042, front: 0.1, back: 0.09, side: 0.094, wide: 0.041 }, shaft: h, slack: [0.016, 0.013], welt: 0.005 }, (b) => {
      // The band is two plain rows, all edge, so thinning a busy outfit never eats it.
      const A = Array.from({ length: 25 }, (_, i) => (i / 24) * Math.PI * 2), band = (v: number, l: number) => A.map((a) => b.on(a, v, l)), vb = 2 - 0.02 / h; sheet(t, [band(vb, 0.004), band(1.995, 0.004)], b.w, { colour: 2, surface: 'plastic' }, b.on(0, vb).map((x, i) => (x + b.on(Math.PI, vb)[i]) / 2) as V3); sheet(t, [band(vb, 0), band(vb, 0.004)], b.w, { colour: 2, shade: -0.2, surface: 'plastic' }, () => [0, -1, 0]); sheet(t, [band(1.995, 0.004), band(1.995, 0)], b.w, { colour: 2, surface: 'plastic' }, () => [0, 1, 0]);
      sew(t, b, [-1.5, 1.5], (q) => [0.02, num(0.2, 0.3, Math.sin(q * Math.PI))], 0.0022, { colour: 0, shade: -0.2 }, 12, 1); // mud guard
      if (h > 0.12) { const v = 1.83; sew(t, b, [Math.PI / 2 - 0.75, Math.PI / 2 + 0.75], [v - 0.05, v + 0.035], 0.0032, { colour: 0, shade: -0.22 }, 6, 1); const c = b.on(Math.PI / 2 - 0.1, v, 0.004), o = b.on(Math.PI / 2 - 0.1, v, 0.02), e = b.on(Math.PI / 2 + 0.2, v, 0.004); buckle(t, c, [o[0] - c[0], o[1] - c[1], o[2] - c[2]], [e[0] - c[0], e[1] - c[1], e[2] - c[2]], 0.01, b.w, { colour: 2 }); }
    });
  } },
);
