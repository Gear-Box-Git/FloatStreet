import { BufferAttribute, BufferGeometry, SphereGeometry } from 'three';
import type { Kit, PartOptions } from '@/art/contracts';
import { handle, place, tap } from '@/art/parts';
import { piece, sized, val } from '@/art/piece';
import { rng } from '@/core/util';
import { look } from '@/data/palette';

type Vec = [number, number, number];
const UP = Math.PI / 2, WATER = '#bfe0de';

/** Skin over a stack of rings, each a closed loop that starts at the front and turns towards +x. Runs up the outside, then down the inside. */
function loft(rings: Vec[][]): BufferGeometry {
  const n = rings[0].length, pos: number[] = [], uv: number[] = [], index: number[] = [];
  const girth = rings.reduce((most, r) => Math.max(most, r.reduce((s, p, i) => s + Math.hypot(...p.map((v, j) => v - r[(i + 1) % n][j])), 0)), 0);
  rings.forEach((r, i) => { for (let j = 0; j <= n; j++) { const p = r[j % n]; pos.push(...p); uv.push((j / n) * girth, p[1]); if (i && j) { const b = i * (n + 1) + j, a = b - n - 1; index.push(a - 1, a, b, a - 1, b, b - 1); } } });
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(index); g.computeVertexNormals();
  // The first and last column are the same line, so give them the same normal and the join vanishes.
  const m = g.attributes.normal; for (let i = 0; i < rings.length; i++) { const a = i * (n + 1), b = a + n, v = [m.getX(a) + m.getX(b), m.getY(a) + m.getY(b), m.getZ(a) + m.getZ(b)], l = Math.hypot(...v) || 1; for (const q of [a, b]) m.setXYZ(q, v[0] / l, v[1] / l, v[2] / l); }
  return g;
}
/** Loop between an oval (`square` 1) and a soft rectangle (towards 0.4). */
const ring = (rx: number, rz: number, y: number | ((x: number) => number), square: number, n: number, z = 0): Vec[] => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), x = Math.sign(s) * Math.abs(s) ** square * rx;
  return [x, typeof y === 'number' ? y : y(x), z + Math.sign(c) * Math.abs(c) ** square * rz];
});
/** Cross-head tap on a short pillar. */
function cross(k: Kit, at: Vec, h: number, colour: PartOptions['colour']): void {
  const o = { surface: 'chrome', colour } as const, [x, y, z] = at;
  k.cylinder(0.011, 0.016, h, [x, y + h / 2, z], { ...o, sides: 10 }).cylinder(0.006, 0.006, 0.05, [x, y + h, z], { ...o, rot: [0, 0, UP], sides: 6 }).cylinder(0.006, 0.006, 0.05, [x, y + h, z], { ...o, rot: [UP, 0, 0], sides: 6 }).sphere(0.01, [x, y + h + 0.004, z], { surface: 'ceramic', colour: 'white' });
}
const bottle = (k: Kit, at: Vec, h: number, colour: PartOptions['colour'], cap: PartOptions['colour'], r = 0.022) =>
  k.lathe([[r, 0], [r, h * 0.68], [r * 0.45, h * 0.8]], at, { surface: 'plastic', colour, sides: 10 }).lathe([[r * 0.5, h * 0.78], [r * 0.5, h], [0, h]], at, { surface: 'plastic', colour: cap, sides: 8 });

