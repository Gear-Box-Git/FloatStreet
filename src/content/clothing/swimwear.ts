import { armhole, end, facing, neckEdge, ribbon, seam, sleeves, tail } from '@/characters/geom/sewing';
import { garments, type Ink, type Tailor } from '@/characters/geom/tailor';
import { num, step } from '@/characters/geom/vec';
import { clothing } from '@/data/defs';
import { look } from '@/data/palette';
import { crew, yq } from './tops';

/** For the water. One to dive in, one to stay out in all day, and one that covers up with style. */
clothing.add(
  { id: 'top-rash', name: 'Rash vest', layer: 'top', parts: ['Body', 'Sleeves', 'Seams'], look: look('navy', 'coral', 'white'), printable: true, price: 24, tags: ['swim'],
    sliders: [{ id: 'sleeve', name: 'Sleeves', def: 0.9, low: 'Short', high: 'Long' }, { id: 'length', name: 'Length', def: 0.5, low: 'Short', high: 'Long' }] },
  { id: 'dress-swimsuit', name: 'Swimsuit', layer: 'dress', hides: ['top', 'legs'], parts: ['Cloth', 'Side panels', 'Edging'], look: look('red', 'navy', 'white'), printable: true, price: 26, tags: ['swim'],
    sliders: [{ id: 'legs', name: 'Legs', def: 0.12, low: 'Brief', high: 'To the knee' }, { id: 'neck', name: 'Neckline', def: 0.5, low: 'High', high: 'Scooped' }] },
  { id: 'dress-swimtunic', name: 'Swim tunic', layer: 'dress', hides: ['top', 'legs'], parts: ['Tunic', 'Leggings', 'Piping'], look: look('teal', 'ink', 'lagoon'), printable: true, price: 40, tags: ['swim'],
    sliders: [{ id: 'length', name: 'Tunic', def: 0.4, low: 'Short', high: 'Long' }, { id: 'flare', name: 'Flare', def: 0.4, low: 'Straight', high: 'Swishy' }] },
);
/** A panel of another colour laid on the body's own columns, both sides alike. */
function sidePanel(t: Tailor, p: ReturnType<Tailor['trunk']>, c0: (i: number, n: number) => number, c1: (i: number, n: number) => number, ink: Ink, lift = 0.0026): void {
  const V = p.buf.verts, n = p.rows.findIndex((_, i) => V[p.rows[i][9]].p[1] >= yq(t, 0.8) - 0.004), pts = (s: 1 | -1) => Array.from({ length: n + 1 }, (_, i) => Array.from({ length: 7 }, (_, k) => { const c = s * num(c0(i, n), c1(i, n), k / 6), f = Math.floor(c), u = c - f, a = V[p.rows[i][(f + 36) % 36]], b = V[p.rows[i][(f + 37) % 36]], q = a.p.map((x, j) => num(x, b.p[j], u)), r = Math.hypot(q[0], q[2]); return { p: [q[0] * (1 + lift / r), q[1], q[2] * (1 + lift / r)] as [number, number, number], w: a.w }; }));
  for (const s of [1, -1] as const) { const g = pts(s), all = g.flat(); t.grid(g.map((r) => r.map((x) => x.p)), (q) => all.find((x) => x.p === q)?.w ?? all[0].w, ink, s < 0); }
}
garments.add(
  { id: 'top-rash', cut(t) {
    const ink: Ink = { colour: 0, print: true }, sl: Ink = { colour: 1 }, line: Ink = { colour: 2 }, p = t.trunk({ hem: num(0.26, 0.02, t.s('length')), neck: crew(1.075, 1.115), ease: 0.005, flare: 0.001, taut: 0.35, drape: 0.08, folds: 0.0006, ink });
    t.hem(p.buf, p.rows[0], p.rows[1], { colour: 0 }); ribbon(t, p.buf, p.rows[0] ? { edge: p.rows[0], next: p.rows[1] } : neckEdge(p), { width: 0.012, lift: 0.0014, ink: { colour: 0, shade: -0.12 } });
    // Stand-up neck to keep the sun off.
    ribbon(t, p.buf, neckEdge(p), { width: 0.03, over: 0.02, lift: 0.0026, segs: 2, smooth: 2, ink: sl });
    sleeves(t, p, { to: num(0.34, 0.99, t.s('sleeve')), ease: 0.0045, folds: 0.0006, ink: sl, cuff: { width: 0.01, lift: 0.0014, ink: { colour: 1, shade: -0.12 } } });
    for (const s of [0, 1] as const) armhole(t, p, s, { width: 0.004, over: 0.001, lift: 0.0022, ink: line });
    seam(t, p, (c) => num(0.63, 0.7, step(4, 9, Math.abs(c > 18 ? 36 - c : c)) * step(14, 9, Math.abs(c > 18 ? 36 - c : c))), 0.0017, 0.0008, line);
  } },
  { id: 'dress-swimsuit', cut(t) {
    const ink: Ink = { colour: 0, print: true }, edge: Ink = { colour: 2 }, n = t.s('neck'), { k } = t.m, leg = num(0.0, 0.9, t.s('legs') ** 1.2), neck = (c: number) => { const a = Math.abs(c); return a <= 9 ? num(num(1.0, 0.8, n), 1.05, step(0.2, 8.6, a)) : num(num(0.98, 0.72, n), 1.05, step(18, 11.6, a)); };
    const p = t.trunk({ hem: 0, neck, ease: 0.0045, taut: 0.3, drape: 0, folds: 0, ink, rows: 10, even: true }), y = num(t.m.crotch - 0.012 * k, t.m.knee + 0.03 * k, leg);
    for (const s of [0, 1] as const) { const a = t.leg(s, p, y, { ease: 0.0045, ink, rows: leg < 0.15 ? 4 : leg < 0.5 ? 6 : 9 }), e = a.length - 1; t.band(p.buf, a[e], a[e - 1], 0.009, 0.0016, edge, s === 1); t.hem(p.buf, a[e], a[e - 1], { colour: 0 }, 0.003, 0.012, s === 1); }
    sidePanel(t, p, (i, m) => 9 - 2.5 * step(0, 0.5, i / m) + 0.7 * step(0.5, 1, i / m), (i, m) => 9 + 2.5 * step(0, 0.5, i / m) - 0.7 * step(0.5, 1, i / m), { colour: 1 });
    // Nothing of the seat shows through, however close the cloth.
    t.hide((q, at) => (q === 'torso' ? at < 2 : (q === 'legL' || q === 'legR') && at > y + 0.012));
    ribbon(t, p.buf, neckEdge(p), { width: 0.009, lift: 0.0018, smooth: 2, ink: edge }); for (const s of [0, 1] as const) armhole(t, p, s, { width: 0.009, lift: 0.002, over: 0.001, ink: edge });
  } },
  { id: 'dress-swimtunic', cut(t) {
    const ink: Ink = { colour: 0, print: true }, under: Ink = { colour: 1 }, pipe: Ink = { colour: 2 }, { k } = t.m, fl = t.s('flare'), y1 = num(t.m.crotch - 0.05 * k, t.m.knee - 0.02 * k, t.s('length'));
    const p = t.trunk({ hem: 0.24, neck: crew(1.08, 1.115), ease: 0.007, flare: 0.002, taut: 0.6, drape: 0.25, folds: 0.0015, ink });
    ribbon(t, p.buf, neckEdge(p), { width: 0.034, over: 0.024, lift: 0.0028, segs: 2, smooth: 2, ink }); ribbon(t, p.buf, neckEdge(p), { width: 0.004, over: -0.012, lift: 0.0042, smooth: 2, ink: pipe });
    const segs = tail(t, p, y1, { flare: 0.012 + fl * 0.09, ease: 0.008, ruffle: 0.003 + fl * 0.014, waves: 7, rows: 7, ink }); for (const s of segs) { facing(t, p.buf, { edge: end(s), next: s[s.length - 2] }, { colour: 0 }, 0.12 * k); ribbon(t, p.buf, { edge: end(s), next: s[s.length - 2] }, { width: 0.007, lift: 0.0018, ink: pipe }); }
    // Piping from the shoulder, in at the waist and out again.
    seam(t, p, () => 0.47, 0.0022, 0.001, pipe);
    sleeves(t, p, { to: 0.99, ease: 0.006, end: 0.001, loose: (u) => 0.002 * Math.sin(Math.PI * u), folds: 0.0012, ink, cuff: { width: 0.008, lift: 0.0016, ink: pipe } });
    t.end();
    const u = t.trunk({ hem: 0, neck: () => 0.35, ease: 0.003, taut: 0.15, drape: 0, ink: under, rows: 4 }); for (const s of [0, 1] as const) { const a = t.leg(s, u, t.m.ankle + 0.004, { ease: 0.0035, ink: under, folds: 0.0005, rows: 9 }), e = a.length - 1; t.hem(u.buf, a[e], a[e - 1], under, 0.003, 0.02, s === 1); t.band(u.buf, a[e], a[e - 1], 0.008, 0.0014, pipe, s === 1); }
  } },
);
