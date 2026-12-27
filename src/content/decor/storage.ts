import type { Kit, PartOptions } from '@/art/contracts';
import { books, bush, knob, place } from '@/art/parts';
import { piece, sized, val } from '@/art/piece';
import type { Use } from '@/data/defs';
import { look } from '@/data/palette';
import { basket, cord, gathered, loft, panel, peg, poly, rise, seat, slab, squircle, weave, type Pt, type Vec } from './softwork';

type Shape = Record<string, number>;
type Colour = PartOptions['colour'];
const TAU = Math.PI * 2;
const front = (id: string, label: string, anim: string, z: number, gives: Use['gives'], minutes: number, x = 0): Use => ({ id, label, anim, spot: { x, z }, face: Math.PI, gives, minutes });

const chest = (s: Shape) => ({ w: 0.76 + 0.42 * val(s, 'width'), d: 0.46, h: 0.86 });
piece({
  id: 'chest-drawers', name: 'Chest of drawers', category: 'storage', mount: 'floor', price: 78, top: 0.86,
  parts: ['Chest', 'Drawer fronts', 'Handles'], look: look('oak', 'white', 'ink'), printable: true, printOn: 1, printSlot: 2, ...sized(chest),
  sliders: [{ id: 'width', name: 'Width', def: 0.45 }, { id: 'drawers', name: 'Drawers', def: 0.5, low: 'Deep', high: 'Shallow' }, { id: 'legs', name: 'Lift', def: 0.55, low: 'Plinth', high: 'On legs' }],
  uses: [front('socks', 'Hunt for a matching sock', 'work-hands', 0.6, { purpose: 7 }, 15)], tags: ['clothes', 'storage'],
}, (k) => {
  const { w, d, h } = chest(k.look.shape), wood = { surface: 'wood', colour: 0 } as const, lift = k.s('legs'), up = lift < 0.2 ? 0.07 : 0.08 + 0.12 * lift, rows = 3 + Math.round(k.s('drawers') * 2), body = h - up - 0.03, z = d / 2 - 0.028;
  if (lift < 0.2) k.box([w - 0.07, up, d - 0.08], [0, up / 2, -0.01], { ...wood, shade: -0.3 });
  else for (const x of [-1, 1]) for (const q of [-1, 1]) peg(k, x * (w / 2 - 0.1), q * (d / 2 - 0.09), up + 0.01, 0, 0.045, 0.024);
  k.box([w - 0.02, body, d - 0.04], [0, up + body / 2, -0.015], { ...wood, round: 0.012 });
  k.box([w, 0.032, d], [0, h - 0.016, 0], { ...wood, round: 0.011 });
  // The top row is a pair of small ones; the rest deepen towards the floor.
  const share = Array.from({ length: rows }, (_, i) => 1 + (i / (rows - 1)) * 0.45), unit = (body - 0.04) / share.reduce((a, b) => a + b, 0); let y = h - 0.05;
  share.forEach((q, i) => {
    const dh = q * unit, n = i ? 1 : 2, dw = (w - 0.075) / n;
    for (let j = 0; j < n; j++) {
      const x = (j - (n - 1) / 2) * dw;
      panel(k, [dw - 0.012, dh - 0.014, 0.022], [x, y - dh / 2, z], { surface: 'paint', colour: 1, round: 0.007 });
      if (n === 2) knob(k, x, y - dh / 2, z + 0.011, 2, 0.015); else for (const s of [-1, 1]) knob(k, s * w * 0.27, y - dh / 2, z + 0.011, 2, 0.018);
    }
    y -= dh;
  });
});