const cubicle = (s: Record<string, number>) => { const w = 0.82 + 0.4 * val(s, 'width'); return { w, d: 0.82 + 0.2 * val(s, 'width'), h: 2.1 }; };
piece({
  id: 'shower', name: 'Corner shower', category: 'bathroom', mount: 'floor', price: 150,
  parts: ['Tiles', 'Tray and pattern', 'Fittings'], look: look('mint', 'white', 'chalk'), printable: true, printSlot: 1, ...sized(cubicle),
  sliders: [{ id: 'width', name: 'Width', def: 0.45 }, { id: 'glass', name: 'Glass', def: 0.4, low: 'One screen', high: 'All the way round' }, { id: 'head', name: 'Shower head', def: 0.5, low: 'A drizzle', high: 'A downpour' }],
  uses: [{ id: 'shower', label: 'Have a quick shower', anim: 'wash', spot: { x: 0, z: 0.04, y: 0.075 }, face: 0, gives: { rest: 18 }, minutes: 15 }], tags: ['water'],
}, (k) => {
  const { w, d, h } = cubicle(k.look.shape), white = { surface: 'ceramic', colour: 1 } as const, steel = { surface: 'chrome', colour: 2 } as const, t = 0.03, g = k.s('glass'), x0 = -w / 2, z0 = -d / 2, ty = 0.1, top = 1.98;
  // Tray with a raised lip, and tiled panels where the two walls are.
  k.box([w, 0.07, d], [0, 0.035, 0], { ...white, round: 0.012 }).box([w - 0.14, 0.004, d - 0.14], [0.005, 0.072, 0.005], { ...white, shade: -0.1, round: 0 });
  for (const s of [-1, 1]) k.box([w, 0.045, 0.055], [0, 0.083, s * (d / 2 - 0.0275)], { ...white, round: 0.016 }).box([0.055, 0.045, d - 0.05], [s * (w / 2 - 0.0275), 0.083, 0], { ...white, round: 0.016 });
  k.cylinder(0.042, 0.045, 0.006, [0.02, 0.077, 0.02], { ...steel, sides: 18, round: 0.002 }).cylinder(0.026, 0.026, 0.002, [0.02, 0.081, 0.02], { surface: 'rubber', colour: 'slate', sides: 14, round: 0 });
  k.box([w, h - ty, t], [0, ty + (h - ty) / 2, z0 + t / 2], { surface: 'tile', colour: 0, print: true, round: 0 }).box([t, h - ty, d - t], [x0 + t / 2, ty + (h - ty) / 2, t / 2], { surface: 'tile', colour: 0, print: true, round: 0 });
  k.box([w + 0.004, 0.022, t + 0.008], [0, h - 0.008, z0 + t / 2 + 0.002], { ...white, round: 0.005 }).box([t + 0.008, 0.022, d], [x0 + t / 2 + 0.002, h - 0.008, 0], { ...white, round: 0.005 }).box([0.014, h - ty, t + 0.004], [w / 2 - 0.006, ty + (h - ty) / 2, z0 + t / 2], { ...steel, round: 0 }).box([t + 0.004, h - ty, 0.014], [x0 + t / 2, ty + (h - ty) / 2, d / 2 - 0.006], { ...steel, round: 0 });
  // Glass down the right side, then as much of the front as they like. The way in is what is left.
  const pane = (len: number, at: Vec, turn: boolean) => k.box(turn ? [0.008, top - ty, len] : [len, top - ty, 0.008], at, { surface: 'glass', colour: 'sky', round: 0 });
  const gx = w / 2 - 0.028, gz = d / 2 - 0.028, y = (top + ty) / 2;
  pane(d - t - 0.03, [gx, y, t / 2 - 0.012], true); k.box([0.022, 0.024, d - t], [gx, top, t / 2 - 0.014], { ...steel, round: 0.004 }).box([0.018, 0.014, d - t], [gx, ty + 0.008, t / 2 - 0.014], { ...steel, round: 0 }).box([0.022, top - ty, 0.022], [gx, y, gz], { ...steel, round: 0.004 });
  if (g > 0.12) {
    const len = (w - 0.06) * (0.28 + 0.24 * g), door = g > 0.75;
    pane(len, [gx - len / 2, y, gz], false); k.box([door ? w - 0.04 : len, 0.024, 0.022], [gx - (door ? w - 0.05 : len) / 2, top, gz], { ...steel, round: 0.004 }).box([len, 0.014, 0.018], [gx - len / 2, ty + 0.008, gz], { ...steel, round: 0 }).box([0.014, top - ty, 0.014], [gx - len, y, gz], { ...steel, round: 0 });
    if (door) { const l2 = w - 0.07 - len; pane(l2, [gx - len - l2 / 2 - 0.004, y, gz - 0.016], false); k.box([0.014, top - ty, 0.016], [gx - len - 0.012, y, gz - 0.016], { ...steel, round: 0 }).box([0.016, 0.34, 0.016], [gx - len - 0.05, 1.05, gz + 0.022], { ...steel, round: 0.005 }); for (const s of [-1, 1]) k.box([0.01, 0.01, 0.036], [gx - len - 0.05, 1.05 + s * 0.14, gz + 0.004], { ...steel, round: 0 }); }
  }
  const sx = 0, sz = z0 + t, r = 0.05 + 0.09 * k.s('head'), reach = 0.3;
  k.box([0.2, 0.034, 0.034], [sx, 1.02, sz + 0.05], { ...steel, round: 0.012 });
  for (const s of [-1, 1]) k.cylinder(0.02, 0.022, 0.034, [sx + s * 0.115, 1.02, sz + 0.05], { ...steel, rot: [0, 0, UP], sides: 12 }).cylinder(0.012, 0.018, 0.04, [sx + s * 0.07, 1.02, sz + 0.018], { ...steel, rot: [UP, 0, 0], sides: 10 });
  k.tube([[sx, 1.03, sz + 0.05], [sx, 1.86, sz + 0.05], [sx, 1.95, sz + 0.09], [sx, 1.96, sz + reach - 0.05], [sx, 1.93, sz + reach]], 0.0105, { ...steel, sides: 8 });
  k.lathe([[0, -0.012], [r - 0.004, -0.012], [r, -0.006], [r * 0.94, 0.003], [0.024, 0.012], [0.012, 0.026]], [sx, 1.9, sz + reach], { ...steel, sides: 24 }).cylinder(r * 0.86, r * 0.86, 0.002, [sx, 1.887, sz + reach], { surface: 'rubber', colour: 'slate', sides: 22, round: 0 });
  // Handset in its cradle, with its hose.
  k.box([0.03, 0.036, 0.05], [sx, 1.42, sz + 0.068], { ...steel, round: 0.008 }).cylinder(0.011, 0.009, 0.15, [sx, 1.43, sz + 0.1], { ...steel, rot: [0.35, 0, 0], sides: 10 }).cylinder(0.034, 0.026, 0.022, [sx, 1.51, sz + 0.132], { ...steel, rot: [1.35, 0, 0], sides: 16 });
  k.tube([[sx, 1.36, sz + 0.075], [sx + 0.05, 1.12, sz + 0.09], [sx + 0.1, 0.78, sz + 0.075], [sx + 0.06, 0.74, sz + 0.06], [sx + 0.03, 1.0, sz + 0.05]], 0.0065, { surface: 'chrome', colour: 'pebble', sides: 6 });
  // Corner shelf with the good shampoo.
  k.extrude([[0, 0], [0.17, 0], [0.16, 0.07], [0.12, 0.12], [0.07, 0.16], [0, 0.17]], 0.012, [x0 + t, 1.16, z0 + t], { surface: 'glass', colour: 'white', rot: [UP, 0, 0] });
  bottle(k, [x0 + t + 0.045, 1.166, z0 + t + 0.09], 0.17, 'marigold', 'white'); bottle(k, [x0 + t + 0.1, 1.166, z0 + t + 0.045], 0.14, 'coral', 'white', 0.026);
  k.anchor('steam', [0, 1.4, 0]);
});

