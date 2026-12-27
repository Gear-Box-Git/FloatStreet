import { armhole, belt, buttons, byEdge, end, facing, front, hemTail, hood, knot, neckEdge, pocket, ribbon, rim, sleeves, tail, vee, type Edge, type Trunk } from '@/characters/geom/sewing';
import { garments, type Ink, type Tailor } from '@/characters/geom/tailor';
import { add, num, step, type V3 } from '@/characters/geom/vec';
import { clothing } from '@/data/defs';
import { look } from '@/data/palette';
import { yq } from './tops';

/** For weather. The harbour has all of it. */
clothing.add(
  { id: 'coat-raincoat', name: 'Raincoat', layer: 'coat', parts: ['Oilskin', 'Lining', 'Poppers'], look: look('sun', 'navy', 'navy'), price: 58, warmth: 1, tags: ['everyday', 'cold', 'work'],
    sliders: [{ id: 'length', name: 'Length', def: 0.45, low: 'Short', high: 'Long' }, { id: 'hood', name: 'Hood', def: 0.6, low: 'Small', high: 'Big' }] },
  { id: 'coat-duffle', name: 'Duffle coat', layer: 'coat', parts: ['Wool', 'Lining', 'Toggles'], look: look('navy', 'brick', 'oak'), printable: true, price: 78, warmth: 3, tags: ['cold', 'everyday'],
    sliders: [{ id: 'length', name: 'Length', def: 0.4, low: 'Short', high: 'Long' }, { id: 'hood', name: 'Hood', def: 0.5, low: 'Small', high: 'Big' }] },
  { id: 'coat-gilet', name: 'Padded gilet', layer: 'coat', parts: ['Shell', 'Lining', 'Zip'], look: look('fern', 'marigold', 'cream'), printable: true, price: 44, warmth: 2, tags: ['cold', 'everyday', 'work'],
    sliders: [{ id: 'puff', name: 'Padding', def: 0.5, low: 'Light', high: 'Plump' }, { id: 'open', name: 'Front', def: 0.3, low: 'Zipped', high: 'Open' }, { id: 'length', name: 'Length', def: 0.4, low: 'Short', high: 'Long' }] },
  { id: 'coat-wrap', name: 'Long wrap coat', layer: 'coat', parts: ['Wool', 'Collar', 'Belt'], look: look('sand', 'sand', 'walnut'), printable: true, price: 90, warmth: 3, tags: ['cold', 'party', 'work'],
    sliders: [{ id: 'length', name: 'Length', def: 0.6, low: 'Knee', high: 'Ankle' }, { id: 'collar', name: 'Collar', def: 0.5, low: 'Slim', high: 'Wide' }] },
);
interface LongCut { hem: number; ease: number; flare: number; folds: number; ink: Ink; lining: Ink; y1: number; swing: number; x: number }
/** A straight coat that laps at the front and carries on below the hips. */
function longCoat(t: Tailor, o: LongCut): { p: Trunk; segs: number[][][]; edge: Edge; y0: number } {
  const v = vee(t, o.x, 2), p = t.trunk({ hem: o.hem, neck: () => 1.085, ease: o.ease, flare: o.flare, taut: 0.95, drape: 0.75, folds: o.folds, ink: o.ink, split: { left: v, right: (q) => -v(q), over: 1, lap: 0.006 } });
  const segs = tail(t, p, o.y1, { flare: o.swing, ease: 0.024, folds: o.folds * 1.4, rows: 6, split: true, gape: 0.02, ink: o.ink }); hemTail(t, p, segs, o.ink); facing(t, p.buf, rim(p, segs), o.lining, 0.05, 0.005);
  return { p, segs, edge: front(p, 1, segs), y0: o.y1 };
}
garments.add(
  { id: 'coat-raincoat', cut(t) {
    const ink: Ink = { colour: 0, surface: 'plastic' }, dark: Ink = { ...ink, shade: -0.07 }, lining: Ink = { colour: 1 }, { k } = t.m, y1 = num(t.m.crotch - 0.04 * k, t.m.knee + 0.02 * k, t.s('length')), { p, edge, segs } = longCoat(t, { hem: 0.08, ease: 0.014, flare: 0.012, folds: 0.003, ink, lining, y1, swing: 0.045, x: -0.03 });
    ribbon(t, p.buf, edge, { width: 0.06, lift: 0.0035, segs: 2, along: true, ink: dark }); for (const s of segs) ribbon(t, p.buf, { edge: end(s), next: s[s.length - 2] }, { width: 0.026, lift: 0.0018, ink: dark });
    buttons(t, p, edge, { from: y1 + 0.09 * k, to: yq(t, 0.95), n: 6, inset: 0.03, lift: 0.0042, r: 0.0085, ink: { colour: 2 } });
    for (const s of [-1, 1]) pocket(t, p, s * 0.1, yq(t, 0.1), 0.098, 0.1, dark, { lift: 0.007, flap: { ...ink, shade: 0.03 } });
    sleeves(t, p, { to: 1, ease: 0.013, end: 0.003, loose: (u) => 0.009 * Math.sin(Math.PI * Math.min(1, u * 0.95)) ** 0.6, folds: 0.0035, ink, cuff: { width: 0.04, lift: 0.003, ink: dark } });
    hood(t, p, { size: t.s('hood'), ink, lining, from: 1, ease: 0.02 });
  } },
  { id: 'coat-duffle', cut(t) {
    const ink: Ink = { colour: 0, print: true }, lining: Ink = { colour: 1 }, { k, g } = t.m, y1 = num(t.m.crotch - 0.04 * k, t.m.knee + 0.02 * k, t.s('length')), { p, edge, segs } = longCoat(t, { hem: 0.08, ease: 0.017, flare: 0.012, folds: 0.003, ink, lining, y1, swing: 0.04, x: -0.03 });
    ribbon(t, p.buf, edge, { width: 0.006, lift: 0.0022, ink: { colour: 0, shade: -0.14 } }); for (const s of segs) ribbon(t, p.buf, { edge: end(s), next: s[s.length - 2] }, { width: 0.006, lift: 0.002, ink: { colour: 0, shade: -0.14 } });
    // Horn toggles on loops of cord, each held by a leather patch.
    for (let i = 0; i < 4; i++) {
      const y = num(yq(t, 0.9), y1 + 0.1 * k, i / 3), on = (x: number, l: number): { p: V3; n: V3; w: [number, number][] } => (y > yq(t, 0.12) ? p.at(x * g, y, l) : ((e) => ({ ...e, p: [x * g, y, e.p[2] - Math.abs(x) * 0.12] as V3 }))(byEdge(p, edge, y, 0.03, l))), w = on(0, 0).w, tab: Ink = { colour: 2, shade: -0.35, surface: 'plastic' };
      for (const s of [-1, 1]) { const b = on(s * 0.062, 0.006), a = on(s * 0.04, 0.006); t.grid([-1, 1].map((v) => [b, a].map((q, j) => [q.p[0] + (j ? 0 : s * 0.004), q.p[1] + v * 0.011 * (j ? 0.75 : 1), q.p[2] + 0.001] as V3)), () => w, tab, s > 0); }
      for (const v of [-1, 1]) t.cord([on(-0.045, 0.008), on(-0.02, 0.0085), on(0.004, 0.009), on(0.03, 0.0085), on(0.045, 0.008)].map((q) => add(q.p, [0, v * 0.0042, 0])), 0.0023, () => w, { colour: 2, shade: 0.25 }, 5, 6);
      const c = on(-0.008, 0.014).p; t.cord([add(c, [0, 0.024, 0]), c, add(c, [0, -0.024, 0])], (u) => 0.0045 + 0.0042 * Math.sin(Math.PI * u), () => w, { colour: 2, surface: 'plastic' }, 7, 6);
    }
    for (const s of [-1, 1]) pocket(t, p, s * 0.1, yq(t, 0.06), 0.095, 0.125, { ...ink, shade: -0.05 }, { lift: 0.007, flap: { ...ink, shade: 0.03 } });
    sleeves(t, p, { to: 1, ease: 0.014, end: 0.002, loose: (u) => 0.008 * Math.sin(Math.PI * Math.min(1, u * 0.95)) ** 0.6, folds: 0.0032, ink, cuff: { width: 0.012, lift: 0.002, ink: { colour: 0, shade: -0.14 } } });
    hood(t, p, { size: t.s('hood'), ink, lining, from: 1, ease: 0.024 });
  } },
  { id: 'coat-gilet', cut(t) {
    const puff = t.s('puff'), open = t.s('open'), { k, g } = t.m, ink: Ink = { colour: 0, print: true }, lining: Ink = { colour: 1 }, x = num(0.003, 0.058, open) * g, v = vee(t, x, 0.86, { bow: 0.004 + open * 0.01, q1: 1.1, c1: num(2.5, 5.5, open), low: (q) => x + open * 0.01 * (0.86 - q) });
    const p = t.trunk({ hem: num(0.24, 0.0, t.s('length')), neck: () => 1.1, ease: 0.008, flare: -0.004, taut: 1, drape: 0.7, folds: 0.001, ink, rows: 12, split: { left: v, right: (q) => -v(q) } }), V = p.buf.verts;
    // Quilting: rows swell in fours and are stitched down in between. Nothing swells at the zip or the armholes.
    const fixed = new Set(([0, 1] as const).flatMap((s) => t.bs.arms[s].rows[0].map((i) => p.hole.get(i)))), top = p.rows.length - 3;
    p.rows.forEach((r, i) => { if (i < top) r.slice(0, 36).forEach((id, c) => { if (fixed.has(id)) return; const e = Math.min(c, 36 - c), q = V[id].p, l = Math.hypot(q[0], q[2] + 0.01) || 1, out = [0, 0.8, 1, 0.8][i % 4] * (0.005 + puff * 0.011) * [0, 0.25, 0.75][Math.min(e, 2)] / 0.75 * (e < 3 ? 1 : 1); q[0] += (q[0] / l) * out; q[2] += ((q[2] + 0.01) / l) * out; }); });
    for (let i = 4; i < top; i += 4) { const run = p.rows[i].slice(1, 36), up = p.rows[i + 1].slice(1, 36), parts = i > 12 ? [[0, 7], [10, 25], [28, 35]] : [[0, 35]]; for (const [a, b] of parts) ribbon(t, p.buf, { edge: run.slice(a, b), next: up.slice(a, b) }, { width: 0.0035, over: 0.001, lift: 0.0008, smooth: 0, ink: { colour: 0, shade: -0.22 } }); }
    facing(t, p.buf, rim(p), lining, 0.06, 0.006); facing(t, p.buf, { edge: p.rows[0].slice(1, 36), next: p.rows[1].slice(1, 36) }, lining, 0.02, 0.005);
    // High padded collar, lined.
    const e = neckEdge(p), nk = { edge: e.edge.slice(1, 36), next: e.next.slice(1, 36) }, h = 0.05 * k; ribbon(t, p.buf, nk, { width: h, over: h - 0.004, lift: 0.0065 + puff * 0.004, hug: 0.002, segs: 3, smooth: 3, ink, pleat: (_, u) => 0.004 * Math.sin(u * Math.PI * 2) }); ribbon(t, p.buf, nk, { width: h, over: h - 0.004, lift: 0.001, segs: 2, smooth: 3, ink: lining, out: (q) => [-q[0], 0, -q[2] - 0.02] });
    for (const s of [1, -1] as const) ribbon(t, p.buf, front(p, s), { width: 0.008, over: 0.003, lift: 0.004, ink: { colour: 2, surface: 'plastic' } });
    const pull = byEdge(p, front(p, 1), yq(t, 0.98), 0, 0.007); t.cord([pull.p, add(pull.p, [0, -0.026, 0.001])], 0.0038, () => pull.w, { colour: 2, shade: -0.1, surface: 'plastic' }, 6, 2);
    for (const s of [0, 1] as const) armhole(t, p, s, { width: 0.014, lift: 0.004, over: 0.003, segs: 2, ink: { colour: 1 } });
    for (const s of [-1, 1]) pocket(t, p, s * 0.105, yq(t, 0.2), 0.012, 0.1, { colour: 2, shade: -0.05 }, { lift: 0.01 + puff * 0.009, point: 0 });
  } },
  { id: 'coat-wrap', cut(t) {
    const ink: Ink = { colour: 0, print: true }, { k, g } = t.m, y1 = num(t.m.knee + 0.04 * k, t.m.ankle + 0.08 * k, t.s('length')), v = vee(t, -0.052 * g, 0.5, { q1: 1.09, bow: 0.006 }), wide = num(0.045, 0.085, t.s('collar'));
    const p = t.trunk({ hem: 0.1, neck: () => 1.09, ease: 0.012, flare: 0.006, taut: 0.95, drape: 0.32, folds: 0.002, ink, split: { left: v, right: (q) => -v(q), over: 1, lap: 0.008 } }), segs = tail(t, p, y1, { flare: 0.06, ease: 0.024, folds: 0.007, rows: 8, split: true, gape: 0.05, ink });
    hemTail(t, p, segs, ink); facing(t, p.buf, rim(p, segs), ink, 0.07, 0.005); ribbon(t, p.buf, front(p, 1, segs), { width: 0.006, lift: 0.002, ink: { colour: 0, shade: -0.12 } });
    // The collar rolls out of the front, peaks at the lapel and runs round the neck.
    const e = rim(p), V = p.buf.verts, a = e.edge.findIndex((i) => V[i].p[1] > yq(t, 0.56)), n = e.edge.length, roll = { edge: e.edge.slice(a, n - a), next: e.next.slice(a, n - a) };
    ribbon(t, p.buf, roll, { width: (u) => { const q = Math.min(u, 1 - u); return wide * g * (q < 0.24 ? num(0.15, 1.1, step(-0.05, 0.24, q)) : q < 0.27 ? num(1.1, 0.7, (q - 0.24) / 0.03) : num(0.7, 0.95, step(0.27, 0.36, q))); }, lift: 0.008, hug: 0.001, over: 0.004, segs: 4, smooth: 3, ink: { colour: 1, print: true, shade: 0.03 } });
    const y = yq(t, 0.43); belt(t, p, y, 0.05 * k, 0.005, { colour: 2 }); const s = byEdge(p, front(p, 1), y, 0.045, 0.017); knot(t, add(s.p, [0, 0, 0.004]), 0.026, 0.2 * k, { colour: 2 }, 0, 0.3, p);
    for (const q of [-1, 1]) pocket(t, p, q * 0.112, yq(t, 0.17), 0.03, 0.12, { ...ink, shade: -0.08 }, { lift: 0.006, point: 0, tilt: 0.02 });
    sleeves(t, p, { to: 1, ease: 0.014, end: 0.006, loose: (u) => 0.008 * Math.sin(Math.PI * Math.min(1, u * 0.95)) ** 0.6, folds: 0.003, ink, cuff: { width: 0.055, lift: 0.0035, ink: { colour: 1, print: true, shade: 0.03 } } });
  } },
);
