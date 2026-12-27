import { applique, garments, sheet, skirtForm, type Ink, type Tailor } from '@/characters/geom/tailor';
import { bell, num, step, type V3 } from '@/characters/geom/vec';
import { clothing } from '@/data/defs';
import { look } from '@/data/palette';
import { yq } from './tops';

const slider = (id: string, name: string, def: number, low: string, high: string) => ({ id, name, def, low, high }), length = (def: number) => slider('length', 'Length', def, 'Short', 'Long');
clothing.add(
  { id: 'legs-skirt-aline', name: 'A-line skirt', layer: 'legs', parts: ['Cloth', 'Stitching', 'Buttons'], look: look('brick', 'peach', 'cream'), printable: true, price: 26, tags: ['everyday', 'work'], sliders: [length(0.35), slider('flare', 'Flare', 0.45, 'Straight', 'Swishy')] },
  { id: 'legs-skirt-pleated', name: 'Pleated skirt', layer: 'legs', parts: ['Cloth', 'Stripe', 'Waistband'], look: look('navy', 'white', 'navy'), printable: true, price: 30, tags: ['everyday', 'work', 'party'], sliders: [length(0.3), slider('pleats', 'Pleats', 0.4, 'Broad', 'Fine'), slider('flare', 'Flare', 0.4, 'Neat', 'Wide')] },
  { id: 'legs-skirt-long', name: 'Long full skirt', layer: 'legs', parts: ['Cloth', 'Ribbon', 'Sash'], look: look('teal', 'sun', 'coral'), printable: true, price: 38, tags: ['party', 'everyday'], sliders: [slider('length', 'Length', 0.8, 'Calf', 'Ankle'), slider('full', 'Fullness', 0.5, 'Easy', 'Twirly')] },
  { id: 'legs-skirt-wrap', name: 'Wrap skirt', layer: 'legs', parts: ['Cloth', 'Border', 'Knot'], look: look('lagoon', 'cream', 'sand'), printable: true, price: 18, tags: ['swim', 'everyday', 'party'], sliders: [length(0.6), slider('drape', 'Overlap', 0.5, 'Straight', 'Slanted')] },
);
interface Drape { /** Point at a share of the drop and an angle from the front (0 front, π/2 the wearer's left). */ at(q: number, a: number, lift?: number): V3; w: (p: V3) => [number, number][]; y0: number; y1: number; /** Where it comes into view below a shirt. */ from: number }
const TAU = Math.PI * 2;
function drape(t: Tailor, y0: number, y1: number, off: (q: number, a: number) => number, hem: (a: number) => number = () => 0): Drape {
  const f = skirtForm(t, y0, y1), vis = seen(t, y0 - 0.02 * t.m.k), under = vis < y0 - 0.021 * t.m.k, edge = vis + 0.022 * t.m.k, from = under ? Math.max(0, (y0 - edge - 0.035 * t.m.k) / (y0 - y1)) : 0;
  // Under a shirt it lies flat and only swings out where it comes into view.
  return { y0, y1, from, w: (p) => t.skirtW(p), at: (q, a, lift = 0) => { const free = under ? step(edge + 0.01, edge - 0.07 * t.m.k, num(y0, y1, q)) : 1, r = f(q, a) + num(0.002, 0.006, free) + off(q, a) * free + lift; return [Math.sin(a) * r, num(y0, y1, q) + hem(a) * q, Math.cos(a) * r - 0.01]; } };
}
/** How far down the lining stops. */
const IN = 0.7;
/** Cloth between two heights, and the turned-in hem with a stretch of lining, so the inside is never a hole. */
function fall(t: Tailor, d: Drape, cols: number[], shares: number[], ink: Ink): void { const drop = d.y0 - d.y1, qs = t.rowsBy(shares.map((q) => d.y0 - q * drop), true).map((y) => (d.y0 - y) / drop); sheet(t, qs.map((q) => cols.map((a) => d.at(q, a))), d.w, ink, (p) => [p[0], 0, p[2]]); }
function finish(t: Tailor, d: Drape, cols: number[], colour: 0 | 1 = 0): void {
  const few = cols.length < 50 ? cols : ring(36), row = (q: number, l: number, y = 0) => few.map((a) => { const p = d.at(q, a, l); return [p[0], p[1] + y, p[2]] as V3; });
  sheet(t, [row(1, 0), row(1, -0.0015, -0.0015), row(1, -0.005, 0.0005)], d.w, { colour }, (p) => [p[0], -0.4, p[2]]); sheet(t, [row(1, -0.005, 0.0005), row(IN, -0.014)], d.w, { colour: 0, shade: -0.45 }, (p) => [p[0], 0, p[2]], true);
  // A dark floor across the inside, so nobody sees up it.
  const r = row(IN, -0.014), h = (r.length - 1) / 2; sheet(t, [Array.from({ length: h + 1 }, (_, i) => r[i]), Array.from({ length: h + 1 }, (_, i) => r[r.length - 1 - i])], d.w, { colour: 0, shade: -0.6 }, () => [0, -1, 0]);
  // What the skirt covers need not be drawn.
  const lim = num(d.y0, d.y1, IN) + 0.015; t.hide((part, y, c) => (part === 'legL' || part === 'legR' ? y > lim && y < d.y0 : part === 'torso' ? t.torso(y, c).p[1] < d.y0 - 0.02 : false));
}
function waistband(t: Tailor, d: Drape, h: number, ink: Ink): void {
  if (t.hidden('torso', t.rowAtY(d.y0 - 0.01), 0)) return; const A = Array.from({ length: 37 }, (_, i) => (i / 36) * TAU), row = (dy: number, l: number) => A.map((a) => { const p = d.at(0.0, a, l); return [p[0], d.y0 + dy, p[2]] as V3; });
  sheet(t, [row(-h, -0.004), row(-h + 0.001, 0.0045), row(0.002, 0.0035), row(0.004, 0.001), row(0.002, -0.006)], d.w, ink, (p) => [p[0], 0.2, p[2]]);
}
/** Highest point a shirt leaves in view, so ties hang out from under it. */
function seen(t: Tailor, y: number): number { let v = y; while (v > t.m.crotch && t.hidden('torso', t.rowAtY(v), 3)) v -= 0.01; return v < y ? v - 0.022 * t.m.k : y; }
const ring = (n: number) => Array.from({ length: n + 1 }, (_, i) => (i / n) * TAU), share = (n: number, a = 0, b = 1) => Array.from({ length: n + 1 }, (_, i) => num(a, b, i / n));
/** Fuller at the sides than in front, so it lies on the lap when the wearer sits. */
const lap = (a: number, front = 0.3) => num(1, front, step(0.1, 1, Math.cos(a)));
/** Hips first: cloth lies flat over them and only then swings out. */
const swing = (q: number, hip: number) => step(hip * 0.3, 1.25, q) * 1.12;
garments.add(
  { id: 'legs-skirt-aline', cut(t) {
    const { k, g } = t.m, fl = t.s('flare'), y0 = yq(t, 0.42), y1 = num(t.m.crotch - 0.19 * k, t.m.ankle + 0.14 * k, t.s('length')), ink: Ink = { colour: 0, print: true }, hip = 0.25, d = drape(t, y0, y1, (q, a) => (0.012 + fl * 0.1) * swing(q, hip) * lap(a) + (0.002 + fl * 0.01) * q * q * Math.sin(a * 6 + 0.5)), A = ring(40);
    fall(t, d, A, share(9, d.from), ink); finish(t, d, A); waistband(t, d, 0.034 * k, { colour: 0, shade: -0.1 });
    const drop = y0 - y1, qy = (m: number) => 1 - m / drop, placket = 0.018 * g;
    applique(t, (x, y, h) => { const q = num(0.03, 0.998, y); return d.at(q, ((x - 0.5) * 2 * placket) / (d.at(q, 0)[2] + 0.01), h); }, 2, 8, 0.0032, d.w, ink);
    const n = Math.max(4, Math.round(drop / (0.07 * k))); for (let i = 0; i < n; i++) { const p = d.at(num(0.1, 0.93, i / (n - 1)), 0, 0.0045); t.disc({ p, n: [0, 0.08, 0.997], w: d.w(p) }, 0.0085, 0.0038, { colour: 2, surface: 'plastic' }); }
    // Patch pockets with a stitched top, and two rows of stitching round the hem.
    for (const s of [1, -1]) { const c = 0.62 * s, q0 = 0.16 * k / drop + 0.05, q1 = q0 + (0.13 * k) / drop, wide = 0.3; applique(t, (x, y, h) => d.at(num(q1 - 0.012 * bell(x - 0.5, 0.7) * -1, q0, y), c + (x - 0.5) * wide * num(0.9, 1, y) * 2 * 0.75, h), 4, 3, 0.0045, d.w, { colour: 0, shade: -0.09 }); t.cord(share(5, -0.2, 0.2).map((x) => d.at(q0 + 0.014 / drop, c + x, 0.0052)), 0.0014, d.w, { colour: 1 }, 4, 5); }
    for (const m of [0.018, 0.026]) t.cord(A.map((a) => d.at(qy(m), a, 0.0006)), 0.0013, d.w, { colour: 1 }, 3, 40);
  } },
  { id: 'legs-skirt-pleated', cut(t) {
    const { k } = t.m, fl = t.s('flare'), y0 = yq(t, 0.43), y1 = num(t.m.crotch - 0.18 * k, t.m.ankle + 0.12 * k, t.s('length')), n = Math.round(num(14, 30, t.s('pleats'))), drop = y0 - y1, ink: Ink = { colour: 0, print: true }, deep = num(0.017, 0.009, t.s('pleats'));
    // Knife pleats: each is a flat face that ends in a fold over the next. Sewn down at the hip, free below.
    const A: number[] = []; for (let i = 0; i < n; i++) for (const e of [0, 0.5, 0.86]) A.push(((i + e) / n) * TAU); A.push(TAU);
    const pleat = (q: number, a: number) => { const u = (((a / TAU) * n) % 1 + 1) % 1, face = u > 0.995 || u < 0.005 ? 1 : u > 0.8 ? -0.15 : 1 - u * 0.75; return (0.0035 + deep * step(0.12, 0.7, q)) * face; }, d = drape(t, y0, y1, (q, a) => pleat(q, a) + (0.008 + fl * 0.11) * swing(q, 0.3) * lap(a));
    const s0 = 1 - (0.05 * k) / drop, s1 = 1 - (0.022 * k) / drop; fall(t, d, A, share(6, d.from, s0), ink); fall(t, d, A, [s0, s1], { colour: 1 }); fall(t, d, A, [s1, 1], { colour: 0 }); finish(t, d, A); waistband(t, d, 0.036 * k, { colour: 2, shade: 0.03 });
    // Two buckled tabs at the hip.
    if (!t.hidden('torso', t.rowAtY(y0 - 0.02), 5)) for (const c of [0.75]) for (const q of [(0.055 * k) / drop, (0.105 * k) / drop]) { applique(t, (x, y, h) => d.at(q + ((y - 0.5) * 0.016) / drop, c + (x - 0.5) * 0.42, h), 4, 1, 0.012, d.w, { colour: 2, shade: -0.12 }); const p = d.at(q, c + 0.1, 0.013), o = d.at(q, c + 0.1, 1.013); t.disc({ p, n: [o[0] - p[0], 0, o[2] - p[2]], w: d.w(p) }, 0.0085, 0.003, { colour: 1, surface: 'plastic' }); }
  } },
  { id: 'legs-skirt-long', cut(t) {
    const { k, g } = t.m, f = t.s('full'), y0 = yq(t, 0.45), y1 = num(t.m.knee - 0.1 * k, t.m.ankle + 0.02 * k, t.s('length')), drop = y0 - y1, ink: Ink = { colour: 0, print: true }, sash: Ink = { colour: 2 };
    const wave = (q: number, a: number) => (0.003 + f * 0.024 * q) * step(0.02, 0.4, q) * (Math.sin(a * 11 + Math.sin(a * 2) * 0.8) + 0.35 * Math.sin(a * 5 + 1.2)), d = drape(t, y0, y1, (q, a) => (0.03 + f * 0.16) * swing(q, 0.05) ** 0.9 * lap(a, 0.6) + wave(q, a) + 0.006), A = ring(56);
    const m = (x: number) => 1 - (x * k) / drop, r0 = m(0.15), r1 = m(0.125), r2 = m(0.06), r3 = m(0.045);
    fall(t, d, A, share(6, d.from, r0), ink); fall(t, d, A, [r0, r1], { colour: 1 }); fall(t, d, A, [r1, r2], ink); fall(t, d, A, [r2, r3], { colour: 1 }); fall(t, d, A, [r3, 1], ink); finish(t, d, A);
    // Zigzag braid between the ribbons.
    const Z = 2 * t.n(24, 12), mid = (r1 + r2) / 2; t.cord(Array.from({ length: Z + 1 }, (_, i) => d.at(mid + (i % 2 ? 0.011 : -0.011) / drop, (i / Z) * TAU, 0.002)), 0.0032, d.w, { colour: 1 }, 3, Z);
    const top = y0 - 0.022 * k, tie = seen(t, top), shown = tie === top;
    // Sash: soft folds round the waist, tied over one hip.
    if (shown) { const S = ring(36), row = (dy: number, l: number) => S.map((a) => { const p = d.at(0.02, a, l); return [p[0], y0 + dy * k, p[2]] as V3; }); sheet(t, [[-0.052, -0.008], [-0.05, 0.002], [-0.036, 0.008], [-0.028, 0.004], [-0.016, 0.0085], [-0.006, 0.004], [0.004, 0.006], [0.008, -0.007]].map(([y, l]) => row(y, l)), d.w, sash, (p) => [p[0], 0, p[2]]); }
    const c = 0.72, o = d.at((y0 - tie) / drop, c, 0.012); tails(t, d, c, tie + (shown ? 0 : 0.012), shown ? 0.012 : 0.001, [0.3 * k, 0.24 * k], 0.026 * g, sash); if (shown) knot(t, [o[0], tie, o[2]], 0.017 * g, d.w, sash);
  } },
  { id: 'legs-skirt-wrap', cut(t) {
    const { k, g } = t.m, sl = t.s('drape'), y0 = yq(t, 0.36), y1 = num(t.m.crotch - 0.18 * k, t.m.ankle + 0.05 * k, t.s('length')), drop = y0 - y1, ink: Ink = { colour: 0, print: true }, c = 0.85;
    const d = drape(t, y0, y1, (q, a) => 0.012 * swing(q, 0.2) + (0.0015 + 0.004 * q) * Math.sin(a * 5 + q * 2.2) + 0.002), A = ring(36), b0 = 1 - (0.05 * k) / drop, b1 = 1 - (0.012 * k) / drop;
    fall(t, d, A, share(6, d.from, b0), ink); fall(t, d, A, [b0, b1], { colour: 1 }); fall(t, d, A, [b1, 1], { colour: 0 }); finish(t, d, A);
    // The outer flap crosses the front to the knot; its corner lifts as the overlap slants.
    const top = y0 - 0.01 * k, tie = seen(t, top), shown = tie === top, from = Math.max(0.01, (y0 - tie - 0.012 * k) / drop);
    const left = -1.5, low = (x: number) => 1 - sl * 0.42 * x ** 1.6 - 0.002, edge = (x: number, q: number) => num(left, c - sl * 0.25 * q ** 1.5 + 0.03, x);
    const flap = (x: number, q: number, h: number): V3 => { const qq = q * low(x); return d.at(qq, edge(x, qq), h + 0.004 * x + 0.006 * step(0, 0.25, x) * step(0, 0.2, 1 - x + 0.1) + 0.003 * Math.sin(x * 14 - q * 5) * q * x); };
    const sheets = (qs: number[], xs: number[], i: Ink) => sheet(t, qs.map((q) => xs.map((x) => flap(x, q, 0.003))), d.w, i, (p) => [p[0], 0, p[2]]), X = share(9, 0, 0.94), e0 = b0 - 0.005;
    sheets(share(6, from, e0), X, ink); sheets([e0, b1], X, { colour: 1 }); sheets([b1, 1], share(9), { colour: 0 }); sheets([...share(6, from, e0), b1], [0.94, 1], { colour: 1 });
    sheet(t, share(5, from, 1).map((q) => [flap(1, q, 0.003), flap(1, q, -0.004)]), d.w, { colour: 1, shade: -0.2 }, () => [1, 0, 0]); sheet(t, [0.0, 0.25, 0.5, 0.75, 1].map((x) => [flap(x, 1, 0.003), flap(x, 1, -0.004)]), d.w, { colour: 0, shade: -0.2 }, () => [0, -1, 0]);
    if (shown) { const W = ring(36), roll = (dy: number, l: number) => W.map((a) => { const p = d.at(0, a, l); return [p[0], y0 + dy * k, p[2]] as V3; }); sheet(t, [[-0.022, 0.002], [-0.018, 0.012], [-0.004, 0.013], [0.004, 0.006], [0.003, -0.006]].map(([y, l]) => roll(y, l)), d.w, { colour: 0, shade: -0.06 }, (p) => [p[0], 0, p[2]]); }
    const o = d.at((y0 - tie) / drop, c, shown ? 0.018 : 0.012); tails(t, d, c, tie, shown ? 0.018 : 0.012, [0.13 * k, 0.17 * k], 0.022 * g, { colour: 2 }); knot(t, [o[0], tie, o[2]], 0.016 * g, d.w, { colour: 2 });
  } },
);
/** A soft knot: a squashed ball with a crease. */
export function knot(t: Tailor, o: V3, r: number, w: (p: V3) => [number, number][], ink: Ink): void {
  t.grid(Array.from({ length: 7 }, (_, i) => { const e = (i / 6) * Math.PI; return Array.from({ length: 11 }, (_, j) => { const a = ((j % 10) / 10) * TAU, rr = r * (1 + 0.12 * Math.sin(a * 3 + e * 2)); return [o[0] + Math.sin(e) * Math.sin(a) * rr, o[1] - Math.cos(e) * rr * 0.95, o[2] + Math.sin(e) * Math.cos(a) * rr * 0.8] as V3; }); }), () => w(o), ink);
}
/** Two flat ends hanging from a knot, lying on the skirt. */
function tails(t: Tailor, d: Drape, a: number, y: number, lift: number, long: [number, number], half: number, ink: Ink): void {
  const drop = d.y0 - d.y1; long.forEach((l, i) => {
    const s = i ? -1 : 1, pts = (h: number) => Array.from({ length: 6 }, (_, r) => { const q = r / 5, yy = y - l * q, c = d.at((d.y0 - yy) / drop, a, lift + 0.003 + i * 0.004 + h), w = half * num(0.45, 1, step(0, 0.6, q)); return [-1, -0.35, 0.35, 1].map((x) => { const aa = a + ((x * w + s * (0.006 + 0.03 * q)) / Math.hypot(c[0], c[2])), p = d.at((d.y0 - yy) / drop, aa, lift + 0.003 + i * 0.004 + h + 0.0025 * Math.cos(x * 5)); return [p[0], yy + (r === 5 ? x * s * 0.012 : 0), p[2]] as V3; }); });
    // Each end hangs from its own middle, so it keeps its width while the skirt under it spreads.
    const hung = (p: V3) => { const yy = Math.min(y, Math.max(d.y1, p[1])), q = (y - yy) / l, c = d.at((d.y0 - yy) / drop, a, lift); return d.w(d.at((d.y0 - yy) / drop, a + (s * (0.006 + 0.03 * q)) / Math.hypot(c[0], c[2]), lift)); };
    sheet(t, pts(0), hung, ink, (p) => [p[0], 0, p[2]]); sheet(t, [...pts(0)].map((r, k) => [...r].map((_, j) => pts(-0.004)[k][j])), hung, { ...ink, shade: -0.3 }, (p) => [p[0], 0, p[2]], true);
  });
}