const rollTop = (s: Record<string, number>) => ({ w: 1.5 + 0.35 * val(s, 'length'), d: 0.76, h: 0.79 + 0.04 * val(s, 'slipper') });
piece({
  id: 'bath-tub', name: 'Roll-top bath', category: 'bathroom', mount: 'floor', price: 190,
  parts: ['Outside', 'Enamel and pattern', 'Taps and feet'], look: look('harbour', 'white', 'sun'), printable: true, printSlot: 1, ...sized(rollTop),
  sliders: [{ id: 'length', name: 'Length', def: 0.5 }, { id: 'slipper', name: 'Back', def: 0.3, low: 'Level', high: 'Slipper' }, { id: 'bubbles', name: 'Bubbles', def: 0.45, low: 'Plain', high: 'Far too many' }],
  uses: [{ id: 'soak', label: 'Soak like a duchess', anim: 'sit-relax', spot: { x: -0.36, z: 0, y: 0.24 }, face: Math.PI / 2, gives: { rest: 28 }, minutes: 60, fromChair: false }], tags: ['water'],
}, (k) => {
  const { w, d } = rollTop(k.look.shape), a = w / 2, b = d / 2, n = 26, q = 0.82, lift = k.s('slipper') * 0.21, brass = { surface: 'chrome', colour: 2 } as const, rand = rng(9), sea = 0.5;
  // Higher parts of the side rise more towards the head end.
  const at = (sx: number, sz: number, y: number, square = q): Vec[] => ring(a * sx, b * sz, (x) => y + lift * Math.max(0, (y - 0.3) / 0.3) * Math.max(0, -x / a) ** 2, square, n);
  k.geometry(loft([at(0.52, 0.42, 0.115), at(0.68, 0.6, 0.12), at(0.76, 0.71, 0.18), at(0.84, 0.82, 0.32), at(0.905, 0.89, 0.48), at(0.94, 0.915, 0.578)]), { surface: 'ceramic', colour: 0, print: true });
  k.geometry(loft([at(0.93, 0.9, 0.572), at(0.985, 0.975, 0.572), at(1, 1, 0.588), at(0.99, 0.985, 0.606), at(0.95, 0.925, 0.61), at(0.905, 0.87, 0.59), at(0.88, 0.835, sea - 0.02)]), { surface: 'ceramic', colour: 1 });
  k.geometry(loft([ring(a * 0.89, b * 0.845, sea, q, n), ring(0.0001, 0.0001, sea, q, n)]), { surface: 'ceramic', colour: WATER });
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const px = x * a * 0.55, pz = z * b * 0.62;
    k.tube([[px * 0.94, 0.21, pz * 0.93], [px * 1.07, 0.12, pz * 1.2], [px * 1.03, 0.028, pz * 1.13]], 0.021, { ...brass, sides: 5 });
    for (const [r, at, by] of [[0.032, [px * 1.055, 0.028, pz * 1.2], [1.15, 0.88, 1.15]], [0.034, [px * 0.96, 0.2, pz * 1.02], [1.3, 1.1, 0.7]]] as [number, Vec, Vec][]) k.geometry(new SphereGeometry(r, 7, 4), { ...brass, matrix: place(at, [0, 0, 0], 'YXZ', by) });
  }
  // Pipes come up from the floor, so the bath can stand anywhere.
  const tx = a * 0.42, tz = -b * 0.99;
  for (const s of [-1, 1]) { k.cylinder(0.0105, 0.0105, 0.64, [tx + s * 0.075, 0.32, tz - 0.012], { ...brass, sides: 8 }).cylinder(0.024, 0.026, 0.01, [tx + s * 0.075, 0.005, tz - 0.012], { ...brass, sides: 14, round: 0 }); cross(k, [tx + s * 0.075, 0.64, tz - 0.012], 0.06, 2); }
  k.cylinder(0.012, 0.012, 0.15, [tx, 0.645, tz - 0.012], { ...brass, rot: [0, 0, UP], sides: 9 }).tube([[tx, 0.645, tz - 0.012], [tx, 0.75, tz + 0.01], [tx, 0.765, tz + 0.09], [tx, 0.7, tz + 0.13]], 0.0115, { ...brass, sides: 7 });
  const count = Math.round(22 * k.s('bubbles')), spread = 0.35 + 0.65 * k.s('bubbles');
  for (let i = 0; i < count; i++) { const r = 0.032 + rand() * 0.042, x = -a * 0.78 + rand() * a * 1.5 * spread, z = (rand() * 2 - 1) * b * 0.68 * Math.sqrt(Math.max(0.1, 1 - (x / (a * 0.86)) ** 2)); k.geometry(new SphereGeometry(r, 7, 3, 0, Math.PI * 2, 0, Math.PI * 0.55), { surface: 'paper', colour: '#fbfdfd', matrix: place([x, sea + rand() * 0.014, z]) }); }
  // The owner of the bath.
  const duck = place([a * 0.58, sea, 0.06], [0, 0.7, 0]), y = { surface: 'plastic', colour: 'sun', matrix: duck } as const;
  k.geometry(new SphereGeometry(0.042, 9, 5).scale(0.85, 0.75, 1.15).translate(0, 0.022, 0), y).geometry(new SphereGeometry(0.026, 8, 5).translate(0, 0.07, 0.024), y).box([0.024, 0.008, 0.022], [0, 0.066, 0.053], { ...y, colour: 'orange', round: 0.003 }).box([0.03, 0.022, 0.02], [0, 0.046, -0.044], { ...y, rot: [0.6, 0, 0], round: 0.006 });
  k.anchor('steam', [-w * 0.15, 0.66, 0]);
});

