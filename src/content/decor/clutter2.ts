import { CatmullRomCurve3, PlaneGeometry, Shape as Outline, ShapeGeometry, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3, type BufferGeometry } from 'three';
import type { Kit, PartOptions } from '@/art/contracts';
import { blade, place } from '@/art/parts';
import { piece, sized, val } from '@/art/piece';
import { rng } from '@/core/util';
import { look } from '@/data/palette';
import { disc, fit, web } from './wallart';

type Colour = PartOptions['colour'];
type P = [number, number];
type V = [number, number, number];
type Shape = Record<string, number>;
const TAU = Math.PI * 2, OUT: V = [Math.PI / 2, 0, 0], lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const oval = (rx: number, ry: number, n: number): P[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU; return [Math.cos(a) * rx, Math.sin(a) * ry]; });

const PILE = [1.05, 0.86, 1.14, 0.8, 1.1, 0.92, 1.12, 0.9];
const pile = (s: Shape) => { const n = 3 + Math.round(val(s, 'height') * 5), w = 0.18 + 0.09 * val(s, 'size'), each = w * 0.165; return { n, w, each, box: { w: w * 1.1, d: w * 0.91, h: PILE.slice(0, n).reduce((a, b) => a + b * each, 0) } }; };
piece({
  id: 'book-stack', name: 'Stack of books', category: 'clutter', mount: 'surface', price: 12,
  parts: ['First book', 'Second book', 'Third book'], look: look('coral', 'tide', 'sun'), ...sized((s) => pile(s).box),
  sliders: [{ id: 'height', name: 'Pile', def: 0.35, low: 'Three', high: 'Eight' }, { id: 'size', name: 'Size', def: 0.45, low: 'Paperback', high: 'Atlas' }, { id: 'twist', name: 'Twist', def: 0.45, low: 'Squared up', high: 'Any old how' }],
  uses: [{ id: 'browse', label: 'Take the bottom one', anim: 'read', spot: { x: 0, z: 0.62 }, face: Math.PI, gives: { purpose: 9, rest: 3 }, minutes: 35 }], tags: ['books'],
}, (k) => {
  const { n, w, each } = pile(k.look.shape), twist = k.s('twist'), rand = rng(4), t = 0.0035; let y = 0;
  for (let i = 0; i < n; i++) {
    const h = each * PILE[i], bw = w * (1 - 0.02 * i - rand() * 0.07), bd = bw * 0.72, o = { surface: 'paper', colour: (i % 3) as 0 | 1 | 2, matrix: place([(rand() - 0.5) * 0.03 * twist, y, (rand() - 0.5) * 0.02 * twist], [0, (rand() - 0.5) * 1.1 * twist, 0]), round: 0 } as const, spine = bd / 2 - h * 0.34;
    // Boards, pages, and a rounded spine at the front with a title between two gilt bands.
    k.box([bw, t, bd - h * 0.34], [0, t / 2, -h * 0.17], o).box([bw, t, bd - h * 0.34], [0, h - t / 2, -h * 0.17], o).box([bw - 0.01, h - t * 2, bd - h * 0.4], [0, h / 2, -h * 0.17 + 0.004], { ...o, colour: 'cream' });
    const back = Array.from({ length: 7 }, (_, j): P => { const a = -Math.PI / 2 + (j / 6) * Math.PI; return [Math.cos(a) * h * 0.34, h / 2 + Math.sin(a) * h / 2]; }), band = (x: number, wide: number, colour: Colour) => k.extrude(back.map(([a, b]) => [a * 1.05, h / 2 + (b - h / 2) * 1.01] as P), wide, [0, 0, 0], { surface: 'paper', colour, matrix: o.matrix.clone().multiply(place([x, 0, spine], [0, -Math.PI / 2, 0])) });
    k.extrude(back, bw, [0, 0, 0], { surface: 'paper', colour: o.colour, matrix: o.matrix.clone().multiply(place([0, 0, spine], [0, -Math.PI / 2, 0])) });
    for (const s of [-1, 1]) band(s * bw * 0.36, 0.005, 'lemon'); k.box([bw * 0.4, h * 0.3, 0.002], [0, h / 2, bd / 2 + 0.0005], { ...o, colour: i % 2 ? 'cream' : 'ink' });
    if (i === 1) k.box([0.007, 0.0015, 0.05], [bw * 0.2, h * 0.5, -bd / 2 - 0.01], { ...o, colour: 'red' });
    y += h;
  }
});

