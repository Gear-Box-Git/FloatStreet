import { CatmullRomCurve3, CircleGeometry, PlaneGeometry, Shape as Outline, ShapeGeometry, TorusGeometry, Vector2, Vector3, BufferGeometry, BufferAttribute } from 'three';
import type { Kit, PartOptions } from '@/art/contracts';
import { place } from '@/art/parts';
import { piece, sized, val } from '@/art/piece';
import { drape } from '@/art/shapes';
import { rng } from '@/core/util';
import { look } from '@/data/palette';

type Colour = PartOptions['colour'];
type P = [number, number];
type Shape = Record<string, number>;
const TAU = Math.PI * 2, OUT: [number, number, number] = [Math.PI / 2, 0, 0];

/** Four mitred lengths of moulding round a w by h opening-and-all, back at z = 0. */
function frame(k: Kit, x: number, y: number, w: number, h: number, f: number, d: number, colour: Colour, shade = 0): void {
  const o = { surface: 'wood', colour, shade, round: Math.min(0.005, f / 5) } as const, W = w / 2, H = h / 2;
  for (const s of [-1, 1]) {
    k.extrude([[-W, s * H], [W, s * H], [W - f, s * (H - f)], [f - W, s * (H - f)]], d, [x, y, d / 2], o);
    k.extrude([[s * W, -H], [s * W, H], [s * (W - f), H - f], [s * (W - f), f - H]], d, [x, y, d / 2], o);
  }
}
const sheet = (k: Kit, x: number, y: number, z: number, w: number, h: number, colour: Colour, shade = 0): Kit =>
  k.geometry(new PlaneGeometry(w, h), { surface: 'paper', colour, shade, matrix: place([x, y, z]) });
/** Scale a flat shape's print so one whole drawing covers `side` metres, centred on 0, `cy`. */
export function fit<G extends BufferGeometry>(g: G, side: number, cy = 0): G {
  const uv = g.attributes.uv, p = g.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / side + 0.5, (p.getY(i) - cy) / side + 0.5);
  g.userData.fit = true;
  return g;
}
/** Paper carrying the player's print, with `copies` of the drawing across the short side, so nobody's gull loses its head. */
function printed(k: Kit, x: number, y: number, z: number, w: number, h: number, colour: Colour, copies = 1, turn = 0): void {
  const q = Math.min(w, h), m = place([x, y, z], [0, 0, turn]), g = new PlaneGeometry(w, h, copies, copies), o = { surface: 'paper', matrix: place([x, y, z + 0.0015], [0, 0, turn]), colour: 2 } as const;
  k.geometry(fit(g, q / copies), { surface: 'paper', colour, print: true, matrix: m });
  if (k.look.print) return;
  // Nothing chosen yet: a sun over three lines of sea, better than bare paper.
  k.geometry(new CircleGeometry(q * 0.17, 28).translate(0, h * 0.13, 0), o);
  for (let i = 0; i < 3; i++) k.geometry(new PlaneGeometry(q * (0.7 - i * 0.16), q * 0.022).translate(0, h * 0.13 - q * (0.27 + i * 0.07), 0), o);
}
const cut = (k: Kit, pts: P[], x: number, y: number, z: number, colour: Colour, shade = 0, turn = 0): Kit => k.extrude(pts, 0.002, [x, y, z], { surface: 'paper', colour, shade, rot: [0, 0, turn] });
export const disc = (k: Kit, x: number, y: number, z: number, r: number, colour: Colour, shade = 0, sides = 20): Kit => k.geometry(new CircleGeometry(r, sides), { surface: 'paper', colour, shade, matrix: place([x, y, z]) });

/** Smooth sheet from rows of points. Seen from both sides when `both`. */
export function web(k: Kit, rows: [number, number, number][][], uv: ((i: number, j: number) => P) | null, both: boolean, o: PartOptions): void {
  const n = rows[0].length, pos = rows.flat(2), index: number[] = [], back: number[] = [], g = new BufferGeometry();
  for (let i = 1; i < rows.length; i++) for (let j = 1; j < n; j++) { const a = (i - 1) * n + j - 1, b = a + n; index.push(a, b, b + 1, a, b + 1, a + 1); back.push(a, b + 1, b, a, a + 1, b + 1); }
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  if (uv) g.setAttribute('uv', new BufferAttribute(new Float32Array(rows.flatMap((r, i) => r.flatMap((_, j) => uv(i, j)))), 2));
  const make = (ix: number[]) => { const c = g.clone(); c.setIndex(ix); c.computeVertexNormals(); return c; };
  k.geometry(make(index), o); if (both) k.geometry(make(back), o);
}