const trunk = (s: Shape) => ({ w: 0.95 + 0.4 * val(s, 'width'), d: 0.5, h: 0.46 });
piece({
  id: 'blanket-chest', name: 'Blanket chest', category: 'storage', mount: 'floor', price: 58, top: 0.46,
  parts: ['Chest', 'Panels', 'Fittings'], look: look('walnut', 'tide', 'sun'), printable: true, printOn: 1, printSlot: 2, ...sized(trunk),
  sliders: [{ id: 'width', name: 'Width', def: 0.5 }, { id: 'panels', name: 'Panels', def: 0.5, low: 'One', high: 'Four' }, { id: 'straps', name: 'Metalwork', def: 0.2, low: 'Plain', high: 'Ready for sea' }],
  uses: [seat('perch', 0, 0.06, 0.47, { label: 'Perch', anim: 'sit', gives: { rest: 7 }, minutes: 20 }), front('air', 'Air the blankets', 'work-hands', 0.6, { purpose: 6, rest: 2 }, 15)], tags: ['storage'],
}, (k) => {
  const { w, d, h } = trunk(k.look.shape), wood = { surface: 'wood', colour: 0 } as const, metal = { surface: 'metal', colour: 2 } as const, n = 1 + Math.round(k.s('panels') * 3), sea = k.s('straps'), cell = (w - 0.13) / n, z = d / 2 - 0.022;
  k.box([w - 0.012, 0.065, d - 0.012], [0, 0.0325, 0], { ...wood, round: 0.014, shade: -0.08 });
  k.box([w - 0.045, h - 0.09, d - 0.045], [0, 0.05 + (h - 0.09) / 2, 0], { ...wood, round: 0.008 });
  // Lid with a moulded lip.
  k.box([w - 0.024, 0.03, d - 0.024], [0, h - 0.052, 0], { ...wood, round: 0.008, shade: -0.05 }).box([w, 0.04, d], [0, h - 0.02, 0], { ...wood, round: 0.015 });
  for (const f of [-1, 1]) for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * cell;
    k.box([cell - 0.035, 0.27, 0.01], [x, 0.23, f * (z - 0.0005)], { ...wood, shade: 0.06, round: 0.004 }).box([cell - 0.075, 0.225, 0.01], [x, 0.23, f * (z + 0.0035)], { surface: 'paint', colour: 1, print: true, round: 0.004 });
  }
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.018);
    k.tube([[x, 0.29, -0.075], [x + s * 0.022, 0.265, -0.065], [x + s * 0.03, 0.235, 0], [x + s * 0.022, 0.265, 0.065], [x, 0.29, 0.075]], 0.008, { ...metal, sides: 6 });
    for (const q of [-1, 1]) k.cylinder(0.017, 0.017, 0.012, [x, 0.29, q * 0.075], { ...metal, rot: [0, 0, Math.PI / 2], round: 0, sides: 10 });
    if (sea > 0.35) for (const q of [-1, 1]) for (const y of [0.075, h - 0.075]) k.box([0.075, 0.075, 0.012], [s * (w / 2 - 0.052), y, q * (z + 0.002)], { ...metal, round: 0.003 }).box([0.012, 0.075, 0.075], [s * (w / 2 - 0.02), y, q * (z - 0.034)], { ...metal, round: 0.003 });
    if (sea > 0.7) { const p = s * (w / 2 - 0.13); k.box([0.034, h - 0.06, 0.012], [p, h / 2 - 0.005, z + 0.008], { ...metal, round: 0.003 }).box([0.034, 0.006, d + 0.004], [p, h - 0.0031, 0], { ...metal, round: 0 }); for (const y of [0.1, 0.23, 0.36]) k.sphere(0.007, [p, y, z + 0.015], { ...metal, shade: -0.2 }); }
  }
  k.box([0.065, 0.075, 0.012], [0, h - 0.09, z + 0.008], { ...metal, round: 0.004 }).box([0.014, 0.024, 0.006], [0, h - 0.097, z + 0.014], { surface: 'metal', colour: 'soot', round: 0 });
});

/** A shoe or a boot, heel at -z, standing on y = 0. `tall` 0 is a slip-on. */
function shoe(k: Kit, at: Vec, colour: Colour, tall: number, turn = 0, sole: Colour = 'cream', shade = 0): void {
  const m = place(at, [0, turn, 0]), l = 0.25;
  const ring = (y: number, z0: number, z1: number, w: number): Vec[] => Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * TAU, c = Math.cos(a), t = (c + 1) / 2; return [Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.72 * w * (0.8 + 0.28 * t), y + (y > 0.03 && y < 0.09 ? -0.022 * Math.max(0, t - 0.45) * 2 : 0), z0 + (z1 - z0) * t]; });
  k.geometry(loft([ring(0, -l / 2, l / 2, 0.041), ring(0.016, -l / 2, l / 2, 0.043)]), { surface: 'rubber', colour: sole, matrix: m });
  const up = [ring(0.014, -l / 2 + 0.004, l / 2 - 0.004, 0.039), ring(0.045, -l / 2 + 0.004, l / 2 - 0.02, 0.037), ring(0.08, -l / 2 + 0.008, 0.035, 0.029)];
  if (tall > 0) up.push(ring(0.14, -l / 2 + 0.008, -l / 2 + 0.108, 0.043), ring(tall, -l / 2 - 0.004, -l / 2 + 0.118, 0.051)); else up.push(ring(0.068, -l / 2 + 0.016, 0.022, 0.022));
  k.geometry(loft(up, false), { surface: tall > 0 ? 'rubber' : 'fabric', colour, shade, matrix: m });
  const y = tall > 0 ? tall - 0.012 : 0.06, [z0, z1, r] = tall > 0 ? [-l / 2, -l / 2 + 0.114, 0.049] : [-l / 2 + 0.014, 0.022, 0.024];
  k.geometry(loft([ring(y, z0, z1, r), ring(y + 0.001, z0, z1, r)]), { surface: 'rubber', colour: 'ink', matrix: m });
}
const rack = (s: Shape) => ({ w: 0.62 + 0.4 * val(s, 'width'), d: 0.34, h: 0.33 + 0.2 * (1 + Math.round(val(s, 'tiers') * 2)) });
piece({
  id: 'shoe-rack', name: 'Shoe rack', category: 'storage', mount: 'floor', price: 24,
  parts: ['Rack', 'Boots', 'Shoes'], look: look('oak', 'sun', 'coral'), ...sized(rack),
  sliders: [{ id: 'width', name: 'Width', def: 0.45 }, { id: 'tiers', name: 'Tiers', def: 0.5, low: 'Two', high: 'Four' }, { id: 'shoes', name: 'Shoes', def: 0.6, low: 'Two pairs', high: 'Whole crew' }],
  uses: [front('boots', 'Find the other boot', 'work-hands', 0.5, { purpose: 5 }, 8)], tags: ['hall', 'storage'],
}, (k) => {
  const { w, d } = rack(k.look.shape), wood = { surface: 'wood', colour: 0 } as const, n = 2 + Math.round(k.s('tiers') * 2), top = 0.07 + (n - 1) * 0.2, slots = Math.floor((w - 0.07) / 0.22), cell = (w - 0.07) / slots;
  for (const s of [-1, 1]) for (const z of [-1, 1]) { k.box([0.028, top + 0.04, 0.034], [s * (w / 2 - 0.014), (top + 0.04) / 2, z * (d / 2 - 0.03)], { ...wood, round: 0.007 }); }
  for (let t = 0; t < n; t++) {
    const y = 0.07 + t * 0.2;
    for (const s of [-1, 1]) k.box([0.02, 0.03, d - 0.08], [s * (w / 2 - 0.014), y - 0.02, 0], { ...wood, round: 0 });
    for (let i = 0; i < 4; i++) k.box([w - 0.03, 0.014, 0.05], [0, y - 0.007, -d / 2 + 0.06 + i * ((d - 0.12) / 3)], { ...wood, round: 0 });
  }
  const pair = (slot: number, tier: number, colour: Colour, tall: number, shade = 0, sole: Colour = 'cream') => { const x = -w / 2 + 0.035 + (slot + 0.5) * cell; for (const s of [-1, 1]) shoe(k, [x + s * 0.053, 0.07 + tier * 0.2, 0.005 + s * 0.006], colour, tall, s * 0.05, sole, shade); };
  pair(0, n - 1, 1, 0.255, 0, 'ink'); pair(slots - 1, n - 2, 2, 0);
  // The rest turn up in the order a household would leave them.
  const extra: [Colour, number, Colour][] = [['navy', 0, 'white'], ['bark', 0, 'soot'], [2, 0.35, 'white'], ['fern', 0, 'cream'], ['white', 0, 'cream']], free: [number, number][] = [];
  for (let t = n - 1; t >= 0; t--) for (let i = 0; i < slots; i++) if (!(t === n - 1 && !i) && !(t === n - 2 && i === slots - 1)) free.push([i, t]);
  extra.slice(0, Math.round(k.s('shoes') * 5)).forEach(([c, shade, sole], i) => { const q = free[(i * 2) % free.length + (i * 2 >= free.length && free.length % 2 === 0 ? 1 : 0)]; if (q && i < free.length) pair(q[0], q[1], c, 0, shade, sole); });
});