const photo = (s: Shape) => { const a = 0.15 + 0.15 * val(s, 'size'), t = val(s, 'shape'), W = a * Math.min(1, 0.72 + 0.56 * t), H = a * Math.min(1, 0.72 + 0.56 * (1 - t)); return { W, H, box: { w: W, d: H * 0.42 + 0.02, h: H * 0.98 } }; };
piece({
  id: 'photo-frame', name: 'Photo frame', category: 'clutter', mount: 'surface', price: 9,
  parts: ['Frame', 'Mount', 'Picture'], look: look('oak', 'white', 'lagoon'), printable: true, printOn: 'cream', printSlot: 2, ...sized((s) => photo(s).box),
  sliders: [{ id: 'size', name: 'Size', def: 0.45 }, { id: 'shape', name: 'Shape', def: 0.35, low: 'Tall', high: 'Wide' }, { id: 'frame', name: 'Frame', def: 0.4, low: 'Fine', high: 'Chunky' }],
  uses: [{ id: 'remember', label: 'Remember that day', anim: 'think', spot: { x: 0, z: 0.62 }, face: Math.PI, gives: { company: 7 }, minutes: 10 }],
}, (k) => {
  const { W, H } = photo(k.look.shape), f = lerp(0.009, 0.026, k.s('frame')), tilt = -0.19, m = place([0, 0.002, H * 0.19], [tilt, 0, 0]), o = { surface: 'wood', colour: 0, matrix: m, round: 0.003 } as const, iw = W - f * 2, ih = H - f * 2, mt = Math.min(iw, ih) * 0.1, pw = iw - mt * 2, ph = ih - mt * 2, y = H / 2, q = Math.min(pw, ph);
  for (const s of [-1, 1]) k.extrude([[-W / 2, y + s * y], [W / 2, y + s * y], [iw / 2, y + s * ih / 2], [-iw / 2, y + s * ih / 2]], 0.014, [0, 0, 0], o).extrude([[s * W / 2, 0], [s * W / 2, H], [s * iw / 2, H - f], [s * iw / 2, f]], 0.014, [0, 0, 0], o);
  k.box([W - f, H - f, 0.006], [0, y, -0.003], { ...o, shade: -0.35, round: 0 }).box([iw, ih, 0.002], [0, y, 0.001], { surface: 'paper', colour: 1, matrix: m, round: 0 });
  const flat = (g: BufferGeometry, x: number, yy: number, lift: number, colour: Colour, shade = 0, print = false) => k.geometry(g, { surface: 'paper', colour, shade, print, matrix: m.clone().multiply(place([x, yy, 0.0025 + lift])) });
  if (k.look.print) flat(fit(new PlaneGeometry(pw, ph), q), 0, y, 0, 'cream', 0, true);
  else {
    // Two people squinting into the sun on a jetty.
    flat(new PlaneGeometry(pw, ph), 0, y, 0, 2, 0.5); flat(new PlaneGeometry(pw, ph * 0.3), 0, y - ph * 0.35, 0.0008, 2);
    for (const [x, c, skin, hair, tall] of [[-0.19, 'sun', 'skin6', 'hairblack', 0.03], [0.17, 'red', 'skin2', 'hairred', -0.02]] as const) {
      const hy = y + q * (0.1 + tall), on = (pts: P[], dy: number, lift: number, colour: Colour) => k.extrude(pts, 0.0008, [x * q, hy + dy, 0.0035 + lift], { surface: 'paper', colour, matrix: m });
      on([[-0.21, -hy], [0.21, -hy], [0.19, -0.2 * q], [0.09, -0.1 * q], [-0.09, -0.1 * q], [-0.19, -0.2 * q]].map(([a, b]) => [a * q, Math.max(b, y - ph / 2 - hy)] as P), 0, 0.0008, c);
      on(oval(q * 0.145, q * 0.155, 14), q * 0.03, 0.0016, hair); on(oval(q * 0.105, q * 0.13, 14), 0, 0.0026, skin);
    }
  }
  k.box([W * 0.24, H * 0.74, 0.004], [0, H * 0.35, -H * 0.085], { surface: 'wood', colour: 0, rot: [0.33, 0, 0], shade: -0.3, round: 0 });
});

const mantel = (s: Shape) => ({ w: 0.24 + 0.2 * val(s, 'width'), d: 0.115, h: 0.17 + 0.11 * val(s, 'height') });
piece({
  id: 'mantel-clock', name: 'Mantel clock', category: 'clutter', mount: 'surface', price: 24,
  parts: ['Case', 'Face', 'Trim and hands'], look: look('walnut', 'cream', '#c9a24c'), ...sized(mantel),
  sliders: [{ id: 'width', name: 'Width', def: 0.5 }, { id: 'height', name: 'Height', def: 0.45 }, { id: 'hump', name: 'Shoulders', def: 0.75, low: 'Full loaf', high: 'Swept' }], tags: ['clock'],
}, (k) => {
  const { w, d, h } = mantel(k.look.shape), base = 0.03, W = w / 2 - 0.012, low = 0.032, top = h - base, sweep = k.s('hump'), brass = { surface: 'metal', colour: 2 } as const, wood = { surface: 'wood', colour: 0 } as const, y = base + top * 0.52, r = Math.min(top * 0.39, W * lerp(0.52, 0.44, sweep)), depth = d - 0.03;
  // From a bread loaf to a bell curve, with more points where the ends turn down.
  const hump = Array.from({ length: 23 }, (_, i): P => { const x = Math.cos((i / 22) * Math.PI), a = Math.abs(x); return [x * W, low + (top - low) * lerp((1 - a ** 3) ** 0.42, Math.exp(-((a / 0.52) ** 2.3)), sweep)]; });
  k.extrude([[-W, 0], [W, 0], ...hump], depth, [0, base - 0.002, 0], { ...wood, round: 0.006 }).box([w, 0.018, d], [0, base - 0.007, 0], { ...wood, shade: -0.12, round: 0.006 }).box([w - 0.03, 0.004, d - 0.018], [0, base + 0.004, 0], { ...brass, round: 0 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) k.sphere(0.01, [a * (w / 2 - 0.028), 0.009, b * (d / 2 - 0.022)], brass);
  const z = depth / 2; k.lathe([[r * 1.14, 0], [r * 1.13, 0.008], [r * 1.02, 0.01], [r, 0.003]], [0, y, z], { ...brass, rot: OUT, sides: 28 }); disc(k, 0, y, z + 0.0035, r * 1.03, 1, 0, 28);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, l = r * (i % 3 ? 0.13 : 0.22), q = r * 0.95 - l / 2; k.geometry(new PlaneGeometry(r * (i % 3 ? 0.05 : 0.09), l), { surface: 'paper', colour: 'ink', matrix: place([Math.sin(a) * q, y + Math.cos(a) * q, z + 0.0045], [0, 0, -a]) }); }
  for (const [l, t, a, lift] of [[0.55, 0.055, 4 / 12 + 10 / 720, 0.006], [0.82, 0.04, 10 / 60, 0.0075]]) k.extrude([[-t * r, -l * r * 0.15], [t * r, -l * r * 0.15], [t * r * 1.5, l * r * 0.55], [0, l * r], [-t * r * 1.5, l * r * 0.55]], 0.001, [0, y, z + lift], { ...brass, shade: -0.45, rot: [0, 0, -a * TAU] });
  k.sphere(r * 0.075, [0, y, z + 0.008], { ...brass, squash: [1, 1, 0.5] });
});