/** Laid rope: three strands twisting along a line. */
function rope(k: Kit, pts: [number, number, number][], r: number, colour: Colour, closed = false): void {
  const curve = new CatmullRomCurve3(pts.map((p) => new Vector3(...p)), closed, 'centripetal'), n = Math.max(6, Math.min(90, Math.round(curve.getLength() / (r * 1.9)))), f = curve.computeFrenetFrames(n, closed), pos: number[] = [], index: number[] = [];
  const turns = Math.round(n / 3.4) || 1;
  for (let i = 0; i <= n; i++) {
    const c = curve.getPointAt(i / n);
    for (let j = 0; j < 6; j++) {
      const a = (j / 6) * TAU + (i / n) * turns * (TAU / 3), q = r * (j % 2 ? 0.74 : 1.06), u = Math.cos(a) * q, v = Math.sin(a) * q;
      pos.push(c.x + f.normals[i].x * u + f.binormals[i].x * v, c.y + f.normals[i].y * u + f.binormals[i].y * v, c.z + f.normals[i].z * u + f.binormals[i].z * v);
      if (i) { const p = (i - 1) * 6 + j, t = (i - 1) * 6 + ((j + 1) % 6); index.push(p, t, t + 6, p, t + 6, p + 6); }
    }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(index); g.computeVertexNormals();
  k.geometry(g, { surface: 'fabric', colour });
}

/** Little pictures that fill a w by h paper centred on x, y. */
const scenes: ((k: Kit, x: number, y: number, z: number, w: number, h: number) => void)[] = [
  (k, x, y, z, w, h) => { // a boat going home
    const q = Math.min(w, h);
    sheet(k, x, y, z, w, h, 'sky', 0.35); sheet(k, x, y - h * 0.31, z + 0.001, w, h * 0.38, 'lagoon'); disc(k, x + w * 0.24, y + h * 0.27, z + 0.001, q * 0.09, 'sun');
    cut(k, [[-0.26, 0.08], [0.26, 0.08], [0.17, -0.06], [-0.18, -0.06]].map(([a, b]) => [a * q, b * q] as P), x, y - h * 0.16, z + 0.003, 2);
    cut(k, [[0.015, 0], [0.2, 0], [0.015, 0.36]].map(([a, b]) => [a * q, b * q] as P), x, y - h * 0.16 + q * 0.1, z + 0.003, 'white'); cut(k, [[-0.015, 0], [-0.15, 0], [-0.015, 0.29]].map(([a, b]) => [a * q, b * q] as P), x, y - h * 0.16 + q * 0.1, z + 0.003, 'cream', -0.08);
  },
  (k, x, y, z, w, h) => { // a sprig
    sheet(k, x, y, z, w, h, 'white'); k.extrude([[-0.004, 0], [0.004, 0], [0.0015, h * 0.72], [-0.0015, h * 0.72]], 0.002, [x, y - h * 0.38, z + 0.001], { surface: 'paper', colour: 'bottle' });
    const l = Math.min(w * 0.42, h * 0.26), oval = Array.from({ length: 10 }, (_, i): P => { const a = (i / 10) * TAU; return [l / 2 + Math.cos(a) * l / 2, Math.sin(a) * l * 0.2]; });
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) cut(k, oval, x, y - h * 0.24 + i * h * 0.145, z + 0.002, i % 2 ? 'fern' : 'bottle', 0, s > 0 ? 0.6 : Math.PI - 0.6);
  },
  (k, x, y, z, w, h) => { // the light at the harbour mouth
    const q = Math.min(w, h); sheet(k, x, y, z, w, h, 'peach', 0.2); disc(k, x - w * 0.02, y + h * 0.2, z + 0.001, q * 0.2, 'lemon'); sheet(k, x, y - h * 0.4, z + 0.0015, w, h * 0.2, 'navy');
    const b = q * 0.1, H = h * 0.52, at = (t: number) => b * (1 - 0.35 * t);
    for (let i = 0; i < 4; i++) cut(k, [[-at(i / 4), (i / 4) * H], [at(i / 4), (i / 4) * H], [at((i + 1) / 4), ((i + 1) / 4) * H], [-at((i + 1) / 4), ((i + 1) / 4) * H]], x, y - h * 0.32, z + 0.003, i % 2 ? 'white' : 2);
    cut(k, [[-b * 0.8, 0], [b * 0.8, 0], [b * 0.8, b * 0.25], [b * 0.5, b * 0.3], [b * 0.5, b], [0, b * 1.7], [-b * 0.5, b], [-b * 0.5, b * 0.3], [-b * 0.8, b * 0.25]], x, y - h * 0.32 + H, z + 0.003, 'ink');
  },
  (k, x, y, z, w, h) => { // pebbles in a pile
    sheet(k, x, y, z, w, h, 'cream'); const q = Math.min(w * 0.8, h * 0.72); let Y = y - h * 0.34;
    for (const [i, [rx, ry]] of [[0.5, 0.17], [0.4, 0.15], [0.29, 0.13], [0.17, 0.09]].entries()) { cut(k, Array.from({ length: 16 }, (_, j): P => { const a = (j / 16) * TAU; return [Math.cos(a) * rx * q, Math.sin(a) * ry * q]; }), x + (i % 2 ? 0.03 : -0.02) * q, Y + ry * q, z + 0.002, ([2, 'tide', 'sun', 'ink'] as const)[i]); Y += ry * q * 2 - 0.002; }
  },
];

const single = (s: Shape) => { const a = 0.38 + 0.6 * val(s, 'size'), t = val(s, 'shape'); return { w: a * Math.min(1, 0.68 + 0.64 * t), d: 0.034, h: a * Math.min(1, 0.68 + 0.64 * (1 - t)) }; };
piece({
  id: 'picture-print', name: 'Your picture, framed', category: 'walls', mount: 'wall', price: 24,
  parts: ['Frame', 'Paper', 'Ink'], look: look('oak', 'cream', 'coral', 'boats'), printable: true, printOn: 1, printSlot: 2, ...sized(single),
  sliders: [{ id: 'size', name: 'Size', def: 0.4 }, { id: 'shape', name: 'Shape', def: 0.4, low: 'Tall', high: 'Wide' }, { id: 'copies', name: 'Drawing', def: 0, low: 'One, big', high: 'Many, small' }],
  uses: [{ id: 'look', label: 'Admire the artist', anim: 'think', spot: { x: 0, z: 0.8 }, face: Math.PI, gives: { purpose: 6 }, minutes: 10 }], tags: ['art'],
}, (k) => {
  const { w, d, h } = single(k.look.shape), f = 0.024 + 0.012 * k.s('size'), m = Math.min(w, h) * 0.13, iw = w - f * 2, ih = h - f * 2, pw = iw - m * 2, ph = ih - m * 2, y = h / 2;
  frame(k, 0, y, w, h, f, d, 0);
  k.box([w - f, h - f, 0.008], [0, y, 0.006], { surface: 'wood', colour: 0, shade: -0.3, round: 0 });
  printed(k, 0, y, 0.0125, pw, ph, 1, 1 + Math.round(k.s('copies') * 4));
  // The mount stands proud of the paper, with a fine line of ink colour round its window.
  for (const s of [-1, 1]) {
    k.box([iw, m, 0.006], [0, y + s * (ph + m) / 2, 0.016], { surface: 'paper', colour: 'white', round: 0 }).box([m, ph, 0.006], [s * (pw + m) / 2, y, 0.016], { surface: 'paper', colour: 'white', round: 0 });
    k.box([pw + 0.012, 0.005, 0.003], [0, y + s * (ph / 2 + 0.0035), 0.019], { surface: 'paper', colour: 2, round: 0 }).box([0.005, ph + 0.012, 0.003], [s * (pw / 2 + 0.0035), y, 0.019], { surface: 'paper', colour: 2, round: 0 });
  }
});

