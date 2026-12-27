import { end, hemTail, lining, neckEdge, ribbon, sleeves, tail, type Trunk } from '@/characters/geom/sewing';
import { garments, type Ink, type Tailor } from '@/characters/geom/tailor';
import { num, step } from '@/characters/geom/vec';
import { clothing } from '@/data/defs';
import { look } from '@/data/palette';
import { yq } from './tops';

/** Long easy shapes that people wear from Lahore to Lagos to Marrakech, for best and for every day. */
clothing.add(
  { id: 'top-kurta', name: 'Kurta', layer: 'top', parts: ['Cloth', 'Embroidery', 'Buttons'], look: look('sage', 'cream', 'sun'), printable: true, price: 38, tags: ['everyday', 'party', 'work'],
    sliders: [{ id: 'length', name: 'Length', def: 0.55, low: 'Hip', high: 'Knee' }, { id: 'sleeve', name: 'Sleeves', def: 0.95, low: 'Short', high: 'Long' }, { id: 'fit', name: 'Fit', def: 0.4, low: 'Neat', high: 'Roomy' }] },
  { id: 'dress-kaftan', name: 'Long kaftan', layer: 'dress', hides: ['top', 'legs'], parts: ['Cloth', 'Embroidery', 'Edging'], look: look('violet', 'marigold', 'marigold'), printable: true, price: 72, tags: ['party', 'everyday'],
    sliders: [{ id: 'sleeve', name: 'Sleeves', def: 0.6, low: 'Slim', high: 'Sweeping' }, { id: 'length', name: 'Length', def: 0.85, low: 'Calf', high: 'Floor' }, { id: 'flare', name: 'Flare', def: 0.35, low: 'Straight', high: 'Full' }] },
);
/** A placket worked with thread: an edged strip down the front with small diamonds along it. */
function worked(t: Tailor, p: Trunk, y0: number, y1: number, half: number, ink: Ink, inner: Ink, n: number): void {
  const row = (h: number, y: number) => [-h, -h * 0.5, 0, h * 0.5, h].map((x) => [x, y] as [number, number]), k = 9; t.patch(p, [row(half * 0.15, y0 - half * 1.1), ...Array.from({ length: k + 1 }, (_, i) => row(half, num(y0, y1, i / k)))], 0.003, ink); t.patch(p, [row(half * 0.1, y0 - half * 0.55), ...Array.from({ length: k + 1 }, (_, i) => row(half * 0.68, num(y0, y1, i / k)))], 0.0042, inner);
  for (let i = 0; i < n; i++) { const y = num(y0 + 0.004, y1 - 0.01, (i + 0.5) / n), h = half * 0.42; for (const s of [-1, 1]) t.patch(p, [[[s * half * 0.62 - 0.0006, y - h], [s * half * 0.62 + 0.0006, y - h]], [[s * half * 0.62 - h * 0.6, y], [s * half * 0.62 + h * 0.6, y]], [[s * half * 0.62 - 0.0006, y + h], [s * half * 0.62 + 0.0006, y + h]]] as [number, number][][], 0.0052, ink, false, 0.001); }
}
garments.add(
  { id: 'top-kurta', cut(t) {
    const fit = t.s('fit'), ink: Ink = { colour: 0, print: true }, thread: Ink = { colour: 1 }, { k } = t.m, sl = num(0.36, 0.99, t.s('sleeve')), y1 = num(t.m.crotch - 0.03 * k, t.m.knee - 0.01 * k, t.s('length'));
    const p = t.trunk({ hem: 0.12, neck: (c) => num(1.06, 1.115, step(0, 6, Math.abs(c))), ease: 0.009 + fit * 0.006, flare: 0.004, taut: 0.8, drape: 0.4 + fit * 0.35, folds: 0.0026, ink, even: true });
    // Tucked in under dungarees, only the top half shows.
    const segs = t.tucked ? [] : tail(t, p, y1, { ...(t.under ? { flare: 0, ease: 0.013, folds: 0.001, gape: 0.004 } : { flare: 0.016 + fit * 0.02, ease: 0.02, folds: 0.004, gape: 0.022 }), rows: 7, slits: [9, 27], ink }); hemTail(t, p, segs, ink);
    // Edged at the hem and up both slits.
    for (const s of segs) { ribbon(t, p.buf, { edge: end(s), next: s[s.length - 2] }, { width: 0.012, lift: 0.002, ink: thread }); ribbon(t, p.buf, { edge: end(s), next: s[s.length - 2] }, { width: 0.0025, over: -0.018, lift: 0.0018, ink: thread }); }
    slitTrim(t, p, segs, thread);
    // Stand collar, open at the front.
    const e = neckEdge(p), cut = { edge: e.edge.slice(1, 36), next: e.next.slice(1, 36) }; ribbon(t, p.buf, cut, { width: 0.032, over: 0.022, lift: 0.0035, segs: 2, smooth: 2, ink }); ribbon(t, p.buf, cut, { width: 0.004, over: 0.023, lift: 0.005, smooth: 2, ink: thread });
    const top = yq(t, 1.02), low = yq(t, 0.62); worked(t, p, low, top, 0.021, thread, { ...ink, shade: -0.04 }, 8); for (let i = 0; i < 4; i++) t.button(p, 0, num(low + 0.03, top - 0.012, i / 3), 0.0055, 0.0062, { colour: 2, surface: 'plastic' });
    sleeves(t, p, { to: sl, ease: 0.01 + fit * 0.003, end: 0.007, loose: (u) => 0.004 * Math.sin(Math.PI * u), folds: 0.0026, ink, cuff: { width: 0.012, lift: 0.0022, ink: thread } }).forEach((a, i) => t.band(p.buf, a[a.length - 1], a[a.length - 2], 0.0028, 0.002, thread, i === 0, -0.019));
  } },
  { id: 'dress-kaftan', cut(t) {
    const wide = t.s('sleeve'), fl = t.s('flare'), ink: Ink = { colour: 0, print: true }, thread: Ink = { colour: 1 }, edge: Ink = { colour: 2 }, { k } = t.m, y1 = num(t.m.knee - 0.1 * k, t.m.ankle - 0.012 * k, t.s('length'));
    const p = t.trunk({ hem: 0.12, neck: (c) => num(0.98, 1.085, step(0, 6.5, Math.abs(c))), ease: 0.012, flare: 0.006, taut: 0.9, drape: 0.6, folds: 0.0032, ink, even: true });
    const segs = tail(t, p, y1, { flare: 0.05 + fl * 0.12, ease: 0.016, folds: 0.008, ruffle: 0.004 + fl * 0.012, waves: 6, rows: 11, ink }); hemTail(t, p, segs, ink);
    for (const s of segs) { const e = { edge: end(s), next: s[s.length - 2] }; ribbon(t, p.buf, e, { width: 0.02, lift: 0.0022, ink: edge }); ribbon(t, p.buf, e, { width: 0.004, over: -0.028, lift: 0.002, ink: thread }); }
    // A worked yoke: a wide edge round the neck, a second line outside it, and a tapering panel down the front.
    const e = neckEdge(p); worked(t, p, yq(t, 0.58), yq(t, 0.955), 0.026, thread, { ...ink, shade: -0.08, print: false }, 9); ribbon(t, p.buf, e, { width: 0.021, lift: 0.0045, over: 0.002, segs: 2, smooth: 2, ink: thread }); ribbon(t, p.buf, e, { width: 0.0045, over: -0.027, lift: 0.0044, smooth: 3, ink: thread });
    // Sleeves widen from the elbow and fall open at the wrist.
    const arms = sleeves(t, p, { to: 0.97, ease: 0.013, loose: (u) => 0.006 + (0.012 + wide * 0.062) * step(0.25, 1, u) ** 1.4, folds: 0.0035, ink, rows: 12, cuff: { width: 0.02, lift: 0.0026, ink: edge } }); arms.forEach((a, i) => { t.band(p.buf, a[a.length - 1], a[a.length - 2], 0.004, 0.0024, thread, i === 0, -0.028); lining(t, p.buf, a.slice(-5), ink, undefined, i === 1); });
  } },
);
/** Binding up both sides of each slit. */
function slitTrim(t: Tailor, p: Trunk, segs: number[][][], ink: Ink): void {
  segs.forEach((s, i) => { const run = (a: number, b: number) => ribbon(t, p.buf, { edge: s.map((r) => r[a < 0 ? r.length + a : a]), next: s.map((r) => r[b < 0 ? r.length + b : b]) }, { width: 0.009, lift: 0.002, ink }); if (i > 0) run(0, 1); if (i < segs.length - 1) run(-1, -2); });
}