const glazed = (s: Shape) => ({ w: 0.8 + 0.4 * val(s, 'width'), d: 0.42, h: 1.85 });
piece({
  id: 'glass-cabinet', name: 'Glass-fronted cabinet', category: 'storage', mount: 'floor', price: 125,
  parts: ['Cabinet', 'Inside and doors', 'China'], look: look('tide', 'cream', 'blue'), printable: true, printOn: 1, printSlot: 2, ...sized(glazed),
  sliders: [{ id: 'width', name: 'Width', def: 0.5 }, { id: 'panes', name: 'Panes', def: 0.5, low: 'One sheet', high: 'Cottage' }, { id: 'china', name: 'China', def: 0.6, low: 'Best only', high: 'All of it' }],
  uses: [front('admire', 'Admire the good plates', 'think', 0.6, { purpose: 7 }, 10), front('dust', 'Dust the china', 'work-hands', 0.55, { purpose: 9 }, 25)], tags: ['kitchen', 'storage'],
}, (k) => {
  const { w, d, h } = glazed(k.look.shape), paint = { surface: 'paint', colour: 0 } as const, base = 0.68, iw = w - 0.07, ud = d - 0.07, uz = -0.035, full = k.s('china'), z = d / 2 - 0.02;
  k.box([w - 0.05, 0.07, d - 0.06], [0, 0.035, -0.01], { ...paint, shade: -0.25 });
  k.box([w - 0.02, base - 0.09, d - 0.04], [0, 0.06 + (base - 0.09) / 2, -0.015], { ...paint, round: 0.008 }).box([w, 0.034, d], [0, base - 0.017, 0], { ...paint, round: 0.012 });
  for (const s of [-1, 1]) {
    const dw = (w - 0.05) / 2, x = s * dw / 2, y = 0.36, dh = 0.53;
    k.box([dw - 0.008, dh, 0.022], [x, y, z - 0.012], { ...paint, shade: 0.05, round: 0.006 }).box([dw - 0.11, dh - 0.11, 0.01], [x, y, z], { surface: 'paint', colour: 1, print: true, round: 0.004 });
    knob(k, s * 0.034, 0.5, z - 0.002, 'sun', 0.014);
  }
  // Upper half: a lit-looking pale inside, thin sides and two glazed doors.
  const y0 = base, uh = h - base - 0.05, fz = uz + ud / 2;
  k.box([iw, uh, 0.014], [0, y0 + uh / 2, uz - ud / 2 + 0.012], { surface: 'paint', colour: 1, round: 0 });
  for (const s of [-1, 1]) k.box([0.026, uh, ud - 0.02], [s * (iw / 2 + 0.004), y0 + uh / 2, uz], { ...paint, round: 0.005 });
  k.box([iw + 0.02, 0.05, ud], [0, h - 0.085, uz], { ...paint, round: 0.008 }).box([w - 0.01, 0.026, ud + 0.045], [0, h - 0.047, uz + 0.006], { ...paint, round: 0.01 }).box([w + 0.012, 0.026, ud + 0.066], [0, h - 0.018, uz + 0.012], { ...paint, round: 0.012 });
  const shelves = [y0, y0 + 0.36, y0 + 0.7];
  for (const y of shelves.slice(1)) k.box([iw - 0.03, 0.016, ud - 0.08], [0, y - 0.008, uz - 0.015], { surface: 'paint', colour: 1, round: 0 });
  const n = k.s('panes'), cols = n > 0.7 ? 2 : 1, rows = n < 0.2 ? 1 : n > 0.7 ? 4 : 3, dw = iw / 2 - 0.004, gh = uh - 0.07;
  for (const s of [-1, 1]) {
    const x = s * (dw / 2 + 0.002), y = y0 + 0.008 + gh / 2, f = 0.034;
    for (const q of [-1, 1]) k.box([f, gh, 0.022], [x + q * (dw - f) / 2, y, fz], { ...paint, shade: 0.05, round: 0.004 }).box([dw - f * 2, f, 0.022], [x, y + q * (gh - f) / 2, fz], { ...paint, shade: 0.05, round: 0.004 });
    for (let i = 1; i < rows; i++) k.box([dw - f * 2, 0.013, 0.014], [x, y - gh / 2 + f + (i / rows) * (gh - f * 2), fz + 0.002], { ...paint, shade: 0.05, round: 0 });
    for (let i = 1; i < cols; i++) k.box([0.013, gh - f * 2, 0.014], [x - dw / 2 + f + (i / cols) * (dw - f * 2), y, fz + 0.002], { ...paint, shade: 0.05, round: 0 });
    k.box([dw - f * 2, gh - f * 2, 0.003], [x, y, fz - 0.005], { surface: 'glass', colour: 'sky', round: 0 });
    knob(k, s * 0.02, y0 + 0.42, fz + 0.008, 'sun', 0.011);
  }
  const plate = (x: number, y: number, r: number, c: Colour) => { const m = place([x, y + r * 0.96, uz - ud / 2 + 0.05], [Math.PI / 2 - 0.2, 0, 0]); k.lathe([[r * 0.6, 0], [r, 0.012], [r, 0.016], [r * 0.62, 0.008], [0, 0.008]], [0, 0, 0], { surface: 'ceramic', colour: 'white', sides: 16, matrix: m }).lathe([[r * 0.8, 0.0125], [r * 0.97, 0.0175], [r * 0.8, 0.0135]].map(([a, b]): Pt => [a, b]), [0, 0, 0], { surface: 'ceramic', colour: c, sides: 16, matrix: m }); };
  const cup = (x: number, y: number, c: Colour) => k.lathe([[0.018, 0], [0.034, 0.02], [0.038, 0.055], [0.03, 0.05]], [x, y, uz + 0.06], { surface: 'ceramic', colour: c, sides: 12 });
  const across = (i: number, m: number) => ((i + 0.5) / m - 0.5) * (iw - 0.06);
  // Plates on end along the middle shelf, then cups, bowls and a pot as the collection grows.
  const p = full > 0.6 ? 4 : 3; for (let i = 0; i < p; i++) plate(across(i, p), shelves[1], 0.095 + (i % 2) * 0.012, 2);
  k.lathe([[0.045, 0], [0.07, 0.04], [0.068, 0.08], [0.035, 0.115], [0.036, 0.121], [0.012, 0.132], [0.014, 0.146], [0, 0.15]], [iw * 0.25, shelves[0], uz], { surface: 'ceramic', colour: 2, sides: 16 });
  cord(k, [[iw * 0.25 - 0.06, 0.055 + y0, uz], [iw * 0.25 - 0.095, 0.08 + y0, uz], [iw * 0.25 - 0.115, 0.115 + y0, uz]], 0.009, 5, { surface: 'ceramic', colour: 2 }); cord(k, [[iw * 0.25 + 0.06, 0.09 + y0, uz], [iw * 0.25 + 0.105, 0.085 + y0, uz], [iw * 0.25 + 0.065, 0.035 + y0, uz]], 0.006, 6, { surface: 'ceramic', colour: 2 });
  if (full > 0.25) for (let i = 0; i < 3; i++) cup(-iw / 2 + 0.09 + i * 0.1, shelves[0], i % 2 ? 'white' : 2);
  if (full > 0.45) for (let i = 0; i < 3; i++) k.lathe([[0.03, 0], [0.07, 0.035], [0.066, 0.036]], [-iw * 0.26, shelves[2] + i * 0.016, uz], { surface: 'ceramic', colour: i % 2 ? 'white' : 2, sides: 14 });
  if (full > 0.7) k.lathe([[0, 0], [0.035, 0], [0.058, 0.06], [0.04, 0.13], [0.024, 0.16], [0.036, 0.19]], [iw * 0.24, shelves[2], uz], { surface: 'ceramic', colour: 2, shade: 0.4, sides: 14 });
  if (full > 0.9) for (let i = 0; i < 2; i++) cup(-0.02 + i * 0.1, shelves[2], 'white');
});