// Left, bottom, right and top of each frame, in widths of the whole cluster. The first carries the print.
const HANGS: [number, number, number, number][][] = [
  [[0, 0, 0.5, 0.66], [0.55, 0.32, 1, 0.66], [0.55, 0.02, 0.84, 0.27]],
  [[0, 0.12, 0.42, 0.66], [0.47, 0.34, 0.75, 0.66], [0.47, 0, 1, 0.29], [0.8, 0.34, 1, 0.58]],
  [[0.3, 0, 0.7, 0.55], [0, 0.31, 0.25, 0.62], [0.05, 0, 0.25, 0.26], [0.75, 0.36, 1, 0.66], [0.75, 0.07, 0.95, 0.31]],
];
const cluster = (s: Shape) => { const w = 0.85 + 0.75 * val(s, 'size'); return { w, d: 0.03, h: w * 0.66 }; };
piece({
  id: 'picture-gallery', name: 'Wall of small pictures', category: 'walls', mount: 'wall', price: 46,
  parts: ['Frames', 'Mounts', 'Ink and paint'], look: look('walnut', 'white', 'coral', 'gulls'), printable: true, printOn: 'cream', printSlot: 2, ...sized(cluster),
  sliders: [{ id: 'size', name: 'Spread', def: 0.35 }, { id: 'count', name: 'Pictures', def: 1, low: 'Three', high: 'Five' }, { id: 'frames', name: 'Frames', def: 0.35, low: 'Fine', high: 'Chunky' }],
  uses: [{ id: 'look', label: 'Straighten them all', anim: 'work-hands', spot: { x: 0, z: 0.7 }, face: Math.PI, gives: { purpose: 7 }, minutes: 10 }], tags: ['art'],
}, (k) => {
  const { w, d } = cluster(k.look.shape), f = 0.012 + 0.02 * k.s('frames'), set = HANGS[Math.round(k.s('count') * 2)];
  set.forEach(([l, b, r, t], i) => {
    const x = ((l + r) / 2 - 0.5) * w, y = ((b + t) / 2) * w, W = (r - l) * w, H = (t - b) * w, m = Math.min(W, H) * 0.11, iw = W - f * 2, ih = H - f * 2;
    frame(k, x, y, W, H, f, d, 0, i % 2 ? 0.07 : 0);
    k.box([W - f, H - f, 0.012], [x, y, 0.007], { surface: 'paper', colour: 1, round: 0 });
    if (i) scenes[i - 1](k, x, y, 0.0145, iw - m * 2, ih - m * 2); else printed(k, x, y, 0.0145, iw - m * 2, ih - m * 2, 'cream');
  });
});

const dial = (s: Shape) => { const R = 0.13 + 0.17 * val(s, 'size'), p = val(s, 'pendulum'), drop = p < 0.12 ? 0 : R * (0.5 + 1.3 * p); return { R, drop, box: { w: R * 2, d: 0.06, h: R * 2 + drop } }; };
piece({
  id: 'wall-clock', name: 'Wall clock', category: 'walls', mount: 'wall', price: 26,
  parts: ['Case', 'Face', 'Hands'], look: look('oak', 'white', 'ink'), ...sized((s) => dial(s).box),
  sliders: [{ id: 'size', name: 'Size', def: 0.35 }, { id: 'rim', name: 'Rim', def: 0.4, low: 'Slim', high: 'Stout' }, { id: 'pendulum', name: 'Pendulum', def: 0, low: 'None', high: 'Long' }], tags: ['clock'],
}, (k) => {
  const { R, drop } = dial(k.look.shape), rim = R * (0.08 + 0.16 * k.s('rim')), y = drop + R, face = R - rim, wood = { surface: 'wood', colour: 0 } as const, H = { surface: 'metal', colour: 2 } as const;
  k.lathe([[0, 0], [R - 0.004, 0], [R, 0.006], [R, 0.03], [R - rim * 0.25, 0.052], [R - rim * 0.65, 0.054], [face, 0.036], [face - 0.002, 0.03]], [0, y, 0], { ...wood, rot: OUT, sides: 40 });
  disc(k, 0, y, 0.034, face + 0.002, 1, 0, 40);
  for (let i = 0; i < 60; i += face > 0.15 ? 1 : 5) {
    const a = (i / 60) * TAU, big = i % 5 === 0, l = face * (i % 15 === 0 ? 0.17 : big ? 0.12 : 0.035), t = face * (i % 15 === 0 ? 0.05 : big ? 0.032 : 0.012), r = face * 0.93 - l / 2;
    k.geometry(new PlaneGeometry(t, l), { surface: 'paper', colour: 2, matrix: place([Math.sin(a) * r, y + Math.cos(a) * r, 0.036], [0, 0, -a]) });
  }
  const hand = (l: number, t: number, a: number, z: number) => k.extrude([[-t * 0.5, -l * 0.18], [t * 0.5, -l * 0.18], [t, l * 0.55], [0, l], [-t, l * 0.55]], 0.003, [0, y, z], { ...H, rot: [0, 0, -a] });
  hand(face * 0.52, face * 0.045, (10 / 12 + 9 / 720) * TAU, 0.04); hand(face * 0.8, face * 0.032, (9 / 60) * TAU, 0.044);
  k.box([face * 0.014, face * 0.95, 0.002], [Math.sin(2.35) * face * 0.3, y + Math.cos(2.35) * face * 0.3, 0.047], { surface: 'metal', colour: 'orange', round: 0, rot: [0, 0, -2.35] });
  k.cylinder(face * 0.055, face * 0.055, 0.01, [0, y, 0.046], { ...H, rot: OUT, sides: 14 });
  if (!drop) return;
  // The trunk below: a glazed box with a pointed foot and a brass bob caught mid-swing.
  const w = R * 1.02, foot = Math.min(drop * 0.3, w * 0.25), top = y - R * 0.8, f = w * 0.13, d = 0.046, mid = (top + foot) / 2, open = top - foot - f;
  k.extrude([[-w / 2, foot], [-w * 0.3, foot * 0.35], [0, 0], [w * 0.3, foot * 0.35], [w / 2, foot]], d, [0, 0, d / 2], { ...wood, round: 0.005 });
  k.box([w - 0.01, top - foot, 0.01], [0, mid, 0.006], { ...wood, shade: -0.45 });
  for (const s of [-1, 1]) k.box([f, top - foot, d], [s * (w - f) / 2, mid, d / 2], { ...wood, round: 0.005 });
  k.box([w - f, f, d - 0.004], [0, foot + f / 2 - 0.001, d / 2], { ...wood, round: 0.004 });
  const bob = Math.min(w * 0.17, open * 0.28), swing = 0.07, by = foot + f + bob * 1.35, bx = (top - by) * Math.tan(swing);
  k.tube([[0, top, 0.022], [bx, by, 0.024]], 0.004, { surface: 'metal', colour: 'sun' });
  k.lathe([[0, 0], [bob * 0.8, 0], [bob, 0.004], [bob * 0.7, 0.011], [0, 0.014]], [bx, by, 0.02], { surface: 'metal', colour: 'sun', rot: OUT, sides: 20 });
});

