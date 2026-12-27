import { end, armhole, buttons, front, neckEdge, pocket, ribbon, rim, sleeves, vee, type Trunk } from '@/characters/geom/sewing';
import { garments, type Ink, type Tailor } from '@/characters/geom/tailor';
import { add, mad, num, step, type V3 } from '@/characters/geom/vec';
import { clothing } from '@/data/defs';
import { look } from '@/data/palette';
import { collar, crew, yq } from './tops';

/** Smart and everyday shirts: a button front, a proper collar, and something of their own. */
clothing.add(
  { id: 'top-polo', name: 'Polo shirt', layer: 'top', parts: ['Cloth', 'Collar', 'Buttons'], look: look('bottle', 'cream', 'cream'), printable: true, price: 24, tags: ['everyday', 'work'],
    sliders: [{ id: 'sleeve', name: 'Sleeves', def: 0.3, low: 'Short', high: 'Long' }, { id: 'length', name: 'Length', def: 0.45, low: 'Short', high: 'Long' }, { id: 'fit', name: 'Fit', def: 0.35, low: 'Neat', high: 'Roomy' }] },
  { id: 'top-blouse', name: 'Puff-sleeve blouse', layer: 'top', parts: ['Cloth', 'Collar', 'Buttons'], look: look('rose', 'white', 'wine'), printable: true, price: 32, tags: ['party', 'work', 'everyday'],
    sliders: [{ id: 'puff', name: 'Puff', def: 0.6, low: 'Gentle', high: 'Grand' }, { id: 'sleeve', name: 'Sleeves', def: 0.25, low: 'Short', high: 'Long' }, { id: 'length', name: 'Length', def: 0.4, low: 'Short', high: 'Long' }] },
  { id: 'top-waistcoat', name: 'Waistcoat and shirt', layer: 'top', parts: ['Waistcoat', 'Shirt', 'Buttons'], look: look('bottle', 'cream', 'sun', 'tartan'), printable: true, price: 46, warmth: 1, tags: ['work', 'party'],
    sliders: [{ id: 'open', name: 'Neckline', def: 0.5, low: 'High', high: 'Low' }, { id: 'length', name: 'Length', def: 0.4, low: 'Short', high: 'Long' }, { id: 'sleeve', name: 'Shirt sleeves', def: 1, low: 'Rolled', high: 'Long' }] },
  { id: 'top-sailor', name: 'Sailor top', layer: 'top', parts: ['Cloth', 'Collar', 'Scarf'], look: look('white', 'navy', 'red'), printable: true, price: 34, tags: ['everyday', 'party'],
    sliders: [{ id: 'sleeve', name: 'Sleeves', def: 0.25, low: 'Short', high: 'Long' }, { id: 'length', name: 'Length', def: 0.4, low: 'Short', high: 'Long' }, { id: 'collar', name: 'Collar', def: 0.5, low: 'Small', high: 'Wide' }] },
);
/** A shirt body that really laps over at the front, with a button band along the edge. Buttons sit on the middle line. */
export function shirtFront(t: Tailor, o: { hem: number; ease: number; flare: number; taut?: number; drape?: number; folds?: number; ink: Ink; band?: Ink; neck?: (c: number) => number; rows?: number; vee?: number }): { p: Trunk; edge: ReturnType<typeof front> } {
  const line = o.vee ? vee(t, -0.014, o.vee) : vee(t, -0.014, 2);
  const p = t.trunk({ hem: o.hem, neck: o.neck ?? ((c) => num(1.085, 1.12, step(1, 7, Math.abs(c)))), ease: o.ease, flare: o.flare, taut: o.taut ?? 0.8, drape: o.drape ?? 0.55, folds: o.folds ?? 0.003, ink: o.ink, rows: o.rows, split: { left: line, right: (q) => -line(q), over: 1, lap: 0.003 } }), edge = front(p, 1);
  ribbon(t, p.buf, edge, { width: 0.028, lift: 0.002, along: true, ink: o.band ?? { ...o.ink, shade: (o.ink.shade ?? 0) - 0.03 } }); return { p, edge };
}
garments.add(
  { id: 'top-polo', cut(t) {
    const fit = t.s('fit'), sl = num(0.3, 0.98, t.s('sleeve') ** 1.35), ink: Ink = { colour: 0, print: true }, trim: Ink = { colour: 1 };
    const p = t.trunk({ hem: num(0.28, 0, t.s('length')), neck: (c) => num(1.07, 1.12, step(1, 7, Math.abs(c))), ease: 0.008 + fit * 0.007, flare: 0.003 + fit * 0.012, taut: 0.6 + fit * 0.3, drape: 0.35 + fit * 0.5, folds: 0.002 + fit * 0.002, ink });
    t.hem(p.buf, p.rows[0], p.rows[1], { colour: 0 }); collar(t, p, 0.017, 0.04, trim);
    // Half placket with three buttons.
    const y1 = p.buf.verts[end(p.rows)[0]].p[1] - 0.004, y0 = yq(t, 0.74); t.patch(p, Array.from({ length: 6 }, (_, i) => [-0.015, 0, 0.015].map((x) => [x, num(y0, y1, i / 5)] as [number, number])), 0.0026, { colour: 0, shade: -0.06 });
    for (const q of [0.14, 0.5, 0.86]) t.button(p, 0, num(y0, y1, q), 0.0056, 0.0042, { colour: 2, surface: 'plastic' });
    sleeves(t, p, { to: sl, ease: 0.008 + fit * 0.004, end: sl < 0.6 ? 0.004 + fit * 0.01 : 0, folds: sl > 0.5 ? 0.0018 : 0.0006, ink, cuff: { width: 0.022, ink: trim, lift: 0.002 } });
  } },
  { id: 'top-blouse', cut(t) {
    const puff = t.s('puff'), len = t.s('sleeve'), to = num(0.36, 0.98, len), ink: Ink = { colour: 0, print: true }, trim: Ink = { colour: 1 }, { p, edge } = shirtFront(t, { hem: num(0.3, 0.04, t.s('length')), ease: 0.009, flare: 0.01, drape: 0.4, taut: 0.7, folds: 0.0028, ink, neck: crew(1.08, 1.11) });
    t.hem(p.buf, p.rows[0], p.rows[1], { colour: 0 });
    // A flat round collar in two halves that meet at the front.
    const e = rim(p), V = p.buf.verts, k = e.edge.length, a = e.edge.findIndex((i) => V[i].p[1] > yq(t, 0.965)), ring = { edge: e.edge.slice(a, k - a), next: e.next.slice(a, k - a) };
    ribbon(t, p.buf, ring, { width: (u) => (0.046 * Math.min(1, Math.sin(Math.PI * Math.min(0.5, Math.min(u, 1 - u) * 5.5 + 0.09))) ** 0.6) * t.m.g, lift: 0.0055, hug: 0.001, over: 0.003, segs: 3, smooth: 3, ink: trim });
    buttons(t, p, edge, { from: V[p.rows[0][1]].p[1] + 0.05, to: yq(t, 0.93), n: 6, inset: 0.014, lift: 0.0025, r: 0.005, ink: { colour: 2 } });
    sleeves(t, p, { to, ease: 0.008, loose: (u) => (0.012 + puff * 0.034) * Math.sin(Math.PI * Math.min(1, u * 0.97 + 0.05)) ** 0.55 * (len > 0.5 ? 0.7 + 0.3 * Math.sin(u * Math.PI) : 1), folds: 0.004 + puff * 0.003, ink, rows: len > 0.5 ? 13 : 8, cuff: { width: 0.024, ink: trim, lift: 0.0025 } });
  } },
  { id: 'top-waistcoat', cut(t) {
    const deep = num(0.86, 0.58, t.s('open')), base = t.level, line = vee(t, -0.017, deep, { q1: 1.075, bow: 0.006 }), ink: Ink = { colour: 0, print: true }, hem = num(0.3, 0.12, t.s('length'));
    t.level = base + (t.tucked ? 0.004 : t.under === 'coat' ? 0.0065 : 0.011);
    const w = t.trunk({ hem, neck: () => (t.under === 'coat' ? 1.05 : 1.075), ease: 0.006, flare: 0.004, taut: 0.8, drape: 0.35, folds: 0.001, ink, rows: 9, split: { left: line, right: (q) => -line(q), over: 1, lap: 0.0055 } }), e = rim(w), V = w.buf.verts;
    // Two points at the front hem.
    for (const c of [1, 2, 3, 4, 5, 6]) for (const s of [c, 36 - c]) { const v = V[w.rows[0][s]].p; v[1] -= 0.03 * t.m.k * Math.max(0, 1 - Math.abs(Math.abs(v[0]) / t.m.g - 0.035) / 0.05); }
    ribbon(t, w.buf, e, { width: 0.011, lift: 0.0018, ink: { colour: 0, shade: -0.16 } }); t.hem(w.buf, w.rows[0], w.rows[1], { colour: 0 }, 0.005); for (const s of [0, 1] as const) armhole(t, w, s, { width: 0.011, lift: 0.002, ink: { colour: 0, shade: -0.16 } });
    buttons(t, w, front(w, 1), { from: V[w.rows[0][1]].p[1] + 0.045, to: yq(t, deep) - 0.012, n: 4, inset: 0.017, lift: 0.0025, r: 0.0068, ink: { colour: 2 } });
    for (const s of [-1, 1]) pocket(t, w, s * 0.082, yq(t, 0.36), 0.066, 0.015, { colour: 0, shade: -0.16 }, { lift: 0.003, tilt: 0.008, point: 0 });
    t.end(); t.level = base;
    const shirt: Ink = { colour: 1 }, { p, edge } = shirtFront(t, { hem: hem + 0.08, ease: 0.006, flare: 0, drape: 0.2, taut: 0.6, folds: 0.001, ink: shirt }), sl = num(0.6, 0.99, t.s('sleeve'));
    collar(t, p, 0.022, 0.04, shirt); buttons(t, p, edge, { from: yq(t, 0.72), to: yq(t, 1.0), n: 4, inset: 0.014, lift: 0.0025, r: 0.0048, ink: { colour: 1, shade: -0.12 } });
    sleeves(t, p, { to: sl, ease: 0.008, loose: (u) => 0.009 * Math.sin(Math.PI * Math.min(1, u * 1.05)) ** 0.7, folds: 0.0028, ink: shirt, cuff: { width: sl > 0.9 ? 0.045 : 0.032, ink: shirt, lift: 0.0028 } });
  } },
  { id: 'top-sailor', cut(t) {
    const ink: Ink = { colour: 0, print: true }, sl = num(0.3, 0.98, t.s('sleeve') ** 1.3), wide = t.s('collar'), p = t.trunk({ hem: num(0.3, 0.04, t.s('length')), even: true, neck: crew(1.0, 1.09), ease: 0.01, flare: 0.012, taut: 0.75, drape: 0.6, folds: 0.003, ink });
    t.hem(p.buf, p.rows[0], p.rows[1], { colour: 0 }); ribbon(t, p.buf, neckEdge(p), { width: 0.008, lift: 0.0015, ink: { colour: 1 } });
    sleeves(t, p, { to: sl, ease: 0.009, end: sl < 0.6 ? 0.012 : 0, loose: sl > 0.6 ? (u) => 0.006 * Math.sin(Math.PI * u) : undefined, folds: 0.0018, ink, cuff: { width: 0.024, ink: { colour: 1 }, lift: 0.0022 } });
    sailorCollar(t, wide, t.under === 'coat' ? 0.003 : t.tucked ? 0.0095 : 0.0165);
    if (!t.tucked) knotScarf(t, p.at(0, yq(t, 0.775), 0.016).p, { colour: 2 });
  } },
);
/** The square collar: narrow at the knot, over the shoulders and square across the back, with a woven stripe. */
function sailorCollar(t: Tailor, wide: number, lift: number): void {
  const low = num(0.82, 0.68, wide), out = num(13.6, 12.7, wide), S: [number, number, number, number][] = [[0.79, 0.25, 0.765, 0.7], [0.84, 0.95, 0.815, 2.5], [0.9, 1.9, 0.865, 4.0], [0.96, 3.0, 0.915, 5.4], [1.02, 4.6, 0.965, 6.6], [1.066, 7, 1.0, 7.9], [1.08, 9, 1.004, 9.2], [1.086, 11, 1.0, 10.4], [1.09, 12.6, 0.95, 11.6], [1.092, 13.6, 0.88, 12.3], [1.093, 14.4, num(low, 0.88, 0.4), out - 0.1], [1.094, 15, low, out], [1.094, 15.6, low, out + 1], [1.095, 16.4, low, 15.4], [1.095, 18, low, 18]];
  const line = [...S, ...S.slice(0, -1).reverse().map(([a, b, c, d]) => [a, 36 - b, c, 36 - d] as [number, number, number, number])], us = [0, 0.3, 0.6, 0.78, 0.84, 1];
  const spot = (s: (typeof line)[number], u: number, l: number) => { const q = t.torso(t.row(num(s[0], s[2], u)), num(s[1], s[3], u)); return { p: mad(q.p, q.n, l + t.level), w: q.w }; }, mid = S.length - 1;
  const cells = us.map((u) => line.map((s, i) => spot(s, u, lift + (Math.abs(i - mid) < 9 ? 0.007 * (1 - u * 0.7) : 0.002)))), all = cells.flat(), w = (q: V3) => { let b = all[0], d = 9; for (const a of all) { const e = (a.p[0] - q[0]) ** 2 + (a.p[1] - q[1]) ** 2 + (a.p[2] - q[2]) ** 2; if (e < d) { d = e; b = a; } } return b.w; };
  const pts = cells.map((r) => r.map((x) => x.p)), rimLow = line.map((s) => spot(s, 1, lift - 0.008).p), rimTop = line.map((s) => spot(s, 0, 0.004).p);
  t.grid([rimTop, ...pts.slice(0, 4)], w, { colour: 1 }, true); t.grid(pts.slice(3, 5), w, { colour: 0, print: false }, true); t.grid([pts[4], pts[5], rimLow], w, { colour: 1 }, true);
}
function knotScarf(t: Tailor, at: V3, ink: Ink): void {
  const w0 = t.torso(t.rowAtY(at[1]), 0).w, w = () => w0, g = t.m.g;
  t.cord([add(at, [-0.013 * g, 0.002, -0.004]), add(at, [0, 0, 0.004]), add(at, [0.013 * g, 0.002, -0.004])], 0.011 * g, w, ink, 7, 5);
  for (const s of [1, -1]) t.grid(Array.from({ length: 6 }, (_, i) => { const u = i / 5, x = at[0] + s * num(0.004, 0.036, u) * g, y = at[1] - 0.004 - u * 0.085 * t.m.k, h = num(0.007, 0.021, u ** 0.7) * g, z = Math.max(at[2] - 0.004, t.torso(t.rowAtY(y), 0).p[2] + 0.012 + t.level) + 0.002; return [[x - h, y - s * h * 0.5, z - 0.005], [x - h * 0.9, y - s * h * 0.45, z], [x, y, z + 0.004], [x + h * 0.9, y + s * h * 0.45, z], [x + h, y + s * h * 0.5, z - 0.005]] as V3[]; }), w, ink, true);
}
