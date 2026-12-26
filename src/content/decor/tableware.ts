import { CatmullRomCurve3, PlaneGeometry, SphereGeometry, Vector3, type BufferGeometry } from 'three';
import type { Kit, PartOptions } from '@/art/contracts';
import { blade, place } from '@/art/parts';
import { piece, sized, val } from '@/art/piece';
import { Tris } from '@/art/shapes';
import { rng } from '@/core/util';
import { look } from '@/data/palette';
import { wrapped } from './lights2';

type Vec = [number, number, number];
type Colour = PartOptions['colour'];
const UP = Math.PI / 2;
/** Ball with only as many sides as a thing this small needs. */
const ball = (k: Kit, r: number, at: Vec, o: PartOptions, by: Vec = [1, 1, 1], rot: Vec = [0, 0, 0]) => k.geometry(new SphereGeometry(r, r < 0.02 ? 8 : 10, r < 0.02 ? 5 : 7), { ...o, matrix: place(at, rot, 'YXZ', by) });
const rounded = (w: number, d: number, r: number, n = 4): [number, number][] => {
  const pts: [number, number][] = [];
  for (let c = 0; c < 4; c++) for (let i = 0; i <= n; i++) { const a = ((c + i / n) * Math.PI) / 2; pts.push([(c === 0 || c === 3 ? 1 : -1) * (w / 2 - r) + Math.cos(a) * r, (c < 2 ? 1 : -1) * (d / 2 - r) + Math.sin(a) * r]); }
  return pts;
};
/** Rounded outline swept along x with softened ends. Smooth where the outline bends gently, which a plain extrusion is not. */
function sweep(line: [number, number][], len: number, soft: number): BufferGeometry {
  const t = new Tris(), n = line.length, h = len / 2, edge = line.map((p, i) => { const q = line[(i + 1) % n], a = q[1] - p[1], b = p[0] - q[0], l = Math.hypot(a, b) || 1; return [a / l, b / l]; });
  const mx = line.reduce((v, p) => v + p[0], 0) / n, my = line.reduce((v, p) => v + p[1], 0) / n;
  const nrm = (i: number, e: number): Vec => { const o = edge[(i + (e === i ? n - 1 : 1)) % n === i ? e : e === i ? (i + n - 1) % n : i], w = edge[e], flat = w[0] * o[0] + w[1] * o[1] < 0.6, a = flat ? w[0] : w[0] + o[0], b = flat ? w[1] : w[1] + o[1], l = Math.hypot(a, b); return [0, b / l, -a / l]; };
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, a = nrm(i, i), b = nrm(j, i), at = (x: number, p: [number, number], m: Vec, inset: number): Vec => [x, p[1] - m[1] * inset, -p[0] - m[2] * inset];
    t.quad(at(-h + soft, line[i], a, 0), at(h - soft, line[i], a, 0), at(h - soft, line[j], b, 0), at(-h + soft, line[j], b, 0), a, a, b, b);
    for (const s of [-1, 1]) { const e: Vec = [s, 0, 0], p = at(s * h, line[i], a, soft), q = at(s * h, line[j], b, soft); if (soft) t.quad(at(s * (h - soft), line[i], a, 0), at(s * (h - soft), line[j], b, 0), q, p, a, b, e, e); t.tri(p, q, [s * h, my, -mx], e); }
  }
  return t.build();
}
/** Outline of a slice of bread, `s` wide, standing on y = 0. */
const slice = (s: number, inset = 0): [number, number][] => new CatmullRomCurve3(([[-0.44, 0], [0, -0.015], [0.44, 0], [0.42, 0.42], [0.5, 0.68], [0.36, 0.93], [0, 1], [-0.36, 0.93], [-0.5, 0.68], [-0.42, 0.42]] as [number, number][]).map(([x, y]) => new Vector3(x * (s - inset * 2), inset + Math.max(0, y) * (s * 0.94 - inset * 2), 0)), true).getSpacedPoints(22).slice(0, 22).map((p): [number, number] => [p.x, p.y]);
const CRUST = '#b9753a', CRUMB = '#f1dcae';