const dish = (s: Shape) => { const r = 0.1 + 0.08 * val(s, 'width'), h = 0.05 + 0.06 * val(s, 'depth'); return { r, h, box: { w: r * 2, d: r * 2, h: h + 0.05 } }; };
/** A scallop, hinge at the origin, opening along +y with its back to +z. */
function scallop(k: Kit, R: number, m: ReturnType<typeof place>, colour: Colour, shade: number): void {
  const rows = [0.06, 0.4, 0.75, 1].map((t) => Array.from({ length: 14 }, (_, j): V => { const a = (j / 13 - 0.5) * 2.5, rib = j % 2 ? 1 : 0, q = R * t * (0.94 + rib * 0.06 * t); return [Math.sin(a) * q, Math.cos(a) * q, R * (0.42 * Math.sin(t * 2.5) * (1 - 0.35 * Math.abs(a)) + rib * 0.07 * t)]; })).reverse();
  web(k, rows, null, false, { surface: 'ceramic', colour, shade, matrix: m });
  k.extrude([[-0.3, -0.05], [0.3, -0.05], [0.16, 0.2], [-0.16, 0.2]].map(([a, b]) => [a * R, b * R] as P), R * 0.12, [0, 0, 0.02 * R], { surface: 'ceramic', colour, shade: shade - 0.08, matrix: m });
}
piece({
  id: 'shell-bowl', name: 'Bowl of shells', category: 'clutter', mount: 'surface', price: 11,
  parts: ['Bowl', 'Shells', 'Starfish'], look: look('lagoon', 'blush', 'orange'), ...sized((s) => dish(s).box),
  sliders: [{ id: 'width', name: 'Width', def: 0.45 }, { id: 'depth', name: 'Depth', def: 0.4, low: 'Dish', high: 'Bowl' }, { id: 'shells', name: 'Shells', def: 0.6, low: 'The best few', high: 'All of them' }], tags: ['sea'],
}, (k) => {
  const { r, h } = dish(k.look.shape), n = 3 + Math.round(k.s('shells') * 5);
  k.lathe([[r * 0.42, 0], [r * 0.44, 0.008], [r * 0.7, h * 0.35], [r * 0.93, h * 0.75], [r, h], [r * 0.96, h], [r * 0.88, h * 0.74], [r * 0.6, h * 0.4]], [0, 0, 0], { surface: 'ceramic', colour: 0, sides: 22 });
  k.lathe([[r * 0.995, h * 0.955], [r * 1.004, h], [r * 0.98, h + 0.003], [r * 0.95, h]], [0, 0, 0], { surface: 'ceramic', colour: 'white', sides: 22 });
  k.lathe([[r * 0.9, h * 0.78], [r * 0.5, h * 0.92], [0, h]], [0, 0, 0], { surface: 'rubber', colour: 'sand', sides: 16 });
  const spots: [number, number, number][] = [[0.42, 0.45, 0.5], [-0.45, 0.35, 5.4], [0.05, -0.5, 3], [-0.1, 0.62, 0.1], [0.62, -0.18, 1.6], [-0.62, -0.2, 4.4], [0.0, 0.05, 0.9], [0.36, -0.62, 2.4]];
  spots.slice(0, n).forEach(([x, z, turn], i) => {
    const X = x * r, Z = z * r, Y = h * 0.93 + 0.004, R = r * (0.4 - (i % 3) * 0.05);
    if (i % 3 === 1) { // a whelk on its side
      const l = R * 1.7; k.lathe([[0, 0], [0.2, 0.05], [0.34, 0.24], [0.3, 0.36], [0.27, 0.38], [0.25, 0.52], [0.19, 0.54], [0.17, 0.68], [0.11, 0.7], [0.08, 0.84], [0, 1]].map(([a, b]) => [a * l * 0.85, b * l] as P), [0, -l * 0.4, 0], { surface: 'ceramic', colour: 'cream', shade: i > 3 ? -0.12 : 0, sides: 9, matrix: place([X, Y + l * 0.2, Z], [1.35, turn, 0]) });
    } else scallop(k, R, place([X + Math.sin(turn) * R * 0.45, Y - R * 0.05, Z + Math.cos(turn) * R * 0.45], [0.42 - Math.PI / 2, turn, 0]), 1, [0, 0, 0.35, -0.08, 0, 0, 0.2][i] ?? 0);
  });
  const S = r * 0.5, arm = Array.from({ length: 10 }, (_, i): P => { const a = (i / 10) * TAU, q = i % 2 ? S * 0.42 : S; return [Math.sin(a) * q, Math.cos(a) * q]; }), sm = place([-r * 0.2, h + 0.022, -r * 0.16], [-0.95, 0.35, 0.2]);
  k.extrude(arm, 0.016, [0, 0, 0], { surface: 'rubber', colour: 2, round: 0.0065, matrix: sm }); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; for (const q of [0.35, 0.7]) k.box([0.005 * (1.2 - q * 0.5), 0.005, 0.003], [Math.sin(a) * S * q, Math.cos(a) * S * q, 0.0085], { surface: 'rubber', colour: 2, shade: 0.45, round: 0, matrix: sm, rot: [0, 0, -a + 0.78] }); }
});