const sink = (s: Record<string, number>) => ({ w: 0.5 + 0.28 * val(s, 'width'), d: 0.46, h: Math.max(0.98, 0.885 + 0.3 * val(s, 'splash')) });
piece({
  id: 'basin-pedestal', name: 'Pedestal basin', category: 'bathroom', mount: 'floor', price: 58,
  parts: ['Basin', 'Pedestal', 'Taps'], look: look('white', 'white', 'sun'), ...sized(sink),
  sliders: [{ id: 'width', name: 'Width', def: 0.45 }, { id: 'pedestal', name: 'Pedestal', def: 0.4, low: 'Slim', high: 'Stout' }, { id: 'splash', name: 'Splashback', def: 0.25, low: 'None', high: 'Tall' }],
  uses: [{ id: 'freshen', label: 'Splash your face', anim: 'wash', spot: { x: 0, z: 0.52 }, face: Math.PI, gives: { rest: 9 }, minutes: 10 }], tags: ['water'],
}, (k) => {
  const { w, d } = sink(k.look.shape), n = 28, a = w / 2, b = d / 2, p = 0.075 + 0.035 * k.s('pedestal'), white = { surface: 'ceramic', colour: 0 } as const, q = 0.5, bx = a * 0.76, bz = 0.135, z = 0.035, rim = 0.86;
  k.lathe([[p * 1.42, 0], [p * 1.45, 0.012], [p * 1.38, 0.03], [p * 1.08, 0.05], [p, 0.1], [p * 0.88, 0.4], [p * 0.98, 0.62], [p * 1.28, 0.74]], [0, 0, 0], { surface: 'ceramic', colour: 1, sides: 24, matrix: place([0, 0, -0.03], [0, 0, 0], 'YXZ', [1.15, 1, 1]) });
  k.lathe([[p * 1.01, 0], [p * 1.06, 0.008], [p * 1.0, 0.016]], [0, 0.6, 0], { surface: 'ceramic', colour: 1, shade: -0.05, sides: 24, matrix: place([0, 0, -0.03], [0, 0, 0], 'YXZ', [1.15, 1, 1]) });
  k.geometry(loft([ring(p * 1.1, p, 0.7, 0.9, n, -0.03), ring(a * 0.62, b * 0.6, 0.725, 0.75, n, -0.02), ring(a * 0.88, b * 0.88, 0.775, 0.6, n), ring(a * 0.97, b * 0.97, 0.815, q, n), ring(a, b, 0.832, q, n), ring(a, b, rim - 0.01, q, n), ring(a * 0.98, b * 0.98, rim, q, n), ring(bx * 1.06, bz * 1.1, rim, 0.8, n, z), ring(bx, bz, rim - 0.008, 0.85, n, z), ring(bx * 0.86, bz * 0.84, rim - 0.07, 0.9, n, z), ring(bx * 0.5, bz * 0.45, rim - 0.105, 1, n, z), ring(0.0001, 0.0001, rim - 0.11, 1, n, z)]), white);
  k.cylinder(0.02, 0.022, 0.004, [0, rim - 0.106, z], { surface: 'chrome', colour: 2, sides: 14, round: 0 });
  const back = -b + 0.05; tap(k, [0, rim, back], 0.11, 0.105, 2); for (const s of [-1, 1]) cross(k, [s * Math.min(0.12, a * 0.42), rim, back], 0.042, 2);
  const up = 0.3 * k.s('splash'); if (up > 0.03) k.box([w * 0.94, up + 0.03, 0.02], [0, rim - 0.01 + (up + 0.03) / 2, -b + 0.01], { ...white, round: 0.009 });
  k.box([0.07, 0.02, 0.045], [a * 0.72, rim + 0.009, back + 0.01], { surface: 'plastic', colour: 'blush', round: 0.008, rot: [0, 0.3, 0] });
});