const CUBE = 0.37;
const cubes = (s: Shape) => ({ nx: 2 + Math.round(val(s, 'across') * 2), ny: 1 + Math.round(val(s, 'up') * 3) });
const cubeSize = (s: Shape) => { const { nx, ny } = cubes(s); return { w: nx * CUBE + 0.03, d: 0.36, h: ny * CUBE + 0.03 + (ny < 3 ? 0.2 : 0) }; };
piece({
  id: 'cube-shelves', name: 'Cube shelves', category: 'storage', mount: 'floor', price: 55,
  parts: ['Frame', 'Boxes', 'Ornaments'], look: look('white', 'marigold', 'coral'), printable: true, printOn: 1, printSlot: 2, ...sized(cubeSize),
  sliders: [{ id: 'across', name: 'Across', def: 0.5, low: 'Two', high: 'Four' }, { id: 'up', name: 'Up', def: 0.67, low: 'One', high: 'Four' }, { id: 'full', name: 'Things', def: 0.8, low: 'Sparse', high: 'Every hole' }],
  uses: [front('tidy', 'Put things in the right box', 'work-hands', 0.55, { purpose: 9 }, 25), front('browse', 'Pick out a book', 'read', 0.55, { purpose: 11 }, 40)], tags: ['storage', 'books'],
}, (k) => {
  const { nx, ny } = cubes(k.look.shape), { w, d } = cubeSize(k.look.shape), h = ny * CUBE + 0.03, t = 0.024, paint = { surface: 'paint', colour: 0 } as const, full = k.s('full');
  k.box([w, 0.032, d], [0, h - 0.016, 0], { ...paint, round: 0.008 }).box([w - 0.02, 0.032, d], [0, 0.016, 0], { ...paint, round: 0 }).box([w - 0.03, h - 0.03, 0.01], [0, h / 2, -d / 2 + 0.01], { ...paint, shade: -0.12, round: 0 });
  for (const s of [-1, 1]) k.box([0.032, h - 0.01, d], [s * (w / 2 - 0.016), h / 2, 0], { ...paint, round: 0.008 });
  for (let i = 1; i < nx; i++) k.box([t, h - 0.04, d - 0.012], [-w / 2 + 0.015 + i * CUBE, h / 2, 0], { ...paint, round: 0 });
  for (let i = 1; i < ny; i++) k.box([w - 0.04, t, d - 0.012], [0, 0.015 + i * CUBE, -0.001], { ...paint, round: 0 });
  // What goes where is a fixed pattern, and "Things" decides how much of it has been unpacked.
  const kinds = ['box', 'books', 'basket', 'box', 'pot', 'box', 'vase', 'box', 'books', 'basket', 'box', 'vase', 'box', 'box', 'books', 'pot'], many = nx * ny;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const n = j * nx + i, x = -w / 2 + 0.015 + (i + 0.5) * CUBE, y = 0.015 + j * CUBE + t / 2 + 0.001, order = ((n * 7 + 3) % many) / many, what = kinds[n];
    if (n > 0 && order > full) continue;
    if (!n || what === 'box') { k.box([0.305, 0.285, 0.29], [x, y + 0.1435, 0.012], { surface: 'fabric', colour: 1, print: true, round: 0.014 }).box([0.09, 0.022, 0.006], [x, y + 0.2, 0.158], { surface: 'fabric', colour: 1, shade: -0.45, round: 0 }); }
    else if (what === 'basket') basket(k, 0.31, 0.29, 0.21, [x, y, 0.01], '#c99a5c');
    else if (what === 'books') books(k, x - 0.155, x + 0.02 + 0.1 * full, y, d / 2 - 0.05, 0.26, 0.2, 11 + n * 5);
    else if (what === 'pot') { k.lathe([[0.045, 0], [0.066, 0.1], [0.07, 0.1], [0.07, 0.12], [0.058, 0.112], [0, 0.108]], [x, y, 0.02], { surface: 'ceramic', colour: 2, sides: 12 }); bush(k, { at: [x, y + 0.13, 0.02], size: [0.085, 0.09, 0.085], leaves: 11, r: 0.042, seed: n, colour: 'fern' }); }
    else k.lathe([[0, 0], [0.04, 0], [0.066, 0.05], [0.055, 0.12], [0.022, 0.17], [0.03, 0.215], [0.022, 0.21]], [x - 0.05, y, 0.02], { surface: 'ceramic', colour: 2, shade: 0.25, sides: 12 }).sphere(0.048, [x + 0.075, y + 0.048, 0.05], { surface: 'ceramic', colour: 2 });
  }
  // Low ones get something on top, so the ornament colour always has a home.
  if (ny < 3) { const x = w / 2 - 0.17; k.lathe([[0, 0], [0.045, 0], [0.07, 0.05], [0.06, 0.11], [0.024, 0.155], [0.034, 0.2], [0.026, 0.195]], [x, h, 0], { surface: 'ceramic', colour: 2, sides: 18 }); }
  else k.lathe([[0, 0], [0.05, 0], [0.085, 0.045], [0.08, 0.045], [0.045, 0.012]], [w / 2 - 0.2, h, 0.02], { surface: 'ceramic', colour: 2, sides: 18 });
});

