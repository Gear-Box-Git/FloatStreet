import { B, EYE } from '@/characters/geom/rig';
import type { W } from '@/characters/geom/buf';
import { flank, onHead, tube } from '@/characters/geom/milliner';
import { bead, garments, sheet, type Ink, type Tailor } from '@/characters/geom/tailor';
import { bell, mad, num, pm, step, type V3 } from '@/characters/geom/vec';
import { clothing } from '@/data/defs';
import { look } from '@/data/palette';

const slider = (id: string, name: string, def: number, low: string, high: string) => ({ id, name, def, low, high }), size = slider('size', 'Size', 0.45, 'Small', 'Big');
clothing.add(
  { id: 'glasses-square', name: 'Square glasses', layer: 'glasses', parts: ['Rims', 'Arms', 'Bridge'], look: look('walnut', 'bark', 'walnut'), price: 24, tags: ['everyday', 'work'], sliders: [size, slider('weight', 'Rims', 0.5, 'Fine', 'Chunky')] },
  { id: 'glasses-cateye', name: 'Cat-eye glasses', layer: 'glasses', parts: ['Rims', 'Arms', 'Sparkle'], look: look('red', 'ink', 'white'), price: 28, tags: ['party', 'everyday'], sliders: [size, slider('wing', 'Wings', 0.5, 'Gentle', 'Dramatic')] },
  { id: 'glasses-sun', name: 'Sunglasses', layer: 'glasses', parts: ['Frames', 'Lenses', 'Arms'], look: look('ink', 'bark', 'ink'), price: 22, tags: ['swim', 'party', 'everyday'], sliders: [size, slider('shape', 'Shape', 0.4, 'Round', 'Square')] },
  { id: 'glasses-reading', name: 'Half-moon glasses', layer: 'glasses', parts: ['Rims', 'Arms', 'Chain'], look: look('sun', 'sun', 'plum'), price: 20, tags: ['work', 'everyday'], sliders: [size, slider('nose', 'Perched', 0.5, 'High', 'Low on the nose')] },
  { id: 'glasses-goggles', name: 'Swimming goggles', layer: 'glasses', parts: ['Seals', 'Lenses', 'Strap'], look: look('navy', 'lagoon', 'orange'), price: 12, tags: ['swim'], sliders: [slider('worn', 'Worn', 0, 'On', 'Pushed up'), { ...size, name: 'Lenses' }] },
  { id: 'glasses-sleep', name: 'Sleep mask', layer: 'glasses', parts: ['Silk', 'Lashes and trim', 'Strap'], look: look('violet', 'cream', 'lilac'), price: 10, tags: ['sleep'], sliders: [slider('worn', 'Worn', 1, 'Over the eyes', 'Pushed up')] },
);
type P2 = [number, number];
/** Where things rest on this face, in head centimetres. */
function fit(t: Tailor) {
  const ex = EYE.x * 24 + pm(t.body.face.eyeGap) * 0.28, ey = EYE.y * 24, z0 = (EYE.z + EYE.r) * 24 + 0.95 + (EYE.r - 0.074) * 16, k = t.head.scale, o = t.head.place([0, 0, 0]);
  /** Never closer to the skin than `gap`; wraps back towards the temples. */
  const clear = (x: number, y: number, z: number, gap = 0.18 + (EYE.r - 0.074) * 12): number => (Math.abs(x) < 7 && y < 21 ? Math.max(z, t.head.face(x, y)[2] + gap) : z);
  const temple = (y: number): number => { const p = t.head.skull(Math.PI / 2, y); return Math.abs(p[0] - o[0]) / k + 0.36; };
  return { ex, ey, z0, k, clear, temple, plane: (x: number, y: number) => clear(x, y, z0 - 0.04 * Math.abs(x) ** 1.35) };
}
type Fit = ReturnType<typeof fit>;
/** A moulded rim: the outline of the lens, given width and depth. */
function rimOf(t: Tailor, f: Fit, s: number, line: (a: number) => P2, w: number | ((a: number) => number), ink: Ink, n = 24, z = f.plane, deep = 0.34): V3[] {
  const A = Array.from({ length: n + 1 }, (_, i) => (i / n) * Math.PI * 2), i: Ink = { surface: 'plastic', ...ink }, c = line(0), d = line(Math.PI), mx = (c[0] + d[0]) / 2, my = (line(Math.PI / 2)[1] + line(-Math.PI / 2)[1]) / 2;
  const row = (g: number, dz: number) => A.map((a) => { const [x, y] = line(a), l = Math.hypot(x - mx, y - my) || 1, e = (typeof w === 'number' ? w : w(a)) * g, X = x + ((x - mx) / l) * e, Y = y + ((y - my) / l) * e; return t.head.place([s * X, Y, z(x, y) + dz]); });
  const o = t.head.place([s * mx, my, z(mx, my)]); sheet(t, [row(0, -deep / 2), row(0, deep / 2), row(0.3, deep / 2 + 0.05), row(0.85, deep / 2 + 0.03), row(1, deep / 2 - 0.06), row(1, -deep / 2)], onHead, i, (p) => [p[0] - o[0], p[1] - o[1], (p[2] - o[2]) + 0.002]);
  return row(0, 0);
}
/** Filled lens inside an outline. */
function lens(t: Tailor, ring: V3[], bulge: number, ink: Ink): void {
  const c = ring.slice(1).reduce<V3>((a, p) => [a[0] + p[0] / (ring.length - 1), a[1] + p[1] / (ring.length - 1), a[2] + p[2] / (ring.length - 1)], [0, 0, 0]), k = t.head.scale; sheet(t, [1, 0.6, 0].map((q) => ring.map((p) => [num(c[0], p[0], q), num(c[1], p[1], q), num(c[2], p[2], q) + bulge * (1 - q * q) * k] as V3)), onHead, { surface: 'plastic', ...ink }, () => [0, 0, 1]);
}
/** Arms run back from the hinge, over the ears and down behind them. */
function arms(t: Tailor, f: Fit, x: number, y: number, z: number, ink: Ink, r = 0.17, tall = 1.5): void {
  for (const s of [1, -1]) { const w = f.temple(f.ey + 1), ear = f.ey + 0.75, zm = Math.min(z - 1.5, 4), by = (yy: number, zz: number) => flank(t, yy, zz) + r + 0.16; tube(t, [[s * (x - 0.15), y, z], [s * (x + 0.25), y, z - 0.35], [s * Math.max(x + 0.2, by(num(y, ear, 0.4), zm)), num(y, ear, 0.4), zm], [s * Math.max(w, by(ear, 2.3)), ear, 2.3], [s * w, ear, 0.6], [s * w, ear - 0.35, -0.9], [s * (w - 0.1), ear - 2.0, -2.1]], (q) => r * (q > 0.75 ? 1.15 : 1), { surface: 'plastic', ...ink }, 5, 12, tall); }
}
function bridge(t: Tailor, f: Fit, x: number, y: number, up: number, r: number, ink: Ink): void { const at = (q: number): V3 => { const X = x * q, Y = y + up * (1 - q * q); return [X, Y, f.clear(X, Y, f.plane(x, y) + 0.35 * (1 - q * q), 0.16)]; }; tube(t, [-1, -0.5, 0, 0.5, 1].map(at), r, { surface: 'plastic', ...ink }, 6, 8); }
/** Rounded box outline: n 2 is an oval, higher is squarer. */
const box = (cx: number, cy: number, w: number, h: number, n: number, shape: (x: number, y: number) => P2 = (x, y) => [x, y]) => (a: number): P2 => { const c = Math.cos(a), s = Math.sin(a), [x, y] = shape(Math.sign(c) * Math.abs(c) ** (2 / n), Math.sign(s) * Math.abs(s) ** (2 / n)); return [cx + x * w, cy + y * h]; };
garments.add(
  { id: 'glasses-square', cut(t) {
    const f = fit(t), s = t.s('size'), th = num(0.2, 0.62, t.s('weight')), w = num(1.75, 2.35, s), h = num(1.2, 1.75, s), cx = Math.max(f.ex + 0.12, w + th + 0.35), y = f.ey - 0.15;
    for (const d of [1, -1]) rimOf(t, f, d, box(cx, y, w, h, 5, (a, b) => [a * (1 + 0.05 * b), b]), (a) => th * (1 + 0.35 * Math.max(0, Math.sin(a))), { colour: 0 }, 28);
    bridge(t, f, cx - w - th * 0.4, y + h * 0.42, 0.28, 0.12 + th * 0.35, { colour: 2 }); arms(t, f, cx + w + th, y + h * 0.62, f.plane(cx + w, y + h * 0.6), { colour: 1 }, 0.13 + th * 0.14, 1.7);
  } },
  { id: 'glasses-cateye', cut(t) {
    const f = fit(t), s = t.s('size'), wing = num(0.35, 1.5, t.s('wing')), w = num(1.75, 2.3, s), h = num(1.15, 1.6, s), cx = Math.max(f.ex + 0.1, w + 0.75), y = f.ey - 0.15, k = f.k;
    // The outer top corner is drawn up into a wing, and the rim thickens with it.
    const line = box(cx, y, w, h, 2.5, (a, b) => [a * (1 + 0.12 * Math.max(0, b)), b * (1 - 0.12 * Math.max(0, -a)) + 0.35 * Math.max(0, a) * Math.max(0, b + 0.3)]), thick = (a: number) => 0.3 + (0.12 + wing) * Math.max(0, Math.cos(a - 0.72)) ** 7;
    for (const d of [1, -1]) { rimOf(t, f, d, line, thick, { colour: 0 }, 30); for (const [a, r] of [[0.72, 0.15], [0.5, 0.11], [0.96, 0.11]]) { const [x, yy] = line(a), e = 0.12 + thick(a) * 0.42, X = x + Math.cos(a) * e, Y = yy + Math.sin(a) * e; bead(t, t.head.place([d * X, Y, f.plane(x, yy) + 0.24]), r * k, onHead(), { colour: 2, surface: 'plastic' }, 6, 3); } }
    bridge(t, f, cx - w - 0.15, y + h * 0.35, 0.3, 0.2, { colour: 0 }); arms(t, f, cx + w * 1.05 + 0.3, y + h * 0.95, f.plane(cx + w, y + h), { colour: 1 }, 0.18, 1.6);
  } },
  { id: 'glasses-sun', cut(t) {
    const f = fit(t), s = t.s('size'), q = t.s('shape'), w = num(2.0, 2.65, s), h = num(1.65, 2.2, s) * num(1.08, 0.88, q), cx = Math.max(f.ex + 0.15, w + 0.6), y = f.ey - 0.25, n = num(2.05, 4.6, q);
    for (const d of [1, -1]) lens(t, rimOf(t, f, d, box(cx, y, w, h, n, (a, b) => [a * (1 + 0.07 * b * q), b + 0.06 * a * b]), 0.34, { colour: 0 }, 26), 0.22, { colour: 1, shade: -0.35 });
    bridge(t, f, cx - w - 0.12, y + h * 0.4, 0.3, 0.24, { colour: 0 }); arms(t, f, cx + w + 0.3, y + h * 0.55, f.plane(cx + w, y + h * 0.5), { colour: 2 }, 0.2, 1.9);
  } },
  { id: 'glasses-reading', cut(t) {
    const f = fit(t), s = t.s('size'), w = num(1.7, 2.2, s), h = num(0.95, 1.35, s), low = num(0.9, 2.5, t.s('nose')), y = f.ey - low, cx = Math.max(f.ex, w + 0.55), k = f.k, top = 0.42;
    // Flat on top, round below, and far enough down the nose to look over.
    const z = (x: number, yy: number) => f.clear(x, yy, f.z0 + 0.25 + low * 0.22 - 0.04 * Math.abs(x) ** 1.35), line = box(cx, y, w, h, 2.2, (a, b) => [a, b > 0 ? b * top : b]);
    for (const d of [1, -1]) rimOf(t, f, d, line, 0.16, { colour: 0 }, 24, z, 0.22); const bx = cx - w - 0.06; tube(t, [-1, -0.5, 0, 0.5, 1].map((q) => { const X = bx * q, Y = y + 0.1 + 0.5 * (1 - q * q); return [X, Y, f.clear(X, Y, z(bx, y) + 0.2, 0.14)] as V3; }), 0.13, { colour: 0, surface: 'plastic' }, 5, 8); arms(t, f, cx + w + 0.1, y + 0.15, z(cx + w, y), { colour: 1 }, 0.13, 1.2);
    // Chain: from each arm, down past the jaw and round behind the neck.
    const e = f.temple(f.ey), wt = (p: V3): W => { const q = step(2, -3, (p[1] - t.m.chin[1]) / k); return [[B.head, 1 - q], [B.neck, q * 0.6], [B.chest, q * 0.4]]; }, P = t.head.place, nape = (c: number, q: number): V3 => { const n = t.torso(t.row(q), c); return mad(n.p, n.n, 0.003 + t.level); };
    for (const d of [1, -1]) { const pts: V3[] = [P([d * (e + 0.15), f.ey + 0.5, 1.2]), P([d * (e + 0.35), f.ey - 4, 0.2]), P([d * (e - 0.4), 2.2, -1.4]), ...[[10, 1.13], [13, 1.12], [18, 1.11]].map(([c, q]) => { const p = nape(c, q); return [d * Math.abs(p[0]), p[1], p[2]] as V3; })]; t.cord(pts, 0.0011, wt, { colour: 2 }, 3, 16); for (let i = 1; i <= 7; i++) { const j = i / 8 * 3, a = Math.floor(j), u = j - a, p = pts[a].map((v, c) => num(v, pts[a + 1][c], u)) as V3; bead(t, p, 0.0027, wt(p), { colour: 2, surface: 'plastic' }, 5, 3); } }
  } },
  { id: 'glasses-goggles', cut(t) {
    const f = fit(t), up = t.hatted ? 0 : step(0.35, 0.65, t.s('worn')), s = t.s('size'), rise = up * 6.3, w = num(1.6, 2.1, s), h = num(1.2, 1.55, s), cx = Math.max(f.ex + 0.1, w + 0.75), y = f.ey - 0.1 + rise, k = f.k;
    // Deep cups that seal on the skin, with the lens set in the front.
    const line = box(cx, y, w, h, 2.7, (a, b) => [a, b * (1 + 0.1 * a)]), z = (x: number, yy: number) => f.clear(x, yy, up > 0.5 ? 0 : f.z0 - 0.3 - 0.05 * Math.abs(x) ** 1.35, 0.62);
    const A = Array.from({ length: 23 }, (_, i) => (i / 22) * Math.PI * 2);
    for (const d of [1, -1]) {
      const mz = Math.max(...A.map((a) => z(...line(a)))), face = (x: number, yy: number) => num(z(x, yy), mz, 0.55), ring = rimOf(t, f, d, line, 0.4, { colour: 0 }, 22, face, 0.4); lens(t, ring.map((p) => [p[0], p[1], p[2] + 0.1 * k]), 0.2, { colour: 1 });
      const cup = (g: number, on: boolean) => A.map((a) => { const [x, yy] = line(a), c = Math.cos(a), sn = Math.sin(a), X = x + c * g, Y = yy + sn * g; return t.head.place([d * X, Y, on ? t.head.face(X, Y)[2] - 0.05 : face(x, yy) + 0.05]); }); sheet(t, [cup(0.38, false), cup(0.55, true)], onHead, { colour: 0, surface: 'plastic', shade: -0.12 }, (p) => { const c = t.head.place([d * cx, y, 0]); return [p[0] - c[0], p[1] - c[1], 0]; });
    }
    const nz = f.clear(0, y, f.plane(0, y), 0.25); tube(t, [[-(cx - w - 0.2), y, face0(z, cx - w, y)], [0, y + 0.1, nz], [cx - w - 0.2, y, face0(z, cx - w, y)]], 0.2, { colour: 2, surface: 'plastic' }, 5, 6);
    strap(t, cx + w + 0.35, y, z(cx + w, y) - 0.1, up ? y + 0.6 : 13.6, 0.55, { colour: 2, surface: 'plastic' }, 0.55 * up);
  } },
  { id: 'glasses-sleep', cut(t) {
    const f = fit(t), up = t.hatted ? 0 : step(0.35, 0.65, t.s('worn')), rise = up * 6.6, y = f.ey - 0.15 + rise, k = f.k, silk: Ink = { colour: 0 };
    // Padded silk cut round the nose. It rests on the brow and cheeks and domes a little over each eye.
    const W0 = 6.4, top = (x: number) => 1.95 - 0.55 * (Math.abs(x) / W0) ** 2.4 - 0.2 * bell(x, 1.6), low = (x: number) => -2.05 * (1 - (Math.abs(x) / W0) ** 3.2) ** 0.7 + 1.35 * bell(x, 1.9) - 0.35 * (Math.abs(x) / W0) ** 2;
    const at = (u: number, v: number, lift = 0): V3 => { const x = u * W0, yy = y + num(low(x), top(x), v), e = Math.min(1, Math.min(v, 1 - v) * 4.5, (1 - Math.abs(u)) * 6), base = t.head.face(x, Math.min(20.6, yy)); return t.head.place([x, yy, base[2] + 0.12 + 0.75 * up + 0.62 * Math.sqrt(Math.max(0, e)) + (up < 0.5 ? 0.35 * bell(Math.abs(x) - f.ex, 2.2) * e : 0) + 0.7 * bell(x, 1.8) * (1 - up) * v * (1 - v) + lift]); };
    const U = Array.from({ length: 21 }, (_, i) => i / 10 - 1), V = [0, 0.1, 0.3, 0.5, 0.7, 0.9, 1]; sheet(t, V.map((v) => U.map((u) => at(u, v))), onHead, silk, () => [0, 0, 1]);
    const edge = [...U.map((u) => at(u, 0, 0.02)), ...[0.25, 0.5, 0.75].map((v) => at(1, v, 0.02)), ...[...U].reverse().map((u) => at(u, 1, 0.02)), ...[0.75, 0.5, 0.25].map((v) => at(-1, v, 0.02)), at(-1, 0, 0.02)]; t.cord(edge, 0.2 * k, onHead, { colour: 1 }, 4, 48);
    for (const d of [1, -1]) { const lash = (q: number, l = 0): V3 => { const a = num(-1, 1, q), x = d * f.ex + a * 1.55, yy = -0.25 - 0.55 * (1 - a * a) - l; return at(x / W0, (yy - low(x)) / (top(x) - low(x)), 0.05); }; t.cord([0, 0.2, 0.4, 0.6, 0.8, 1].map((q) => lash(q)), 0.11 * k, onHead, { colour: 1 }, 4, 10); for (const q of [0.12, 0.37, 0.63, 0.88]) t.cord([lash(q), lash(q + (q - 0.5) * 0.18, 0.55)], 0.085 * k, onHead, { colour: 1 }, 3, 1); }
    strap(t, W0 - 0.15, y + 0.2, t.head.face(W0 - 0.3, y)[2] + 0.2 + 0.7 * up, up ? 15.5 : 13.4, 0.75, { colour: 2 }, 0.55 * up);
  } },
);
const face0 = (z: (x: number, y: number) => number, x: number, y: number) => z(x, y) + 0.1;
/** Elastic round the back of the head, over the ears and any short hair. */
function strap(t: Tailor, x: number, y: number, z: number, back: number, half: number, ink: Ink, off = 0): void {
  const k = t.head.scale, o = t.head.place([0, 0, 0]), a0 = Math.atan2(x, z + 0.8), A = Array.from({ length: 27 }, (_, i) => num(a0, Math.PI * 2 - a0, i / 26));
  const row = (v: number, l: number) => A.map((a, i) => { const q = Math.min(i, 26 - i) / 13, yy = num(y, back, step(0, 0.75, q)) + v * half, p = t.head.skull(a, yy, (l + off + 0.25 + 0.85 * step(0.02, 0.35, q)) * k); if (i === 0 || i === 26) return [o[0] + (i ? -1 : 1) * x * k, o[1] + (y + v * half * 0.8) * k, o[2] + z * k + l * 0.2 * k] as V3; return p; });
  sheet(t, [row(-1, -0.12), row(-0.95, 0.12), row(0.95, 0.12), row(1, -0.12)], onHead, ink, (p) => [p[0] - o[0], 0, p[2] - o[2]]);
}
