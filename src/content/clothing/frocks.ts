import { armhole, belt, buttons, byEdge, end, facing, front, hemTail, knot, neckEdge, pocket, ribbon, rim, sleeves, tail, vee } from '@/characters/geom/sewing';
import type { W } from '@/characters/geom/buf';
import { garments, type Ink } from '@/characters/geom/tailor';
import { add, bell, num, step, type V3 } from '@/characters/geom/vec';
import { clothing } from '@/data/defs';
import { look } from '@/data/palette';
import { openCollar } from './nightwear';
import { shirtFront } from './shirts';
import { collar, yq } from './tops';

/** Dresses, from the washing-up to the last dance. */
const long = (def: number) => ({ id: 'length', name: 'Length', def, low: 'Short', high: 'Long' });
clothing.add(
  { id: 'dress-wrap', name: 'Wrap dress', layer: 'dress', hides: ['top', 'legs'], parts: ['Cloth', 'Edging', 'Tie'], look: look('teal', 'cream', 'cream', 'leaves'), printable: true, price: 56, tags: ['everyday', 'work', 'party'],
    sliders: [long(0.5), { id: 'sleeve', name: 'Sleeves', def: 0.3, low: 'Short', high: 'Long' }, { id: 'flare', name: 'Flare', def: 0.4, low: 'Straight', high: 'Swishy' }] },
  { id: 'dress-shirt', name: 'Shirt dress', layer: 'dress', hides: ['top', 'legs'], parts: ['Cloth', 'Collar', 'Belt'], look: look('sky', 'white', 'walnut'), printable: true, price: 50, tags: ['work', 'everyday'],
    sliders: [long(0.45), { id: 'sleeve', name: 'Sleeves', def: 0.55, low: 'Short', high: 'Long' }, { id: 'flare', name: 'Flare', def: 0.35, low: 'Straight', high: 'Full' }] },
  { id: 'dress-pinafore', name: 'Pinafore and blouse', layer: 'dress', hides: ['top', 'legs'], parts: ['Pinafore', 'Blouse', 'Buttons'], look: look('brick', 'cream', 'sun'), printable: true, price: 54, warmth: 1, tags: ['everyday', 'work'],
    sliders: [long(0.42), { id: 'sleeve', name: 'Sleeves', def: 0.9, low: 'Short', high: 'Long' }, { id: 'pleats', name: 'Pleats', def: 0.6, low: 'Plain', high: 'Deep' }] },
  { id: 'dress-party', name: 'Party dress', layer: 'dress', hides: ['top', 'legs'], parts: ['Cloth', 'Petticoat', 'Sash'], look: look('wine', 'blush', 'rose'), printable: true, price: 80, tags: ['party'],
    sliders: [{ id: 'full', name: 'Skirt', def: 0.6, low: 'Gentle', high: 'Enormous' }, long(0.4), { id: 'sleeve', name: 'Sleeves', def: 0.35, low: 'None', high: 'Puffed' }] },
);
garments.add(
  { id: 'dress-wrap', cut(t) {
    const ink: Ink = { colour: 0, print: true }, trim: Ink = { colour: 1 }, tie: Ink = { colour: 2 }, { k, g } = t.m, y1 = num(t.m.knee + 0.13 * k, t.m.ankle + 0.07 * k, t.s('length')), fl = t.s('flare'), v = vee(t, -0.07 * g, 0.46, { bow: 0.006 });
    const p = t.trunk({ hem: 0.26, neck: () => 1.08, ease: 0.0085, flare: 0.002, taut: 0.6, drape: 0.12, folds: 0.0018, ink, rows: 8, split: { left: v, right: (q) => -v(q), over: 1, lap: 0.005 } });
    const segs = tail(t, p, y1, { flare: 0.03 + fl * 0.09, ease: 0.0085, folds: 0.003 + fl * 0.004, ruffle: 0.002 + fl * 0.012, waves: 7, rows: 11, split: true, ink }); hemTail(t, p, segs, ink); facing(t, p.buf, front(p, 1, segs), ink, 0.05);
    ribbon(t, p.buf, rim(p, segs, yq(t, 0.6)), { width: 0.015, lift: 0.0024, smooth: 2, ink: trim }); ribbon(t, p.buf, { edge: end(segs[0]), next: segs[0][segs[0].length - 2] }, { width: 0.012, lift: 0.002, ink: trim });
    sleeves(t, p, { to: num(0.26, 0.98, t.s('sleeve')), ease: 0.008, end: 0.012, folds: 0.002, ink, cuff: { width: 0.014, lift: 0.0022, ink: trim } });
    const y = yq(t, 0.45), s = byEdge(p, front(p, 1), y, 0.004, 0.012); belt(t, p, y, 0.032 * k, 0.0038, tie); knot(t, add(s.p, [0, 0, 0.005]), 0.017, 0.2 * k, tie, 0.055, 0.3, p);
  } },
  { id: 'dress-shirt', cut(t) {
    const ink: Ink = { colour: 0, print: true }, { k } = t.m, fl = t.s('flare'), sl = num(0.34, 0.99, t.s('sleeve')), y1 = num(t.m.knee + 0.12 * k, t.m.ankle + 0.09 * k, t.s('length'));
    const line = vee(t, -0.014, 0.86), p = t.trunk({ hem: 0.24, neck: () => 1.09, ease: 0.0095, flare: 0.003, taut: 0.8, drape: 0.3, folds: 0.0026, ink, split: { left: line, right: (q) => -line(q), over: 1, lap: 0.003 } }), segs = tail(t, p, y1, { flare: 0.025 + fl * 0.08, ease: 0.0105, folds: 0.004, ruffle: 0.002 + fl * 0.01, waves: 8, rows: 9, split: true, dip: (a) => 0.045 * k * (Math.cos(a) ** 2 - 0.45), ink }), edge = front(p, 1, segs);
    hemTail(t, p, segs, ink); for (const s of segs) ribbon(t, p.buf, { edge: end(s), next: s[s.length - 2] }, { width: 0.012, lift: 0.0014, ink: { ...ink, shade: -0.05 } }); facing(t, p.buf, rim(p), ink, 0.04); ribbon(t, p.buf, edge, { width: 0.028, lift: 0.0024, along: true, ink: { ...ink, shade: -0.04 } });
    buttons(t, p, edge, { from: y1 + 0.13 * k, to: yq(t, 0.83), n: 9, inset: 0.014, lift: 0.0034, r: 0.006, ink: { colour: 1 } }); openCollar(t, p, 0.05, { colour: 1 }, undefined, 0.7);
    sleeves(t, p, { to: sl, ease: 0.0095, loose: (u) => 0.008 * Math.sin(Math.PI * Math.min(1, u)) ** 0.6, folds: 0.0028, ink, cuff: { width: 0.034, lift: 0.0028, ink: { colour: 1 } } });
    const y = yq(t, 0.43), b = belt(t, p, y, 0.034 * k, 0.005, { colour: 2 }), w = t.torso(t.row(0.43), 0).w, bz = b[2] + 0.004; t.cord([[-0.018, 0.017], [0.018, 0.017], [0.018, -0.017], [-0.018, -0.017], [-0.018, 0.017]].map(([x, h]) => [x, y + h * k, bz]), 0.0028, () => w, { colour: 'sun', surface: 'plastic' }, 5, 16);
    pocket(t, p, 0.078, yq(t, 0.67), 0.066, 0.068, { ...ink, shade: -0.03 });
  } },
  { id: 'dress-pinafore', cut(t) {
    const ink: Ink = { colour: 0, print: true }, dark: Ink = { ...ink, shade: -0.1 }, shirt: Ink = { colour: 1 }, { k, g } = t.m, base = t.level, pl = t.s('pleats'), y1 = num(t.m.knee + 0.15 * k, t.m.ankle + 0.09 * k, t.s('length'));
    t.level = base + 0.01; const neck = (c: number) => { const a = Math.abs(c); return a <= 9 ? num(0.8, 1.06, step(2.6, 7.4, a)) : num(0.9, 1.06, step(18, 12, a)); };
    const p = t.trunk({ hem: 0.3, neck, ease: 0.006, flare: 0.003, taut: 0.85, drape: 0.3, folds: 0.0012, ink, rows: 8, even: true });
    ribbon(t, p.buf, neckEdge(p), { width: 0.013, lift: 0.0024, smooth: 1, ink: dark }); for (const s of [0, 1] as const) armhole(t, p, s, { width: 0.012, lift: 0.0024, over: 0.002, ink: dark });
    const segs = tail(t, p, y1, { flare: 0.06, ease: 0.0065, folds: 0.002, pleats: pl * 1.3, rows: 8, ink }); hemTail(t, p, segs, ink, 0.035); ribbon(t, p.buf, { edge: end(segs[0]), next: segs[0][segs[0].length - 2] }, { width: 0.022, lift: 0.0035, smooth: 0, ink: dark });
    const y = yq(t, 0.42); belt(t, p, y, 0.042 * k, 0.003, dark); for (const s of [-1, 1]) { t.button(p, s * 0.06 * g, yq(t, 0.755), 0.0095, 0.0045, { colour: 2, surface: 'plastic' }); t.button(p, s * 0.045 * g, y, 0.0085, 0.0075, { colour: 2, surface: 'plastic' }); } pocket(t, p, 0, yq(t, 0.565), 0.085, 0.058, dark, { lift: 0.0045 });
    t.end(); t.level = base;
    const f = shirtFront(t, { hem: 0.36, ease: 0.006, flare: 0, drape: 0.2, taut: 0.6, folds: 0.001, ink: shirt }); collar(t, f.p, 0.018, 0.05, shirt); buttons(t, f.p, f.edge, { from: yq(t, 0.86), to: yq(t, 1.01), n: 3, inset: 0.014, lift: 0.0025, r: 0.005, ink: { colour: 2 } });
    sleeves(t, f.p, { to: num(0.36, 0.98, t.s('sleeve')), ease: 0.008, loose: (u) => 0.016 * Math.sin(Math.PI * Math.min(1, u * 0.97 + 0.03)) ** 0.6, folds: 0.0038, ink: shirt, cuff: { width: 0.032, lift: 0.0026, ink: shirt } });
  } },
  { id: 'dress-party', cut(t) {
    const ink: Ink = { colour: 0, print: true }, net: Ink = { colour: 1 }, sash: Ink = { colour: 2 }, { k } = t.m, full = t.s('full'), sl = t.s('sleeve'), y1 = num(t.m.knee + 0.09 * k, t.m.ankle + 0.05 * k, t.s('length'));
    // Sweetheart front, wide straps, a lower back.
    const neck = (c: number) => { const a = Math.abs(c); return a <= 9 ? num(0.83 + 0.035 * bell(a - 2.4, 2.4), 1.055, step(3.2, 7.6, a)) : num(0.8, 1.055, step(18, 12, a)); };
    const p = t.trunk({ hem: 0.36, neck, ease: 0.0065, taut: 0.35, drape: 0.06, folds: 0.0008, ink, rows: 9, even: true }); ribbon(t, p.buf, neckEdge(p), { width: 0.009, lift: 0.0018, smooth: 1, ink: { ...ink, shade: -0.1 } });
    const wide = 0.06 + full * 0.2, wave = 0.008 + full * 0.02, bind: Ink = { ...ink, shade: -0.1 }, [skirt] = tail(t, p, y1, { flare: wide, ease: 0.012, ruffle: wave, waves: 9, folds: 0.004, rows: 12, ink }), n = skirt.length - 1, hem = { edge: skirt[n], next: skirt[n - 1] }; facing(t, p.buf, hem, ink, 0.03); ribbon(t, p.buf, hem, { width: 0.012, lift: 0.002, ink: bind });
    // The petticoat shows a frill below the hem. It hangs from the same line, a little inside it.
    const V = p.buf.verts, lace = (t.fine < 0.75 ? [0, 0.4, 1] : [0, 0.33, 0.66, 1]).map((u) => Array.from({ length: 73 }, (_, c) => { const f = Math.floor(c / 2) % 36, a = V[skirt[n][f]].p, b = V[skirt[n][(f + 1) % 36]].p, m = c % 2 ? 0.5 : 0, q: V3 = [num(a[0], b[0], m), num(a[1], b[1], m), num(a[2], b[2], m)], l = Math.hypot(q[0], q[2] + 0.01), k2 = 1 + (-0.02 + u * 0.004 + (c % 4 - 1.5 > 0 ? 1 : -1) * 0.004 * u) / l; return [q[0] * k2, q[1] + num(0.012, -0.034, u) * k, (q[2] + 0.01) * k2 - 0.01] as V3; }));
    // It borrows the hem's own bones so the two never part.
    const held = new Map<V3, W>(), inner = lace.map((r) => r.map((q) => [q[0] * 0.992, q[1], q[2] * 0.992] as V3)); for (const g of [lace, inner]) g.forEach((r) => r.forEach((q, c) => held.set(q, V[skirt[n][Math.floor(c / 2) % 36]].w)));
    t.grid(lace, (q) => held.get(q)!, net, true); t.grid(t.fine < 0.75 ? [inner[0], inner.at(-1)!] : inner, (q) => held.get(q)!, { ...net, shade: -0.2 });
    const y = yq(t, 0.42), back = t.torso(t.row(0.42), 18).p; belt(t, p, y, 0.06 * k, 0.006, sash); knot(t, [0, y, back[2] - 0.028], 0.024, 0.17 * k, sash, 0.1, 0.35);
    if (sl < 0.12) for (const s of [0, 1] as const) armhole(t, p, s, { width: 0.009, lift: 0.002, over: 0.001, ink: { ...ink, shade: -0.1 } }); else sleeves(t, p, { to: num(0.2, 0.42, sl), ease: 0.007, loose: (u) => (0.006 + sl * 0.034) * Math.sin(Math.PI * Math.min(1, u * 0.95 + 0.05)) ** 0.55, folds: 0.003 + sl * 0.003, ink, rows: 7, cuff: { width: 0.014, lift: 0.0024, ink: { ...ink, shade: -0.1 } } });
  } },
);