const board = (s: Shape) => ({ w: 1.35 + 0.65 * val(s, 'width'), d: 0.46, h: 0.78 });
piece({
  id: 'sideboard', name: 'Sideboard', category: 'storage', mount: 'floor', price: 115, top: 0.78,
  parts: ['Case', 'Doors', 'Legs and pulls'], look: look('walnut', 'oak', 'ink'), printable: true, printOn: 1, printSlot: 2, ...sized(board),
  sliders: [{ id: 'width', name: 'Width', def: 0.5 }, { id: 'drawers', name: 'Drawers', def: 0.5, low: 'None', high: 'Four' }, { id: 'slats', name: 'Door slats', def: 0.7, low: 'Smooth', high: 'Fine' }],
  uses: [front('serve', 'Set out the good glasses', 'work-hands', 0.6, { purpose: 6, company: 4 }, 15), front('drink', 'Pour something nice', 'drink', 0.6, { rest: 6, company: 3 }, 12, -0.3)], tags: ['storage', 'dining'],
}, (k) => {
  const { w, d, h } = board(k.look.shape), wood = { surface: 'wood', colour: 0 } as const, up = 0.2, t = 0.03, body = h - up, y = up + body / 2, z = d / 2 - 0.022, iw = w - t * 2 - 0.01, n = Math.round(k.s('drawers') * 4), mid = n ? Math.min(0.5, iw * 0.3) : 0, dw = (iw - mid) / 2, ih = body - t * 2 - 0.012;
  // Mitred case: four thick boards with a shadow gap round the doors.
  for (const s of [-1, 1]) k.box([w, t, d], [0, y + s * (body - t) / 2, 0], { ...wood, round: 0.007 }).box([t, body - 0.012, d - 0.002], [s * (w - t) / 2, y, 0], { ...wood, round: 0.007 });
  k.box([w - 0.03, body - 0.03, d - 0.07], [0, y, -0.02], { ...wood, shade: -0.45, round: 0 });
  for (const x of [-1, 1]) for (const q of [-1, 1]) peg(k, x * (w / 2 - 0.2), q * (d / 2 - 0.1), up + 0.004, 2, 0.07, 0.021);
  k.box([w - 0.36, 0.022, 0.022], [0, up - 0.012, 0], { surface: 'wood', colour: 2, round: 0.005 });
  const slats = k.s('slats'), face = { surface: k.look.print ? 'paint' : 'wood', colour: 1, round: 0.004 } as const; // Grain is shuffled from board to board, which would scramble a print.
  for (const s of [-1, 1]) {
    const x = s * (mid / 2 + dw / 2);
    panel(k, [dw - 0.008, ih, 0.02], [x, y, z - 0.006], face);
    if (slats > 0.12) { const m = Math.round((dw - 0.05) / (0.075 - 0.04 * slats)), step = (dw - 0.02) / m; for (let i = 0; i < m; i++) { const px = x - dw / 2 + 0.01 + (i + 0.5) * step; panel(k, [step * 0.66, ih - 0.006, 0.012], [px, y, z + 0.008], { ...face, shade: 0.03 }); } }
    k.box([0.016, 0.13, 0.022], [x - s * (dw / 2 - 0.03), y + 0.05, z + 0.018], { surface: 'wood', colour: 2, round: 0.006 });
  }
  for (let i = 0; i < n; i++) { const dh = ih / n, dy = y + ih / 2 - (i + 0.5) * dh; k.box([mid - 0.006, dh - 0.008, 0.022], [0, dy, z - 0.004], { ...wood, shade: 0.08, round: 0.004 }).box([mid * 0.4, 0.015, 0.02], [0, dy + dh / 2 - 0.036, z + 0.013], { surface: 'wood', colour: 2, round: 0.005 }); }
});