const port = (s: Shape) => { const R = 0.17 + 0.24 * val(s, 'size'), t = val(s, 'rope') < 0.08 ? 0 : 0.01 + 0.014 * val(s, 'rope'); return { R, t, box: { w: (R + t * 1.7) * 2, d: 0.07, h: (R + t * 1.7) * 2 } }; };
piece({
  id: 'porthole-mirror', name: 'Porthole mirror', category: 'walls', mount: 'wall', price: 40,
  parts: ['Rim', 'Glass tint', 'Bolts and rope'], look: look('#c9a24c', '#b9d0da', 'cream'), ...sized((s) => port(s).box),
  sliders: [{ id: 'size', name: 'Size', def: 0.35 }, { id: 'rim', name: 'Rim', def: 0.5, low: 'Slim', high: 'Ocean-going' }, { id: 'rope', name: 'Rope edge', def: 0, low: 'None', high: 'Thick' }],
  uses: [{ id: 'preen', label: 'Check for spinach', anim: 'pose', spot: { x: 0, z: 0.7 }, face: Math.PI, gives: { company: 4, purpose: 3 }, minutes: 8 }],
}, (k) => {
  const { R, t } = port(k.look.shape), y = R + t * 1.7, rim = R * (0.2 + 0.14 * k.s('rim')), g = R - rim, n = 8, m = { surface: 'metal', colour: 0, rot: OUT } as const, br = Math.min(0.016, rim * 0.2);
  k.lathe([[0, 0], [R, 0], [R, 0.018], [R - 0.008, 0.027], [R - rim * 0.55, 0.029], [R - rim * 0.62, 0.05], [g + rim * 0.12, 0.054], [g, 0.045], [g, 0.02]], [0, y, 0], { ...m, sides: 44 });
  k.geometry(new CircleGeometry(g + 0.003, 40), { surface: 'screen', colour: 1, shade: 0.12, matrix: place([0, y, 0.026]) });
  for (const [x, w] of [[-0.2, 0.22], [0.16, 0.08]]) k.extrude([[-0.28, -0.52], [w - 0.28, -0.52], [0.28 + w, 0.52], [0.28, 0.52]].map(([a, b]) => [a * g + x * g - w * g / 2, b * g] as P), 0.001, [0, y, 0.027], { surface: 'screen', colour: 1, shade: 0.5 });
  for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * TAU, r = R - rim * 0.27; k.lathe([[br, 0], [br, 0.005], [br * 0.6, 0.011], [0, 0.013]], [Math.sin(a) * r, y + Math.cos(a) * r, 0.026], { surface: 'metal', colour: 2, rot: OUT, sides: 8 }); }
  // Hinge on the left, and the wing nut that would hold it shut in a blow on the right.
  const e = R - rim * 0.34; k.cylinder(rim * 0.13, rim * 0.13, R * 0.34, [-e, y, 0.046], { surface: 'metal', colour: 0, shade: -0.12, sides: 12 });
  k.box([rim * 0.75, R * 0.12, 0.016], [-e + rim * 0.25, y, 0.047], { surface: 'metal', colour: 0, round: 0.004 }).box([rim * 0.8, R * 0.13, 0.014], [e - rim * 0.15, y, 0.048], { surface: 'metal', colour: 0, round: 0.004 });
  k.cylinder(rim * 0.11, rim * 0.14, 0.03, [e, y, 0.052], { ...m, sides: 10 }).box([rim * 0.16, R * 0.26, 0.009], [e, y, 0.064], { surface: 'metal', colour: 0, shade: 0.12, round: 0.004 });
  if (t) rope(k, Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * TAU; return [Math.sin(a) * (R + t * 0.6), y + Math.cos(a) * (R + t * 0.6), t + 0.002]; }), t, 2, true);
});

const flags = (s: Shape) => { const w = 1.2 + 2 * val(s, 'length'), fw = 0.13 + 0.12 * val(s, 'flags'), sag = w * (0.03 + 0.13 * val(s, 'sag')); return { w, fw, sag, box: { w, d: 0.04, h: sag + fw * 1.35 + 0.02 } }; };
piece({
  id: 'bunting', name: 'Bunting', category: 'walls', mount: 'wall', price: 14,
  parts: ['Print cloth', 'Ink and plain flags', 'Tape'], look: look('cream', 'coral', 'tide', 'dots'), printable: true, printSlot: 1, ...sized((s) => flags(s).box),
  sliders: [{ id: 'length', name: 'Length', def: 0.4 }, { id: 'flags', name: 'Flags', def: 0.4, low: 'Dainty', high: 'Regatta' }, { id: 'sag', name: 'Droop', def: 0.45, low: 'Taut', high: 'Lazy' }],
  uses: [{ id: 'cheer', label: 'Get in the mood', anim: 'cheer', spot: { x: 0, z: 0.7 }, face: 0, gives: { company: 5, rest: 2 }, minutes: 8 }], tags: ['party'],
}, (k) => {
  const { w, fw, sag, box } = flags(k.look.shape), top = box.h - 0.012, W = w / 2 - 0.015, Y = (x: number) => top - sag * (1 - (x / W) ** 2), n = Math.max(5, Math.floor((w - 0.12) / (fw * 1.12)) | 1), step = (w - 0.12) / n;
  k.tube(Array.from({ length: 9 }, (_, i) => { const x = -W + (i / 8) * W * 2; return [x, Y(x), 0.016]; }), 0.005, { surface: 'fabric', colour: 2 });
  for (const s of [-1, 1]) {
    k.sphere(0.011, [s * W, top, 0.016], { surface: 'metal', colour: 'sun' });
    k.tube([[s * W, top, 0.02], [s * (W - 0.012), top - 0.05, 0.022], [s * (W + 0.004), top - 0.1, 0.018]], 0.004, { surface: 'fabric', colour: 2 });
  }
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * step, a = Math.atan((2 * sag * x) / (W * W)), plain = i % 2, o = { rot: [0, (i % 3 - 1) * 0.09, a] as [number, number, number] };
    k.extrude([[-fw / 2, 0], [fw / 2, 0], [0.004, -fw * 1.3], [-0.004, -fw * 1.3]], 0.004, [x, Y(x) + 0.004, 0.016], { surface: 'fabric', colour: plain ? 1 : 0, ...o });
    if (!plain) k.geometry(fit(new ShapeGeometry(new Outline([[-fw / 2, 0], [fw / 2, 0], [0, -fw * 1.3]].map(([a, b]) => new Vector2(a, b)))), fw * 0.8, -fw * 0.45), { surface: 'fabric', colour: 0, print: true, matrix: place([x, Y(x) + 0.004, 0.0195], o.rot, 'XYZ') });
    k.box([fw + 0.004, 0.018, 0.012], [x, Y(x), 0.016], { surface: 'fabric', colour: 2, round: 0.004, ...o });
  }
});