const ladder = (s: Record<string, number>) => ({ w: 0.46 + 0.36 * val(s, 'width'), d: 0.13, h: 0.65 + 0.6 * val(s, 'height') });
piece({
  id: 'towel-rail', name: 'Towel rail', category: 'bathroom', mount: 'wall', price: 34,
  parts: ['Towels', 'Stripe and pattern', 'Rail'], look: look('coral', 'cream', 'chalk'), printable: true, printSlot: 1, ...sized(ladder),
  sliders: [{ id: 'width', name: 'Width', def: 0.4 }, { id: 'height', name: 'Height', def: 0.5 }, { id: 'towels', name: 'Towels', def: 0.5, low: 'One', high: 'Three' }],
  uses: [{ id: 'dry', label: 'Borrow a warm towel', anim: 'work-hands', spot: { x: 0, z: 0.6 }, face: Math.PI, gives: { rest: 7 }, minutes: 6 }], tags: ['soft'],
}, (k) => {
  const { w, h } = ladder(k.look.shape), n = Math.max(4, Math.round(h / 0.17)), z = 0.072, steel = { surface: 'chrome', colour: 2 } as const, y = (i: number) => h - 0.05 - i * (h - 0.13) / (n - 1), towels = 1 + Math.round(2 * k.s('towels')), iw = w - 0.09;
  for (const s of [-1, 1]) { k.cylinder(0.0145, 0.0145, h - 0.02, [s * (w / 2 - 0.015), h / 2, z], { ...steel, sides: 12, round: 0.004 }); for (const q of [0.09, h - 0.13]) k.cylinder(0.009, 0.009, z, [s * (w / 2 - 0.015), q, z / 2], { ...steel, rot: [UP, 0, 0], sides: 8 }).cylinder(0.02, 0.022, 0.008, [s * (w / 2 - 0.015), q, 0.004], { ...steel, rot: [UP, 0, 0], sides: 12, round: 0 }); }
  for (let i = 0; i < n; i++) k.cylinder(0.0095, 0.0095, w - 0.03, [0, y(i), z], { ...steel, rot: [0, 0, UP], sides: 8 });
  /** A folded towel over rung `i`: front hangs lower than back, edges rounded, a stripe near the hem. */
  const towel = (i: number, x: number, tw: number, long: number, shade: number, swap: boolean) => {
    const t = 0.02, r = 0.012, top = y(i), f = Math.min(long, top - 0.03), b = f * 0.72, arc = (rad: number, from: number, to: number): [number, number][] => Array.from({ length: 7 }, (_, j) => { const a = from + (to - from) * (j / 6); return [Math.cos(a) * rad, Math.sin(a) * rad]; });
    const line: [number, number][] = [[r + t, -f], ...arc(r + t, 0, Math.PI), [-r - t, -b], [-r, -b], ...arc(r, Math.PI, 0), [r, -f]];
    k.extrude(line, tw, [x, top, z], { surface: 'fabric', colour: swap ? 1 : 0, shade, print: !swap, rot: [0, -UP, 0], round: 0.005 });
    for (const [q, l] of [[0.075, 0.03], [0.12, 0.009]]) k.box([tw + 0.001, l, 0.003], [x, top - f + q, z + r + t + 0.0008], { surface: 'fabric', colour: swap ? 0 : 1, round: 0 });
  };
  const big = iw * (towels > 1 ? 0.5 : 0.8); towel(0, towels > 1 ? -iw / 2 + big / 2 + 0.005 : 0, big, h * 0.62, 0, false);
  if (towels > 1) towel(1, iw / 2 - iw * 0.21, iw * 0.38, h * 0.42, 0, true);
  if (towels > 2) towel(n - 2, -iw * 0.06, iw * 0.62, 0.3, 0.1, false);
});