const creel = (s: Shape) => { const r = 0.12 + 0.06 * val(s, 'size'), h = 0.11 + 0.08 * val(s, 'height'); return { r, h, box: { w: r * 2.05, d: r * 2.15, h: h + 0.12 } }; };
piece({
  id: 'knitting-basket', name: 'Knitting basket', category: 'clutter', mount: 'surface', price: 16,
  parts: ['Basket', 'Wool and pattern', 'Knitting'], look: look('#c99a63', 'plum', 'cream', 'knots'), printable: true, printOn: 2, printSlot: 1, ...sized((s) => creel(s).box),
  sliders: [{ id: 'size', name: 'Width', def: 0.45 }, { id: 'height', name: 'Height', def: 0.35 }, { id: 'wool', name: 'Wool', def: 0.6, low: 'One jumper', high: 'Winter stock' }],
  uses: [{ id: 'knit', label: 'Do a few rows', anim: 'work-hands', spot: { x: 0, z: 0.62 }, face: Math.PI, gives: { rest: 8, purpose: 9 }, minutes: 45 }], tags: ['craft', 'soft'],
}, (k) => {
  const { r, h } = creel(k.look.shape), coils = 5, R = (t: number) => r * (0.8 + 0.2 * Math.sin(t * 1.9)), wicker = { surface: 'wood', colour: 0 } as const, prof: P[] = [];
  for (let i = 0; i < coils; i++) { const t = i / coils; prof.push([R(t) - 0.005, t * h], [R(t + 0.5 / coils) + 0.003, (t + 0.5 / coils) * h]); } prof.push([R(1) - 0.004, h], [R(1) - 0.014, h * 0.98], [R(0.7) - 0.012, h * 0.68]);
  k.lathe(prof, [0, 0, 0], { ...wicker, sides: 18 }).geometry(new TorusGeometry(R(1) - 0.003, 0.008, 4, 18).rotateX(Math.PI / 2), { ...wicker, shade: -0.12, matrix: place([0, h, 0]) });
  k.cylinder(R(0.7) - 0.01, R(0.7) - 0.01, 0.004, [0, h * 0.7, 0], { ...wicker, shade: -0.55, round: 0, sides: 16 });
  for (const s of [-1, 1]) k.tube([[s * (R(1) - 0.002), h - 0.004, -0.035], [s * (R(1) + 0.004), h + 0.03, -0.022], [s * (R(1) + 0.004), h + 0.03, 0.022], [s * (R(1) - 0.002), h - 0.004, 0.035]], 0.005, { ...wicker, shade: -0.2, sides: 5 });
  const ball = r * 0.42, n = 2 + Math.round(k.s('wool') * 3), at: [number, number, number][] = [[-0.36, 0.12, 0], [0.4, -0.14, 0.004], [-0.08, -0.48, 0.006], [0.3, 0.46, -0.012], [0, 0, 0.045]];
  at.slice(0, n).forEach(([x, z, up], i) => {
    const m = place([x * r, h * 0.84 + ball * 0.55 + up, z * r], [i, i * 1.3, 0]), o = { surface: 'fabric', colour: ([1, 2, 'sun', 1, 'lagoon'] as const)[i], matrix: m } as const;
    k.geometry(new SphereGeometry(ball, 10, 6), o); for (const [a, b] of [[0.3, 0.2], [1.2, 0.5]]) k.geometry(new TorusGeometry(ball * 0.985, 0.0035, 3, 12).rotateX(a).rotateY(b), { ...o, shade: -0.14 });
  });
  // The piece itself, half finished and hanging over the front, with its needles.
  const kw = r * 0.95, len = h * 0.78, rim = R(1), path: P[] = [[rim * 0.68, h + 0.012], [rim * 0.86, h + 0.017], [rim + 0.002, h + 0.013], [rim + 0.012, h - 0.008], [rim + 0.01, h - len * 0.5], [rim + 0.012, h - len]]; let run = 0; const runs = path.map((p, i) => (run += i ? Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]) : 0));
  web(k, path.map(([z, y], i) => Array.from({ length: 7 }, (_, j): V => { const u = j / 6 - 0.5; return [u * kw, y + (i < 3 ? 0.004 * Math.cos(u * 9) : 0), z - (i > 1 ? u * u * kw * 0.42 : 0) + 0.003 * Math.sin(j * 2 + i)]; })), (i, j) => [(j / 6) * kw, -runs[i]], true, { surface: 'fabric', colour: 2, print: true });
  for (let j = 0; j < 7; j++) k.box([kw / 7.5, 0.011, 0.007], [(j / 6 - 0.5) * kw * 0.94, h - len - 0.001, rim + 0.011 - (j / 6 - 0.5) ** 2 * kw * 0.42], { surface: 'fabric', colour: 1, round: 0 });
  for (const s of [-1, 1]) k.tube([[s * r * 0.5, h + 0.105, -r * 0.1], [-s * r * 0.42, h + 0.012, rim * 0.5]], 0.0032, { surface: 'wood', colour: 'sand', sides: 6 }).sphere(0.0085, [s * r * 0.5, h + 0.105, -r * 0.1], { surface: 'plastic', colour: 'red' });
});

const jar = (s: Shape) => { const h = 0.14 + 0.2 * val(s, 'height'), b = 0.038 + 0.05 * val(s, 'belly'), n = Math.round(val(s, 'stems') * 7), top = n ? 0.15 + h * 0.3 : 0, out = n ? 0.075 + h * 0.2 : 0; return { h, b, n, top, out, box: { w: Math.max(b * 2, out * 2 + (n > 2 ? 0.05 : 0)), d: Math.max(b * 2, n ? out * 1.7 + 0.05 : 0), h: h + top } }; };
piece({
  id: 'vase', name: 'Vase', category: 'clutter', mount: 'surface', price: 13,
  parts: ['Vase', 'Glaze band', 'Flowers'], look: look('white', 'blue', 'coral'), ...sized((s) => { const j = jar(s); return j.n > 2 ? j.box : { ...j.box, w: Math.max(j.b * 2, j.n * 0.05), d: j.b * 2 }; }),
  sliders: [{ id: 'height', name: 'Height', def: 0.35, low: 'Bud', high: 'Tall' }, { id: 'belly', name: 'Belly', def: 0.5, low: 'Slim', high: 'Round' }, { id: 'stems', name: 'Stems', def: 0.75, low: 'Empty', high: 'A good bunch' }],
  uses: [{ id: 'arrange', label: 'Fuss with the stems', anim: 'work-hands', spot: { x: 0, z: 0.62 }, face: Math.PI, gives: { rest: 4, purpose: 4 }, minutes: 12 }], tags: ['plant'],
}, (k) => {
  const { h, b, n, top, out } = jar(k.look.shape), neck = Math.min(b * 0.62, 0.032), keys: P[] = [[0, 0.6], [0.04, 0.66], [0.2, 0.93], [0.38, 1], [0.55, 0.88], [0.72, neck / b + 0.08], [0.85, neck / b], [0.94, neck / b + 0.04], [1, neck / b + 0.2]];
  const R = (t: number) => { const i = Math.max(1, keys.findIndex((q) => q[0] >= t)), [a, p] = keys[i - 1], [c, q] = keys[i]; return b * lerp(p, q, (t - a) / (c - a)); }, c = { surface: 'ceramic', sides: n > 3 ? 20 : 28 } as const, slice = (a: number, z: number, o: number): P[] => [[R(a), a * h], ...[0.2, 0.3, 0.38, 0.46, 0.55, 0.72].filter((t) => t > a && t < z).map((t): P => [R(t) + o, t * h]), [R(z), z * h]];
  k.lathe([[0, 0], ...keys.map(([t, q]): P => [q * b, t * h]), [neck * 1.02 + b * 0.02, h - 0.002], [neck * 0.8, h * 0.88]], [0, 0, 0], { ...c, colour: 0 });
  k.lathe(slice(0.24, 0.5, 0.0022), [0, 0, 0], { ...c, colour: 1 }); for (const [p, q] of [[0.545, 0.565], [0.18, 0.2], [0.955, 1]]) k.lathe([[R(p) + 0.0005, p * h], [R(p) + 0.0014, p * h + 0.001], [R(q) + 0.0014, q * h], [R(q), q * h + 0.0014]], [0, 0, 0], { ...c, colour: 1 });
  k.cylinder(neck * 0.88, neck * 0.88, 0.002, [0, h * 0.93, 0], { surface: 'rubber', colour: 'soot', round: 0, sides: 12 });
  for (let i = 0; i < n; i++) {
    // The first stands tall in the middle and the rest lean out round it.
    const a = i * 2.4 + 0.5, lean = i ? 1 : 0.12, tall = i ? 0.62 + ((i * 5) % 4) * 0.08 : 0.98, x = Math.sin(a) * out * lean, z = Math.cos(a) * out * lean * 0.85, y = h + top * tall - 0.022, q = 0.021 + (i % 3) * 0.002, open = i % 3 !== 1;
    k.tube([[0, h * 0.8, 0], [x * 0.3, h + top * 0.25, z * 0.3], [x, y - 0.012, z]], 0.0026, { surface: 'leaf', colour: 'fern', shade: -0.1, sides: 4 });
    const m = place([x, y - 0.014, z], [lean * 0.6 * Math.cos(a), 0, -lean * 0.6 * Math.sin(a)], 'XYZ');
    if (open) { // a daisy sort of thing
      for (let j = 0; j < 7; j++) { const t = (j / 7) * TAU; k.geometry(new SphereGeometry(1, 5, 3), { surface: 'paper', colour: 2, shade: (j % 2) * 0.12, matrix: m.clone().multiply(place([Math.sin(t) * q * 0.82, 0.012, Math.cos(t) * q * 0.82], [0.35, t, 0], 'YXZ', [q * 0.42, 0.0035, q * 0.72])) }); }
      k.sphere(q * 0.42, [0, 0.016, 0], { surface: 'fabric', colour: 'sun', matrix: m, squash: [1, 0.6, 1] });
    } else k.lathe([[0, 0], [q * 0.6, 0.006], [q * 0.72, 0.02], [q * 0.42, 0.036], [0, 0.04]], [0, 0, 0], { surface: 'paper', colour: 2, shade: 0.3, sides: 7, matrix: m });
    if (i % 2 === 0 || i === 1) blade(k, [x * 0.12, h * 0.96, z * 0.12], top * 0.62, { width: (t) => 0.013 * Math.sin(Math.PI * (0.08 + 0.92 * t)) + 0.0006, curl: 0.8, cup: 0.35, steps: 4 }, a + 0.9, 0.45, 'fern', -0.05 + (i % 3) * 0.04);
  }
});