const tree = (s: Shape) => ({ w: 0.58, d: 0.58, h: 1.66 + 0.26 * val(s, 'height') });
piece({
  id: 'hat-stand', name: 'Hat stand', category: 'storage', mount: 'floor', price: 34,
  parts: ['Stand', 'Hats', 'Scarf'], look: look('walnut', 'marigold', 'red'), printable: true, printOn: 2, printSlot: 1, ...sized(tree),
  sliders: [{ id: 'height', name: 'Height', def: 0.5 }, { id: 'hats', name: 'Hats', def: 0.6, low: 'One', high: 'Three' }, { id: 'scarf', name: 'Scarf', def: 0.5, low: 'Short', high: 'Knitted by an aunt' }],
  uses: [front('hat', 'Choose a hat', 'pose', 0.6, { purpose: 6, company: 2 }, 8)], tags: ['hall', 'clothes'],
}, (k) => {
  const { h } = tree(k.look.shape), wood = { surface: 'wood', colour: 0 } as const, arm = h - 0.26, hats = k.s('hats');
  k.lathe([[0.02, 0.17], [0.034, 0.2], [0.034, 0.36], [0.02, 0.4], [0.027, 0.46], [0.018, 0.55], [0.016, h - 0.42], [0.027, h - 0.36], [0.027, h - 0.2], [0.015, h - 0.17], [0.014, h - 0.08]], [0, 0, 0], { ...wood, sides: 11 }).sphere(0.036, [0, h - 0.045, 0], wood);
  for (let i = 0; i < 4; i++) {
    const a = (i + 0.5) * Math.PI / 2, s = Math.sin(a), c = Math.cos(a), leg: Pt[] = [[0.02, 0.34], [0.11, 0.3], [0.17, 0.17], [0.23, 0.05], [0.29, 0.025], [0.325, 0.055]];
    cord(k, leg.map(([r, y]): Vec => [s * r * 0.98, y, c * r * 0.98]), 0.0165, 11, wood, 7);
    // Bentwood hook: out, down a little, then up and over.
    cord(k, ([[0.02, arm - 0.09], [0.09, arm - 0.07], [0.16, arm - 0.01], [0.205, arm + 0.08], [0.19, arm + 0.12]] as Pt[]).map(([r, y]): Vec => [s * r, y, c * r]), 0.0125, 9, wood, 6); k.sphere(0.019, [s * 0.19, arm + 0.125, c * 0.19], wood);
    cord(k, ([[0.022, arm - 0.12], [0.08, arm - 0.17], [0.115, arm - 0.13]] as Pt[]).map(([r, y]): Vec => [s * r, y, c * r]), 0.01, 5, wood, 5);
  }
  const spot = (i: number, y: number): Vec => { const a = (i + 0.5) * Math.PI / 2; return [Math.sin(a) * 0.185, y, Math.cos(a) * 0.185]; };
  const cloth = { surface: 'fabric', colour: 1 } as const;
  // Brimmed hat tipped on its hook, with a band in the scarf colour.
  const brim = place(spot(0, arm + 0.055), [0.34, 0.8, 0]);
  k.lathe([[0.075, 0.004], [0.142, -0.008], [0.15, 0], [0.142, 0.004], [0.082, 0.014], [0.076, 0.085], [0.06, 0.108], [0.03, 0.1], [0, 0.092]], [0, 0, 0], { ...cloth, matrix: brim, sides: 22 }).lathe([[0.083, 0.014], [0.0835, 0.036], [0.079, 0.038]], [0, 0, 0], { surface: 'fabric', colour: 2, matrix: brim, sides: 22 });
  if (hats > 0.33) { const m = place(spot(3, arm + 0.06), [0.3, -0.8, 0]); k.lathe([[0.088, -0.03], [0.094, 0], [0.09, 0.03], [0.086, 0.032], [0.075, 0.08], [0.04, 0.115], [0, 0.125]], [0, 0, 0], { ...cloth, colour: 'navy', matrix: m, sides: 18 }).sphere(0.03, [0, 0.14, 0], { surface: 'fabric', colour: 'cream', matrix: m }); }
  if (hats > 0.75) { const m = place(spot(1, arm + 0.06), [0.25, 2.3, 0]); k.lathe([[0.09, 0], [0.105, 0.025], [0.1, 0.05], [0.06, 0.075], [0, 0.082]], [0, 0, 0], { ...cloth, shade: -0.3, matrix: m, sides: 18 }).geometry(rise(12, () => 0.055, [[0, 1.3, 1], [0.012, 1.25, 0.95]]), { ...cloth, shade: -0.4, matrix: m.clone().multiply(place([0, 0.005, 0.085])) }); }
  // Scarf over a low hook, two uneven tails.
  const len = 0.42 + 0.4 * k.s('scarf'), sx = -0.05, sz = 0.095, wool = { surface: 'fabric', colour: 2, print: true } as const, y = arm - 0.1;
  for (const [dx, dz, l, turn] of [[-0.035, 0.0, len, 0.1], [0.035, 0.024, len * 0.78, -0.2]]) {
    k.geometry(gathered(l, 0.05, 0.007, 2), { ...wool, matrix: place([sx + dx, y, sz + dz], [0, turn - 0.4, 0]) });
    for (let i = 0; i < 6; i++) k.box([0.007, 0.05, 0.007], [(i / 5 - 0.5) * 0.09, -l - 0.022, 0], { surface: 'fabric', colour: 2, shade: 0.3, round: 0, matrix: place([sx + dx, y, sz + dz], [0, turn - 0.4, 0]) });
  }
  k.cushion([0.17, 0.05, 0.075], [sx, y + 0.006, sz + 0.01], 0.6, { ...wool, round: 0.022, rot: [0, -0.4, 0.05] });
});