const woven = (s: Shape) => { const w = 0.45 + 0.65 * val(s, 'width'), L = 0.5 + 0.75 * val(s, 'length'), f = 0.05 + 0.16 * val(s, 'fringe'); return { w, L, f, box: { w: w + 0.12, d: 0.05, h: L + f * 1.5 + 0.03 + 0.1 + w * 0.12 } }; };
piece({
  id: 'wall-hanging', name: 'Woven hanging', category: 'walls', mount: 'wall', price: 38,
  parts: ['Cloth', 'Pattern and fringe', 'Rod'], look: look('cream', 'coral', 'oak', 'zigzag'), printable: true, printSlot: 1, ...sized((s) => woven(s).box),
  sliders: [{ id: 'width', name: 'Width', def: 0.4 }, { id: 'length', name: 'Length', def: 0.4 }, { id: 'fringe', name: 'Fringe', def: 0.5, low: 'Trimmed', high: 'Trailing' }], tags: ['soft', 'art'],
}, (k) => {
  const { w, L, f, box } = woven(k.look.shape), bottom = f * 1.5, rod = bottom + L + 0.02, folds = Math.max(3, Math.round(w / 0.17)), band = Math.min(0.085, L * 0.13);
  const cloth = (y: number, h: number, wide: number, z: number, colour: Colour, print = false) => k.geometry(drape(wide, h, folds, 0.012), { surface: 'fabric', colour, print, matrix: place([0, y, z]) });
  cloth(rod - 0.02, L, w, 0.012, 0, true);
  // Woven borders top and bottom with a row of diamonds between two stripes.
  for (const y of [rod - 0.05, bottom + band + 0.015]) {
    cloth(y, band, w + 0.003, 0.0165, 1);
    const n = Math.round(w / 0.085), q = band * 0.36; for (let i = 0; i < n; i++) k.extrude([[-q * 1.1, 0], [0, -q], [q * 1.1, 0], [0, q]], 0.005, [(i - (n - 1) / 2) * (w / n), y - band / 2, 0.027], { surface: 'fabric', colour: 0, shade: 0.05 });
  }
  k.cylinder(0.013, 0.013, w + 0.09, [0, rod, 0.022], { surface: 'wood', colour: 2, rot: [0, 0, Math.PI / 2], sides: 10 });
  for (const s of [-1, 1]) k.sphere(0.021, [s * (w / 2 + 0.042), rod, 0.022], { surface: 'wood', colour: 2 });
  const loops = Math.round(w / 0.11); for (let i = 0; i < loops; i++) k.cylinder(0.018, 0.018, 0.042, [(i - (loops - 1) / 2) * ((w - 0.045) / (loops - 1)), rod - 0.001, 0.022], { surface: 'fabric', colour: i % 2 ? 1 : 0, rot: [0, 0, Math.PI / 2], sides: 10 });
  k.tube([[-w / 2 - 0.02, rod + 0.01, 0.022], [0, box.h - 0.012, 0.014]], 0.005, { surface: 'fabric', colour: 1 }).tube([[w / 2 + 0.02, rod + 0.01, 0.022], [0, box.h - 0.012, 0.014]], 0.005, { surface: 'fabric', colour: 1 }).sphere(0.012, [0, box.h - 0.012, 0.014], { surface: 'metal', colour: 'sun' });
  // Knotted tassels, longest in the middle.
  const n = Math.round(w / 0.04);
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * (w / n), l = f * (1.5 - Math.abs(x / w)), c = i % 3 === 1 ? 0 : 1;
    k.lathe([[0.01, 0], [0.0145, 0], [0.007, l - 0.012], [0.0125, l], [0, l + 0.012]], [x, bottom - l, 0.018], { surface: 'fabric', colour: c, sides: 6 });
  }
});

/** Lumpy island outline. */
const isle = (seed: number, rx: number, ry: number, grow = 0): P[] => { const r = rng(seed), a = r() * TAU, b = r() * TAU, c = r() * TAU; return Array.from({ length: 22 }, (_, i) => { const t = (i / 22) * TAU, q = 1 + 0.17 * Math.sin(2 * t + a) + 0.12 * Math.sin(3 * t + b) + 0.07 * Math.sin(5 * t + c); return [Math.cos(t) * (rx * q + grow), Math.sin(t) * (ry * q + grow)]; }); };
const chart = (s: Shape) => { const a = 0.6 + 0.6 * val(s, 'size'), t = val(s, 'shape'); return { w: a * Math.min(1, 0.7 + 0.6 * t), d: 0.034, h: a * Math.min(1, 0.7 + 0.6 * (1 - t)) }; };
piece({
  id: 'harbour-chart', name: 'Harbour chart', category: 'walls', mount: 'wall', price: 34,
  parts: ['Frame', 'Sea', 'Land'], look: look('walnut', '#a8d0d4', 'sand'), ...sized(chart),
  sliders: [{ id: 'size', name: 'Size', def: 0.45 }, { id: 'shape', name: 'Shape', def: 0.8, low: 'Tall', high: 'Wide' }, { id: 'islands', name: 'Islands', def: 0.6, low: 'Open water', high: 'Archipelago' }],
  uses: [{ id: 'plot', label: 'Plot a course', anim: 'think', spot: { x: 0, z: 0.7 }, face: Math.PI, gives: { purpose: 9 }, minutes: 20 }], tags: ['art'],
}, (k) => {
  const { w, d, h } = chart(k.look.shape), f = 0.032, y = h / 2, m = 0.026, W = w - f * 2 - m * 2, H = h - f * 2 - m * 2, q = Math.min(W, H), z = 0.016, X = (u: number) => (u - 0.5) * W, Y = (v: number) => y + (v - 0.5) * H;
  frame(k, 0, y, w, h, f, d, 0); k.box([w - f, h - f, 0.012], [0, y, 0.007], { surface: 'paper', colour: 'cream', round: 0 });
  k.box([W + 0.012, H + 0.012, 0.001], [0, y, 0.0135], { surface: 'paper', colour: 'ink', round: 0 }); sheet(k, 0, y, z - 0.001, W, H, 1);
  for (let i = 1; i < 5; i++) { sheet(k, X(i / 5), y, z, 0.0018, H, 1, -0.22); sheet(k, 0, Y(i / 5), z, W, 0.0018, 1, -0.22); }
  // The mainland runs down the left side and round into a bay, over its own shallows.
  const coast = (o: number): P[] => [[0, 0], [0.62 + o * 0.4, 0], [0.55 + o, 0.05 + o * 0.6], [0.42 + o, 0.09 + o], [0.34 + o, 0.17 + o], [0.24 + o, 0.2 + o], [0.27 + o, 0.3], [0.2 + o, 0.38], [0.22 + o, 0.47], [0.31 + o, 0.53 - o * 0.4], [0.33 + o, 0.62], [0.24 + o, 0.68], [0.15 + o, 0.78], [0.17 + o, 0.88], [0.1 + o, 1], [0, 1]].map(([u, v]) => [X(u), Y(v)] as P);
  cut(k, coast(0.055), 0, 0, z + 0.001, 1, 0.38); cut(k, coast(0), 0, 0, z + 0.003, 2);
  const n = Math.round(k.s('islands') * 6);
  for (const [i, [u, v, s]] of [[0.6, 0.62, 0.1], [0.78, 0.77, 0.055], [0.47, 0.84, 0.05], [0.6, 0.2, 0.045], [0.9, 0.58, 0.04], [0.33, 0.92, 0.035]].slice(0, n).entries()) { cut(k, isle(i + 3, s * q * 1.25, s * q, q * 0.022), X(u), Y(v), z + 0.001, 1, 0.38); cut(k, isle(i + 3, s * q * 1.25, s * q), X(u), Y(v), z + 0.003, 2, i % 2 ? -0.06 : 0); }
  // Towns, soundings and a dashed course out of the bay.
  for (const [u, v] of [[0.13, 0.28], [0.17, 0.6], [0.38, 0.045]]) disc(k, X(u), Y(v), z + 0.0055, q * 0.012, 'red', 0, 10);
  for (let i = 0; i < 15; i++) { const t = i / 14, u = 0.29 + 0.62 * t, v = 0.42 + 0.1 * Math.sin(t * 4.2 + 0.4) - 0.05 + 0.32 * t * t * 0.4, a = Math.atan2(0.42 * Math.cos(t * 4.2 + 0.4) * H, 0.62 * W); if (i < 14) k.geometry(new PlaneGeometry(W * 0.024, 0.0045), { surface: 'paper', colour: 'red', matrix: place([X(u), Y(v), z + 0.0055], [0, 0, a]) }); }
  const cx = X(0.86), cy = Y(0.19), r = q * 0.13, star = (R: number, t: number, c: Colour, zz: number, sh = 0) => cut(k, Array.from({ length: 8 }, (_, i): P => { const a = (i / 8) * TAU, e = i % 2 ? R * 0.2 : R; return [Math.sin(a) * e, Math.cos(a) * e]; }), cx, cy, zz, c, sh, t);
  disc(k, cx, cy, z + 0.002, r * 0.82, 'ink', 0, 28); disc(k, cx, cy, z + 0.003, r * 0.76, 'cream', 0, 28); star(r * 0.7, Math.PI / 4, 'amber', z + 0.0045); star(r, 0, 'ink', z + 0.0065);
  // Title block in the open corner.
  const tw = W * 0.24, tx = X(0.84), ty = Y(0.92); sheet(k, tx, ty, z + 0.002, tw, H * 0.1, 'cream'); sheet(k, tx, ty + H * 0.014, z + 0.003, tw * 0.8, H * 0.024, 'ink'); sheet(k, tx, ty - H * 0.022, z + 0.003, tw * 0.55, H * 0.012, 'red');
});