const wireless = (s: Shape) => { const w = 0.24 + 0.16 * val(s, 'width'), h = w * 0.58, up = val(s, 'aerial') < 0.12 ? 0 : 0.08 + 0.24 * val(s, 'aerial'); return { w, h, up, box: { w, d: 0.115, h: h + 0.012 + Math.max(0.035, up) } }; };
piece({
  id: 'radio', name: 'Kitchen radio', category: 'clutter', mount: 'surface', price: 26,
  parts: ['Case', 'Speaker cloth', 'Pattern and trim'], look: look('mint', 'cream', 'coral', 'stripe-pin'), printable: true, printOn: 1, printSlot: 2, ...sized((s) => wireless(s).box),
  sliders: [{ id: 'width', name: 'Width', def: 0.4 }, { id: 'corners', name: 'Corners', def: 0.55, low: 'Square', high: 'Round' }, { id: 'aerial', name: 'Aerial', def: 0.5, low: 'Folded', high: 'Hunting for a signal' }],
  uses: [{ id: 'dance', label: 'Dance while it’s good', anim: 'dance', spot: { x: 0, z: 1.05 }, face: 0, gives: { rest: 6, company: 5 }, minutes: 20 }, { id: 'forecast', label: 'Catch the forecast', anim: 'listen', spot: { x: 0, z: 0.65 }, face: Math.PI, gives: { purpose: 6, rest: 3 }, minutes: 12 }], tags: ['music'],
}, (k) => {
  const { w, h, up } = wireless(k.look.shape), d = 0.1, y0 = 0.012, r = lerp(0.008, h * 0.42, k.s('corners')), y = y0 + h / 2, z = d / 2, brass = { surface: 'metal', colour: '#c9a24c' } as const;
  const box = (W: number, H: number, q: number): P[] => Array.from({ length: 24 }, (_, i): P => { const c = Math.floor(i / 6), a = ((c + (i % 6) / 5) * Math.PI) / 2; return [(c === 0 || c === 3 ? 1 : -1) * (W / 2 - q) + Math.cos(a) * q, (c < 2 ? 1 : -1) * (H / 2 - q) + Math.sin(a) * q]; });
  k.extrude(box(w, h, r), d, [0, y, 0], { surface: 'plastic', colour: 0, round: 0.007 });
  const e = 0.014, R = Math.max(0.004, r - e); k.extrude(box(w - e * 2, h - e * 2, R), 0.004, [0, y, z], { surface: 'metal', colour: 2 });
  // Cloth on the left, dial and knobs on the right, on one cream front.
  k.extrude(box(w - e * 2 - 0.006, h - e * 2 - 0.006, Math.max(0.003, R - 0.003)), 0.004, [0, y, z + 0.0012], { surface: 'plastic', colour: 0, shade: 0.35 });
  const cw = (w - e * 2) * 0.54, ch = h - e * 2 - 0.026, cx = -w / 2 + e + 0.013 + cw / 2, cr = Math.max(0.003, Math.min(R - 0.01, ch * 0.45));
  k.extrude(box(cw + 0.005, ch + 0.005, cr + 0.002), 0.003, [cx, y, z + 0.0028], { surface: 'metal', colour: 2 }).extrude(box(cw, ch, cr), 0.004, [cx, y, z + 0.0036], { surface: 'fabric', colour: 1 });
  k.geometry(fit(new ShapeGeometry(new Outline(box(cw - 0.001, ch - 0.001, cr).map(([a, b]) => new Vector2(a, b)))), ch), { surface: 'fabric', colour: 1, print: true, matrix: place([cx, y, z + 0.0062]) });
  const dx = w / 2 - e - (w - e * 2 - cw - 0.013) / 2, q = Math.min(h * 0.19, (w - e * 2 - cw) * 0.32), dy = y + h * 0.13;
  k.cylinder(q, q, 0.006, [dx, dy, z + 0.005], { ...brass, rot: OUT, sides: 18 }).cylinder(q * 0.86, q * 0.86, 0.002, [dx, dy, z + 0.0085], { surface: 'glow', colour: 'cream', rot: OUT, round: 0, sides: 20 }).box([q * 0.06, q * 0.8, 0.0015], [dx + q * 0.2, dy + q * 0.24, z + 0.0105], { surface: 'plastic', colour: 'red', rot: [0, 0, -0.7], round: 0 });
  for (let i = 0; i < 9; i++) { const a = -2.1 + (i * 4.2) / 8; k.geometry(new PlaneGeometry(q * 0.06, q * (i % 2 ? 0.14 : 0.22)), { surface: 'paper', colour: 'ink', matrix: place([dx + Math.sin(a) * q * 0.68, dy + Math.cos(a) * q * 0.68, z + 0.0101], [0, 0, -a]) }); }
  for (const s of [-1, 1]) k.cylinder(q * 0.34, q * 0.38, 0.014, [dx + s * q * 0.52, y - h * 0.21, z + 0.009], { surface: 'plastic', colour: 2, rot: OUT, sides: 12, round: 0.003 }).box([q * 0.07, q * 0.3, 0.001], [dx + s * q * 0.52, y - h * 0.21 + q * 0.12, z + 0.0165], { surface: 'plastic', colour: 'white', round: 0 });
  for (const s of [-1, 1]) k.box([0.03, 0.013, d - 0.02], [s * (w / 2 - Math.max(0.03, r * 0.9)), 0.0065, 0], { surface: 'rubber', colour: 'ink', round: 0.003 });
  const hx = w / 2 - Math.max(0.03, r * 0.95), top = y0 + h; k.tube([[-hx, top - 0.004, 0], [-hx + 0.008, top + 0.026, 0], [hx - 0.008, top + 0.026, 0], [hx, top - 0.004, 0]], 0.0055, { surface: 'plastic', colour: 2, sides: 6 }); for (const s of [-1, 1]) k.sphere(0.0085, [s * hx, top - 0.001, 0], brass);
  const ax = hx * 0.75, az = -d / 2 + 0.014, chrome = { surface: 'chrome', colour: 'chalk' } as const; k.cylinder(0.006, 0.007, 0.014, [ax, top + 0.001, az], chrome);
  const tip: V = up ? [ax - up * 0.35, top + up - 0.004, az] : [-ax, top + 0.01, az], mid: V = [lerp(ax, tip[0], 0.55), lerp(top + 0.008, tip[1], 0.55), az]; k.tube([[ax, top + 0.008, az], mid], 0.0027, { ...chrome, sides: 5 }).tube([mid, tip], 0.0017, { ...chrome, sides: 5 }).sphere(0.005, tip, chrome);
});