const hamper = (s: Shape) => { const w = 0.4 + 0.18 * val(s, 'width'); return { w: w + 0.06, d: w * 0.84 + 0.03, h: 0.4 + 0.24 * val(s, 'height') + 0.03 + 0.1 * val(s, 'washing') }; };
piece({
  id: 'laundry-basket', name: 'Laundry basket', category: 'storage', mount: 'floor', price: 18,
  parts: ['Basket', 'Liner', 'Washing'], look: look('#c99a5c', 'white', 'lagoon'), printable: true, printOn: 1, printSlot: 2, ...sized(hamper),
  sliders: [{ id: 'width', name: 'Width', def: 0.5 }, { id: 'height', name: 'Height', def: 0.4 }, { id: 'washing', name: 'Washing', def: 0.7, low: 'One sock', high: 'Monday' }],
  uses: [front('sort', 'Sort lights from darks', 'work-hands', 0.5, { purpose: 9 }, 20)], tags: ['storage', 'clothes'],
}, (k) => {
  const hw = 0.2 + 0.09 * k.s('width'), h = 0.4 + 0.24 * k.s('height'), wash = k.s('washing'), plan = squircle(hw, 3.6), sq = 0.84, cane = { surface: 'fabric', colour: 0 } as const, liner = { surface: 'fabric', colour: 1, print: true } as const;
  weave(k, plan, h, 0.16, [0, 0, 0], 0, 44, 11, sq);
  k.geometry(rise(28, plan, [[0, 0.8, 0.8 * sq], [0, 0.862, 0.862 * sq], [0.016, 0.868, 0.868 * sq], [0.03, 0.855, 0.855 * sq]]), { ...cane, shade: -0.18 });
  // The liner folds over the rim and dips inside.
  const hem = (a: number) => plan(a) * (1 + 0.008 * Math.cos(a * 11)), g = rise(44, hem, [[h - 0.085, 1.03, 1.035 * sq], [h - 0.03, 1.035, 1.04 * sq], [h + 0.008, 1.02, 1.025 * sq], [h + 0.01, 0.97, 0.965 * sq], [h - 0.1, 0.9, 0.9 * sq]], false);
  k.geometry(g, liner);
  k.geometry(rise(28, plan, [[h - 0.075, 0.95, 0.95 * sq], [h - 0.07, 0.93, 0.93 * sq]]), { ...liner, shade: -0.18 });
  for (const s of [-1, 1]) cord(k, [[s * hw * 1.02, h - 0.12, -0.075], [s * (hw + 0.03), h - 0.05, -0.06], [s * (hw + 0.034), h - 0.02, 0], [s * (hw + 0.03), h - 0.05, 0.06], [s * hw * 1.02, h - 0.12, 0.075]], 0.011, 12, { ...cane, shade: -0.22 }, 6);
  const heap: [number, number, number, Colour, number][] = [[-0.3, 0.2, 0.62, 2, 0], [0.34, -0.12, 0.58, 'cream', 0], [0.05, 0.42, 0.5, 'coral', 0], [-0.1, -0.36, 0.6, 2, 0.4], [0.08, 0.02, 0.56, 'navy', 0], [-0.32, -0.1, 0.42, 'white', 0]];
  // Crumpled bundles, higher as the week goes on.
  heap.slice(0, Math.round(wash * 6)).forEach(([x, z, r, c, shade], i) => { const q = r * hw, lift = h - 0.09 + wash * 0.055 + (i > 3 ? 0.05 * wash : 0); k.geometry(rise(14, (a, t) => q * (1 + 0.12 * Math.sin(a * 3 + i * 2 + t * 4) + 0.06 * Math.cos(a * 5 - t * 7)), [[-q * 0.3, 0.8, 0.8], [0, 1, 0.95], [q * 0.32, 0.86, 0.84], [q * 0.5, 0.5, 0.52]]), { surface: 'fabric', colour: c, shade, matrix: place([x * hw, lift, z * hw * sq], [i % 2 ? 0.15 : -0.12, i * 1.3, 0.1]) }); });
  // There is always one sock that nearly made it.
  const sock = poly([[-0.032, 0.012], [-0.032, -0.15, 0.03], [0.07, -0.175, 0.035], [0.082, -0.13, 0.03], [0.034, -0.105, 0.03], [0.032, 0.012]]), at: Vec = [hw * 0.36, h, hw * sq * 1.04 + 0.012];
  k.geometry(slab(sock, 0.016, 0.007), { surface: 'fabric', colour: 2, matrix: place(at, [-0.09, 0, 0.06]) });
  k.box([0.066, 0.014, 0.075], [at[0], h + 0.014, at[2] - 0.034], { surface: 'fabric', colour: 2, round: 0.006 });
  for (const y of [-0.03, -0.055]) k.box([0.067, 0.011, 0.018], [0, y, 0], { surface: 'fabric', colour: 'cream', round: 0, matrix: place(at, [-0.09, 0, 0.06]) });
});