const cabinet = (s: Record<string, number>) => ({ w: 0.42 + 0.5 * val(s, 'width'), d: 0.16, h: 0.5 + 0.3 * val(s, 'height') + (val(s, 'shelf') > 0.5 ? 0.13 : 0) });
piece({
  id: 'bathroom-cabinet', name: 'Mirror cabinet', category: 'bathroom', mount: 'wall', price: 40,
  parts: ['Cabinet', 'Glass tint', 'Handles'], look: look('white', '#b9d0da', 'sun'), ...sized(cabinet),
  sliders: [{ id: 'width', name: 'Width', def: 0.45 }, { id: 'height', name: 'Height', def: 0.4 }, { id: 'shelf', name: 'Shelf', def: 1, low: 'None', high: 'Toothbrush shelf' }],
  uses: [{ id: 'teeth', label: 'Check your teeth', anim: 'pose', spot: { x: 0, z: 0.66 }, face: Math.PI, gives: { company: 3, purpose: 3 }, minutes: 6 }],
}, (k) => {
  const { w, d, h } = cabinet(k.look.shape), low = k.s('shelf') > 0.5 ? 0.13 : 0, c = { surface: 'paint', colour: 0 } as const, H = h - low, y = low + H / 2, doors = w > 0.55 ? 2 : 1, dw = (w - 0.012) / doors, f = d - 0.022;
  k.box([w - 0.008, H - 0.03, d - 0.036], [0, y, (d - 0.036) / 2], { ...c, shade: -0.1, round: 0.004 }).box([w + 0.01, 0.026, d + 0.005], [0, h - 0.013, d / 2], { ...c, round: 0.008 });
  for (let i = 0; i < doors; i++) {
    const x = (i - (doors - 1) / 2) * dw, dh = H - 0.036, fr = 0.034, my = y - 0.012, gw = dw - fr * 2, gh = dh - fr * 2;
    for (const s of [-1, 1]) k.box([fr, dh, 0.024], [x + s * (dw / 2 - fr / 2 - 0.002), my, f], { ...c, round: 0.006 }).box([dw - fr * 2, fr, 0.024], [x, my + s * (dh / 2 - fr / 2), f], { ...c, round: 0.006 });
    k.box([gw + 0.004, gh + 0.004, 0.008], [x, my, f + 0.001], { surface: 'screen', colour: 1, shade: 0.12, round: 0 });
    // Slanted glints, as on the big mirror.
    const lean = Math.min(gw, gh) * 0.24; for (const [o, t] of [[-0.03, 0.036], [0.025, 0.013]]) k.extrude([[o - t / 2 - lean / 2, -lean], [o + t / 2 - lean / 2, -lean], [o + t / 2 + lean / 2, lean], [o - t / 2 + lean / 2, lean]], 0.001, [x, my + gh * 0.08, f + 0.0056], { surface: 'screen', colour: 1, shade: 0.5 });
    handle(k, x + (doors > 1 ? (i ? -1 : 1) : 1) * (dw / 2 - fr / 2 - 0.002), my - dh * 0.18, f + 0.01, 0.09, 2, true);
  }
  if (!low) return;
  k.box([w, 0.018, d - 0.01], [0, 0.009, (d - 0.01) / 2], { ...c, round: 0.006 }).box([w - 0.02, low, 0.012], [0, low / 2 + 0.006, 0.006], { ...c, shade: -0.06, round: 0 });
  for (const s of [-1, 1]) k.box([0.016, low + 0.01, d - 0.045], [s * (w / 2 - 0.009), low / 2 + 0.005, (d - 0.045) / 2], { ...c, round: 0.003 });
  k.tube([[-w / 2 + 0.012, 0.045, d - 0.02], [w / 2 - 0.012, 0.045, d - 0.02]], 0.0045, { surface: 'chrome', colour: 2, sides: 7 }); for (const s of [-1, 1]) k.box([0.008, 0.034, 0.008], [s * (w / 2 - 0.014), 0.031, d - 0.02], { surface: 'chrome', colour: 2, round: 0 });
  const mx = -w / 2 + 0.075; k.lathe([[0, 0], [0.026, 0], [0.03, 0.058], [0.027, 0.058], [0.024, 0.02]], [mx, 0.018, 0.075], { surface: 'ceramic', colour: 'sky', sides: 14 });
  for (const [t, col] of [[-0.2, 'coral'], [0.24, 'teal']] as const) k.box([0.007, 0.088, 0.005], [mx + t * 0.05, 0.075, 0.075], { surface: 'plastic', colour: col, rot: [0, 0, -t], round: 0 }).box([0.011, 0.02, 0.01], [mx + t * 0.255, 0.113, 0.077], { surface: 'plastic', colour: 'white', rot: [0, 0, -t], round: 0 });
  bottle(k, [w / 2 - 0.07, 0.018, 0.075], 0.092, 'sage', 'white', 0.02); bottle(k, [w / 2 - 0.12, 0.018, 0.065], 0.076, 'marigold', 'oak', 0.018);
});