const toast = (s: Record<string, number>) => { const four = val(s, 'slots') > 0.5; return { w: 0.31, d: four ? 0.27 : 0.165, h: 0.195 + 0.062 * val(s, 'pop') }; };
piece({
  id: 'toaster', name: 'Toaster', category: 'clutter', mount: 'surface', price: 16,
  parts: ['Body', 'Ends', 'Lever and dial'], look: look('mint', 'chalk', 'oak'), ...sized(toast),
  sliders: [{ id: 'slots', name: 'Slots', def: 0, low: 'Two', high: 'Four' }, { id: 'pop', name: 'Toast', def: 0.75, low: 'Going down', high: 'Popped up' }, { id: 'corners', name: 'Shape', def: 0.7, low: 'Boxy', high: 'Bun' }],
  uses: [{ id: 'toast', label: 'Make some toast', anim: 'eat', spot: { x: 0, z: 0.6 }, face: Math.PI, gives: { rest: 8, company: 1 }, minutes: 12 }], tags: ['kitchen'],
}, (k) => {
  const { d } = toast(k.look.shape), rows = d > 0.2 ? [-0.052, 0.052] : [0], h = 0.175, w = 0.2, r = 0.012 + 0.052 * k.s('corners'), y = 0.012, n = 6, side = (by: number, tall: number): [number, number][] => { const q = Math.min(r + by, d / 2 + by - 0.004), a = d / 2 + by; return [[-a, 0], [a, 0], ...Array.from({ length: n + 1 }, (_, i): [number, number] => { const t = (i / n) * UP; return [a - q + Math.cos(t) * q, tall - q + Math.sin(t) * q]; }), ...Array.from({ length: n + 1 }, (_, i): [number, number] => { const t = UP + (i / n) * UP; return [-a + q + Math.cos(t) * q, tall - q + Math.sin(t) * q]; })]; };
  // The body is a loaf shape run lengthwise, with a cap on each end.
  k.geometry(sweep(side(-0.004, h - 0.004), w, 0).translate(0, y, 0), { surface: 'metal', colour: 0 });
  for (const s of [-1, 1]) k.geometry(sweep(side(0, h), 0.034, 0.007).translate(s * (w / 2 + 0.013), y, 0), { surface: 'chrome', colour: 1 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.cylinder(0.012, 0.01, 0.014, [x * 0.095, 0.007, z * (d / 2 - 0.03)], { surface: 'rubber', colour: 'ink', sides: 8 });
  const lift = 0.1 + 0.062 * k.s('pop');
  for (const row of rows) for (const s of [-1, 1]) {
    const z = row + s * 0.024 * (rows.length > 1 ? 0.92 : 1.05);
    k.box([0.172, 0.004, 0.028], [0, y + h - 0.0035, z], { surface: 'chrome', colour: 1, round: 0 }).box([0.156, 0.005, 0.019], [0, y + h - 0.0032, z], { surface: 'screen', colour: 'soot', round: 0 });
    k.extrude(slice(0.118), 0.0135, [0, lift - 0.012, z], { surface: 'fabric', colour: CRUST, round: 0.002 }).extrude(slice(0.118, 0.008), 0.0145, [0, lift - 0.012, z], { surface: 'fabric', colour: '#d9a35c' });
  }
  const ex = w / 2 + 0.03;
  k.box([0.003, 0.085, 0.01], [ex, y + 0.085, 0], { surface: 'screen', colour: 'soot', round: 0 }).box([0.026, 0.017, 0.046], [ex + 0.012, y + 0.05 + 0.07 * k.s('pop'), 0], { surface: 'plastic', colour: 2, round: 0.006 });
  k.cylinder(0.016, 0.018, 0.016, [-0.055, y + 0.05, d / 2 + 0.003], { surface: 'plastic', colour: 2, rot: [UP, 0, 0], sides: 16, round: 0.004 }).box([0.003, 0.012, 0.003], [-0.055, y + 0.057, d / 2 + 0.0115], { surface: 'plastic', colour: 'white', round: 0 });
  k.box([0.075, 0.008, 0.003], [0.035, y + 0.05, d / 2 - 0.003], { surface: 'chrome', colour: 1, round: 0 });
});

/** Cup with a band inside the lip, and its handle towards `turn`. */
function teacup(k: Kit, at: Vec, r: number, turn: number): void {
  const m = place(at, [0, turn, 0]), china = { surface: 'ceramic', colour: 0, matrix: m } as const;
  k.lathe([[r * 1.15, 0.001], [r * 1.62, 0.01], [r * 0.9, 0.004], [0, 0.004]], [0, 0, 0], { ...china, sides: 15 });
  k.geometry(wrapped([[r * 0.52, 0.004], [r * 0.88, 0.022], [r, 0.046]], 12), { ...china, print: true });
  k.lathe([[r, 0.046], [r * 1.03, 0.0495], [r * 0.93, 0.0495], [r * 0.88, 0.04]], [0, 0, 0], { ...china, colour: 1, sides: 12 }).lathe([[r * 0.93, 0.0405], [0, 0.041]], [0, 0, 0], { ...china, colour: '#8a5228', sides: 12 });
  k.tube([[r * 0.95, 0.041, 0], [r * 1.5, 0.034, 0], [r * 0.82, 0.017, 0]], 0.0035, { ...china, sides: 4 });
}
const service = (s: Record<string, number>) => { const n = 1 + Math.round(3 * val(s, 'cups')); return { w: n > 2 ? 0.5 : 0.4, d: n > 1 ? 0.32 : 0.25, h: 0.155 + 0.06 * val(s, 'pot') }; };
piece({
  id: 'tea-set', name: 'Tea set', category: 'clutter', mount: 'surface', price: 24,
  parts: ['China', 'Bands and pattern', 'Tray'], look: look('white', 'lagoon', 'oak'), printable: true, printSlot: 1, ...sized(service),
  sliders: [{ id: 'cups', name: 'Cups', def: 0.35, low: 'Tea for one', high: 'Four' }, { id: 'pot', name: 'Pot', def: 0.4, low: 'Round', high: 'Tall' }],
  uses: [{ id: 'pour', label: 'Pour the tea', anim: 'drink', spot: { x: 0, z: 0.62 }, face: Math.PI, gives: { rest: 8, company: 5 }, minutes: 20 }], tags: ['tea'],
}, (k) => {
  const { w, d } = service(k.look.shape), n = 1 + Math.round(3 * k.s('cups')), c = 0.045, lie: Vec = [-UP, 0, 0], t = { surface: 'wood', colour: 2, rot: lie } as const, y = 0.014;
  k.extrude(rounded(w - 0.01, d - 0.01, c - 0.005, 3), 0.0135, [0, 0.007, 0], t).extrude(rounded(w, d, c, 3), 0.026, [0, 0.013, 0], { ...t, shade: -0.06, round: 0.003, holes: [rounded(w - 0.024, d - 0.024, c - 0.012, 3)] });
  for (const s of [-1, 1]) k.tube([[s * (w / 2 - 0.004), 0.018, -0.05], [s * (w / 2 + 0.006), 0.044, -0.034], [s * (w / 2 + 0.006), 0.044, 0.034], [s * (w / 2 - 0.004), 0.018, 0.05]], 0.005, { surface: 'chrome', colour: 'sun', sides: 5 });
  const tall = 0.105 + 0.06 * k.s('pot'), r = 0.068 - 0.012 * k.s('pot'), px = n > 2 ? -0.13 : n > 1 ? -0.08 : -0.075, pz = n > 1 ? -0.045 : 0, m = place([px, y, pz], [0, 0.5, 0]), china = { surface: 'ceramic', colour: 0, matrix: m } as const;
  k.lathe([[r * 0.62, 0], [r * 0.66, 0.006], [r * 0.6, 0.009]], [0, 0, 0], { ...china, colour: 1, sides: 18 });
  k.geometry(wrapped([[r * 0.6, 0.008], [r * 0.92, tall * 0.26], [r, tall * 0.48], [r * 0.86, tall * 0.74], [r * 0.5, tall * 0.9]], 20), { ...china, print: true });
  k.lathe([[r * 0.5, tall * 0.895], [r * 0.57, tall * 0.92], [r * 0.5, tall * 0.945]], [0, 0, 0], { ...china, colour: 1, sides: 18 }).lathe([[r * 0.5, tall * 0.94], [r * 0.32, tall * 1.02], [0, tall * 1.05]], [0, 0, 0], { ...china, sides: 18 });
  ball(k, 0.0105, [px, y + tall * 1.05 + 0.008, pz], { surface: 'ceramic', colour: 1 });
  // The spout narrows as it rises.
  k.tube([[r * 0.82, tall * 0.3, 0], [r * 1.3, tall * 0.42, 0], [r * 1.5, tall * 0.7, 0]], 0.0125, { ...china, sides: 7 }).tube([[r * 1.47, tall * 0.62, 0], [r * 1.58, tall * 0.84, 0], [r * 1.78, tall * 0.94, 0]], 0.009, { ...china, sides: 7 });
  k.tube([[-r * 0.72, tall * 0.8, 0], [-r * 1.45, tall * 0.88, 0], [-r * 1.62, tall * 0.55, 0], [-r * 0.9, tall * 0.24, 0]], 0.0065, { ...china, sides: 5 });
  const spots: [number, number][] = n > 2 ? [[0.045, 0.075], [0.165, 0.06], [0.06, -0.075], [0.175, -0.065]] : n > 1 ? [[0.03, 0.08], [0.125, 0.035]] : [[0.105, 0.045]];
  for (let i = 0; i < n; i++) teacup(k, [spots[i][0], y, spots[i][1]], 0.03, 0.4 - i * 0.7);
  const [jx, jz] = n > 2 ? [-0.055, 0.105] : n > 1 ? [0.115, -0.085] : [0.09, -0.065], jug = place([jx, y, jz], [0, -0.6, 0]);
  if (n < 3) { k.lathe([[0.017, 0], [0.026, 0.018], [0.018, 0.044], [0.023, 0.058], [0.019, 0.058], [0.014, 0.044]], [0, 0, 0], { surface: 'ceramic', colour: 0, matrix: jug, sides: 14 }).lathe([[0.0185, 0.0425], [0.0205, 0.0465], [0.0195, 0.05]], [0, 0, 0], { surface: 'ceramic', colour: 1, matrix: jug, sides: 14 }).tube([[-0.019, 0.052, 0], [-0.04, 0.042, 0], [-0.023, 0.02, 0]], 0.0035, { surface: 'ceramic', colour: 0, matrix: jug, sides: 5 }); }
});

const fruit = (s: Record<string, number>) => { const w = 0.27 + 0.13 * val(s, 'width'); return { w, d: w, h: 0.07 + 0.045 * val(s, 'deep') + 0.115 * Math.min(1, 0.3 + val(s, 'fruit')) }; };
piece({
  id: 'fruit-bowl', name: 'Fruit bowl', category: 'clutter', mount: 'surface', price: 12,
  parts: ['Bowl', 'Apples', 'Citrus'], look: look('oak', 'red', '#ee9430'), ...sized(fruit),
  sliders: [{ id: 'width', name: 'Width', def: 0.45 }, { id: 'deep', name: 'Bowl', def: 0.35, low: 'Shallow', high: 'Deep' }, { id: 'fruit', name: 'Fruit', def: 0.75, low: 'Slim pickings', high: 'Heaped' }],
  uses: [{ id: 'pick', label: 'Pick a good one', anim: 'eat', spot: { x: 0, z: 0.6 }, face: Math.PI, gives: { rest: 7 }, minutes: 8 }], tags: ['kitchen'],
}, (k) => {
  const { w } = fruit(k.look.shape), r = w / 2, h = 0.07 + 0.045 * k.s('deep'), full = k.s('fruit'), q = 0.034 + 0.006 * k.s('width'), b = h * 0.42;
  k.lathe([[0, 0], [r * 0.44, 0], [r * 0.4, 0.013], [r * 0.74, h * 0.42], [r, h - 0.004], [r * 0.95, h], [r * 0.7, h * 0.5], [0, h * 0.2]], [0, 0, 0], { surface: 'wood', colour: 0, sides: 24 });
  const apple = (at: Vec, tilt: Vec, shade = 0) => { const m = place(at, tilt); k.lathe([[0, -q * 0.86], [q * 0.55, -q * 0.82], [q * 0.97, -q * 0.2], [q * 0.94, q * 0.42], [q * 0.4, q * 0.86], [0, q * 0.6]], [0, 0, 0], { surface: 'ceramic', colour: 1, shade, sides: 12, matrix: m }).tube([[0, q * 0.6, 0], [0.004, q * 1.18, 0.002]], 0.0022, { surface: 'wood', colour: 'bark', sides: 4, matrix: m }); };
  const orange = (at: Vec, turn: number) => { ball(k, q * 0.98, at, { surface: 'leaf', colour: 2 }, [1, 0.95, 1], [0.4, turn, 0.3]); k.cylinder(0.005, 0.005, 0.003, [at[0] + 0.004, at[1] + q * 0.94, at[2] + 0.003], { surface: 'leaf', colour: 'fern', sides: 6, round: 0 }); };
  // Each layer settles in the gaps of the one below.
  const ring = r * 0.52, low = 3 + Math.round(full * 3), top = Math.round(Math.max(0, full - 0.25) * 4);
  for (let i = 0; i < low; i++) { const a = (i / low) * Math.PI * 2 + 0.5, at: Vec = [Math.sin(a) * ring, b + q * 0.95, Math.cos(a) * ring]; if (i % 2) orange(at, a); else apple(at, [0.35 * Math.cos(a), i * 1.3, -0.3 * Math.sin(a)], (i % 4) * 0.02); }
  for (let i = 0; i < top; i++) { const a = (i / Math.max(2, top)) * Math.PI * 2 + 1.15, at: Vec = [Math.sin(a) * ring * 0.5, b + q * 2.35, Math.cos(a) * ring * 0.5]; if (i % 2) apple(at, [0.3, i, 0.2], 0.03); else orange(at, a); }
  // A hand of bananas leaning on the back of the heap.
  if (full > 0.4) for (let i = 0; i < 3; i++) {
    const m = place([-r * 0.1, b + q * 1.1, -r * 0.42], [-0.22 + i * 0.16, 0.12, 0]), l = r * 0.78, y = q * (1.1 + i * 0.1), z = i * 0.021;
    k.tube([[-l, y + 0.004, z], [-l * 0.4, y - 0.016, z], [l * 0.35, y - 0.012, z], [l * 0.9, y + 0.028, z]], 0.0135, { surface: 'plastic', colour: 'sun', shade: i * 0.06, sides: 6, matrix: m });
    for (const [x, u, turn] of [[-l, y + 0.004, -0.9], [l * 0.9, y + 0.028, 0.75]]) k.cylinder(0.006, 0.0135, 0.018, [x + Math.sign(x) * 0.006, u + 0.005, z], { surface: 'plastic', colour: x < 0 ? 'bark' : 'olive', rot: [0, 0, -Math.sign(x) * (UP - Math.abs(turn) * 0.7)], sides: 6, matrix: m });
  }
  const leafShape = { width: (t: number) => 0.012 * Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.06)), curl: 0.9, cup: 0.3, steps: 4 };
  blade(k, [ring * 0.1, b + q * (top ? 3.2 : 1.75), ring * 0.3], 0.05, leafShape, 0.9, 1.0, 'fern'); blade(k, [ring * 0.1, b + q * (top ? 3.2 : 1.75), ring * 0.3], 0.042, leafShape, -0.9, 1.1, 'bottle');
});

