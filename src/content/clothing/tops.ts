import { garments, type Ink, type Panel, type Spot, type Tailor } from '@/characters/geom/tailor';
import { add, bell, mad, mul, norm, num, step, sub, type V3 } from '@/characters/geom/vec';
import { clothing } from '@/data/defs';
import { look } from '@/data/palette';

/** Round neck: a little lower in front than behind. */
export const crew = (front = 1.045, back = 1.095) => (c: number): number => num(back, front, step(18, 3, Math.abs(c)));
export const yq = (t: Tailor, q: number): number => num(t.m.crotch, t.m.pit, q);
const last = <T>(a: T[]): T => a[a.length - 1];

export function finishTop(t: Tailor, p: Panel, trim: Ink, neckBand = 0.014): void {
  if (neckBand) t.band(p.buf, last(p.rows), p.rows[p.rows.length - 2], neckBand, 0.0018, trim, true, neckBand * 0.45);
  t.hem(p.buf, p.rows[0], p.rows[1], { ...trim, colour: 0 });
}
/** A knitted neck that follows the skin up from the neck edge. Read off the body, because cloth carried straight on from the chest runs into the throat. */
export function rollNeck(t: Tailor, p: Panel, from: (c: number) => number, tall: number, ink: Ink): void {
  const edge = last(p.rows), below = p.rows[p.rows.length - 2], v = p.buf.verts, span = yq(t, 1) - yq(t, 0), w = new Map<V3, Spot['w']>(), off = (c: number) => (c > 18 ? c - 36 : c);
  const pin = (q: V3, by: Spot['w']) => { w.set(q, by); return q; };
  // The trunk stops at the foot of the neck, so a tall roll goes on up the way the neck leans.
  const TOP = 1.12, mid = (q: number) => mul(add(t.torso(t.row(q), 0).p, t.torso(t.row(q), 18).p), 0.5), lean = norm(sub(mid(TOP), mid(1.07)));
  const up = (share: number, lift: number) => edge.map((_, c) => { const q = from(off(c)) + (tall * share) / span, s = t.torso(t.row(Math.min(q, TOP)), c); return pin(mad(mad(s.p, lean, Math.max(0, q - TOP) * span), s.n, lift), s.w); });
  const seam = edge.map((i, c) => { const a = v[i], d = norm(sub(v[below[c]].p, a.p)), n = t.torso(t.row(from(off(c))), c).n; return pin(mad(mad(a.p, d, 0.008), n, 0.0015), a.w); });
  const lip = edge.map((i, c) => pin(mad(v[i].p, t.torso(t.row(from(off(c))), c).n, 0.0035), v[i].w));
  t.grid([seam, lip, up(0.35, 0.0105), up(0.7, 0.009), up(0.95, 0.009), up(1, 0.0065), up(0.94, 0.001)], (q) => w.get(q)!, ink);
}
/** Turned-over collar standing on the neck edge. Open at the front. */
export function collar(t: Tailor, p: Panel, stand: number, leaf: number, ink: Ink, open = 1): void {
  const edge = last(p.rows).slice(open, last(p.rows).length - open), v = p.buf.verts, n = edge.length - 1, mid: V3 = [0, 0, -0.022 * t.m.g], wide = t.under === 'coat' ? 0.45 : 1; // it lies close when a coat goes over it
  const row = (up: number, out: number, point = 0) => edge.map((i, k) => { const a = v[i].p, o = norm([a[0] - mid[0], 0, a[2] - mid[2]]), tip = bell(Math.min(k, n - k), 3.2); return add(add(a, [0, up - point * tip * 0.55, 0]), [o[0] * out * wide, 0, (o[2] * out + point * tip * 0.3) * wide]) as V3; });
  const w = edge.map((i) => v[i].w), near = (q: V3) => { let b = 0, d = 9; edge.forEach((i, k) => { const e = sub(v[i].p, q), l = e[0] ** 2 + e[2] ** 2; if (l < d) { d = l; b = k; } }); return w[b]; };
  t.grid([row(-0.004, 0.0), row(stand * 0.6, -0.003), row(stand, -0.002), row(stand * 1.06, 0.004), row(stand * 0.6, 0.014, leaf * 0.35), row(stand - leaf * 0.72, 0.030, leaf), row(stand - leaf * 0.76, 0.025, leaf), row(stand * 0.5, 0.006), row(0, 0.003)], near, ink);
}