const mat = (s: Record<string, number>) => ({ w: 0.62 + 0.5 * val(s, 'width'), d: 0.42 + 0.28 * val(s, 'depth'), h: 0.026 });
piece({
  id: 'bath-mat', name: 'Bath mat', category: 'rugs', mount: 'rug', price: 12,
  parts: ['Mat', 'Stripe and pattern', 'Edge'], look: look('mist', 'white', 'white'), printable: true, printSlot: 1, ...sized(mat),
  sliders: [{ id: 'width', name: 'Width', def: 0.4 }, { id: 'depth', name: 'Depth', def: 0.4 }, { id: 'corners', name: 'Corners', def: 0.25, low: 'Square', high: 'Round' }], tags: ['soft'],
}, (k) => {
  const { w, d, h } = mat(k.look.shape), c = 0.02 + (d / 2 - 0.02) * k.s('corners'), lie: Vec = [-UP, 0, 0];
  const loop = (inset: number): [number, number][] => {
    const r = Math.max(0.008, c - inset), pts: [number, number][] = [], n = r > 0.05 ? 7 : 3;
    for (let q = 0; q < 4; q++) for (let i = 0; i <= n; i++) { const a = ((q + i / n) * Math.PI) / 2; pts.push([(q === 0 || q === 3 ? 1 : -1) * (w / 2 - inset - r) + Math.cos(a) * r, (q < 2 ? 1 : -1) * (d / 2 - inset - r) + Math.sin(a) * r]); }
    return pts;
  };
  const cloth = { surface: 'fabric', rot: lie } as const;
  k.extrude(loop(0), 0.018, [0, 0.009, 0], { ...cloth, colour: 2, round: 0.007, holes: [loop(0.028)] });
  // Pile stands a little proud of the binding, with a woven stripe set into it.
  k.extrude(loop(0.02), 0.024, [0, 0.012, 0], { ...cloth, colour: 0, print: true, round: 0.005 });
  k.extrude(loop(0.062), h, [0, h / 2, 0], { ...cloth, colour: 1, round: 0.002, holes: [loop(0.082)] });
});