const cake = (s: Record<string, number>) => ({ w: 0.3, d: 0.3, h: 0.115 + 0.09 * val(s, 'stand') + 0.055 + 0.05 * val(s, 'layers') + 0.018 });
piece({
  id: 'cake-stand', name: 'Cake stand', category: 'clutter', mount: 'surface', price: 18,
  parts: ['Stand', 'Icing', 'Cherries and jam'], look: look('mint', 'blush', 'red'), ...sized(cake),
  sliders: [{ id: 'stand', name: 'Stand', def: 0.35, low: 'Low', high: 'Tall' }, { id: 'layers', name: 'Cake', def: 0.5, low: 'One layer', high: 'Three layers' }, { id: 'left', name: 'Left', def: 0.82, low: 'One slice', high: 'Uncut' }],
  uses: [{ id: 'slice', label: 'Cut a slice', anim: 'eat', spot: { x: 0, z: 0.6 }, face: Math.PI, gives: { rest: 9, company: 4 }, minutes: 15 }], tags: ['kitchen'],
}, (k) => {
  const { h } = cake(k.look.shape), tall = 0.055 + 0.05 * k.s('layers'), y = h - 0.018 - tall, r = 0.104, china = { surface: 'ceramic', colour: 0 } as const, lie: Vec = [-UP, 0, 0];
  k.lathe([[0, 0], [0.068, 0], [0.07, 0.006], [0.045, 0.018], [0.014, 0.042], [0.021, y * 0.55], [0.013, y * 0.68], [0.06, y - 0.013], [0.142, y - 0.012], [0.15, y + 0.002], [0.147, y + 0.006], [0.138, y], [0, y]], [0, 0, 0], { ...china, sides: 22 });
  // Little scallops hang from the rim.
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; k.geometry(new SphereGeometry(0.0145, 6, 3), { ...china, matrix: place([Math.sin(a) * 0.144, y - 0.007, Math.cos(a) * 0.144], [0, a, 0], 'YXZ', [1.65, 0.95, 0.5]) }); }
  // A cut cake is a sector run upwards, layer by layer. The gap opens at the front right, where it can be seen.
  const eighths = 1 + Math.round(7 * k.s('left')), whole = eighths === 8, sweep = (eighths / 8) * Math.PI * 2, from = -0.75 + (Math.PI * 2 - sweep) / 2, steps = Math.max(3, Math.round(eighths * 2.6)), sector = (q: number): [number, number][] => [...(whole ? [] : [[0, 0] as [number, number]]), ...Array.from({ length: whole ? steps : steps + 1 }, (_, i): [number, number] => { const a = from + (i / steps) * sweep; return [Math.cos(a) * q, Math.sin(a) * q]; })];
  const n = 1 + Math.round(2 * k.s('layers')), body = tall - 0.012, each = body / n;
  for (let i = 0; i < n; i++) {
    k.extrude(sector(r - 0.004), each - 0.005, [0, y + 0.001 + each * i + (each - 0.005) / 2, 0], { surface: 'fabric', colour: '#e9bd74', rot: lie });
    if (i < n - 1) k.extrude(sector(r - 0.003), 0.005, [0, y + 0.001 + each * (i + 1) - 0.0025, 0], { surface: 'ceramic', colour: 2, rot: lie });
  }
  k.extrude(sector(r + 0.002), 0.017, [0, y + tall - 0.0085, 0], { surface: 'ceramic', colour: 1, rot: lie, round: 0.004 });
  const rand = rng(4), drips = eighths * 2;
  for (let i = 0; i < drips; i++) { const a = from + ((i + 0.5) / drips) * sweep, l = 0.014 + rand() * 0.02; k.geometry(new SphereGeometry(0.0105, 5, 4), { surface: 'ceramic', colour: 1, matrix: place([Math.cos(a) * (r - 0.002), y + tall - 0.012 - l * 0.5, -Math.sin(a) * (r - 0.002)], [0, a, 0], 'YXZ', [0.6, l / 0.0105, 1]) }); }
  for (let i = 0; i < eighths; i++) { const a = from + ((i + 0.5) / eighths) * sweep, x = Math.cos(a) * r * 0.72, z = -Math.sin(a) * r * 0.72; k.lathe([[0.018, 0], [0.014, 0.009], [0, 0.012]], [x, y + tall - 0.001, z], { surface: 'ceramic', colour: 'white', sides: 8 }).geometry(new SphereGeometry(0.0105, 7, 4), { surface: 'ceramic', colour: 2, matrix: place([x, y + tall + 0.014, z]) }); }
});