const board = (s: Shape) => ({ w: 0.5 + 0.7 * val(s, 'width'), d: 0.045, h: 0.4 + 0.45 * val(s, 'height') });
/** Paper pinned at the top, its foot lifting off the board. */
function pinned(k: Kit, x: number, y: number, w: number, h: number, colour: Colour, turn: number, pin: Colour, lines: number): void {
  const g = new PlaneGeometry(w, h, 1, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = 0.5 - p.getY(i) / h; p.setZ(i, 0.016 * t * t * Math.min(1, h / 0.15)); } g.computeVertexNormals();
  const m = place([x, y, 0.0185], [0, 0, turn]); k.geometry(g, { surface: 'paper', colour, matrix: m });
  for (let i = 0; i < lines; i++) { const t = 0.26 + (i * 0.56) / Math.max(1, lines - 1); k.geometry(new PlaneGeometry(w * (i === lines - 1 ? 0.42 : 0.72), h * 0.04).translate(i === lines - 1 ? -w * 0.15 : 0, h * (0.5 - t), 0.016 * t * t * Math.min(1, h / 0.15) + 0.0022), { surface: 'paper', colour: 'slate', matrix: m }); }
  k.cylinder(0.0035, 0.0035, 0.01, [x, y + h * 0.42, 0.024], { surface: 'plastic', colour: pin, rot: OUT, sides: 6 }).sphere(0.009, [x, y + h * 0.42, 0.031], { surface: 'plastic', colour: pin });
}
piece({
  id: 'notice-board', name: 'Notice board', category: 'walls', mount: 'wall', price: 22,
  parts: ['Frame', 'Board', 'Ink and pins'], look: look('oak', '#c99a63', 'red', 'fish'), printable: true, printOn: 'cream', printSlot: 2, ...sized(board),
  sliders: [{ id: 'width', name: 'Width', def: 0.45 }, { id: 'height', name: 'Height', def: 0.45 }, { id: 'notes', name: 'Notes', def: 0.7, low: 'Up to date', high: 'Never cleared' }],
  uses: [{ id: 'read', label: 'Read the small print', anim: 'read', spot: { x: 0, z: 0.65 }, face: Math.PI, gives: { purpose: 5, company: 4 }, minutes: 12 }],
}, (k) => {
  const { w, h } = board(k.look.shape), f = 0.028, y = h / 2, cw = (w - f * 2 - 0.02) / 4, ch = (h - f * 2 - 0.02) / 2, n = 2 + Math.round(k.s('notes') * 6), rand = rng(9);
  frame(k, 0, y, w, h, f, 0.03, 0); k.box([w - f, h - f, 0.012], [0, y, 0.01], { surface: 'fabric', colour: 1, round: 0 });
  for (let i = 0; i < 60; i++) disc(k, (rand() - 0.5) * (w - f * 2 - 0.02), y + (rand() - 0.5) * (h - f * 2 - 0.02), 0.0168, 0.003 + rand() * 0.004, 1, rand() < 0.6 ? -0.28 : 0.22, 5);
  const cell = (c: number, r: number): P => [(c - 1.5) * cw, y + (0.5 - r) * ch], q = Math.min(cw * 1.02, ch * 0.95);
  // The big sheet is somebody's drawing, and spans two cells.
  const bw = Math.min(cw * 1.75, ch * 1.2), bh = Math.min(ch * 0.94, bw * 0.8), [bx, by] = cell(1.5, 0);
  k.geometry(new PlaneGeometry(bw, bh), { surface: 'paper', colour: 'white', matrix: place([bx, by, 0.018], [0, 0, 0.03]) });
  printed(k, bx, by, 0.0195, bw * 0.9, bh * 0.88, 'cream', 1, 0.03);
  for (const s of [-1, 1]) k.sphere(0.009, [bx + s * bw * 0.44, by + bh * 0.42 + s * bw * 0.013, 0.026], { surface: 'plastic', colour: 2 });
  const notes: [number, number, number, number, Colour, number, Colour, number][] = [[0, 0, 0.78, 0.95, 'white', -0.05, 2, 5], [2, 1, 0.92, 0.8, 'lemon', 0.07, 'teal', 3], [0, 1, 0.8, 0.8, 'rose', 0.06, 'sun', 2], [3, 0, 0.74, 0.92, 'mint', 0.04, 2, 4], [1, 1, 0.84, 0.62, 'sky', -0.08, 2, 2], [3, 1, 0.8, 0.95, 'white', -0.03, 'teal', 5], [2, 1.12, 0.5, 0.55, 'peach', -0.16, 2, 1], [0.55, 0.62, 0.55, 0.4, 'cream', 0.12, 'sun', 1]];
  notes.slice(0, n).forEach(([c, r, nw, nh, colour, turn, pin, lines]) => { const [x, yy] = cell(c, r); pinned(k, x, yy, nw * q, nh * q, colour, turn, pin, lines); });
});

