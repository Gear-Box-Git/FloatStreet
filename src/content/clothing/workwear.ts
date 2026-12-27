import { buttons, end, facing, front, knot, lace, lining, pocket, ribbon, rim, seam, sleeves, tail, vee } from '@/characters/geom/sewing';
import { garments, type Ink } from '@/characters/geom/tailor';
import { mad, num, step, type V3 } from '@/characters/geom/vec';
import { clothing } from '@/data/defs';
import { look } from '@/data/palette';
import { collar, yq } from './tops';

/** Clothes with a job to do. */
clothing.add(
  { id: 'coat-denim', name: 'Work jacket', layer: 'coat', parts: ['Cloth', 'Stitching', 'Buttons'], look: look('blue', 'marigold', 'amber'), printable: true, price: 52, warmth: 1, tags: ['work', 'everyday'],
    sliders: [{ id: 'length', name: 'Length', def: 0.35, low: 'Short', high: 'Long' }, { id: 'open', name: 'Front', def: 0.2, low: 'Buttoned', high: 'Open' }, { id: 'fit', name: 'Fit', def: 0.4, low: 'Neat', high: 'Roomy' }] },
  { id: 'coat-apron', name: 'Work apron', layer: 'coat', parts: ['Canvas', 'Pockets', 'Straps'], look: look('bottle', 'sand', 'oak'), printable: true, price: 26, tags: ['work', 'everyday'],
    sliders: [{ id: 'length', name: 'Length', def: 0.5, low: 'Short', high: 'Long' }, { id: 'bib', name: 'Bib', def: 0.6, low: 'Low', high: 'High' }] },
  { id: 'dress-boiler', name: 'Boiler suit', layer: 'dress', hides: ['top', 'legs'], parts: ['Cloth', 'Collar', 'Zip'], look: look('harbour', 'coral', 'chalk'), printable: true, price: 60, warmth: 1, tags: ['work', 'everyday'],
    sliders: [{ id: 'legs', name: 'Legs', def: 0.4, low: 'Slim', high: 'Wide' }, { id: 'sleeve', name: 'Sleeves', def: 1, low: 'Short', high: 'Long' }, { id: 'length', name: 'Leg length', def: 0.95, low: 'Cropped', high: 'Full' }] },
);
garments.add(
  { id: 'coat-denim', cut(t) {
    const open = t.s('open'), fit = t.s('fit'), { k, g } = t.m, ink: Ink = { colour: 0, print: true }, st: Ink = { colour: 1 }, dark: Ink = { ...ink, shade: -0.07 }, x = open < 0.12 ? -0.016 : num(0.004, 0.06, open) * g, v = vee(t, x, num(0.94, 0.8, open), { bow: open * 0.012, low: (q) => x + open * 0.014 * (0.9 - q) });
    const p = t.trunk({ hem: num(0.3, 0.02, t.s('length')), neck: () => 1.09, ease: 0.009 + fit * 0.007, flare: -0.004, taut: 0.95, drape: 0.6 + fit * 0.25, folds: 0.0026, ink, split: { left: v, right: (q) => -v(q), over: 1, lap: open < 0.12 ? 0.005 : 0 } }), V = p.buf.verts, y0 = V[p.rows[0][1]].p[1];
    facing(t, p.buf, rim(p), ink, 0.05); facing(t, p.buf, { edge: p.rows[0].slice(1, 36), next: p.rows[1].slice(1, 36) }, ink);
    t.band(p.buf, p.rows[0].slice(1, 36), p.rows[1].slice(1, 36), 0.042, 0.0034, dark); for (const s of [1, -1] as const) { ribbon(t, p.buf, front(p, s), { width: 0.032, lift: 0.0032, along: true, ink: dark }); ribbon(t, p.buf, front(p, s), { width: 0.0018, over: -0.029, lift: 0.0042, ink: st }); }
    buttons(t, p, front(p, 1), { from: y0 + 0.022, to: yq(t, 0.95), n: 6, inset: 0.016, lift: 0.004, r: 0.0082, ink: { colour: 2 } });
    // Yoke, chest pockets with buttoned flaps, and the two long seams that run down from them.
    seam(t, p, (c) => 0.865 - 0.02 * step(4, 0, Math.min(c, 36 - c)), 0.0013, 0.0016, st, 3, 7); seam(t, p, (c) => 0.865 - 0.02 * step(4, 0, Math.min(c, 36 - c)), 0.0013, 0.0016, st, 29, 33); seam(t, p, (c) => 0.89 - 0.05 * step(7, 0, Math.abs(c - 18)), 0.0013, 0.0016, st, 11, 25);
    for (const s of [-1, 1]) {
      const px = s * (0.078 + open * 0.02), py = yq(t, 0.655); pocket(t, p, px, py, 0.07, 0.078, dark, { flap: dark, point: 0.012, lift: 0.004 }); t.button(p, px * g, py + 0.056 * k, 0.0066, 0.0105, { colour: 2, surface: 'plastic' });
      for (const q of [-0.026, 0.026]) lace(t, p, [[(px + q) * g, py - 0.004], [(px + q * 0.8) * g, (py + y0) / 2], [(px + q * 0.62) * g, y0 + 0.046]], 0.0012, 0.0016, st);
    }
    collar(t, p, 0.024, 0.056, { ...ink, shade: -0.04 }, 1);
    sleeves(t, p, { to: 1, ease: 0.01 + fit * 0.004, loose: (u) => 0.007 * Math.sin(Math.PI * Math.min(1, u)) ** 0.6, folds: 0.0032, ink, cuff: { width: 0.044, lift: 0.003, ink: dark } }).forEach((a, i) => t.band(p.buf, a[a.length - 1], a[a.length - 2], 0.0018, 0.004, st, i === 0, -0.04));
  } },
  { id: 'coat-apron', cut(t) {
    const ink: Ink = { colour: 0, print: true }, pk: Ink = { colour: 1 }, web: Ink = { colour: 2 }, { k, g } = t.m, bib = num(0.72, 0.9, t.s('bib')), y1 = num(t.m.crotch - 0.08 * k, t.m.ankle + 0.16 * k, t.s('length'));
    const neck = (c: number) => { const a = Math.abs(c); return a <= 3 ? bib : a < 8 ? num(bib, 0.47, step(3, 8, a) ** 0.8) : 0.46; }, only = (c: number) => c < 13 || c >= 23, p = t.trunk({ hem: 0.12, neck, ease: 0.01, flare: 0.004, taut: 0.9, drape: 0.25, folds: 0.001, ink, rows: 14, even: true, only }), V = p.buf.verts;
    const segs = tail(t, p, y1, { flare: 0.012, ease: 0.02, folds: 0.004, rows: 7, ink, spans: [[0, 13], [23, 36]] }); for (const s of segs) { facing(t, p.buf, { edge: end(s), next: s[s.length - 2] }, ink, 0.03); ribbon(t, p.buf, { edge: end(s), next: s[s.length - 2] }, { width: 0.012, lift: 0.0014, ink: { ...ink, shade: -0.06 } }); }
    lining(t, p.buf, p.rows, ink, (r, c) => (c >= 6 && c < 13 || c >= 23 && c < 30) && r < 9); for (const s of segs) lining(t, p.buf, s, ink, undefined, true);
    // Bound all the way along the top, from one hip up over the bib to the other.
    const r = end(p.rows), low = (c: number) => { let i = p.rows.length - 2; while (i > 0 && Math.hypot(V[p.rows[i][c]].p[0] - V[r[c]].p[0], V[p.rows[i][c]].p[1] - V[r[c]].p[1], V[p.rows[i][c]].p[2] - V[r[c]].p[2]) < 0.008) i--; return p.rows[i][c]; }, cs = [...Array.from({ length: 13 }, (_, i) => 23 + i), ...Array.from({ length: 14 }, (_, i) => i)]; ribbon(t, p.buf, { edge: cs.map((c) => r[c]), next: cs.map(low) }, { width: 0.011, lift: 0.0025, over: 0.001, smooth: 1, ink: web });
    // Neck strap over the shoulders and round the back of the neck.
    const lift = 0.003 + t.level, on = ([[bib - 0.02, 2.6], [0.95, 3.6], [1.04, 5.2], [1.075, 8], [1.09, 12], [1.09, 15], [1.09, 18]] as const).map(([q, c]) => ({ a: t.torso(t.row(q), c), b: t.torso(t.row(q), -c) })), L = on.map(({ a }, i) => mad(a.p, a.n, lift * (i > 3 ? 0.45 : 1))), R = on.map(({ b }, i) => mad(b.p, b.n, lift * (i > 3 ? 0.45 : 1))), all = on.flatMap(({ a, b }) => [a, b]), near = (q: V3) => all.reduce((a, b) => (Math.hypot(b.p[0] - q[0], b.p[1] - q[1], b.p[2] - q[2]) < Math.hypot(a.p[0] - q[0], a.p[1] - q[1], a.p[2] - q[2]) ? b : a)).w;
    t.cord([...L, ...R.slice(0, -1).reverse()], 0.0105 * g, near, web, 6, 34, 0.32);
    // Ties meet in a bow behind.
    const back = [13, 15, 18, 21, 23].map((c) => { const s = t.torso(t.row(0.44), c); return { p: mad(s.p, s.n, 0.012 + t.level), w: s.w }; }); t.cord(back.map((s) => s.p), 0.008, (q) => back.reduce((a, b) => (Math.abs(b.p[0] - q[0]) < Math.abs(a.p[0] - q[0]) ? b : a)).w, web, 6, 14, 0.35); const m = back[2].p; knot(t, [m[0], m[1], m[2] - 0.016], 0.014, 0.17 * k, web, 0.055);
    if (!t.hidden('torso', t.row(0.3), 0)) { for (const s of [-1, 1]) pocket(t, p, s * 0.052, yq(t, 0.14), 0.098, 0.105, pk, { lift: 0.004, point: 0 }); pocket(t, p, 0.03, yq(t, bib - 0.22), 0.05, 0.062, pk, { lift: 0.004 }); }
  } },
  { id: 'dress-boiler', cut(t) {
    const ink: Ink = { colour: 0, print: true }, dark: Ink = { ...ink, shade: -0.08 }, zip: Ink = { colour: 2, surface: 'plastic' }, trim: Ink = { colour: 1 }, { k, g } = t.m, w = t.s('legs'), fat = Math.max(0, t.m.fat) * 0.02, sl = num(0.36, 1, t.s('sleeve')), y = num(t.m.knee - 0.06 * k, t.m.ankle - 0.02 * k, t.s('length'));
    const p = t.trunk({ hem: 0, neck: (c) => num(1.03, 1.1, step(0, 6, Math.abs(c))), ease: 0.011, taut: 0.75, drape: 0.3, folds: 0.0026, ink, rows: 10, even: true });
    for (const s of [0, 1] as const) { const a = t.leg(s, p, y, { ease: 0.01, width: (u) => (u < 0.5 ? num(0.08 + w * 0.024, 0.064 + w * 0.05, u * 2) : num(0.064 + w * 0.05, 0.056 + w * 0.07, u * 2 - 1)) * g + fat * (1 - u), folds: 0.003, ink, rows: 8 }), e = a.length - 1; t.band(p.buf, a[e], a[e - 1], 0.035, 0.003, dark, s === 1); t.hem(p.buf, a[e], a[e - 1], { colour: 0 }, 0.004, 0.025, s === 1); }
    collar(t, p, 0.02, 0.05, trim, 1);
    // A long zip with a pull, a waistband, and pockets wherever a hand might want one.
    const top = yq(t, 1.0), low = yq(t, 0.1); for (const [h, l, c] of [[0.019, 0.003, dark], [0.0045, 0.0048, zip]] as const) t.patch(p, Array.from({ length: 11 }, (_, i) => [-h, 0, h].map((x) => [x, num(low, top, i / 10)] as [number, number])), l, c); const z = p.at(0, top - 0.012, 0.008); t.cord([z.p, [z.p[0], z.p[1] - 0.028, z.p[2] + 0.001]], 0.0045, () => z.w, zip, 6, 2);
    const wy = yq(t, 0.44); for (const s of [-1, 1]) { pocket(t, p, s * 0.074, yq(t, 0.66), 0.07, 0.08, dark, { flap: trim, point: 0.008, lift: 0.004 }); pocket(t, p, s * 0.095, yq(t, 0.2), 0.07, 0.085, dark, { trim, lift: 0.004, tilt: -0.012 }); pocket(t, p, s * 0.075, yq(t, 0.18), 0.075, 0.075, dark, { back: true, lift: 0.0065 }); }
    for (const d of [-0.018, 0.018]) seam(t, p, () => (wy + d * k - t.m.crotch) / (t.m.pit - t.m.crotch), 0.0022, 0.0048, dark);
    sleeves(t, p, { to: sl, ease: 0.011, end: sl < 0.7 ? 0.008 : 0, loose: (u) => 0.008 * Math.sin(Math.PI * Math.min(1, u)) ** 0.6, folds: 0.0032, ink, cuff: { width: 0.042, lift: 0.0028, ink: sl < 0.7 ? trim : dark } });
  } },
);