const heap = (s: Shape) => { const n = 2 + Math.round(val(s, 'count') * 3), w = 0.34 + 0.14 * val(s, 'size'), t = 0.075 + 0.055 * val(s, 'plump'); return { n, w, t, box: { w: w * 1.05 + t * 0.42, d: w + t * 0.42, h: t * (1.4 + (n - 1) * 1.08) } }; };
piece({
  id: 'cushion-stack', name: 'Spare cushions', category: 'clutter', mount: 'surface', price: 18,
  parts: ['Print cushions', 'Pattern and piping', 'Plain cushions'], look: look('cream', 'tide', 'marigold', 'ferns'), printable: true, printSlot: 1, ...sized((s) => heap(s).box),
  sliders: [{ id: 'count', name: 'Cushions', def: 0.4, low: 'Two', high: 'Five' }, { id: 'plump', name: 'Plump', def: 0.5, low: 'Flat', high: 'Fresh' }, { id: 'size', name: 'Size', def: 0.4 }], tags: ['soft'],
}, (k) => {
  const { n, w, t } = heap(k.look.shape), turns = [0.05, -0.16, 0.12, -0.05, 0.2];
  for (let i = 0; i < n; i++) {
    // Print on top whatever the number, plain ones between.
    const plain = (n - 1 - i) % 2 === 1, q = w * (1 - (i % 3) * 0.03), y = t * (0.7 + i * 1.08), m = place([(i % 2 ? 1 : -1) * 0.004, y, 0], [0, turns[i], 0]), f = { surface: 'fabric', matrix: m } as const, X = q / 2, Z = X * 0.95, r = t * 0.44;
    k.cushion([q, t, q * 0.95], [0, 0, 0], 0.95, { ...f, colour: plain ? 2 : 0, print: !plain, round: t * 0.44 });
    // Piping follows the swell of the sides, a quarter at a time.
    const bulge = (u: number, of: number) => t * 0.21 * (1 - (u / of) ** 2) + 0.002, ring: Vector3[] = [];
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) {
      const front: P[] = [0, X * 0.5, X - r].map((u) => [u, Z + bulge(u, X)]), side: P[] = [Z - r, Z * 0.5, 0].map((v) => [X + bulge(v, Z), v]), run: P[] = [...front, [X - r * 0.27, Z - r * 0.27], ...side];
      for (const [u, v] of (sx === sz ? run : run.reverse()).slice(0, -1)) ring.push(new Vector3(u * sx, 0, v * sz));
    }
    k.geometry(new TubeGeometry(new CatmullRomCurve3(ring, true, 'centripetal'), 36, 0.0055, 4, true), { ...f, colour: 1 });
  }
});