clothing.add(
  { id: 'top-tee', name: 'Tee', layer: 'top', parts: ['Cloth', 'Print', 'Trim'], look: look('sun', 'white', 'sun'), printable: true, price: 18, tags: ['everyday'],
    sliders: [{ id: 'sleeve', name: 'Sleeves', def: 0.45, low: 'Short', high: 'Long' }, { id: 'length', name: 'Length', def: 0.45, low: 'Cropped', high: 'Long' }, { id: 'fit', name: 'Fit', def: 0.35, low: 'Neat', high: 'Roomy' }] },
  { id: 'top-shirt', name: 'Shirt', layer: 'top', parts: ['Cloth', 'Print', 'Buttons'], look: look('tide', 'mint', 'white', 'stripe-pin'), printable: true, price: 30, tags: ['everyday', 'work'],
    sliders: [{ id: 'sleeve', name: 'Sleeves', def: 1, low: 'Rolled', high: 'Long' }, { id: 'length', name: 'Length', def: 0.5, low: 'Short', high: 'Long' }, { id: 'fit', name: 'Fit', def: 0.5, low: 'Neat', high: 'Roomy' }] },
  { id: 'top-jumper', name: 'Jumper', layer: 'top', parts: ['Wool', 'Print', 'Ribbing'], look: look('brick', 'cream', 'brick'), printable: true, price: 36, warmth: 2, tags: ['everyday', 'cold'],
    sliders: [{ id: 'length', name: 'Length', def: 0.45, low: 'Short', high: 'Long' }, { id: 'fit', name: 'Fit', def: 0.5, low: 'Neat', high: 'Roomy' }, { id: 'neck', name: 'Neck', def: 0.2, low: 'Round', high: 'Roll' }] },
);

garments.add(
  { id: 'top-tee', cut(t) {
    const fit = t.s('fit'), sl = num(0.12, 0.98, t.s('sleeve') ** 1.35), ink: Ink = { colour: 0, print: true }, p = t.trunk({ hem: num(0.34, 0.0, t.s('length')), neck: crew(), ease: 0.006 + fit * 0.006, flare: 0.004 + fit * 0.012, taut: 0.45 + fit * 0.4, drape: 0.25 + fit * 0.6, folds: 0.002 + fit * 0.003, ink });
    finishTop(t, p, { colour: 2 });
    for (const s of [0, 1] as const) { const a = t.sleeve(s, p, sl, { ease: 0.006 + fit * 0.004, end: sl < 0.6 ? 0.006 + fit * 0.012 : 0.001, folds: sl > 0.5 ? 0.0016 : 0.0006, ink }); t.band(p.buf, a[a.length - 1], a[a.length - 2], 0.013, 0.0024, { colour: 2 }, s === 0); t.hem(p.buf, a[a.length - 1], a[a.length - 2], { colour: 0 }, 0.004, 0.02, s === 0 ? true : false); }
  } },
  { id: 'top-shirt', cut(t) {
    const fit = t.s('fit'), sl = num(0.62, 0.99, t.s('sleeve')), ink: Ink = { colour: 0, print: true }, hem = num(0.2, -0.02, t.s('length'));
    const p = t.trunk({ hem, neck: (c) => num(1.085, 1.12, step(1, 7, Math.abs(c))), ease: 0.009 + fit * 0.008, flare: 0.004 + fit * 0.012, taut: 0.75 + fit * 0.2, drape: 0.5 + fit * 0.35, folds: 0.003 + fit * 0.002, ink });
    t.hem(p.buf, p.rows[0], p.rows[1], { colour: 0 }); collar(t, p, 0.022, 0.04, ink);
    const y0 = p.buf.verts[p.rows[0][0]].p[1] + 0.002, y1 = p.buf.verts[last(p.rows)[0]].p[1] - 0.004, k = 12;
    t.patch(p, Array.from({ length: k + 1 }, (_, i) => [-0.014, 0, 0.014].map((x) => [x, num(y0, y1, i / k)] as [number, number])), 0.0022, ink);
    for (let i = 0; i < 7; i++) t.button(p, 0, num(y0 + 0.05, y1 - 0.012, i / 6), 0.0055, 0.0035, { colour: 2, surface: 'plastic' });
    for (const s of [0, 1] as const) {
      const a = t.sleeve(s, p, sl, { ease: 0.008 + fit * 0.004, loose: (q) => (0.006 + fit * 0.006) * Math.sin(Math.PI * Math.min(1, q * 1.05)) ** 0.7, folds: 0.0028, ink }), e = a.length - 1;
      t.band(p.buf, a[e], a[e - 1], sl > 0.9 ? 0.045 : 0.03, 0.0028, ink, s === 0); t.hem(p.buf, a[e], a[e - 1], { colour: 0 }, 0.004, 0.02, s === 0);
    }
  } },
  { id: 'top-jumper', cut(t) {
    const fit = t.s('fit'), roll = t.s('neck'), ink: Ink = { colour: 0, print: true }, rib: Ink = { colour: 2 }, p = t.trunk({ hem: num(0.3, 0.02, t.s('length')), neck: crew(1.06, 1.1), ease: 0.013 + fit * 0.01, flare: -0.003, taut: 0.85, drape: 0.6 + fit * 0.3, folds: 0.004, ink });
    rollNeck(t, p, crew(1.06, 1.1), 0.02 + roll * 0.05, rib); t.band(p.buf, p.rows[0], p.rows[1], 0.045, 0.0015, rib); t.hem(p.buf, p.rows[0], p.rows[1], rib);
    for (const s of [0, 1] as const) { const a = t.sleeve(s, p, 0.99, { ease: 0.012 + fit * 0.005, loose: (q) => (0.005 + fit * 0.006) * Math.sin(Math.PI * Math.min(1, q)) ** 0.6, folds: 0.003, ink }), e = a.length - 1; t.band(p.buf, a[e], a[e - 1], 0.045, 0.0015, rib, s === 0); t.hem(p.buf, a[e], a[e - 1], rib, 0.004, 0.02, s === 0); }
  } },
);
export { mad };
