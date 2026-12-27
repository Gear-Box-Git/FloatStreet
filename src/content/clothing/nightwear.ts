import { belt, buttons, byEdge, end, facing, front, hemTail, knot, lace, neckEdge, pocket, ribbon, rim, sleeves, tail, vee } from '@/characters/geom/sewing';
import { garments, type Ink } from '@/characters/geom/tailor';
import { add, num, step } from '@/characters/geom/vec';
import { clothing } from '@/data/defs';
import { look } from '@/data/palette';
import { yq } from './tops';
import { shirtFront } from './shirts';

/** For after the lamps go out. */
clothing.add(
  { id: 'top-pyjama', name: 'Pyjama top', layer: 'top', parts: ['Cloth', 'Piping', 'Buttons'], look: look('mist', 'white', 'navy', 'stripe-pin'), printable: true, price: 22, warmth: 1, tags: ['sleep'],
    sliders: [{ id: 'sleeve', name: 'Sleeves', def: 0.95, low: 'Short', high: 'Long' }, { id: 'length', name: 'Length', def: 0.55, low: 'Short', high: 'Long' }] },
  { id: 'coat-robe', name: 'Dressing gown', layer: 'coat', parts: ['Cloth', 'Collar', 'Belt'], look: look('wine', 'blush', 'blush'), printable: true, price: 46, warmth: 2, tags: ['sleep', 'cold'],
    sliders: [{ id: 'length', name: 'Length', def: 0.6, low: 'Short', high: 'Long' }, { id: 'collar', name: 'Collar', def: 0.5, low: 'Slim', high: 'Wide' }] },
  { id: 'dress-nightshirt', name: 'Nightshirt', layer: 'dress', hides: ['top', 'legs'], parts: ['Cloth', 'Piping', 'Buttons'], look: look('cream', 'coral', 'coral'), printable: true, price: 28, warmth: 1, tags: ['sleep'],
    sliders: [{ id: 'length', name: 'Length', def: 0.45, low: 'Short', high: 'Long' }, { id: 'sleeve', name: 'Sleeves', def: 0.8, low: 'Short', high: 'Long' }] },
);
garments.add(
  { id: 'top-pyjama', cut(t) {
    const ink: Ink = { colour: 0, print: true }, pipe: Ink = { colour: 1 }, sl = num(0.34, 0.98, t.s('sleeve')), { p, edge } = shirtFront(t, { hem: num(0.22, 0.0, t.s('length')), ease: 0.012, flare: 0.01, taut: 0.9, drape: 0.8, folds: 0.004, ink, vee: 0.84, neck: () => 1.085 }), V = p.buf.verts, y0 = V[p.rows[0][1]].p[1];
    t.hem(p.buf, p.rows[0].slice(1, 36), p.rows[1].slice(1, 36), { colour: 0 });
    openCollar(t, p, 0.05, { ...ink, shade: 0.04 }, pipe);
    buttons(t, p, edge, { from: y0 + 0.06, to: yq(t, 0.8), n: 4, inset: 0.014, lift: 0.0028, r: 0.0072, ink: { colour: 2 } });
    pocket(t, p, 0.072, yq(t, 0.66), 0.068, 0.072, { ...ink, shade: -0.02 }, { trim: pipe });
    sleeves(t, p, { to: sl, ease: 0.011, end: 0.006, loose: (u) => 0.007 * Math.sin(Math.PI * Math.min(1, u)) ** 0.7, folds: 0.0032, ink, cuff: { width: 0.034, lift: 0.002, ink } }).forEach((a, i) => t.band(p.buf, a[a.length - 1], a[a.length - 2], 0.005, 0.0034, pipe, i === 0, -0.032));
  } },
  { id: 'coat-robe', cut(t) {
    const ink: Ink = { colour: 0, print: true }, trim: Ink = { colour: 1 }, { k, g } = t.m, y1 = num(t.m.knee + 0.12 * k, t.m.ankle + 0.05 * k, t.s('length')), at = 0.5, line = vee(t, -0.045 * g, at, { q1: 1.09 });
    const p = t.trunk({ hem: 0.1, neck: () => 1.09, ease: 0.01, flare: 0.006, taut: 0.85, drape: 0.3, folds: 0.003, ink, split: { left: line, right: (q) => -line(q), over: 1, lap: 0.007 } });
    const segs = tail(t, p, y1, { flare: 0.05, ease: 0.025, folds: 0.006, rows: 8, split: true, gape: 0.03, ink }); hemTail(t, p, segs, ink); facing(t, p.buf, rim(p, segs), ink, 0.05);
    const w = num(0.034, 0.06, t.s('collar')); ribbon(t, p.buf, rim(p, segs, yq(t, 0.6)), { width: (u) => (0.03 + (w - 0.03) * step(0.38, 0.55, u) * step(1.02, 0.9, u)) * g, lift: 0.007, hug: 0.001, over: 0.003, segs: 3, smooth: 3, ink: trim });
    sleeves(t, p, { to: 0.97, ease: 0.012, end: 0.008, loose: (u) => 0.008 * Math.sin(Math.PI * Math.min(1, u * 0.95)) ** 0.6, folds: 0.004, ink, cuff: { width: 0.05, lift: 0.004, ink: trim } });
    const y = yq(t, 0.42), s = byEdge(p, front(p, 1), y, 0.085, 0.016); belt(t, p, y, 0.042 * k, 0.005, { colour: 2 }); knot(t, add(s.p, [0, 0, 0.004]), 0.022, 0.24 * k, { colour: 2 }, 0, 0.25, p);
    for (const q of [-1, 1]) pocket(t, p, q * 0.105, yq(t, 0.1), 0.095, 0.1, { ...ink, shade: -0.03 }, { trim, lift: 0.006 });
  } },
  { id: 'dress-nightshirt', cut(t) {
    const ink: Ink = { colour: 0, print: true }, pipe: Ink = { colour: 1 }, { k } = t.m, sl = num(0.36, 0.98, t.s('sleeve')), y1 = num(t.m.knee + 0.17 * k, t.m.ankle + 0.1 * k, t.s('length')), low = 0.66;
    const p = t.trunk({ hem: 0.08, neck: (c) => num(1.05, 1.1, step(0, 5, Math.abs(c))), ease: 0.013, flare: 0.006, taut: 0.9, drape: 0.5, folds: 0.004, ink });
    const segs = tail(t, p, y1, { flare: 0.035, folds: 0.007, ink, rows: 7, dip: (a) => 0.05 * k * (Math.cos(a) ** 2 - 0.4) }); hemTail(t, p, segs, { colour: 0 }); for (const s of segs) ribbon(t, p.buf, { edge: end(s), next: s[s.length - 2] }, { width: 0.006, lift: 0.002, ink: pipe });
    // Grandad collar and a half placket.
    ribbon(t, p.buf, neckEdge(p), { width: 0.019, lift: 0.003, over: 0.009, smooth: 2, segs: 2, ink });
    t.patch(p, Array.from({ length: 8 }, (_, i) => [-0.017, 0, 0.017].map((x) => [x, num(yq(t, low), yq(t, 0.99), i / 7)] as [number, number])), 0.0045, { ...ink, shade: -0.04 }); for (const s of [-1, 1]) lace(t, p, [[s * 0.0175, yq(t, low)], [s * 0.0175, yq(t, 0.82)], [s * 0.0175, yq(t, 0.99)]], 0.0016, 0.004, pipe);
    for (let i = 0; i < 4; i++) t.button(p, 0, num(yq(t, low + 0.04), yq(t, 0.97), i / 3), 0.0068, 0.006, { colour: 2, surface: 'plastic' });
    pocket(t, p, 0.08, yq(t, 0.62), 0.07, 0.075, { ...ink, shade: -0.03 }, { trim: pipe });
    sleeves(t, p, { to: sl, ease: 0.012, end: 0.004, loose: (u) => 0.01 * Math.sin(Math.PI * Math.min(1, u)) ** 0.6, folds: 0.0035, ink, cuff: { width: 0.03, lift: 0.002, ink } }).forEach((a, i) => t.band(p.buf, a[a.length - 1], a[a.length - 2], 0.005, 0.0034, pipe, i === 0, -0.028));
  } },
);
/** A soft open collar lying on the chest, piped round its edge. */
export function openCollar(t: import('@/characters/geom/tailor').Tailor, p: import('@/characters/geom/sewing').Trunk, wide: number, ink: Ink, pipe?: Ink, notch = 0.62): void {
  const e = rim(p), V = p.buf.verts, a = e.edge.findIndex((i) => V[i].p[1] > yq(t, 0.84)), n = e.edge.length, cut = { edge: e.edge.slice(a, n - a), next: e.next.slice(a, n - a) }, side = (u: number) => Math.min(u, 1 - u);
  // Narrow at the bottom of the V, widest at the lapel point, then a nick before the collar proper.
  const width = (u: number) => { const q = side(u); return wide * t.m.g * (q < 0.17 ? num(0.12, 1.05, step(-0.02, 0.17, q)) : q < 0.225 ? num(1.05, notch, (q - 0.17) / 0.055) : num(notch, 0.95, step(0.225, 0.3, q))); };
  ribbon(t, p.buf, cut, { width, lift: 0.006, hug: 0.001, over: 0.003, segs: 3, smooth: 2, ink });
  if (pipe) ribbon(t, p.buf, cut, { width: (u) => width(u) + 0.004, lift: 0.0045, hug: 0.001, over: 0.003, segs: 3, smooth: 2, ink: pipe });
}
