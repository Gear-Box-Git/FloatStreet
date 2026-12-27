import { buttons, facing, front, hemTail, hood, lace, neckEdge, pocket, ribbon, rim, sleeves, vee } from '@/characters/geom/sewing';
import { garments, type Ink } from '@/characters/geom/tailor';
import { add, num, step } from '@/characters/geom/vec';
import { clothing } from '@/data/defs';
import { look } from '@/data/palette';
import { crew, yq } from './tops';

/** Soft things for early tides. */
clothing.add(
  { id: 'top-hoodie', name: 'Hoodie', layer: 'top', parts: ['Cloth', 'Lining', 'Cords'], look: look('lagoon', 'cream', 'white'), printable: true, price: 38, warmth: 2, tags: ['everyday', 'cold'],
    sliders: [{ id: 'length', name: 'Length', def: 0.5, low: 'Short', high: 'Long' }, { id: 'fit', name: 'Fit', def: 0.5, low: 'Neat', high: 'Roomy' }, { id: 'hood', name: 'Hood', def: 0.5, low: 'Small', high: 'Big' }] },
  { id: 'coat-cardigan', name: 'Cardigan', layer: 'coat', parts: ['Wool', 'Ribbing', 'Buttons'], look: look('marigold', 'cream', 'walnut'), printable: true, price: 42, warmth: 1, tags: ['everyday', 'work', 'cold'],
    sliders: [{ id: 'open', name: 'Front', def: 0.75, low: 'Buttoned', high: 'Open' }, { id: 'length', name: 'Length', def: 0.4, low: 'Short', high: 'Long' }, { id: 'fit', name: 'Fit', def: 0.4, low: 'Neat', high: 'Roomy' }] },
);
garments.add(
  { id: 'top-hoodie', cut(t) {
    const fit = t.s('fit'), ink: Ink = { colour: 0, print: true }, rib: Ink = { colour: 0, shade: -0.1 }, { g, k } = t.m, p = t.trunk({ hem: num(0.26, 0.0, t.s('length')), neck: crew(1.05, 1.1), ease: 0.014 + fit * 0.01, flare: -0.003, taut: 0.9, drape: 0.65 + fit * 0.3, folds: 0.0045, ink });
    t.band(p.buf, p.rows[0], p.rows[1], 0.05, 0.0026, rib); t.hem(p.buf, p.rows[0], p.rows[1], rib);
    sleeves(t, p, { to: 1, ease: 0.012 + fit * 0.005, loose: (u) => (0.007 + fit * 0.007) * Math.sin(Math.PI * Math.min(1, u)) ** 0.6, folds: 0.0034, ink, cuff: { width: 0.05, lift: 0.0024, ink: rib } });
    // One wide pocket across the front, with slanting ways in.
    const y0 = p.buf.verts[p.rows[1][0]].p[1] + 0.03 * k, h = 0.13 * k; if (!t.hidden('torso', t.rowAtY(y0 + h / 2), 0)) t.patch(p, Array.from({ length: 6 }, (_, r) => { const u = r / 5, half = num(0.112, 0.07, step(0.25, 1, u)) * g; return [-1, -0.75, -0.4, 0, 0.4, 0.75, 1].map((c) => [c * half, y0 + u * h] as [number, number]); }), 0.0055, { ...ink, shade: -0.05 }, false, 0.003, 3);
    // Under a coat the hood stays inside, and only its rolled edge shows at the neck.
    if (t.under === 'coat') ribbon(t, p.buf, neckEdge(p), { width: 0.03, over: 0.014, lift: 0.004, segs: 2, smooth: 2, ink: { colour: 1 } });
    else hood(t, p, { size: t.s('hood'), ink, lining: { colour: 1 }, from: 2, ease: 0.018 });
    if (!t.tucked && t.under !== 'coat') for (const s of [1, -1]) { const top = yq(t, 0.965), x = 0.036 * g; lace(t, p, [[x * 0.95 * s, top], [x * s, top - 0.05 * k], [x * 0.96 * s, top - (s > 0 ? 0.12 : 0.105) * k]], 0.0028, 0.004, { colour: 2 }); const e = p.at(x * 0.96 * s, top - (s > 0 ? 0.125 : 0.11) * k, 0.005); t.cord([e.p, add(e.p, [0, -0.012, 0])], 0.004, () => e.w, { colour: 2, shade: -0.15 }, 6, 2); }
  } },
  { id: 'coat-cardigan', cut(t) {
    const open = t.s('open'), fit = t.s('fit'), ink: Ink = { colour: 0, print: true }, rib: Ink = { colour: 1 }, gap = num(-0.014, 0.062, open) * (open > 0.1 ? t.m.g : 1), hem = num(0.26, 0.02, t.s('length')), line = vee(t, gap, num(0.64, 0.5, open), { bow: 0.004 + open * 0.012, low: (q) => gap + open * 0.012 * (0.5 - q) });
    const p = t.trunk({ hem, neck: () => 1.085, ease: 0.006 + fit * 0.01, flare: 0.002, taut: 0.85, drape: 0.5 + fit * 0.3, folds: 0.003, ink, split: { left: line, right: (q) => -line(q), over: 1, lap: open < 0.25 ? 0.005 : 0 } }), e = rim(p), V = p.buf.verts, y0 = V[p.rows[0][1]].p[1];
    t.band(p.buf, p.rows[0].slice(1, 36), p.rows[1].slice(1, 36), 0.05, 0.0055, rib); hemTail(t, p, [[p.rows[1].slice(1, 36), p.rows[0].slice(1, 36)]], rib);
    facing(t, p.buf, e, ink, 0.05); ribbon(t, p.buf, e, { width: 0.03, lift: 0.0052, over: 0.004, segs: 2, smooth: 2, ink: rib });
    sleeves(t, p, { to: 0.99, ease: 0.008 + fit * 0.005, loose: (u) => (0.006 + fit * 0.006) * Math.sin(Math.PI * Math.min(1, u)) ** 0.6, folds: 0.003, ink, cuff: { width: 0.05, lift: 0.003, ink: rib } });
    buttons(t, p, front(p, 1), { from: y0 + 0.03, to: yq(t, num(0.63, 0.56, open)), n: 5, inset: 0.012, lift: 0.0062, r: 0.0075, ink: { colour: 2 } });
    for (const s of [-1, 1]) pocket(t, p, s * 0.1, y0 + 0.062 * t.m.k, 0.062, 0.072, { ...ink, shade: -0.04 }, { trim: rib });
  } },
);