const buoy = (s: Shape) => { const R = 0.2 + 0.16 * val(s, 'size'), t = R * (0.2 + 0.1 * val(s, 'fat')), slack = 0.012 + 0.05 * val(s, 'rope'), o = (R + t * 0.88 + 0.014 + slack) * 2; return { R, t, slack, box: { w: o, d: t * 1.6 + 0.01, h: o } }; };
piece({
  id: 'lifebuoy', name: 'Lifebuoy', category: 'walls', mount: 'wall', price: 22,
  parts: ['Ring', 'Bands', 'Rope'], look: look('orange', 'white', 'cream'), ...sized((s) => buoy(s).box),
  sliders: [{ id: 'size', name: 'Size', def: 0.4 }, { id: 'fat', name: 'Ring', def: 0.5, low: 'Slim', high: 'Generous' }, { id: 'rope', name: 'Rope', def: 0.45, low: 'Tight', high: 'Looped' }], tags: ['outdoor'],
}, (k) => {
  const { R, t, slack, box } = buoy(k.look.shape), y = box.h / 2, z = t * 0.8 + 0.008, flat = (g: BufferGeometry, turn: number, o: PartOptions) => k.geometry(g, { ...o, matrix: place([0, y, z], [0, 0, turn], 'YXZ', [1, 1, 0.78]) });
  flat(new TorusGeometry(R, t, 12, 40), 0, { surface: 'plastic', colour: 0 });
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2, wide = 0.46; flat(new TorusGeometry(R, t + 0.004, 12, 5, wide), a - wide / 2, { surface: 'plastic', colour: 1 });
    // The line is stitched under each band and hangs free between them.
    k.geometry(new TorusGeometry(t + 0.006, 0.006, 5, 14).scale(1, 0.78, 1).rotateX(Math.PI / 2).rotateZ(a), { surface: 'fabric', colour: 2, matrix: place([Math.cos(a) * R, y + Math.sin(a) * R, z]) });
    const pts = Array.from({ length: 7 }, (_, j): [number, number, number] => { const u = j / 6, b = a + (u * Math.PI) / 2, r = R + t * 0.88 + 0.004 + slack * Math.sin(u * Math.PI); return [Math.cos(b) * r, y + Math.sin(b) * r, z + t * 0.42]; });
    k.tube(pts, 0.0075, { surface: 'fabric', colour: 2, sides: 5 });
  }
});

const pair = (s: Shape) => { const L = 1.1 + 0.9 * val(s, 'length'), a = 0.42 + 0.6 * val(s, 'angle'), b = 0.055 + 0.045 * val(s, 'blade'); return { L, a, b, box: { w: L * Math.sin(a) + 2 * b * Math.cos(a) * 0.75, d: 0.075, h: L * Math.cos(a) + b * Math.sin(a) } }; };
piece({
  id: 'oars-crossed', name: 'Crossed oars', category: 'walls', mount: 'wall', price: 32,
  parts: ['Shafts', 'Blades', 'Stripes and grips'], look: look('oak', 'white', 'lagoon'), ...sized((s) => pair(s).box),
  sliders: [{ id: 'length', name: 'Length', def: 0.35 }, { id: 'angle', name: 'Cross', def: 0.45, low: 'Steep', high: 'Wide' }, { id: 'blade', name: 'Blades', def: 0.5, low: 'River', high: 'Harbour' }], tags: ['outdoor'],
}, (k) => {
  const { L, a, b, box } = pair(k.look.shape), y = box.h / 2, bl = L * 0.3, r = 0.017;
  // Half-width along the blade, from the neck to the tip.
  const wide = (t: number) => b * (t < 0.35 ? 0.2 + 0.8 * Math.sin((t / 0.35) * Math.PI / 2) : t > 0.93 ? 0.82 : 1);
  const slice = (t0: number, t1: number): P[] => { const ts = [t0, ...[0.07, 0.14, 0.21, 0.28, 0.35, 0.93].filter((t) => t > t0 && t < t1), t1], at = (t: number) => L / 2 - bl + t * bl; return [...ts.map((t): P => [wide(t), at(t)]), ...ts.slice().reverse().map((t): P => [-wide(t), at(t)])]; };
  for (const [i, s] of [-1, 1].entries()) {
    const m = place([0, y, 0.03 + i * 0.036], [0, 0, s * a]), wood = { surface: 'wood', colour: 0, matrix: m } as const;
    k.cylinder(r * 0.85, r, L * 0.86, [0, -L * 0.07, 0], { ...wood, sides: 10 });
    k.extrude(slice(0, 0.62), 0.014, [0, 0, 0], { surface: 'paint', colour: 1, matrix: m, round: 0.004 }).extrude(slice(0.62, 0.72), 0.016, [0, 0, 0], { surface: 'paint', colour: 2, matrix: m, round: 0.003 }).extrude(slice(0.72, 0.8), 0.014, [0, 0, 0], { surface: 'paint', colour: 1, matrix: m, round: 0.003 }).extrude(slice(0.8, 1), 0.016, [0, 0, 0], { surface: 'paint', colour: 2, matrix: m, round: 0.004 });
    k.box([0.012, bl * 0.72, 0.022], [0, L / 2 - bl * 0.66, 0], { surface: 'paint', colour: 1, matrix: m, round: 0.005 });
    k.cylinder(r * 1.35, r * 1.35, 0.1, [0, L * 0.02 - 0.16, 0], { surface: 'rubber', colour: 2, shade: -0.25, matrix: m, sides: 12 }).cylinder(r * 1.65, r * 1.65, 0.014, [0, L * 0.02 - 0.11, 0], { surface: 'rubber', colour: 2, shade: -0.4, matrix: m, sides: 12 });
    k.cylinder(r * 1.15, r * 1.15, 0.11, [0, -L / 2 + 0.06, 0], { surface: 'rubber', colour: 2, matrix: m, sides: 10 }).sphere(r * 1.3, [0, -L / 2 + 0.014, 0], { ...wood, squash: [1, 0.7, 1] });
  }
  // Lashed where they cross.
  for (const s of [-1, 1]) for (const o of [-1, 0, 1]) k.tube([[-0.034, -0.03 + o * 0.013, -0.018], [-0.03, -0.028 + o * 0.013, 0.04], [0.03, 0.028 + o * 0.013, 0.04], [0.034, 0.03 + o * 0.013, -0.018]], 0.0065, { surface: 'fabric', colour: 'cream', matrix: place([0, y, 0.046], [0, 0, s > 0 ? 0 : Math.PI / 2]) });
});

