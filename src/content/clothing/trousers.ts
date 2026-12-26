import { applique, cloth, garments, sheet, type Ink, type Tailor } from '@/characters/geom/tailor';
import { bell, num, type V3 } from '@/characters/geom/vec';
import { clothing } from '@/data/defs';
import { look } from '@/data/palette';
import { backPocket, trousers } from './legs';
import { yq } from './tops';

const slider = (id: string, name: string, def: number, low: string, high: string) => ({ id, name, def, low, high });
clothing.add(
  { id: 'legs-wide', name: 'Wide-leg trousers', layer: 'legs', parts: ['Cloth', 'Print', 'Belt'], look: look('bottle', 'sage', 'walnut'), printable: true, price: 36, tags: ['everyday', 'work', 'party'], sliders: [slider('length', 'Length', 0.95, 'Culottes', 'Full'), slider('width', 'Width', 0.55, 'Easy', 'Sweeping')] },
  { id: 'legs-joggers', name: 'Joggers', layer: 'legs', parts: ['Jersey', 'Stripe', 'Cuffs'], look: look('slate', 'white', 'ink'), printable: true, price: 22, warmth: 1, tags: ['everyday', 'sleep', 'cold'], sliders: [slider('width', 'Fit', 0.45, 'Neat', 'Baggy'), slider('stripe', 'Stripe', 0.45, 'None', 'Broad')] },
  { id: 'legs-cargo', name: 'Work trousers', layer: 'legs', parts: ['Cloth', 'Knees', 'Buttons'], look: look('sand', 'olive', 'bark'), printable: true, price: 38, tags: ['work'], sliders: [slider('width', 'Width', 0.45, 'Neat', 'Roomy'), slider('pockets', 'Pockets', 0.5, 'Small', 'Bulging'), slider('length', 'Length', 1, 'Cropped', 'Full')] },
  { id: 'legs-pyjamas', name: 'Pyjama bottoms', layer: 'legs', parts: ['Cotton', 'Print', 'Cord'], look: look('sky', 'white', 'navy', 'stripe-pin'), printable: true, price: 18, tags: ['sleep'], sliders: [slider('length', 'Length', 1, 'Cropped', 'Full'), slider('width', 'Width', 0.5, 'Neat', 'Floppy')] },
  { id: 'legs-swim', name: 'Swimming shorts', layer: 'legs', parts: ['Cloth', 'Panels', 'Cord'], look: look('lagoon', 'lemon', 'white'), printable: true, price: 16, tags: ['swim'], sliders: [slider('length', 'Length', 0.45, 'Short', 'To the knee'), slider('width', 'Width', 0.4, 'Trim', 'Loose')] },
  { id: 'legs-shalwar', name: 'Shalwar', layer: 'legs', parts: ['Cotton', 'Print', 'Cuffs'], look: look('marigold', 'coral', 'wine'), printable: true, price: 30, tags: ['everyday', 'party'], sliders: [slider('width', 'Fullness', 0.5, 'Easy', 'Full'), slider('cuff', 'Cuffs', 0.4, 'Narrow', 'Deep')] },
);
type Cut = ReturnType<typeof trousers>;
/** Leg columns, as seen on either leg: 3.5 in front, 9 at the outside seam, 14.5 behind, 20 inside. */
const outer = (t: Tailor, s: 0 | 1) => (p: V3): V3 => [p[0] - (s ? -1 : 1) * t.m.hip[0], 0, p[2] + 0.012];
const leg = (t: Tailor, p: Cut, s: 0 | 1) => { const a = [...p.legs[s]], ys = a.map((r) => p.p.buf.verts[r[4]].p[1]), at = cloth(p.p.buf, a, outer(t, s)); return (y: number, c: number, h: number) => { let r = 1; while (r < ys.length - 2 && ys[r + 1] > y) r++; return at(r + Math.max(0, Math.min(1, (ys[r] - y) / (ys[r] - ys[r + 1] || 1))), c, h); }; };
const near = (t: Tailor, s: 0 | 1) => (p: V3) => t.limb('leg', s, p[1], 9).w;
/** Drawstring: two ends hanging from a bow at the waist. */
function cord(t: Tailor, p: Cut, y: number, ink: Ink, long = 0.07): void {
  const at = (x: number, d: number, h: number): V3 => p.p.at(x * t.m.g, y - d * t.m.k, h).p, w = (q: V3) => t.skirtW(q), r = 0.0032; if (t.hidden('torso', t.rowAtY(y - 0.03), 0)) return;
  for (const s of [1, -1]) { t.cord([at(0, 0, 0.008), at(s * 0.014, 0.018, 0.0085), at(s * 0.02, long * 0.6, 0.006), at(s * (0.021 + 0.003 * s), long * (s > 0 ? 1 : 0.88), 0.006)], r, w, ink, 5, 6); t.cord([at(0, 0, 0.009), at(s * 0.02, -0.006, 0.013), at(s * 0.034, 0.008, 0.011), at(s * 0.018, 0.012, 0.01), at(0, 0.001, 0.009)], r, w, ink, 5, 8); }
  t.disc({ p: at(0, 0.001, 0.01), n: [0, 0, 1], w: w(at(0, 0, 0)) }, 0.0065, 0.004, ink);
}
/** Share of the leg that leaves room for a cuff. */
const above = (t: Tailor, h: number) => 1 - h / (t.m.crotch - t.m.ankle + 0.022 * t.m.k);
/** Cuffs of ribbed jersey: the leg gathers above and is held in. */
function cuff(t: Tailor, p: Cut, s: 0 | 1, h: number, ink: Ink, ribs = true): void {
  const S = s ? 'legR' : 'legL', y = p.y - h; if (t.hidden(S, y + h * 0.5, 3)) return; const cx = (s ? -1 : 1) * t.m.hip[0] * 0.96, M = ribs ? 44 : 22;
  const row = (yy: number, off: number) => Array.from({ length: M + 1 }, (_, i) => { const c = (i / M) * 22, a = t.limb('leg', s, Math.max(yy, t.m.ankle), Math.floor(c)), b = t.limb('leg', s, Math.max(yy, t.m.ankle), Math.floor(c) + 1), u = c - Math.floor(c), q: V3 = [num(a.p[0], b.p[0], u), yy, num(a.p[2], b.p[2], u)], l = Math.hypot(q[0] - cx, q[2] + 0.012), o = l + off + (ribs && i % 2 ? 0.0016 : 0); return [cx + ((q[0] - cx) / l) * o, yy, -0.012 + ((q[2] + 0.012) / l) * o] as V3; });
  const sh = [[0, 0.003], [0.02, 0.0085], [0.5, 0.0095], [0.98, 0.0125], [1.06, 0.009]].map(([q, o]) => row(y + h * q, o)); sheet(t, sh, (q) => t.limb('leg', s, Math.max(q[1], t.m.ankle), 4).w, ink, (q) => [q[0] - cx, 0, q[2] + 0.012]);
}
garments.add(
  { id: 'legs-wide', cut(t) {
    const w = t.s('width'), l = t.s('length'), hem = num(0.52, 1.03, l), ink: Ink = { colour: 0, print: true }, wide = num(0.085, 0.15, w) * num(0.9, 1, l), belt: Ink = { colour: 2 };
    const p = trousers(t, { waist: 0.44, hem, ease: 0.008, width: [num(0.088, 0.108, w), num(0.088, 0.135, w), wide], folds: 0.0035, ink }), { k, g } = t.m;
    for (const s of [0, 1] as const) { // pressed crease down the front and a soft pleat at the hip
      const at = leg(t, p, s); applique(t, (x, y, h) => at(num(p.y + 0.004, t.m.crotch - 0.03 * k, y), 3.5 + (x - 0.5) * 0.5, h > 0 ? h * (1 - Math.abs(x - 0.5) * 1.2) : h).p, 2, 14, 0.007, near(t, s), { ...ink, shade: -0.04 });
    }
    if (t.hidden('torso', t.row(0.42), 0)) return; const y0 = yq(t, 0.385), y1 = yq(t, 0.43), waist = (o: number) => Array.from({ length: 37 }, (_, c) => { const q = t.torso(t.rowAtY((y0 + y1) / 2), c); return [q.p[0] + q.n[0] * o, 0, q.p[2] + q.n[2] * o] as V3; });
    const ring = (y: number, o: number) => waist(o).map(([x, , z]) => [x, y, z] as V3), bw = (q: V3) => t.torso(t.rowAtY(q[1]), 0).w; t.grid([ring(y0, 0.006), ring(y0 + 0.002, 0.0145), ring(y1 - 0.002, 0.0145), ring(y1, 0.006)], bw, belt);
    const f = waist(0.017)[0][2], z = (h: number) => f + h; t.grid([[1.0, 0], [1.0, 0.004], [0.66, 0.004], [0.66, 0]].map(([q, h]) => [[1, 1], [-1, 1], [-1, -1], [1, -1], [1, 1]].map(([x, y]) => [x * q * 0.022 * g, (y0 + y1) / 2 + y * q * 0.021 * k, z(h)] as V3)), bw, { colour: 2, shade: 0.35, surface: 'plastic' });
  } },
  { id: 'legs-joggers', cut(t) {
    const w = t.s('width'), st = t.s('stripe'), ink: Ink = { colour: 0, print: true }, p = trousers(t, { waist: 0.42, hem: above(t, 0.052 * t.m.k), gather: 0.045, ease: 0.008, width: [num(0.082, 0.1, w), num(0.066, 0.096, w), num(0.052, 0.078, w)], folds: 0.0042, ink, band: { colour: 2 } });
    for (const s of [0, 1] as const) {
      cuff(t, p, s, 0.052 * t.m.k, { colour: 2 }); if (st < 0.06) continue; const at = leg(t, p, s), half = num(0.25, 1.1, st);
      const band = (a: number, b: number) => applique(t, (x, y, h) => at(num(p.y + 0.004, t.m.crotch - 0.035 * t.m.k, y), 9 + num(a, b, x), h).p, 1, 10, 0.003, near(t, s), { colour: 1 }); if (st > 0.75) { band(-half, -0.18); band(0.18, half); } else band(-half * 0.7, half * 0.7);
    }
    cord(t, p, yq(t, 0.385), { colour: 1 });
  } },
  { id: 'legs-cargo', cut(t) {
    const w = t.s('width'), pk = t.s('pockets'), { k, g } = t.m, ink: Ink = { colour: 0, print: true }, sew: Ink = { colour: 0, shade: -0.12 }, p = trousers(t, { waist: 0.42, hem: num(0.72, 1.01, t.s('length')), ease: 0.009, width: [num(0.084, 0.1, w), num(0.072, 0.098, w), num(0.062, 0.095, w)], folds: 0.0032, ink, band: { colour: 0, shade: -0.16 } });
    for (const s of [0, 1] as const) {
      const at = leg(t, p, s), wt = near(t, s), box = (y0: number, y1: number, c0: number, c1: number, h: number, i: Ink, nx = 5, ny = 3, puff = 0) => applique(t, (x, y, l) => at(num(y0, y1, y), num(c0, c1, x), l > 0 ? l + puff * bell(x - 0.5, 0.75) * bell(y - 0.35, 0.8) : l).p, nx, ny, h, wt, i);
      const top = num(t.m.crotch, t.m.knee, 0.36), tall = num(0.12, 0.155, pk) * k, half = num(1.7, 2.2, pk); // thigh pocket with a buttoned flap
      box(top - tall, top - 0.012 * k, 9 - half, 9 + half, 0.007 + pk * 0.006, sew, 5, 3, 0.004 + pk * 0.012); box(top - 0.042 * k, top, 9 - half - 0.15, 9 + half + 0.15, 0.014 + pk * 0.012, { colour: 0, shade: -0.2 }, 5, 1);
      for (const c of [-half * 0.6, half * 0.6]) { const o = at(top - 0.03 * k, 9 + c, 0.016 + pk * 0.013); t.disc(o, 0.0068, 0.003, { colour: 2, surface: 'plastic' }); }
      applique(t, (x, y, l) => { const u = (x - 0.5) * 2, v = (y - 0.5) * 2, r = Math.max(Math.abs(u), Math.abs(v)) / (Math.hypot(u ** 3, v ** 3) ** (1 / 3) || 1); return at(t.m.knee + v * r * 0.085 * k, 3.5 + u * r * 2.4, l).p; }, 6, 6, 0.0042, wt, { colour: 1 }); backPocket(t, p.p, s ? -1 : 1, sew);
      // Slanted hip pockets
      const e = yq(t, 0.33), x = (q: number) => (s ? -1 : 1) * num(0.062, 0.115, q) * g; t.cord([0, 0.5, 1].map((q) => p.p.at(x(q), e - q * 0.06 * k, 0.001).p), 0.0022, (v) => t.skirtW(v), sew, 4, 5);
    }
    t.button(p.p, 0, yq(t, 0.39), 0.008, 0.005, { colour: 2, surface: 'plastic' });
  } },
  { id: 'legs-pyjamas', cut(t) {
    const w = t.s('width'), ink: Ink = { colour: 0, print: true }, p = trousers(t, { waist: 0.42, hem: num(0.62, 1.01, t.s('length')), ease: 0.009, width: [num(0.086, 0.104, w), num(0.075, 0.11, w), num(0.07, 0.125, w)], folds: 0.0048, ink, band: ink });
    for (const s of [0, 1] as const) { const e = p.legs[s].length - 1; if (!t.hidden(s ? 'legR' : 'legL', p.y, 3)) t.band(p.p.buf, p.legs[s][e], p.legs[s][e - 1], 0.028, 0.0026, { colour: 2 }, s === 0); }
    cord(t, p, yq(t, 0.385), { colour: 2 }, 0.085);
  } },
  { id: 'legs-swim', cut(t) {
    const w = t.s('width'), l = t.s('length'), ink: Ink = { colour: 0, print: true }, p = trousers(t, { waist: 0.36, hem: num(0.1, 0.54, l), ease: 0.007, width: [num(0.09, 0.105, w), num(0.088, 0.122, w), 0.09], folds: 0.0028, ink, band: { colour: 0, shade: -0.1 } }), { k } = t.m;
    for (const s of [0, 1] as const) { const at = leg(t, p, s); applique(t, (x, y, h) => { const yy = num(p.y + 0.002, t.m.crotch - 0.004 * k, y); return at(yy, 9 + (x - 0.5) * num(4.6, 1.2, y ** 0.8), h).p; }, 4, 4, 0.0032, near(t, s), { colour: 1 }); const e = p.legs[s].length - 1; t.band(p.p.buf, p.legs[s][e], p.legs[s][e - 1], 0.009, 0.0045, { colour: 1 }, s === 0); }
    cord(t, p, yq(t, 0.33), { colour: 2 }, 0.06);
  } },
  { id: 'legs-shalwar', cut(t) {
    const w = t.s('width'), h = num(0.03, 0.085, t.s('cuff')) * t.m.k, ink: Ink = { colour: 0, print: true }, p = trousers(t, { waist: 0.44, hem: above(t, h), gather: 0.047, ease: 0.012, hips: 0.012 + w * 0.012, width: [num(0.1, 0.135, w), num(0.105, 0.16, w), num(0.056, 0.062, w)], folds: 0.0065, ink, band: { colour: 2, shade: -0.1 } });
    for (const s of [0, 1] as const) { cuff(t, p, s, h, { colour: 2 }, false); const y = p.y - h * 0.45; if (h > 0.045 * t.m.k && !t.hidden(s ? 'legR' : 'legL', y, 3)) { const cx = (s ? -1 : 1) * t.m.hip[0] * 0.96, r = Array.from({ length: 23 }, (_, c) => { const q = t.limb('leg', s, Math.max(y, t.m.ankle), c).p, l = Math.hypot(q[0] - cx, q[2] + 0.012); return [cx + ((q[0] - cx) / l) * (l + 0.0105), y, -0.012 + ((q[2] + 0.012) / l) * (l + 0.0105)] as V3; }); t.cord(r, 0.0022, (q) => t.limb('leg', s, q[1], 4).w, { colour: 1 }, 4, 22); } }
    cord(t, p, yq(t, 0.4), { colour: 2 }, 0.09);
  } },
);