const board = (s: Record<string, number>) => ({ w: 0.36 + 0.16 * val(s, 'board'), d: 0.25, h: 0.14 });
piece({
  id: 'bread-board', name: 'Bread board', category: 'clutter', mount: 'surface', price: 12,
  parts: ['Board', 'Cloth', 'Knife and pattern'], look: look('oak', 'white', 'harbour'), printable: true, printOn: 1, printSlot: 2, ...sized(board),
  sliders: [{ id: 'board', name: 'Board', def: 0.5, low: 'Small', high: 'Long' }, { id: 'loaf', name: 'Loaf', def: 0.55, low: 'The heel', high: 'Fresh out' }, { id: 'slices', name: 'Slices', def: 0.6, low: 'None', high: 'Sandwiches' }],
  uses: [{ id: 'cut', label: 'Cut some bread', anim: 'cook', spot: { x: 0, z: 0.6 }, face: Math.PI, gives: { purpose: 5, rest: 5 }, minutes: 15 }], tags: ['kitchen'],
}, (k) => {
  const { w } = board(k.look.shape), t = 0.018, len = 0.07 + 0.11 * k.s('loaf'), n = Math.round(4 * k.s('slices')), x1 = -w / 2 + 0.055 + len, wood = { surface: 'wood', colour: 0 } as const, bw = w - 0.03, y = t + 0.004;
  k.extrude(rounded(bw, 0.2, 0.03), t, [0.005, t / 2, -0.015], { ...wood, rot: [-UP, 0, 0], round: 0.004, holes: [Array.from({ length: 12 }, (_, i): [number, number] => [bw / 2 - 0.028 + Math.cos((i / 12) * Math.PI * 2) * 0.01, 0.07 + Math.sin((i / 12) * Math.PI * 2) * 0.01])] });
  // Cloth under the loaf, falling over the front of the board and settling on the table in ripples.
  const cw = len + 0.035, cx = -w / 2 + 0.055 + len / 2, cloth = { surface: 'fabric', colour: 1 } as const, drop = (x: number, z: number): number => { const u = Math.min(1, Math.max(0, (z - 0.084) / 0.022)), e = u * u * (3 - 2 * u); return (t + 0.0025) * (1 - e) + e * (0.003 + 0.0045 * (1 + Math.sin(x * 95 + z * 20))); };
  const sheet = (x: number, z: number, sw: number, sd: number, nx: number, nz: number, up: number, o: PartOptions) => { const g = new PlaneGeometry(sw, sd, nx, nz).rotateX(-UP).translate(x, 0, z), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, drop(p.getX(i), p.getZ(i)) + up); g.computeVertexNormals(); k.geometry(g, o); };
  sheet(cx, 0.021, cw, 0.206, 10, 14, 0, { ...cloth, print: true }); for (const [z, sd] of [[0.1165, 0.006], [0.1085, 0.0025]]) sheet(cx, z, cw, sd, 10, 1, 0.0009, { ...cloth, colour: 2 });
  const s = 0.118, lx = x1 - len / 2, loaf = { surface: 'fabric', colour: CRUST } as const, side: Vec = [0, UP, 0];
  k.geometry(sweep(slice(s), len, 0.006).translate(lx, y, -0.02), loaf).extrude(slice(s, 0.009), 0.002, [x1 + 0.0004, y, -0.02], { surface: 'fabric', colour: CRUMB, rot: side });
  const cuts = Math.max(1, Math.round(len / 0.045)); for (let i = 0; i < cuts; i++) k.cushion([0.013, 0.008, 0.07], [x1 - len * ((i + 0.5) / cuts), y + s * 0.935, -0.02], 0.3, { surface: 'fabric', colour: '#e6bd84', rot: [0, 0.35, 0] });
  // Cut slices lie where they fell, each on the edge of the one before.
  const step = n > 1 ? Math.min(0.034, Math.max(0.012, (w / 2 - 0.13 - x1) / (n - 1))) : 0, tilt = Math.atan(0.0135 / Math.max(step, 0.012)), far = Math.max(x1 + 0.012 + step * (n - 1), Math.min(w / 2 - 0.15, x1 + 0.03 + step * (n - 1)));
  for (let i = 0; i < n; i++) { const m = place([far - i * step, t + 0.0068 + (i ? 0.001 : 0), -0.025 + (i % 2) * 0.006], [0, UP, 0]).multiply(place([0, 0, 0], [UP - (i ? tilt : 0), 0, 0])); k.extrude(slice(s * 0.94), 0.012, [0, 0, 0], { ...loaf, matrix: m }).extrude(slice(s * 0.94, 0.007), 0.0132, [0, 0, 0], { surface: 'fabric', colour: CRUMB, matrix: m }); }
  const kz = 0.062, kx = w / 2 - 0.075, steel = { surface: 'chrome', colour: 'chalk' } as const;
  k.extrude([[0, 0.009], [-0.13, 0.009], [-0.145, 0.002], [-0.13, -0.007], [0, -0.009]], 0.0022, [kx - 0.03, t + 0.004, kz], { ...steel, rot: [-UP, 0, 0] }).box([0.085, 0.013, 0.02], [kx + 0.008, t + 0.0068, kz], { surface: 'wood', colour: 2, round: 0.005 });
  for (const o of [-0.018, 0.014]) k.cylinder(0.003, 0.003, 0.001, [kx + 0.008 + o, t + 0.0136, kz], { ...steel, sides: 6, round: 0 });
  const rand = rng(12); for (let i = 0; i < 6; i++) k.box([0.004, 0.003, 0.004], [x1 + 0.03 + rand() * Math.max(0.02, w / 2 - x1 - 0.08), t + 0.0015, 0.045 + rand() * 0.006], { ...loaf, rot: [0, rand() * 3, 0], round: 0 });
});

