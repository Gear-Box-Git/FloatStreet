import { B } from '@/characters/geom/rig';
import { around, brim, crown, dome, line, onHead, rim, seam, wrap } from '@/characters/geom/milliner';
import { applique, garments, sheet, type Ink, type Tailor } from '@/characters/geom/tailor';
import { bell, lumps, num, step, type V3 } from '@/characters/geom/vec';
import { clothing } from '@/data/defs';
import { look } from '@/data/palette';

const slider = (id: string, name: string, def: number, low: string, high: string) => ({ id, name, def, low, high });
clothing.add(
  { id: 'hat-cap', name: 'Peaked cap', layer: 'hat', parts: ['Cloth', 'Peak', 'Badge'], look: look('blue', 'navy', 'white'), printable: true, price: 14, tags: ['everyday', 'work', 'swim'], sliders: [slider('peak', 'Peak', 0.5, 'Short', 'Long'), slider('curve', 'Curve', 0.5, 'Flat', 'Curved')] },
  { id: 'hat-flatcap', name: 'Flat cap', layer: 'hat', parts: ['Tweed', 'Check', 'Lining'], look: look('bark', 'sand', 'soot', 'check'), printable: true, price: 20, warmth: 1, tags: ['everyday', 'work', 'cold'], sliders: [slider('full', 'Fullness', 0.4, 'Neat', 'Baggy')] },
  { id: 'hat-bucket', name: 'Bucket hat', layer: 'hat', parts: ['Cloth', 'Stitching', 'Eyelets'], look: look('sage', 'cream', 'slate'), printable: true, price: 16, tags: ['swim', 'everyday'], sliders: [slider('brim', 'Brim', 0.45, 'Narrow', 'Wide'), slider('slope', 'Slope', 0.55, 'Wide open', 'Pulled down')] },
  { id: 'hat-captain', name: 'Captain’s cap', layer: 'hat', parts: ['Top', 'Band', 'Braid'], look: look('white', 'navy', 'sun'), price: 34, tags: ['work', 'party'], sliders: [slider('top', 'Top', 0.5, 'Soft', 'Tall')] },
  { id: 'hat-souwester', name: 'Sou’wester', layer: 'hat', parts: ['Oilskin', 'Lining', 'Strap'], look: look('sun', 'bottle', 'bark'), price: 24, warmth: 1, tags: ['work', 'cold'], sliders: [slider('brim', 'Back brim', 0.5, 'Short', 'Long')] },
);
/** A round metal or cloth button that sits square to the crown. */
function stud(t: Tailor, at: (q: number, a: number, lift?: number) => V3, q: number, a: number, r: number, h: number, ink: Ink, lift = 0): void { const p = at(q, a, lift), o = at(q, a, lift + 1), k = t.head.scale, n: V3 = [o[0] - p[0], o[1] - p[1], o[2] - p[2]], l = Math.hypot(...n); t.disc({ p, n: [n[0] / l, n[1] / l, n[2] / l], w: onHead() }, r * k, h * k, { surface: 'plastic', ...ink }); }
garments.add(
  { id: 'hat-cap', hair: { front: 17, back: 12.5, out: 0.6 }, cut(t) {
    const k = t.head.scale, y = line(17.2, 12.2), ink: Ink = { colour: 0, print: true }, c = t.s('curve'), len = num(4.6, 7.8, t.s('peak'));
    const at = crown(t, y, (q, a) => 1.25 + 0.55 * bell(q - 0.5, 0.75) * (1 + 0.35 * Math.cos(a)), ink, 36, 7);
    wrap(t, y, [[-0.15, 0.55], [-0.1, 1.45], [0.7, 1.5], [0.8, 1.3]], { colour: 0, shade: -0.12 }, 32);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; seam(t, at, [0, 0.25, 0.5, 0.75, 0.96].map((q) => [q, a] as [number, number]), 0.1, { colour: 0, shade: -0.22 }); if (i) stud(t, at, 0.62, a - 0.5, 0.32, 0.08, { colour: 1 }); }
    stud(t, at, 1, 0, 0.75, 0.5, { colour: 1 }, -0.1);
    const half = 1.02, wide = (a: number) => len * Math.max(0, 1 - (a / half) ** 2) ** 0.5; brim(t, y, { from: -half, to: half, cols: 18, rows: 4, inset: 0.3, out: (a) => 1.0 + wide(a), drop: (a, q) => 0.35 - q * 0.9 * (1 + c * 0.6) - c * 2.6 * (a / half) ** 2 * q - c * 0.5 * q * q, thick: 0.35 }, { colour: 1 });
    // Badge on the front panel
    applique(t, (x, v, h) => { const u = (x - 0.5) * 2, w = (v - 0.5) * 2, m = Math.max(Math.abs(u), Math.abs(w)) / (Math.hypot(u, w) || 1); return at(0.4 + w * m * 0.17, u * m * 0.23, h / k); }, 6, 5, 0.0032, onHead, { colour: 2 });
    // Strap and gap behind
    applique(t, (x, v, h) => rim(t, Math.PI + (x - 0.5) * 0.85, 12.35 + v * 1.5, 1.5 + h / k), 6, 1, 0.003, onHead, { colour: 1 }); stud(t, (_q, _a, l = 0) => rim(t, Math.PI - 0.12, 13.1, 1.75 + l), 0, 0, 0.45, 0.2, { colour: 2 });
  } },
  { id: 'hat-flatcap', hair: { front: 17, back: 12.5, out: 0.5 }, cut(t) {
    const f = t.s('full'), y = line(16.9, 12.4), ink: Ink = { colour: 0, print: true }, low = 0.35 + f * 0.7, soft = (q: number, a: number) => 0.12 * lumps(a * 2, q * 5, 2) * step(0, 0.3, q);
    // One low piece that pours forward and is caught down onto the peak.
    const top = (q: number, a: number, lift = 0): V3 => { const c = Math.cos(a), e = Math.sin(q * Math.PI * 0.5), side = rim(t, a, y(a), 0), o = t.head.place([0, 0, 0]), k = t.head.scale, x0 = (side[0] - o[0]) / k, z0 = (side[2] - o[2]) / k, front = Math.max(0, c) ** 1.5, puff = 1.0 + (0.9 + low * 1.1) * Math.sin(Math.PI * Math.min(1, q * 1.5 + 0.12)) * (1 - 0.35 * front) + front * 2.6 * (1 - q), r = 1 - (1 - Math.cos(q * Math.PI * 0.5)) ** 1.15, d = Math.hypot(x0, z0 + 0.8) || 1; const zz = (x: number) => x * r; return t.head.place([zz(x0 + (x0 / d) * (puff + lift)), num(y(a) - front * 0.2, 25.3 + low * 0.5, e ** 0.9) + soft(q, a) + lift * e, zz(z0 + 0.8 + ((z0 + 0.8) / d) * (puff + lift)) - 0.8 + 0.6 * Math.sin(q * 3)]); };
    dome(t, around(8, 0, 1).map((q) => around(34).map((a) => top(q, a))), ink); wrap(t, y, [[-0.2, 0.4], [-0.1, 1.15], [0.8, 1.35]], { colour: 2 }, 30);
    for (const s of [1, -1]) seam(t, top, [[0.0, s * 0.75], [0.25, s * 0.72], [0.5, s * 0.75], [0.75, s * 0.9], [0.98, s * 1.4]], 0.09, { colour: 0, shade: -0.25 }); seam(t, top, [[0.98, Math.PI], [0.7, Math.PI], [0.4, Math.PI], [0, Math.PI]], 0.09, { colour: 0, shade: -0.25 }); stud(t, top, 1, 0, 0.6, 0.35, { colour: 1, surface: 'fabric' }, -0.05);
    const half = 0.98; brim(t, y, { from: -half, to: half, cols: 16, rows: 3, inset: 0.2, out: (a) => 1.1 + 3.9 * Math.max(0, 1 - (a / half) ** 2) ** 0.55, drop: (a, q) => -0.1 - q * 1.0 - 1.5 * (a / half) ** 2 * q, thick: 0.4 }, { colour: 0, shade: -0.1 }, { colour: 2 });
  } },
  { id: 'hat-bucket', hair: { front: 16.4, back: 12.6, out: 0.4 }, cut(t) {
    const y = line(16.4, 12.4), ink: Ink = { colour: 0, print: true }, w = num(3.6, 7.6, t.s('brim')), sl = num(0.35, 1.05, t.s('slope')), k = t.head.scale, A = around(36), mid = t.head.place([0, 14, -0.8]);
    // Straight-sided crown with a flat round top.
    const wall = (u: number, a: number, lift = 0): V3 => { const p = rim(t, a, y(a), num(1.35, 0.95, u) + lift), h = t.head.place([0, 24.0, 0])[1]; return [num(p[0], mid[0] + (p[0] - mid[0]) * num(1, 0.84, u), u), num(p[1], h, u), num(p[2], mid[2] + (p[2] - mid[2]) * num(1, 0.84, u), u)]; };
    const lid = (s: number, up: number) => A.map((a) => { const p = wall(1, a); return [mid[0] + (p[0] - mid[0]) * s, p[1] + up * k, mid[2] + (p[2] - mid[2]) * s] as V3; });
    dome(t, [...[0, 0.35, 0.7, 0.96].map((u) => A.map((a) => wall(u, a))), lid(0.985, 0.18), lid(0.93, 0.32), lid(0.55, 0.5), lid(0, 0.55)], ink); t.cord(A.map((a) => { const p = wall(1, a, 0.12); return p; }), 0.13 * k, onHead, { colour: 1 }, 4, 36);
    const edge = brim(t, y, { cols: 36, rows: 4, inset: 0, out: (a) => 1.35 + w * (1 - sl * 0.32) + 0.12 * Math.sin(a * 5), drop: (a, q) => 0.1 - w * sl * 0.92 * q ** 1.15 + 0.12 * Math.sin(a * 5) * q, thick: 0.26 }, ink, { colour: 0, shade: -0.12 });
    for (const q of t.fine < 0.75 ? [0.4, 0.75] : [0.3, 0.55, 0.8]) t.cord(A.map((a) => edge(a, q, 0.17)), 0.055 * k, onHead, { colour: 1 }, 3, 36); wrap(t, y, [[0.05, 1.3], [0.1, 1.56], [0.55, 1.54], [0.6, 1.3]], { colour: 0, shade: -0.1 });
    for (const s of [1, -1]) for (const d of [-0.13, 0.13]) { const a = s * (Math.PI / 2) + d, p = wall(0.42, a, 0.05), n: V3 = [p[0] - mid[0], 0, p[2] - mid[2]], l = Math.hypot(...n); t.disc({ p, n: [n[0] / l, 0, n[2] / l], w: onHead() }, 0.42 * k, 0.1 * k, { colour: 2, surface: 'plastic' }); t.disc({ p: [p[0] + (n[0] / l) * 0.06 * k, p[1], p[2] + (n[2] / l) * 0.06 * k], n: [n[0] / l, 0, n[2] / l], w: onHead() }, 0.2 * k, 0.08 * k, { colour: 'soot', surface: 'plastic' }); }
  } },
  { id: 'hat-captain', hair: { front: 17.2, back: 14.4, out: 0.4 }, cut(t) {
    const y = line(17.1, 14.5), k = t.head.scale, h = t.s('top'), A = around(40), mid = t.head.place([0, 14, -0.8]), navy: Ink = { colour: 1 }, gold: Ink = { colour: 2, surface: 'plastic' };
    const tall = (_a: number) => 4.5; wrap(t, y, (a) => [[-0.1, 0.5], [0, 1.35], [tall(a), 1.55], [tall(a) + 0.1, 1.2]], navy, 36);
    // Stiff white top: wider than the band, higher in front, with a soft dip in the middle.
    const p0 = (a: number) => rim(t, a, y(a), 1.45, tall(a)), P = (s: number, up: (a: number) => number) => A.map((a) => { const p = p0(a); const need = t.head.place([0, 24.95 - 5.6 * Math.min(1, s) ** 2.6, 0])[1]; return [mid[0] + (p[0] - mid[0]) * s, s < 0.95 ? Math.max(need, p[1] + up(a) * k) : p[1] + up(a) * k, mid[2] + (p[2] - mid[2]) * s] as V3; }), f = (a: number) => Math.max(0, Math.cos(a)) ** 1.4, wide = 1.24 + h * 0.06, up = 2.0 + h * 1.8;
    sheet(t, [P(1, () => -0.1), P(1.08, (a) => 0.35 + up * 0.25 * f(a)), P(num(1.1, wide, 0.8), (a) => up * (0.45 + 0.3 * f(a))), P(wide, (a) => up * (0.72 + 0.4 * f(a))), P(wide - 0.035, (a) => up * (0.84 + 0.42 * f(a))), P(wide - 0.16, (a) => up * (0.87 + 0.36 * f(a))), P(0.7, (a) => up * (0.62 + 0.45 * f(a)) + 0.25), P(0.35, () => up * 0.75 + 0.5), P(0, () => up * 0.78 + 0.6)], onHead, { colour: 0 }, mid);
    t.cord(P(wide - 0.006, (a) => up * (0.79 + 0.42 * f(a))), 0.17 * k, onHead, { colour: 0, shade: -0.08 }, 5, 40);
    const half = 1.0; brim(t, y, { from: -half, to: half, cols: 16, rows: 3, inset: 0.3, out: (a) => 1.0 + 4.3 * Math.max(0, 1 - (a / half) ** 2) ** 0.5, drop: (a, q) => 0.25 - q * 2.1 - 1.7 * (a / half) ** 2 * q, thick: 0.3 }, { colour: 'soot', surface: 'plastic' });
    // Twisted braid over the peak, a button at each end, and an anchor badge.
    for (const d of [0, Math.PI]) t.cord(around(26, -1.12, 1.12).map((a, i) => rim(t, a, y(a), 1.7 + 0.12 * Math.sin(i * 1.3 + d), 0.75 + 0.18 * Math.cos(i * 1.3 + d))), 0.19 * k, onHead, gold, 4, 26);
    const face = (x: number, v: number, l: number): V3 => { const a = x / 9.6; return rim(t, a, y(a), 1.62 + l, 2.7 + v); }; for (const s of [1, -1]) { const c = rim(t, s * 1.14, y(1.14), 1.6, 0.75), o = rim(t, s * 1.14, y(1.14), 2.6, 0.75); t.disc({ p: c, n: [(o[0] - c[0]) / k, 0, (o[2] - c[2]) / k], w: onHead() }, 0.55 * k, 0.35 * k, gold); }
    const bar = (pts: [number, number][], r: number) => t.cord(pts.map(([x, v]) => face(x, v, 0.12)), r * k, onHead, gold, 5, pts.length * 2); bar([[0, 1.25], [0, 0], [0, -1.3]], 0.17); bar([[-0.65, 0.65], [0.65, 0.65]], 0.15); bar([[-1.25, -0.35], [-0.95, -1.0], [0, -1.4], [0.95, -1.0], [1.25, -0.35]], 0.17); bar(around(8).map((a) => [Math.sin(a) * 0.3, 1.5 + Math.cos(a) * 0.3] as [number, number]), 0.11);
    for (const s of [1, -1]) bar([[s * 1.75, -1.1], [s * 2.05, 0], [s * 1.7, 1.2]], 0.24);
  } },
  { id: 'hat-souwester', hair: { front: 17.2, back: 11.5, out: 0.6 }, cut(t) {
    const y = line(17.2, 11.6), k = t.head.scale, long = num(5.5, 11, t.s('brim')), oil: Ink = { colour: 0, surface: 'plastic' }, dark: Ink = { ...oil, shade: -0.14 };
    const at = crown(t, y, (q) => 1.4 + 0.35 * Math.sin(q * 3), oil, 32, 7); for (let i = 0; i < 4; i++) seam(t, at, [0.02, 0.25, 0.5, 0.75, 0.97].map((q) => [q, Math.PI / 4 + (i * Math.PI) / 2] as [number, number]), 0.15, dark);
    const w = (a: number) => num(3.4, long, step(0.6, Math.PI, Math.abs(Math.atan2(Math.sin(a), Math.cos(a))))), edge = brim(t, y, { cols: 40, rows: 4, out: (a) => 1.4 + w(a) * 0.86, drop: (a, q) => { const b = (1 - Math.cos(a)) / 2; return 0.15 + q * num(0.5, -w(a) * 0.62, step(0.1, 0.8, b)) - 0.5 * q * q * b; }, thick: 0.34 }, oil, { colour: 1 });
    for (const q of [0.35, 0.68]) t.cord(around(40).map((a) => edge(a, q, 0.2)), 0.07 * k, onHead, dark, 3, 40); wrap(t, y, [[0.1, 1.35], [0.15, 1.75], [1.25, 1.75], [1.3, 1.4]], dark);
    // Chin strap: down past the ears and buckled under the jaw.
    const s = [1, -1].flatMap((d) => [[7.9, 14.2, -0.4], [8.15, 10.5, 0.6], [7.6, 6.4, 1.4], [6.4, 3.4, 2.8], [3.6, 0.2, 5]].map(([x, yy, z]) => [d * x, yy, z] as V3)), left = s.slice(0, 5), right = s.slice(5).reverse(), jaw = [...left, [0, -0.7, 5.6] as V3, ...right].map(([x, yy, z]) => { if (yy > 12 || yy < 0) return t.head.place([x, yy, z]); const a = Math.atan2(x, z + 0.8), p = t.head.skull(a, yy, 0.35 * k); return p; });
    t.cord(jaw, 0.34 * k, (p) => { const q = (p[1] - t.m.chin[1]) / k; return q < 4 ? [[B.head, 0.55], [B.jaw, 0.45]] : onHead(); }, { colour: 2, surface: 'plastic' }, 5, 26, 0.45);
  } },
);