const rack = (s: Shape) => { const n = 3 + Math.round(val(s, 'count') * 4), r = 0.095 + 0.055 * val(s, 'size'), step = r * 1.72, rise = r * 0.95; return { n, r, step, rise, box: { w: (n - 1) * step + r * 2, d: 0.035, h: rise + r * 1.86 } }; };
piece({
  id: 'wall-plates', name: 'Best plates', category: 'walls', mount: 'wall', price: 28,
  parts: ['Plates', 'Pattern', 'Rims'], look: look('white', 'blue', 'blue', 'daisy'), printable: true, printSlot: 1, ...sized((s) => rack(s).box),
  sliders: [{ id: 'count', name: 'Plates', def: 0.5, low: 'Three', high: 'Seven' }, { id: 'size', name: 'Size', def: 0.45 }, { id: 'rim', name: 'Rims', def: 0.35, low: 'Fine line', high: 'Broad band' }],
}, (k) => {
  const { n, r, step, rise } = rack(k.look.shape), band = 0.1 + 0.26 * k.s('rim');
  for (let i = 0; i < n; i++) {
    const up = i % 2 === 0, R = up ? r : r * 0.86, x = (i - (n - 1) / 2) * step, y = up ? r * 0.86 + rise : r * 0.86, c = { surface: 'ceramic', rot: OUT } as const, well = R * 0.62, at: [number, number, number] = [x, y, 0.004];
    k.lathe([[R * 0.6, 0], [R, 0.022], [R, 0.026], [R * (1 - band), 0.026 - 0.016 * (band / 0.38)], [well, 0.01], [well * 0.94, 0.007]], at, { ...c, colour: 0, sides: 24 });
    k.lathe([[R * 1.004, 0.0245], [R * 0.997, 0.0285], [R * (1 - band), 0.0275 - 0.016 * (band / 0.38)]], at, { ...c, colour: 2, sides: 24 });
    k.geometry(new CircleGeometry(well * 0.99, 24), { surface: 'ceramic', colour: 1, matrix: place([x, y, 0.0132]) });
    k.geometry(fit(new CircleGeometry(well * 0.95, 24), well * 1.6), { surface: 'ceramic', colour: 0, print: true, matrix: place([x, y, 0.0145]) });
  }
});

const brass = (s: Shape) => ({ w: 0.2 + 0.12 * val(s, 'size'), d: 0.22 + 0.12 * val(s, 'size'), h: 0.3 + 0.14 * val(s, 'size') + 0.14 * val(s, 'rope') });
piece({
  id: 'ship-bell', name: 'Ship’s bell', category: 'walls', mount: 'wall', price: 30,
  parts: ['Bell', 'Board', 'Rope'], look: look('sun', 'walnut', 'cream'), ...sized(brass),
  sliders: [{ id: 'size', name: 'Size', def: 0.5, low: 'Dinner', high: 'Fog' }, { id: 'rope', name: 'Rope', def: 0.5, low: 'Short', high: 'Long' }],
  uses: [{ id: 'ring', label: 'Ring for supper', anim: 'work-hands', spot: { x: 0, z: 0.65 }, face: Math.PI, gives: { company: 8 }, minutes: 5 }], tags: ['outdoor', 'music'],
}, (k) => {
  const { w, d, h } = brass(k.look.shape), r = w * 0.47, tall = r * 1.75, z = d - r, crown = h - 0.055, tail = crown - tall - 0.015, metal = { surface: 'chrome', colour: 0 } as const;
  // An oval board with a swan-neck arm, and the bell hung clear of the wall.
  k.extrude(Array.from({ length: 24 }, (_, i): P => { const a = (i / 24) * TAU; return [Math.cos(a) * w * 0.3, h - 0.095 + Math.sin(a) * 0.095]; }), 0.02, [0, 0, 0.01], { surface: 'wood', colour: 1, round: 0.005 });
  for (const s of [-1, 1]) k.cylinder(0.007, 0.007, 0.006, [0, h - 0.095 + s * 0.066, 0.022], { ...metal, rot: OUT });
  k.tube([[0, h - 0.13, 0.018], [0, h - 0.075, z * 0.45], [0, h - 0.018, z * 0.8], [0, h - 0.016, z], [0, crown - 0.004, z]], 0.009, metal);
  k.lathe([[0.012, 0], [r * 0.3, -0.004], [r * 0.52, -tall * 0.1], [r * 0.6, -tall * 0.3], [r * 0.66, -tall * 0.6], [r * 0.8, -tall * 0.85], [r, -tall], [r * 0.94, -tall], [r * 0.7, -tall * 0.8]], [0, crown, z], { ...metal, sides: 28 });
  for (const t of [0.34, 0.84]) k.geometry(new TorusGeometry(r * (t < 0.5 ? 0.61 : 0.8), 0.0035, 5, 28), { ...metal, shade: -0.18, matrix: place([0, crown - tall * t, z], [Math.PI / 2, 0, 0]) });
  k.sphere(r * 0.17, [0, crown - tall * 0.98, z], { ...metal, shade: -0.25 });
  // The lanyard, finished with a fat knot.
  rope(k, [[0, tail, z], [0.004, tail * 0.55 + 0.02, z + 0.004], [0, 0.045, z]], 0.0085, 2);
  k.sphere(0.019, [0, 0.04, z], { surface: 'fabric', colour: 2, squash: [1, 1.15, 1] }).lathe([[0.016, -0.04], [0.009, 0]], [0, 0.04, z], { surface: 'fabric', colour: 2, shade: -0.08 });
});