const jars = (s: Record<string, number>) => { const n = 2 + Math.round(3 * val(s, 'jars')); return { w: n * 0.114, d: 0.12, h: 0.15 + 0.1 * val(s, 'height') }; };
piece({
  id: 'jar-row', name: 'Row of jars', category: 'clutter', mount: 'surface', price: 15,
  parts: ['Jars', 'Lids', 'Labels and pattern'], look: look('tide', 'oak', 'cream'), printable: true, printSlot: 2, ...sized(jars),
  sliders: [{ id: 'jars', name: 'Jars', def: 0.35, low: 'Two', high: 'Five' }, { id: 'height', name: 'Height', def: 0.5, low: 'Squat', high: 'Tall' }, { id: 'steps', name: 'Steps', def: 0.6, low: 'All alike', high: 'Family' }], tags: ['kitchen'],
}, (k) => {
  const { w, h } = jars(k.look.shape), n = Math.round(w / 0.114), step = k.s('steps') * 0.52;
  let x = -w / 2; const size = Array.from({ length: n }, (_, i) => 1 - step * (i / Math.max(1, n - 1))), spare = (w - size.reduce((s, q) => s + 0.106 * (0.55 + 0.45 * q), 0)) / n;
  for (const [i, q] of size.entries()) {
    const r = 0.053 * (0.55 + 0.45 * q), tall = h * q - 0.036, cx = x + r + spare / 2, z = (i % 2) * 0.006; x += r * 2 + spare;
    k.lathe([[r - 0.005, 0], [r, 0.008]], [cx, 0, z], { surface: 'ceramic', colour: 0, sides: 18 }).geometry(wrapped([[r, 0.008], [r, tall - 0.008], [r * 0.93, tall]], 18), { surface: 'ceramic', colour: 0, print: true, matrix: place([cx, 0, z]) });
    k.lathe([[r * 0.97, 0], [r * 0.99, 0.014], [r * 0.9, 0.018], [0, 0.019]], [cx, tall - 0.001, z], { surface: 'wood', colour: 1, sides: 18 }); ball(k, 0.0115, [cx, tall + 0.025, z], { surface: 'wood', colour: 1 }, [1, 0.85, 1]);
    // An oval enamel label, bent to the jar, with a line of writing too small to read.
    const lw = r * 0.56, lh = Math.min(tall * 0.23, r * 0.55), oval = (g: number): [number, number][] => Array.from({ length: 14 }, (_, j) => [Math.cos((j / 14) * Math.PI * 2) * lw * g, Math.sin((j / 14) * Math.PI * 2) * lh * g]);
    k.extrude(oval(1.07), 0.012, [cx, tall * 0.52, z + r - 0.0052], { surface: 'paint', colour: 'ink' }).extrude(oval(1), 0.0125, [cx, tall * 0.52, z + r - 0.005], { surface: 'paint', colour: 2 });
    for (const [o, l] of [[0.14, 0.95], [-0.26, 0.55]]) k.box([lw * l, Math.max(0.0022, lh * 0.13), 0.001], [cx, tall * 0.52 + lh * o, z + r + 0.0013], { surface: 'paint', colour: 'ink', round: 0 });
  }
});

