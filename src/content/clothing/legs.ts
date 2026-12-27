import { garments, type Ink, type Tailor } from '@/characters/geom/tailor';
import { bell, num, step, type V3 } from '@/characters/geom/vec';
import { clothing } from '@/data/defs';
import { look } from '@/data/palette';
import { yq } from './tops';

export interface LegCut { waist: number; hem: number; ease: number; /** Same, above the legs. */ hips?: number; /** Least radius at thigh, knee and hem. */ width?: [number, number, number]; folds?: number; /** Radius the leg is gathered into at the hem, for cuffs. */ gather?: number; ink: Ink; band?: Ink }
/** `hem` is a share of the leg: 0 at the crotch, 1 at the ankle. */
export function trousers(t: Tailor, o: LegCut) {
  const g = t.m.g, fat = Math.max(0, t.m.fat) * 0.02, w = o.width, y = num(t.m.crotch, t.m.ankle - 0.022 * t.m.k, o.hem);
  const p = t.trunk({ hem: 0, neck: () => o.waist, ease: o.hips ?? o.ease, taut: w ? 0.5 : 0.15, drape: 0, folds: o.folds ? o.folds * 0.5 : 0, ink: o.ink, rows: 6 });
  // Tucked into boots: the leg narrows to go in, and what is inside is left out.
  const tuck = t.tuck, slack = (q: number, r: number) => (tuck ? Math.min(r, tuck.r + Math.max(0, num(t.m.crotch, y, q) - tuck.y) * 0.45) : r), wide = w && ((q: number) => { const d = q * o.hem; if (o.gather && q > 0.97) return o.gather * g; return slack(q, (d < 0.5 ? num(w[0], w[1], d / 0.5) : num(w[1], w[2], (d - 0.5) / 0.5)) * g + fat * (1 - d)); });
  const legs = ([0, 1] as const).map((s) => {
    const a = t.leg(s, p, y, { ease: o.ease, width: wide, folds: o.folds, ink: o.ink, rows: o.hem < 0.5 ? 6 : 12 }), e = a.length - 1;
    if (!t.hidden(s ? 'legR' : 'legL', y, 3)) t.hem(p.buf, a[e], a[e - 1], { colour: o.ink.colour }, 0.004, 0.025, s === 1); return a;
  });
  if (o.band && !t.hidden('torso', t.row(o.waist), 0)) t.band(p.buf, p.rows[p.rows.length - 1], p.rows[p.rows.length - 2], 0.034, 0.0025, o.band, true);
  return { p, legs, y };
}
const slim = [{ id: 'length', name: 'Length', def: 1, low: 'Cropped', high: 'Full' }], both = [...slim, { id: 'width', name: 'Width', def: 0.4, low: 'Slim', high: 'Wide' }];
clothing.add(
  { id: 'legs-jeans', name: 'Jeans', layer: 'legs', parts: ['Denim', 'Print', 'Stitching'], look: look('blue', 'navy', 'navy'), printable: true, price: 28, tags: ['everyday'], sliders: [{ ...both[0] }, { ...both[1], def: 0.18 }] },
  { id: 'legs-trousers', name: 'Trousers', layer: 'legs', parts: ['Cloth', 'Print', 'Buttons'], look: look('slate', 'ink', 'ink'), printable: true, price: 30, tags: ['everyday', 'work'], sliders: both },
  { id: 'legs-leggings', name: 'Leggings', layer: 'legs', parts: ['Cloth', 'Print', 'Waistband'], look: look('violet', 'lilac', 'violet'), printable: true, price: 16, tags: ['everyday'], sliders: slim },
  { id: 'legs-shorts', name: 'Shorts', layer: 'legs', parts: ['Cloth', 'Print', 'Waistband'], look: look('blue', 'white', 'blue'), printable: true, price: 16, tags: ['everyday'], sliders: [{ id: 'length', name: 'Length', def: 0.4, low: 'Short', high: 'To the knee' }, { ...both[1] }] },
  { id: 'legs-dungarees', name: 'Dungarees', layer: 'legs', parts: ['Cloth', 'Print', 'Buckles'], look: look('blue', 'navy', 'sun'), printable: true, price: 42, tags: ['everyday', 'work'], sliders: [{ ...both[0] }, { ...both[1], def: 0.45 }] },
);
garments.add(
  { id: 'legs-jeans', cut(t) {
    const w = t.s('width'), { p } = trousers(t, { waist: 0.4, hem: num(0.72, 1, t.s('length')), ease: 0.005, width: [0.07 + w * 0.02, 0.05 + w * 0.045, 0.05 + w * 0.055], folds: 0.0022, ink: { colour: 0, print: true }, band: { colour: 0, shade: -0.12 } });
    const y = yq(t, 0.33), st: Ink = { colour: 2 };
    for (const s of [-1, 1]) { t.cord([0, 0.5, 1].map((q) => p.at(s * num(0.05, 0.118, q) * t.m.g, y + 0.006 - 0.05 * bell(1 - q, 1.3) * t.m.k, 0.0005).p), 0.0012, (v) => t.skirtW(v).slice(0, 1).map(([b]) => [b, 1]), st, 4, 6); backPocket(t, p, s, { colour: 0, shade: -0.06 }); }
    t.button(p, 0, yq(t, 0.375), 0.006, 0.0025, { colour: 2, surface: 'plastic' });
  } },
  { id: 'legs-trousers', cut(t) {
    const w = t.s('width'), { p } = trousers(t, { waist: 0.42, hem: num(0.7, 1.01, t.s('length')), ease: 0.007, width: [0.076 + w * 0.024, 0.060 + w * 0.046, 0.05 + w * 0.06], folds: 0.0028, ink: { colour: 0, print: true }, band: { colour: 0, shade: -0.05 } });
    t.button(p, 0, yq(t, 0.39), 0.006, 0.004, { colour: 2, surface: 'plastic' });
  } },
  { id: 'legs-leggings', cut(t) { trousers(t, { waist: 0.42, hem: num(0.6, 1, t.s('length')), ease: 0.0035, ink: { colour: 0, print: true }, band: { colour: 2 } }); } },
  { id: 'legs-shorts', cut(t) { const w = t.s('width'); trousers(t, { waist: 0.4, hem: num(0.12, 0.56, t.s('length')), ease: 0.007, width: [0.088 + w * 0.02, 0.084 + w * 0.05, 0.08], folds: 0.0015, ink: { colour: 0, print: true }, band: { colour: 2, shade: -0.08 } }); } },
  { id: 'legs-dungarees', over: true, cut(t) {
    const w = t.s('width'), ink: Ink = { colour: 0, print: true }, g = t.m.g, { p } = trousers(t, { waist: 0.52, hem: num(0.7, 1.01, t.s('length')), ease: 0.012, hips: 0.025, width: [0.082 + w * 0.024, 0.068 + w * 0.05, 0.062 + w * 0.06], folds: 0.003, ink, band: { colour: 0, shade: -0.08 } });
    // The bib and straps lie on whatever is worn beneath, so read the chest itself and stand well off it.
    const chest = (x: number, y: number, lift: number, back = false) => { const c = (back ? 18 : 0) + 0, spots = [-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6].map((d) => t.torso(t.rowAtY(y), c + d)); const s = back ? -1 : 1; let i = 0; while (i < 11 && spots[i + 1].p[0] * s < x * s) i++; const a = spots[i], b = spots[i + 1], q = Math.max(0, Math.min(1, (x - a.p[0]) / (b.p[0] - a.p[0]))), n: V3 = [num(a.n[0], b.n[0], q), 0, num(a.n[2], b.n[2], q)]; return { p: [x, num(a.p[1], b.p[1], q) * 0 + y, num(a.p[2], b.p[2], q) + (back ? -lift : lift)] as V3, w: q < 0.5 ? a.w : b.w, n }; };
    const near = (v: V3) => chest(v[0], v[1], 0, v[2] < -0.02).w, y0 = yq(t, 0.5), y1 = yq(t, 0.83), lift = 0.02 + t.m.bust * 0.004, R = 7;
    const face = (h: number) => Array.from({ length: R + 1 }, (_, r) => { const q = r / R, half = num(0.136, 0.082, step(-0.15, 0.95, q)) * g; return Array.from({ length: 9 }, (_, c) => { const x = num(-half, half, c / 8); return chest(x, num(y0, y1, q), h + bell(x, half * 1.4) * 0.004 * (1 + t.m.bust)).p; }); });
    const front = face(lift), under = face(lift - 0.005), rim = (f: V3[][]) => [...f.map((r) => r[0]), ...f[R].slice(1), ...[...f].reverse().slice(1).map((r) => r[8])];
    t.grid(front, near, ink); t.grid([rim(front), rim(front).map((v, i) => { const u = rim(under)[i]; return [u[0], u[1], u[2]] as V3; })], near, { colour: 0, shade: -0.1 }); 
    const pk = (x0: number, x1: number, a: number, b: number) => Array.from({ length: 4 }, (_, r) => Array.from({ length: 5 }, (_, c) => chest(num(x0, x1, c / 4) * g, num(yq(t, a), yq(t, b), r / 3), lift + 0.0065).p));
    t.grid(pk(-0.045, 0.045, 0.6, 0.74), near, { colour: 0, shade: -0.06 });
    for (const s of [-1, 1]) {
      const top = t.torso(t.row(1.0), s > 0 ? 5 : 31), over = t.torso(t.row(1.035), s > 0 ? 9 : 27), back = chest(s * 0.05 * g, yq(t, 0.86), 0.018, true).p, low = chest(s * 0.035 * g, yq(t, 0.6), 0.018, true).p;
      const pts: V3[] = [chest(s * 0.066 * g, y1 - 0.03, lift + 0.005).p, chest(s * 0.068 * g, y1 + 0.015, lift + 0.004).p, [s * 0.078 * g, top.p[1] + 0.012, top.p[2] + 0.016], [s * 0.082 * g, over.p[1] + 0.022, over.p[2]], [s * 0.074 * g, yq(t, 0.99), back[2] + 0.004], back, low];
      strap(t, pts, 0.017 * g, near, ink);
      const b = chest(s * 0.067 * g, y1 - 0.02, lift + 0.009); t.disc({ p: b.p, n: [0, 0, 1], w: b.w }, 0.011, 0.004, { colour: 2, surface: 'plastic' });
      backPocket(t, p, s, { colour: 0, shade: -0.06 }); t.button(p, s * 0.128 * g, yq(t, 0.46), 0.007, 0.004, { colour: 2, surface: 'plastic' });
    }
    const bibTop = t.row(0.72), bibLow = t.row(0.45); t.hide((part, r, c) => part === 'torso' && r > bibLow && r < bibTop && Math.min(c, 36 - c) <= 3);
    // Back panel tapers to where the straps cross.
    t.grid(Array.from({ length: 5 }, (_, r) => { const q = r / 4, half = num(0.1, 0.04, q) * g; return Array.from({ length: 6 }, (_, c) => chest(num(half, -half, c / 5), num(yq(t, 0.5), yq(t, 0.63), q), 0.018, true).p); }), near, ink);
  } },
);
export function backPocket(t: Tailor, p: ReturnType<typeof trousers>['p'], s: number, ink: Ink): void {
  if (t.hidden('torso', t.row(0.17), 18)) return;
  const g = t.m.g, y = yq(t, 0.13), h = 0.075 * t.m.k; t.patch(p, Array.from({ length: 4 }, (_, r) => Array.from({ length: 4 }, (_, c) => [s * 0.075 * g + num(-0.034, 0.034, c / 3) * g, y + h * (r / 3) - (r === 0 ? 0.012 * bell(c - 1.5, 2.2) : 0)] as [number, number])), 0.003, ink, true);
}
/** Flat webbing along a path. */
export function strap(t: Tailor, pts: V3[], half: number, w: (p: V3) => [number, number][], ink: Ink): void {
  const rows: V3[][] = [], n = pts.length * 4;
  for (let i = 0; i <= n; i++) { const f = (i / n) * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(f)), u = f - k, a = pts[Math.max(0, k - 1)], b = pts[k], c = pts[k + 1], d = pts[Math.min(pts.length - 1, k + 2)]; const p = [0, 1, 2].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * u + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * u * u + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * u ** 3)) as V3; rows.push([[p[0] - half, p[1] - 0.003, p[2]], [p[0] - half * 0.8, p[1] + 0.002, p[2]], [p[0] + half * 0.8, p[1] + 0.002, p[2]], [p[0] + half, p[1] - 0.003, p[2]]]); }
  t.grid(rows, w, ink);
}