const race = (s: Shape) => { const w = 0.3 + 0.14 * val(s, 'size'); return { w: w + 0.1, d: w, h: 0.055, b: w }; };
piece({
  id: 'board-game', name: 'Harbour Race', category: 'clutter', mount: 'surface', price: 15,
  parts: ['Board', 'Track', 'Home team'], look: look('lagoon', 'cream', 'red'), ...sized((s) => { const { w, d, h } = race(s); return { w, d, h }; }),
  sliders: [{ id: 'size', name: 'Size', def: 0.45, low: 'Travel', high: 'Family' }, { id: 'boats', name: 'Boats', def: 0.5, low: 'Two players', high: 'Six' }, { id: 'cards', name: 'Cards', def: 0.4, low: 'Stacked', high: 'Mid-argument' }],
  uses: [{ id: 'play', label: 'Play until someone sulks', anim: 'think', spot: { x: 0, z: 0.62, y: 0.48 }, face: Math.PI, gives: { company: 14, purpose: 5 }, minutes: 60 }], tags: ['games'],
}, (k) => {
  const { b } = race(k.look.shape), x0 = -0.05, t = 0.009, n = 7, q = (b - 0.02) / n, paper = (w: number, h: number, x: number, z: number, y: number, colour: Colour, shade = 0, turn = 0) => k.geometry(new PlaneGeometry(w, h), { surface: 'paper', colour, shade, matrix: place([x, y, z], [-Math.PI / 2, turn, 0]) });
  for (const s of [-1, 1]) k.box([b / 2 - 0.0006, t, b], [x0 + s * b / 4, t / 2, 0], { surface: 'paper', colour: 0, shade: -0.25, round: 0.002 }); paper(b - 0.012, b - 0.012, x0, 0, t + 0.0006, 0);
  // Squares round the edge. Every fifth is a red buoy, and one corner is home.
  const cells: P[] = []; for (let i = 0; i < n - 1; i++) cells.push([i, 0]); for (let i = 0; i < n - 1; i++) cells.push([n - 1, i]); for (let i = n - 1; i > 0; i--) cells.push([i, n - 1]); for (let i = n - 1; i > 0; i--) cells.push([0, i]);
  const spot = ([i, j]: P): P => [x0 + (i - (n - 1) / 2) * q, (j - (n - 1) / 2) * q];
  cells.forEach((c, i) => { const [x, z] = spot(c); paper(q * 0.92, q * 0.92, x, z, t + 0.0014, 1, i % 2 ? -0.13 : 0); if (i % 5 === 3) k.cylinder(q * 0.24, q * 0.24, 0.0008, [x, t + 0.002, z], { surface: 'paper', colour: 2, round: 0, sides: 12 }); });
  const flat = (pts: P[], x: number, z: number, y: number, colour: Colour, turn = 0) => k.extrude(pts, 0.0008, [0, 0, 0], { surface: 'paper', colour, matrix: place([x, y, z], [-Math.PI / 2, turn, 0]) }), u = q * n;
  flat(oval(u * 0.17, u * 0.12, 14).map(([a, c], i): P => [a * (1 + 0.14 * Math.sin(i * 2.1)), c * (1 + 0.18 * Math.cos(i * 1.7))]), x0 - u * 0.1, -u * 0.08, t + 0.0016, 'sand'); flat(oval(u * 0.09, u * 0.06, 10), x0 - u * 0.12, -u * 0.09, t + 0.0026, 'fern'); flat(oval(u * 0.075, u * 0.055, 10), x0 + u * 0.16, u * 0.15, t + 0.0016, 'sand');
  for (let i = 0; i < 6; i++) paper(u * 0.05, u * 0.007, x0 + u * [-0.2, 0.05, 0.22, -0.1, 0.12, -0.24][i], u * [0.13, 0.05, -0.05, 0.22, -0.2, 0.24][i], t + 0.0016, 0, 0.5);
  flat(Array.from({ length: 8 }, (_, i): P => { const a = (i / 8) * TAU, r = u * (i % 2 ? 0.018 : 0.07); return [Math.sin(a) * r, Math.cos(a) * r]; }), x0 + u * 0.19, -u * 0.18, t + 0.0017, 1);
  const boats = 2 + Math.round(k.s('boats') * 4);
  for (let i = 0; i < boats; i++) {
    const [x, z] = spot(cells[[2, 21, 9, 15, 5, 12][i]]), s = q * 0.62, c = ([2, 'sun', 'navy', 'white', 'plum', 'bottle'] as const)[i], m = place([x, t + 0.0018, z], [0, i * 0.9 + 0.4, 0]), o = { surface: 'plastic', colour: c, matrix: m } as const;
    k.extrude([[-0.5, 0.3], [-0.38, 0], [0.34, 0], [0.62, 0.32]].map(([a, e]) => [a * s, e * s] as P), s * 0.36, [0, 0, 0], { ...o, round: s * 0.05 }).cylinder(s * 0.035, s * 0.035, s * 1.1, [0, s * 0.8, 0], { ...o, sides: 5 }).extrude([[0.05, 0.42], [0.46, 0.42], [0.05, 1.3]].map(([a, e]) => [a * s, e * s] as P), s * 0.07, [0, 0, 0], { ...o, shade: 0.2 }).extrude([[-0.05, 0.42], [-0.38, 0.42], [-0.05, 1.12]].map(([a, e]) => [a * s, e * s] as P), s * 0.07, [0, 0, 0], { ...o, shade: 0.2 });
  }
  // Dice, and cards beside the board.
  const pips = [[0, 0], [-0.26, -0.26], [0.26, 0.26], [-0.26, 0.26], [0.26, -0.26]];
  for (const [i, [x, z, a]] of [[0.03, 0.03, 0.4], [0.075, 0.0, 1.1]].entries()) { const e = 0.016, m = place([x0 + x, t + e / 2 + 0.001, z], [0, a, 0]), dot = { surface: 'paper', colour: 'soot', round: 0, matrix: m } as const; k.box([e, e, e], [0, 0, 0], { surface: 'plastic', colour: 'white', round: 0.003, matrix: m }); for (const [u1, v] of i ? pips.slice(0, 3) : pips) k.box([0.0028, 0.0006, 0.0028], [u1 * e, e / 2, v * e], dot); for (const [u1, v] of pips.slice(1, 3)) k.box([0.0028, 0.0028, 0.0006], [u1 * e, v * e, e / 2], dot).box([0.0006, 0.0028, 0.0028], [e / 2, v * e, u1 * e], dot); }
  const cx = x0 + b / 2 + 0.058, mess = k.s('cards'); k.box([0.062, 0.014, 0.09], [cx, 0.007, -b * 0.24], { surface: 'paper', colour: 'white', round: 0 }).box([0.062, 0.001, 0.09], [cx, 0.0146, -b * 0.24], { surface: 'paper', colour: 2, round: 0 }).box([0.044, 0.0008, 0.07], [cx, 0.0156, -b * 0.24], { surface: 'paper', colour: 2, shade: 0.4, round: 0 });
  const dealt = 2 + Math.round(mess * 4); for (let i = 0; i < dealt; i++) { const m = place([cx + (i % 2 ? 0.006 : -0.004) * mess, 0.001 + i * 0.0012, b * (0.14 + i * 0.045 * mess)], [0, (i % 2 ? 1 : -1) * (0.05 + mess * 0.35), 0]); k.box([0.058, 0.001, 0.084], [0, 0, 0], { surface: 'paper', colour: 'white', round: 0, matrix: m }).box([0.034, 0.0006, 0.034], [0, 0.0008, -0.008], { surface: 'paper', colour: ([0, 2, 'sun'] as const)[i % 3], round: 0, matrix: m }); }
});