const tree = (s: Record<string, number>) => { const w = 0.225 + 0.05 * val(s, 'size'); return { w, d: w, h: 0.32 + 0.09 * val(s, 'height') }; };
piece({
  id: 'mug-tree', name: 'Mug tree', category: 'clutter', mount: 'surface', price: 14,
  parts: ['Mugs', 'Other mugs and pattern', 'Tree'], look: look('coral', 'cream', 'oak'), printable: true, printSlot: 1, ...sized(tree),
  sliders: [{ id: 'mugs', name: 'Mugs', def: 0.8, low: 'Two left', high: 'All six' }, { id: 'height', name: 'Height', def: 0.4 }, { id: 'size', name: 'Mug size', def: 0.45, low: 'Espresso', high: 'Builder’s tea' }],
  uses: [{ id: 'favourite', label: 'Find the good mug', anim: 'drink', spot: { x: 0, z: 0.6 }, face: Math.PI, gives: { rest: 7 }, minutes: 12 }], tags: ['tea', 'kitchen'],
}, (k) => {
  const { h } = tree(k.look.shape), wood = { surface: 'wood', colour: 2 } as const, g = 0.72 + 0.34 * k.s('size'), r = 0.038 * g, mh = 0.078 * g, n = 2 + Math.round(4 * k.s('mugs')), out = 0.036 + r * 0.95;
  k.lathe([[0, 0], [0.078, 0], [0.08, 0.005], [0.077, 0.014], [0.03, 0.02], [0.011, 0.028]], [0, 0, 0], { ...wood, sides: 24 }).cylinder(0.009, 0.011, h - 0.045, [0, 0.02 + (h - 0.045) / 2, 0], { ...wood, sides: 10 }); ball(k, 0.017, [0, h - 0.016, 0], wood);
  for (let i = 0; i < 6; i++) {
    const high = i < 3, y = high ? h - 0.075 : h * 0.5 - 0.005, a = (i % 3) * (Math.PI * 2 / 3) + (high ? 0.35 : 1.4), sx = Math.sin(a), sz = Math.cos(a);
    k.tube([[0, y - 0.012, 0], [sx * (out + 0.022), y + 0.024, sz * (out + 0.022)]], 0.0052, { ...wood, sides: 6 });
    if (i >= n) continue;
    // Hung by the handle: the arm goes through it, so the mug lies on its side across the arm.
    const other = i % 2 === 1, m = place([sx * out, y + 0.014 - r - 0.019 * g, sz * out], [0, a, 0]).multiply(place([mh / 2, 0, 0], [0, 0, UP])), body = { surface: 'ceramic', colour: (other ? 1 : 0) as Colour, matrix: m } as const;
    k.geometry(wrapped([[r * 0.86, 0], [r, 0.006], [r, mh - 0.004]], 13), { ...body, print: !other }).lathe([[0, 0], [r * 0.86, 0]], [0, 0, 0], { ...body, sides: 13 });
    k.lathe([[r, mh - 0.005], [r * 1.01, mh], [r * 0.91, mh], [r * 0.84, 0.008], [0, 0.007]], [0, 0, 0], { ...body, colour: other ? 0 : 1, sides: 13 });
    k.tube([[r * 0.94, mh * 0.8, 0], [r + 0.027 * g, mh * 0.52, 0], [r * 0.94, mh * 0.2, 0]], 0.0048 * g, { ...body, sides: 5 });
  }
});