const folds = (s: Shape) => 3 + Math.round(val(s, 'panels') * 2), LEAF = 0.46, TURN = 0.42;
const screen = (s: Shape) => ({ w: folds(s) * LEAF * Math.cos(TURN) + 0.02, d: LEAF * Math.sin(TURN) + 0.05, h: 1.5 + 0.4 * val(s, 'height') });
piece({
  id: 'folding-screen', name: 'Folding screen', category: 'storage', mount: 'floor', price: 62,
  parts: ['Panels', 'Frame', 'Hinges and rail'], look: look('cream', 'walnut', 'coral'), printable: true, printSlot: 2, ...sized(screen),
  sliders: [{ id: 'height', name: 'Height', def: 0.6 }, { id: 'panels', name: 'Panels', def: 0, low: 'Three', high: 'Five' }, { id: 'top', name: 'Top', def: 0.5, low: 'Straight', high: 'Arched' }],
  uses: [front('entrance', 'Make an entrance', 'pose', 0.55, { purpose: 6, company: 4 }, 10)], tags: ['clothes'],
}, (k) => {
  const { h } = screen(k.look.shape), n = folds(k.look.shape), wood = { surface: 'wood', colour: 1 } as const, a = k.s('top') * 0.16, step = LEAF * Math.cos(TURN), lw = LEAF - 0.008, foot = 0.07, low = 0.42;
  for (let i = 0; i < n; i++) {
    const m = place([(i - (n - 1) / 2) * step, 0, 0], [0, i % 2 ? -TURN : TURN, 0]), arch = (inset: number, y0: number): Pt[] => {
      const x = lw / 2 - inset, top = h - inset; return [[-x, y0], [x, y0], ...Array.from({ length: 9 }, (_, j): Pt => { const t = 1 - j / 4; return [t * x, top - a * (1 - Math.sqrt(Math.max(0, 1 - (t * 0.94) ** 2)))]; })];
    };
    k.extrude(arch(0, foot), 0.028, [0, 0, 0], { ...wood, matrix: m, round: 0.006, holes: [arch(0.034, low), [[-lw / 2 + 0.034, foot + 0.045], [lw / 2 - 0.034, foot + 0.045], [lw / 2 - 0.034, low - 0.03], [-lw / 2 + 0.034, low - 0.03]]] });
    // Cloth above, a coloured board below, both seen from either side.
    k.extrude(arch(0.03, low - 0.004), 0.008, [0, 0, 0], { surface: 'fabric', colour: 0, print: true, matrix: m });
    k.box([lw - 0.06, low - foot - 0.07, 0.01], [0, (low + foot) / 2 + 0.007, 0], { surface: 'paint', colour: 2, matrix: m, round: 0 }).box([lw - 0.13, low - foot - 0.145, 0.018], [0, (low + foot) / 2 + 0.007, 0], { surface: 'paint', colour: 2, shade: 0.12, matrix: m, round: 0.004 });
    for (const s of [-1, 1]) k.box([0.036, foot + 0.02, 0.034], [s * (lw / 2 - 0.02), (foot + 0.02) / 2, 0], { ...wood, matrix: m, round: 0.008 });
    if (i) for (const y of [0.28, h * 0.5, h - 0.26]) k.cylinder(0.009, 0.009, 0.07, [(i - n / 2) * step, y, (i % 2 ? -1 : 1) * (LEAF / 2) * Math.sin(TURN)], { surface: 'metal', colour: 'sun', sides: 8 });
  }
});