const bureau = (s: Shape) => ({ w: 0.42 + 0.2 * val(s, 'width'), d: 0.31, h: 0.17 });
piece({
  id: 'writing-set', name: 'Writing set', category: 'clutter', mount: 'surface', price: 20,
  parts: ['Blotter', 'Ink and pattern', 'Envelopes'], look: look('bottle', 'navy', 'blush', 'boats'), printable: true, printOn: 'cream', printSlot: 1, ...sized(bureau),
  sliders: [{ id: 'width', name: 'Width', def: 0.4 }, { id: 'letters', name: 'Letters', def: 0.5, low: 'All answered', high: 'Months behind' }, { id: 'quill', name: 'Quill', def: 0.6, low: 'Steel pen', high: 'Grand' }],
  uses: [{ id: 'write', label: 'Write to an old friend', anim: 'read', spot: { x: 0, z: 0.62, y: 0.48 }, face: Math.PI, gives: { company: 9, purpose: 7 }, minutes: 45 }], tags: ['desk'],
}, (k) => {
  const { w, d } = bureau(k.look.shape), bw = w - 0.11, bx = -0.055, y = 0.008, brass = { surface: 'metal', colour: '#c9a24c' } as const;
  k.box([bw, y, d], [bx, y / 2, 0], { surface: 'rubber', colour: 0, round: 0.003 }).box([bw - 0.05, 0.0012, d - 0.03], [bx, y + 0.0004, 0], { surface: 'paper', colour: 'sage', shade: 0.25, round: 0 });
  for (const s of [-1, 1]) k.box([0.034, 0.004, d], [bx + s * (bw / 2 - 0.017), y + 0.001, 0], { surface: 'rubber', colour: 0, shade: 0.08, round: 0.0015 }).box([0.002, 0.001, d - 0.02], [bx + s * (bw / 2 - 0.029), y + 0.0034, 0], { ...brass, round: 0 });
  // The letter: a printed heading, then a good start.
  const pw = 0.15, ph = 0.21, m = place([bx - bw * 0.06, y + 0.0022, 0.004], [0, 0.13, 0]).multiply(place([0, 0, 0], [-Math.PI / 2, 0, 0])), on = (W: number, H: number, x: number, Y: number, lift: number, colour: Colour, print = false) => k.geometry(print ? fit(new PlaneGeometry(W, H), H * 1.05) : new PlaneGeometry(W, H), { surface: 'paper', colour, print, matrix: m.clone().multiply(place([x, Y, lift])) });
  for (const [x, a] of [[0.006, -0.05], [0, 0]]) k.box([pw, ph, 0.001], [x, a * 0.1, a ? -0.001 : 0], { surface: 'paper', colour: 'white', round: 0, matrix: m, rot: [0, 0, a] });
  on(pw - 0.012, 0.05, 0, ph / 2 - 0.031, 0.0012, 'cream', true); on(pw - 0.012, 0.0016, 0, ph / 2 - 0.058, 0.0013, 1);
  for (let i = 0; i < 6; i++) on(pw * [0.38, 0.8, 0.76, 0.82, 0.7, 0.34][i], 0.0028, -pw * [0.21, 0, 0.02, -0.01, 0.05, 0.23][i], ph / 2 - 0.072 - i * 0.0165, 0.0013, 1);
  // Envelopes waiting on the right, flap up, sealed in wax.
  const n = 1 + Math.round(k.s('letters') * 6), ex = w / 2 - 0.066, rand = rng(8); let top = 0;
  for (let i = 0; i < n; i++) {
    const last = i === n - 1, em = place([ex + 0.009 + (rand() - 0.5) * 0.008, top + 0.002, 0.062 + (rand() - 0.5) * 0.02], [0, (rand() - 0.5) * 0.14 + Math.PI / 2, 0]), c = ([2, 'white', 'sky'] as const)[(n - 1 - i) % 3]; k.box([0.15, 0.0038, 0.1], [0, 0, 0], { surface: 'paper', colour: c, matrix: em, round: 0 }); top += 0.0043;
    if (!last) continue;
    const flap = em.clone().multiply(place([0, 0.0022, 0], [-Math.PI / 2, 0, 0])); k.extrude([[-0.075, 0.05], [0.075, 0.05], [0.004, -0.008], [-0.004, -0.008]], 0.001, [0, 0, 0], { surface: 'paper', colour: c, shade: -0.12, matrix: flap }).extrude([[-0.07, 0.05], [0.07, 0.05], [0.004, -0.004], [-0.004, -0.004]], 0.001, [0, 0, 0.0008], { surface: 'paper', colour: c, shade: 0.12, matrix: flap }).cylinder(0.0105, 0.0115, 0.003, [0, -0.004, 0.0025], { surface: 'ceramic', colour: 'red', rot: OUT, sides: 12, matrix: flap, round: 0 }).cylinder(0.006, 0.006, 0.001, [0, -0.004, 0.0045], { surface: 'ceramic', colour: 'red', shade: -0.25, rot: OUT, sides: 10, matrix: flap, round: 0 });
  }
  // Ink pot with a pen standing in it.
  const ix = w / 2 - 0.05, iz = -d / 2 + 0.05, glass = { surface: 'ceramic', colour: 1 } as const; k.box([0.09, 0.008, 0.09], [ix, 0.004, iz], { surface: 'wood', colour: 'walnut', round: 0.003 });
  k.lathe([[0.024, 0], [0.034, 0.004], [0.036, 0.018], [0.03, 0.034], [0.015, 0.04], [0.014, 0.047]], [ix, 0.008, iz], { ...glass, sides: 16 }).lathe([[0.0165, 0], [0.018, 0.002], [0.018, 0.008], [0.013, 0.01], [0.011, 0.004]], [ix, 0.053, iz], { ...brass, sides: 14 });
  const Q = k.s('quill'), pm = place([ix, 0.03, iz], [-0.16, 0, 0.3], 'XYZ'), L = 0.135;
  k.cylinder(0.002, 0.0028, L, [0, L / 2, 0], { surface: 'plastic', colour: Q < 0.15 ? 1 : 'cream', matrix: pm, sides: 6 });
  if (Q < 0.15) { k.cylinder(0.0035, 0.004, 0.05, [0, L * 0.8, 0], { surface: 'wood', colour: 'walnut', matrix: pm, sides: 8 }); return; }
  const fw = lerp(0.008, 0.022, Q), half = 7; for (const s of [-1, 1]) web(k, [0, 1].map((e) => Array.from({ length: half + 1 }, (_, i): V => { const t = i / half, out = e * fw * Math.sin(Math.PI * (0.08 + 0.9 * t) ** 0.85) * (i % 2 ? 1 : 0.9) + 0.001; return [s * out, L * (0.36 + 0.68 * t) + e * 0.006, 0.004 * e + 0.006 * t * t]; })), null, true, { surface: 'paper', colour: 'white', shade: s > 0 ? 0 : -0.08, matrix: pm });
});
