import { armhole, belt, byEdge, front, knot, neckEdge, ribbon, rim, sleeves, vee } from '@/characters/geom/sewing';
import { garments, type Ink } from '@/characters/geom/tailor';
import { add, num, step } from '@/characters/geom/vec';
import { clothing } from '@/data/defs';
import { look } from '@/data/palette';
import { yq } from './tops';

/** Light tops for warm decks. */
clothing.add(
  { id: 'top-vest', name: 'Vest', layer: 'top', parts: ['Cloth', 'Neckline', 'Armholes'], look: look('white', 'coral', 'coral'), printable: true, price: 14, tags: ['everyday', 'swim', 'sleep'],
    sliders: [{ id: 'neck', name: 'Neckline', def: 0.45, low: 'High', high: 'Scooped' }, { id: 'length', name: 'Length', def: 0.45, low: 'Cropped', high: 'Long' }, { id: 'fit', name: 'Fit', def: 0.25, low: 'Neat', high: 'Roomy' }] },
  { id: 'top-wrap', name: 'Wrap top', layer: 'top', parts: ['Cloth', 'Edging', 'Tie'], look: look('plum', 'blush', 'blush'), printable: true, price: 30, tags: ['party', 'work', 'everyday'],
    sliders: [{ id: 'neck', name: 'Neckline', def: 0.4, low: 'High', high: 'Deep' }, { id: 'sleeve', name: 'Sleeves', def: 0.75, low: 'Short', high: 'Long' }, { id: 'length', name: 'Length', def: 0.4, low: 'Short', high: 'Long' }] },
);
garments.add(
  { id: 'top-vest', cut(t) {
    const fit = t.s('fit'), n = t.s('neck'), ink: Ink = { colour: 0, print: true }, neck = (c: number) => { const a = Math.abs(c); return a <= 9 ? num(num(1.0, 0.8, n), 1.066, step(0.2, 8.6, a)) : num(num(1.05, 0.93, n), 1.066, step(18, 11.5, a)); };
    const p = t.trunk({ hem: num(0.36, 0.0, t.s('length')), neck, ease: 0.005 + fit * 0.007, flare: 0.002 + fit * 0.014, taut: 0.4 + fit * 0.45, drape: 0.2 + fit * 0.65, folds: 0.0018 + fit * 0.003, ink, even: true });
    ribbon(t, p.buf, neckEdge(p), { width: 0.011, lift: 0.002, smooth: 2, ink: { colour: 1 } }); t.hem(p.buf, p.rows[0], p.rows[1], { colour: 0 });
    for (const s of [0, 1] as const) armhole(t, p, s, { width: 0.011, lift: 0.0022, over: 0.002, ink: { colour: 2 } });
  } },
  { id: 'top-wrap', cut(t) {
    const ink: Ink = { colour: 0, print: true }, sl = num(0.3, 0.98, t.s('sleeve')), at = 0.42;
    // Both fronts run from one side of the waist, across, to the opposite side of the neck.
    const low = -0.075 * t.m.g, v = vee(t, low, at, { bow: num(-0.012, 0.03, t.s('neck')) });
    const p = t.trunk({ hem: num(0.3, 0.06, t.s('length')), neck: () => 1.08, ease: 0.0085, flare: 0.012, taut: 0.6, drape: 0.15, folds: 0.002, ink, split: { left: v, right: (q) => -v(q), over: 1, lap: 0.005 } });
    t.hem(p.buf, p.rows[0].slice(1, 36), p.rows[1].slice(1, 36), { colour: 0 }); ribbon(t, p.buf, rim(p, undefined, yq(t, num(0.65, 0.55, t.s('neck')))), { width: 0.017, lift: 0.0022, smooth: 2, segs: 1, ink: { colour: 1 } });
    sleeves(t, p, { to: sl, ease: 0.008, end: 0.01, loose: (u) => 0.004 * Math.sin(Math.PI * u), folds: 0.0022, ink, cuff: { width: 0.017, ink: { colour: 1 }, lift: 0.0022 } });
    if (t.tucked) return;
    const y = yq(t, 0.43), s = byEdge(p, front(p, 1), y, 0.004, 0.012); belt(t, p, y, 0.03 * t.m.k, 0.0035, { colour: 2 }); knot(t, add(s.p, [0, 0, 0.004]), 0.016, 0.13 * t.m.k, { colour: 2 }, 0.05, 0.35, p);
  } },
);
