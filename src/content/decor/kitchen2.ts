import { PlaneGeometry, SphereGeometry } from 'three';
import type { Kit, PartOptions } from '@/art/contracts';
import { handle, knob, place } from '@/art/parts';
import { piece, sized, val } from '@/art/piece';
import { rng } from '@/core/util';
import { look } from '@/data/palette';

type Colour = PartOptions['colour'];
/** The same depth and height as the counters in `kitchen.ts`, so a run of units reads as one worktop. */
const D = 0.56, H = 0.92, UP = Math.PI / 2;

/** Slab-fronted base unit in the counters' style, centred on (x, z). */
function unit(k: Kit, w: number, doors: number, drawer: number, x0 = 0, z0 = 0): void {
  const c = { surface: 'paint', colour: 0 } as const, dw = w / doors, z = z0 + D / 2 - 0.034, topRow = drawer * 0.36, lower = H - 0.165 - topRow;
  k.box([w, 0.1, D - 0.08], [x0, 0.05, z0 - 0.02], { ...c, shade: -0.45, round: 0 });
  k.box([w, H - 0.14, D - 0.045], [x0, 0.1 + (H - 0.14) / 2, z0 - 0.0225], { ...c, shade: -0.12, round: 0.002 });
  for (let i = 0; i < doors; i++) {
    const x = x0 + (i - (doors - 1) / 2) * dw;
    k.box([dw - 0.008, lower - 0.006, 0.02], [x, 0.11 + lower / 2, z], { ...c, round: 0.004 });
    handle(k, x, 0.11 + lower - 0.06, z + 0.01, 0.13, 2);
    if (topRow > 0.05) { k.box([dw - 0.008, topRow - 0.006, 0.02], [x, 0.11 + lower + topRow / 2, z], { ...c, round: 0.004 }); handle(k, x, 0.11 + lower + topRow / 2, z + 0.01, 0.13, 2); }
  }
}
/** A plate stood on its edge at (x, y, z) and leaning back against whatever is behind it. */
function plate(k: Kit, r: number, x: number, y: number, z: number, body: Colour, rim: Colour, lean = 0.2): void {
  const matrix = place([x, y + r * Math.cos(lean), z], [UP - lean, 0, 0]);
  k.lathe([[r * 0.79, 0.0095], [r * 0.62, 0.003], [0, 0.003]], [0, 0, 0], { surface: 'ceramic', colour: body, sides: 14, matrix });
  k.lathe([[r, 0.016], [r * 0.79, 0.0095]], [0, 0, 0], { surface: 'ceramic', colour: rim, sides: 14, matrix });
}
/** Bowl. In a stack only the top one, `open`, needs an inside. */
const bowl = (k: Kit, r: number, h: number, at: [number, number, number], colour: Colour, open: boolean, shade = 0) =>
  k.lathe([[r * 0.48, 0], [r * 0.9, h * 0.6], [r, h], [r * 0.93, h], ...(open ? [[r * 0.8, h * 0.6], [0, h * 0.25]] as [number, number][] : [])], at, { surface: 'ceramic', colour, shade, sides: 13 });
/** Mug hanging by its handle from a hook at `at`. */
function hung(k: Kit, at: [number, number, number], colour: Colour, turn = 0.5): void {
  const matrix = place(at, [0, turn, 0.18]), o = { surface: 'ceramic', colour, matrix } as const;
  k.lathe([[0, -0.105], [0.031, -0.105], [0.036, -0.035], [0.032, -0.035], [0.03, -0.07]], [-0.03, 0, 0], { ...o, sides: 8 });
  k.tube([[0.002, -0.042, 0], [0.03, -0.058, 0], [0.001, -0.09, 0]], 0.0055, { ...o, sides: 4 });
}
const FOODS = ['#c9566b', '#e0a23a', '#7c9c6b', '#f0e2bd', '#a8503c', '#8a5a34', '#e9c04a', '#5b4a86'];
/** Jars, tins and bottles from x0 to x1, no two neighbours alike and at most `most` of them. */
function stores(k: Kit, x0: number, x1: number, y: number, z: number, tall: number, lid: Colour, seed: number, most = 99): void {
  const rand = rng(seed), air = Math.max(0.012, (x1 - x0) / most - 0.082); let x = x0, last = -1;
  while (true) {
    let kind = Math.floor(rand() * 3); if (kind === last) kind = (kind + 1) % 3; last = kind;
    const r = kind === 2 ? 0.028 : 0.038 + rand() * 0.012, h = tall * (kind === 2 ? 0.95 : 0.5 + rand() * 0.3), c = FOODS[Math.floor(rand() * FOODS.length)];
    if (x + r * 2 > x1) break;
    const at: [number, number, number] = [x + r, y, z + (rand() - 0.5) * 0.03];
    if (kind === 0) k.lathe([[r, 0], [r, h * 0.82], [r * 0.85, h * 0.9]], at, { surface: 'ceramic', colour: c, sides: 9 }).lathe([[r * 0.92, h * 0.87], [r * 0.92, h], [0, h]], at, { surface: 'wood', colour: lid, sides: 9 });
    else if (kind === 1) k.lathe([[r, 0], [r, h * 0.8], [0, h * 0.8]], at, { surface: 'chrome', colour: 'chalk', sides: 10 }).lathe([[r + 0.001, h * 0.1], [r + 0.001, h * 0.7]], at, { surface: 'paper', colour: c, sides: 10 });
    else k.lathe([[r, 0], [r, h * 0.55], [r * 0.4, h * 0.75], [r * 0.4, h * 0.94]], at, { surface: 'ceramic', colour: 'bottle', sides: 8 }).lathe([[r * 0.46, h * 0.91], [r * 0.46, h], [0, h]], at, { surface: 'wood', colour: 'sand', sides: 6 });
    x += r * 2 + air + rand() * 0.012;
  }
}
const rounded = (w: number, d: number, r: number, n: number): [number, number][] => {
  const pts: [number, number][] = [];
  for (let c = 0; c < 4; c++) for (let i = 0; i <= n; i++) { const a = ((c + i / n) * Math.PI) / 2, x = c === 0 || c === 3 ? 1 : -1, y = c < 2 ? 1 : -1; pts.push([x * (w / 2 - r) + Math.cos(a) * r, y * (d / 2 - r) + Math.sin(a) * r]); }
  return pts;
};
const circle = (r: number, y: number, n: number): [number, number][] => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * Math.PI * 2) * r, y + Math.sin((i / n) * Math.PI * 2) * r]);

const island = (s: Record<string, number>) => ({ w: 1.2 + 0.7 * val(s, 'width'), d: D + 0.02 + 0.34 * val(s, 'ledge'), h: H });
piece({
  id: 'kitchen-island', name: 'Kitchen island', category: 'kitchen', mount: 'floor', price: 105, top: H,
  parts: ['Doors', 'Worktop', 'Handles'], look: look('harbour', 'oak', 'sun'), ...sized(island),
  sliders: [{ id: 'width', name: 'Width', def: 0.45 }, { id: 'ledge', name: 'Ledge', def: 0.6, low: 'Flush', high: 'Breakfast ledge' }, { id: 'shelves', name: 'End shelves', def: 0.7, low: 'All doors', high: 'Wide shelves' }],
  uses: [{ id: 'chop', label: 'Chop something', anim: 'cook', spot: { x: 0, z: 0.72 }, face: Math.PI, gives: { purpose: 10 }, minutes: 25 }, { id: 'lean', label: 'Lean on it and talk', anim: 'talk', spot: { x: 0, z: -0.76 }, face: 0, gives: { company: 9, rest: 2 }, minutes: 20 }], tags: ['kitchen'],
}, (k) => {
  const { w, d } = island(k.look.shape), z = d / 2 - D / 2, e = k.s('shelves') * 0.42, end = e > 0.13 ? e : 0, bw = w - 0.04 - end, bx = -end / 2, c = { surface: 'paint', colour: 0 } as const, back = z - D / 2;
  unit(k, bw, Math.max(2, Math.round(bw / 0.45)), 0.45, bx, z);
  // Boarded back, since people sit on that side.
  const n = Math.round(bw / 0.4);
  k.box([bw, 0.09, 0.016], [bx, 0.15, back + 0.002], { ...c, round: 0.003 }).box([bw, 0.09, 0.016], [bx, H - 0.095, back + 0.002], { ...c, round: 0.003 });
  for (let i = 0; i <= n; i++) k.box([0.07, H - 0.29, 0.016], [bx - bw / 2 + 0.035 + i * (bw - 0.07) / n, H / 2 + 0.02, back + 0.002], { ...c, round: 0.003 });
  if (d - D > 0.12) for (let i = 0; i <= n; i += Math.max(1, n > 3 ? 2 : 1)) { const l = d - D - 0.05; k.extrude([[0, 0], [l, 0], [l, -0.03], [l * 0.45, -0.07], [0.04, -0.2], [0, -0.22]], 0.045, [bx - bw / 2 + 0.035 + i * (bw - 0.07) / n, H - 0.04, back], { ...c, rot: [0, UP, 0], round: 0.004 }); }
  if (end) {
    const x = w / 2 - 0.02 - end / 2;
    k.box([end, 0.1, D - 0.08], [x, 0.05, z - 0.02], { ...c, shade: -0.45, round: 0 }).box([end, H - 0.14, 0.02], [x, H / 2 + 0.03, back + 0.012], { ...c, shade: -0.1, round: 0 });
    k.box([0.05, H - 0.14, 0.05], [w / 2 - 0.045, H / 2 + 0.03, z + D / 2 - 0.05], { ...c, round: 0.006 });
    for (const y of [0.115, 0.5]) k.box([end, 0.03, D - 0.04], [x, y, z - 0.005], { ...c, round: 0.004 });
    const r = Math.min(0.13, end / 2 - 0.03);
    for (let i = 0; i < 3; i++) bowl(k, r * (1 - i * 0.06), 0.09, [x - 0.01, 0.515 + i * 0.035, z + 0.07], i === 1 ? 'white' : 'sage', i === 2, i * 0.05);
    k.lathe([[0, 0], [r * 0.86, 0], [r, 0.17], [r * 1.02, 0.18], [r * 0.92, 0.18], [r * 0.8, 0.05], [0, 0.04]], [x - 0.01, 0.13, z + 0.07], { surface: 'wood', colour: 'sand', sides: 16 });
    for (const s of [-1, 1]) k.sphere(r * 0.42, [x - 0.01 + s * r * 0.4, 0.3, z + 0.07 + s * 0.03], { surface: 'fabric', colour: s > 0 ? 'cream' : 'marigold' });
  } else k.box([0.012, H - 0.3, 0.07], [bx + bw / 2 + 0.004, H / 2 + 0.03, z + D / 2 - 0.07], { ...c, round: 0.003 }).box([0.012, H - 0.3, 0.07], [bx + bw / 2 + 0.004, H / 2 + 0.03, back + 0.035], { ...c, round: 0.003 }).box([0.012, 0.09, D - 0.03], [bx + bw / 2 + 0.004, 0.15, z - 0.01], { ...c, round: 0.003 }).box([0.012, 0.09, D - 0.03], [bx + bw / 2 + 0.004, H - 0.09, z - 0.01], { ...c, round: 0.003 });
  k.box([w, 0.045, d], [0, H - 0.0225, 0], { surface: 'wood', colour: 1, round: 0.009 });
});

const dresser = (s: Record<string, number>) => ({ w: 0.95 + 0.6 * val(s, 'width'), d: D, h: 1.68 + 0.4 * val(s, 'height') });
piece({
  id: 'dresser', name: 'Dresser', category: 'kitchen', mount: 'floor', price: 135,
  parts: ['Dresser', 'Plates and pattern', 'Worktop and knobs'], look: look('sage', 'lagoon', 'oak'), printable: true, printSlot: 1, ...sized(dresser),
  sliders: [{ id: 'width', name: 'Width', def: 0.5 }, { id: 'height', name: 'Height', def: 0.5 }, { id: 'plates', name: 'Plates', def: 0.95, low: 'Everyday', high: 'The best china' }],
  uses: [{ id: 'dust', label: 'Rearrange the plates', anim: 'work-hands', spot: { x: 0, z: 0.58 }, face: Math.PI, gives: { purpose: 9 }, minutes: 20 }], tags: ['kitchen'],
}, (k) => {
  const { w, h } = dresser(k.look.shape), c = { surface: 'paint', colour: 0 } as const, back = -D / 2, n = h > 1.9 ? 3 : 2, z = back + 0.12, full = k.s('plates'), iw = w - 0.12, y0 = 1.17, gap = (h - 0.05 - y0) / n;
  const doors = 2, dw = w / doors;
  k.box([w - 0.04, 0.1, D - 0.08], [0, 0.05, -0.02], { ...c, shade: -0.45, round: 0 }).box([w - 0.02, H - 0.14, D - 0.045], [0, 0.1 + (H - 0.14) / 2, -0.0225], { ...c, shade: -0.12, round: 0.002 });
  // Framed doors with a drawer above each: older than the fitted units, but the same height.
  for (let i = 0; i < doors; i++) {
    const x = (i - (doors - 1) / 2) * dw, f = D / 2 - 0.034, a = dw - 0.022;
    k.box([a, 0.17, 0.022], [x, H - 0.15, f], { ...c, round: 0.006 }); knob(k, x - a * 0.22, H - 0.15, f + 0.01, 2, 0.017); knob(k, x + a * 0.22, H - 0.15, f + 0.01, 2, 0.017);
    k.box([a, 0.55, 0.012], [x, 0.39, f - 0.004], { ...c, shade: -0.05, round: 0 });
    for (const s of [-1, 1]) k.box([0.06, 0.555, 0.022], [x + s * (a / 2 - 0.03), 0.39, f], { ...c, round: 0 }).box([a - 0.12, 0.06, 0.022], [x, 0.39 + s * 0.2475, f], { ...c, round: 0 });
    knob(k, x + (i < doors / 2 ? 1 : -1) * (a / 2 - 0.03), 0.47, f + 0.01, 2, 0.017);
  }
  k.box([w, 0.04, D], [0, H - 0.02, 0], { surface: 'wood', colour: 2, round: 0.008 });
  k.box([w - 0.06, h - H - 0.04, 0.012], [0, (h + H) / 2 - 0.01, back + 0.012], { ...c, shade: 0.45, print: true, round: 0 });
  for (const s of [-1, 1]) k.extrude([[0, 0], [0.24, 0], [0.24, 0.05], [0.17, 0.17], [0.2, 0.25], [0.2, h - H - 0.05], [0, h - H - 0.05]], 0.028, [s * (w / 2 - 0.04), H, back + 0.002], { ...c, rot: [0, -UP, 0], round: 0.004 });
  k.box([w - 0.01, 0.05, 0.26], [0, h - 0.025, back + 0.13], { ...c, round: 0.012 }).box([w - 0.06, 0.05, 0.016], [0, h - 0.07, back + 0.196], { ...c, round: 0.003 });
  const r = Math.min(0.118, (gap - 0.06) / 2), most = Math.floor((iw - 0.02) / (r * 2 + 0.018));
  for (let i = 0; i < n; i++) {
    const y = y0 + i * gap, count = Math.max(2, Math.round(most * (0.4 + 0.6 * full))), step = iw / count;
    k.box([iw + 0.02, 0.022, 0.185], [0, y - 0.011, back + 0.105], { ...c, round: 0.005 }).box([iw, 0.012, 0.01], [0, y + 0.03, back + 0.175], { ...c, round: 0 });
    for (let j = 0; j < count; j++) plate(k, r * (i === n - 1 && n > 2 ? 0.9 : 1), -iw / 2 + step * (j + 0.5), y, z - 0.055 + 0.02, (i + j) % 2 ? 1 : 'white', (i + j) % 2 ? 'white' : 1);
  }
  const cups = Math.max(3, Math.round(iw / 0.2)), all = Math.round(cups * (0.45 + 0.55 * full));
  for (let i = 0; i < all; i++) { const x = (i - (all - 1) / 2) * (iw / cups); k.tube([[x, y0 - 0.02, back + 0.16], [x, y0 - 0.045, back + 0.17]], 0.004, { surface: 'metal', colour: 2, sides: 4 }); hung(k, [x - 0.018, y0 - 0.01, back + 0.165], i % 2 ? 'white' : 1); }
});

const larder = (s: Record<string, number>) => ({ w: 0.62 + 0.5 * val(s, 'width'), d: D, h: 1.5 + 0.6 * val(s, 'height') });
piece({
  id: 'larder', name: 'Larder', category: 'kitchen', mount: 'floor', price: 110,
  parts: ['Cupboard', 'Panels', 'Handles'], look: look('cream', 'sage', 'oak'), printable: true, printOn: 1, printSlot: 2, ...sized(larder),
  sliders: [{ id: 'width', name: 'Width', def: 0.5 }, { id: 'height', name: 'Height', def: 0.65 }, { id: 'glass', name: 'Glass', def: 0.6, low: 'Solid doors', high: 'All on show' }],
  uses: [{ id: 'forage', label: 'See what there is', anim: 'eat', spot: { x: 0, z: 0.58 }, face: Math.PI, gives: { rest: 9 }, minutes: 12 }, { id: 'sort', label: 'Turn the labels round', anim: 'work-hands', spot: { x: 0, z: 0.58 }, face: Math.PI, gives: { purpose: 9 }, minutes: 20 }], tags: ['kitchen'],
}, (k) => {
  const { w, h } = larder(k.look.shape), c = { surface: 'paint', colour: 0 } as const, y0 = 0.12, y1 = h - 0.07, tall = y1 - y0, glass = k.s('glass') < 0.12 ? 0 : 0.3 + (tall - 0.62) * k.s('glass'), split = y1 - (glass || tall * 0.42), back = -D / 2, f = D / 2 - 0.03, a = w - 0.03, dw = a / 2, st = 0.05;
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.cylinder(0.028, 0.02, y0, [x * (w / 2 - 0.06), y0 / 2, z * (D / 2 - 0.07)], { surface: 'wood', colour: 2, sides: 10, round: 0 });
  if (glass) {
    k.box([a, split - y0, D - 0.06], [0, (split + y0) / 2, -0.03], { ...c, shade: -0.1, round: 0.002 }).box([a - 0.03, glass, 0.014], [0, y1 - glass / 2, back + 0.02], { surface: 'paint', colour: 1, shade: 0.2, round: 0 });
    for (const s of [-1, 1]) k.box([0.022, glass, D - 0.06], [s * (a / 2 - 0.011), y1 - glass / 2, -0.03], { ...c, shade: -0.06, round: 0 });
    const n = Math.max(1, Math.round(glass / 0.27)), g = glass / n;
    for (let i = 0; i < n; i++) { const y = split + i * g; if (i) k.box([a - 0.04, 0.018, D - 0.12], [0, y - 0.009, -0.05], { surface: 'wood', colour: 2, shade: 0.1, round: 0 }); stores(k, -a / 2 + 0.05, a / 2 - 0.045, y, D / 2 - 0.16, Math.min(0.23, g - 0.05), 2, 11 + i * 5, Math.ceil(23 / n)); }
  } else k.box([a, tall, D - 0.06], [0, (y0 + y1) / 2, -0.03], { ...c, shade: -0.1, round: 0.002 });
  for (const s of [-1, 1]) {
    const x = s * dw / 2, iw = dw - st * 2;
    for (const t of [-1, 1]) k.box([st, tall - 0.006, 0.024], [x + t * (dw / 2 - st / 2 - 0.002), (y0 + y1) / 2, f], { ...c, round: 0.004 });
    for (const y of [y0 + 0.035, split, y1 - 0.03]) k.box([iw, 0.06, 0.024], [x, y, f], { ...c, round: 0 });
    k.box([iw, split - y0 - 0.09, 0.01], [x, (split + y0) / 2 + 0.002, f - 0.003], { surface: 'paint', colour: 1, print: true, round: 0 });
    if (glass) k.box([iw, glass - 0.08, 0.004], [x, y1 - glass / 2, f - 0.002], { surface: 'glass', colour: 'sky', round: 0 }).box([0.014, glass - 0.08, 0.016], [x, y1 - glass / 2, f], { ...c, round: 0 });
    else k.box([iw, y1 - split - 0.085, 0.01], [x, (split + y1) / 2, f - 0.003], { surface: 'paint', colour: 1, print: true, round: 0 });
    handle(k, s * st / 2 + s * 0.004, Math.min(1.12, Math.max(0.8, split)), f + 0.011, 0.15, 2, true);
  }
  k.box([w - 0.01, 0.03, D - 0.01], [0, y0 - 0.005, -0.004], { ...c, round: 0.006 }).box([w, 0.045, D], [0, h - 0.0225, 0], { ...c, round: 0.014 }).box([w - 0.02, 0.03, D - 0.02], [0, h - 0.058, 0], { ...c, shade: -0.06, round: 0.006 });
});

const washer = (s: Record<string, number>) => ({ w: 0.5 + 0.2 * val(s, 'width'), d: D, h: H });
piece({
  id: 'washing-machine', name: 'Washing machine', category: 'kitchen', mount: 'floor', price: 115, top: H,
  parts: ['Machine', 'Worktop', 'Door ring'], look: look('chalk', 'white', 'slate'), ...sized(washer),
  sliders: [{ id: 'width', name: 'Width', def: 0.5, low: 'Slim', high: 'Family size' }, { id: 'door', name: 'Porthole', def: 0.55, low: 'Small', high: 'Big' }, { id: 'load', name: 'Washing', def: 0.6, low: 'Empty', high: 'Stuffed' }],
  uses: [{ id: 'wash', label: 'Put a wash on', anim: 'work-hands', spot: { x: 0, z: 0.58 }, face: Math.PI, gives: { purpose: 9 }, minutes: 15 }, { id: 'watch', label: 'Watch it go round', anim: 'think', spot: { x: 0, z: 0.7 }, face: Math.PI, gives: { rest: 7 }, minutes: 25 }], tags: ['water'],
}, (k) => {
  const { w } = washer(k.look.shape), m = { surface: 'metal', colour: 0 } as const, f = D / 2 - 0.022, r = 0.125 + 0.045 * k.s('door'), y = 0.4, face = [UP, 0, 0] as [number, number, number], bh = H - 0.095, load = Math.round(k.s('load') * 9);
  k.box([w - 0.05, 0.06, D - 0.1], [0, 0.03, -0.01], { surface: 'plastic', colour: 'ink', round: 0 });
  k.box([w - 0.01, bh, D - 0.17], [0, 0.055 + bh / 2, -0.075], { ...m, round: 0.004 });
  // The front is a real plate with a hole, so the drum has some depth.
  k.extrude(rounded(w - 0.01, bh, 0.012, 1).map(([a, b]): [number, number] => [a, b + 0.055 + bh / 2]), 0.13, [0, 0, f - 0.065], { ...m, holes: [circle(r, y, 24)] });
  k.lathe([[r, 0.12], [r * 0.96, 0], [0, 0]].map(([a, b]): [number, number] => [a, b]), [0, y, f - 0.128], { surface: 'chrome', colour: 'pebble', rot: face, sides: 24 });
  k.cylinder(r * 0.3, r * 0.3, 0.01, [0, y, f - 0.12], { surface: 'metal', colour: 'slate', rot: face, sides: 14 });
  k.lathe([[r + 0.034, 0], [r + 0.034, 0.012], [r + 0.022, 0.028], [r - 0.004, 0.03], [r - 0.014, 0.012], [r - 0.014, -0.02]], [0, y, f], { surface: 'plastic', colour: 2, rot: face, sides: 28 });
  k.lathe([[r - 0.012, 0.02], [r * 0.6, 0.036], [0, 0.044]], [0, y, f], { surface: 'glass', colour: 'sky', rot: face, sides: 24 });
  k.box([0.022, 0.07, 0.018], [r + 0.022, y, f + 0.03], { surface: 'plastic', colour: 2, shade: 0.12, round: 0.006 });
  const rand = rng(5);
  for (let i = 0; i < load; i++) { const row = Math.floor(i / 3), across = (i % 3 - 1) * 0.42, q = r * 0.4; k.geometry(new SphereGeometry(q, 9, 6), { surface: 'fabric', colour: ['coral', 'white', 'sky', 'marigold', 'white', 'harbour', 'rose', 'mint', 'cream'][i], matrix: place([across * r + (rand() - 0.5) * 0.02, y - r * 0.55 + row * r * 0.42, f - 0.06 + rand() * 0.02], [rand(), rand(), rand() - 0.5], 'YXZ', [1.15, 0.75, 1]) }); }
  const cy = H - 0.115;
  k.box([w - 0.014, 0.118, 0.012], [0, cy, f + 0.004], { ...m, shade: 0.12, round: 0.004 });
  k.box([w * 0.26, 0.078, 0.014], [-w / 2 + 0.03 + w * 0.13, cy, f + 0.01], { ...m, round: 0.005 }).box([w * 0.14, 0.012, 0.012], [-w / 2 + 0.03 + w * 0.13, cy + 0.018, f + 0.018], { surface: 'plastic', colour: 2, round: 0.003 });
  k.cylinder(0.031, 0.034, 0.026, [0.02, cy, f + 0.022], { surface: 'plastic', colour: 2, rot: face, sides: 18, round: 0.005 }).box([0.006, 0.026, 0.004], [0.02, cy + 0.012, f + 0.036], { surface: 'plastic', colour: 'white', round: 0 });
  k.box([w * 0.2, 0.045, 0.006], [w / 2 - 0.03 - w * 0.1, cy + 0.012, f + 0.012], { surface: 'screen', colour: 'ink', round: 0.002 }).box([w * 0.1, 0.008, 0.002], [w / 2 - 0.03 - w * 0.12, cy + 0.014, f + 0.016], { surface: 'glow', colour: 'mint', round: 0 });
  for (let i = 0; i < 3; i++) k.cylinder(0.007, 0.007, 0.008, [w / 2 - 0.04 - i * 0.032, cy - 0.032, f + 0.012], { surface: 'plastic', colour: 2, rot: face });
  k.box([w * 0.22, 0.05, 0.008], [-w / 2 + 0.03 + w * 0.11, 0.12, f + 0.002], { ...m, shade: -0.06, round: 0.003 });
  k.box([w, 0.04, D], [0, H - 0.02, 0], { surface: 'ceramic', colour: 1, round: 0.005 });
});

const drainer = (s: Record<string, number>) => ({ w: 0.55 + 0.5 * val(s, 'width'), d: 0.27, h: val(s, 'shelf') > 0.5 ? 0.76 : 0.5 });
piece({
  id: 'plate-rack', name: 'Plate rack', category: 'kitchen', mount: 'wall', price: 38,
  parts: ['Rack', 'Plates', 'Mugs'], look: look('oak', 'white', 'lagoon'), ...sized(drainer),
  sliders: [{ id: 'width', name: 'Width', def: 0.45 }, { id: 'plates', name: 'Plates', def: 0.75, low: 'Two', high: 'A full set' }, { id: 'shelf', name: 'Top shelf', def: 0, low: 'None', high: 'Bowls and jug' }],
  uses: [{ id: 'stack', label: 'Put the plates away', anim: 'work-hands', spot: { x: 0, z: 0.62 }, face: Math.PI, gives: { purpose: 7 }, minutes: 12 }], tags: ['kitchen'],
}, (k) => {
  const { w, d, h } = drainer(k.look.shape), wood = { surface: 'wood', colour: 0 } as const, y0 = 0.15, two = h > 0.6, iw = w - 0.05, n = Math.round(iw / 0.062), step = iw / n, r = 0.125, z = d * 0.5;
  for (const s of [-1, 1]) k.extrude([[0, 0.06], [0.05, 0.075], [d - 0.05, y0 - 0.02], [d, y0], [d, y0 + 0.05], [d - 0.05, y0 + 0.12], [d - 0.05, h - 0.05], [d - 0.08, h], [0, h]], 0.022, [s * (w / 2 - 0.011), 0, 0], { ...wood, rot: [0, -UP, 0], round: 0.004 });
  k.box([iw, 0.02, d - 0.02], [0, y0 - 0.01, d / 2], { ...wood, round: 0.004 }).box([iw, 0.07, 0.014], [0, y0 + 0.31, 0.008], wood).box([iw, 0.05, 0.014], [0, 0.1, 0.008], wood);
  const rails: [number, number][] = [[y0 + 0.03, d - 0.02], [y0 + 0.24, d - 0.068], [y0 + 0.24, 0.05]];
  for (const [y, q] of rails) k.box([iw, 0.018, 0.018], [0, y, q], { ...wood, round: 0.004 });
  for (let i = 0; i <= n; i++) { const x = -iw / 2 + i * step; k.tube([[x, y0 + 0.03, d - 0.02], [x, y0 + 0.24, d - 0.068]], 0.0055, { ...wood, shade: 0.06, sides: 4 }).tube([[x, y0, 0.05], [x, y0 + 0.24, 0.05]], 0.0055, { ...wood, shade: -0.06, sides: 3 }); }
  const all = Math.max(2, Math.round(Math.min(n, two ? 11 : 14) * k.s('plates')));
  for (let i = 0; i < all; i++) {
    const q = i % 5 === 3 ? r * 0.82 : r, matrix = place([-iw / 2 + (i + 0.5) * step - 0.008, y0 + q, z - 0.012], [0, 0, -UP + 0.09]);
    k.lathe([[0, 0], [q, 0.012], [q * 0.97, 0.017], [q * 0.62, 0.005], [0, 0.005]], [0, 0, 0], { surface: 'ceramic', colour: 1, shade: i % 2 ? -0.05 : 0, sides: 14, matrix });
  }
  const mugs = Math.min(5, Math.floor(iw / 0.14));
  for (let i = 0; i < mugs; i++) { const x = (i - (mugs - 1) / 2) * (iw / mugs); k.tube([[x, y0 - 0.015, 0.17], [x, y0 - 0.03, 0.178]], 0.004, { surface: 'metal', colour: 'ink', sides: 4 }); hung(k, [x - 0.018, y0 - 0.004, 0.175], 2, 0.6); }
  if (!two) return;
  k.box([iw, 0.02, d - 0.06], [0, 0.545, d / 2 - 0.03], { ...wood, round: 0.004 }).box([iw, 0.018, 0.014], [0, 0.605, d - 0.062], { ...wood, round: 0.004 });
  const b = Math.min(0.085, iw / 6 - 0.01);
  for (let i = 0; i < 2; i++) for (const s of [0, 1]) bowl(k, b * (1 - i * 0.05), 0.075, [s ? iw * 0.05 : -iw * 0.33, 0.556 + i * 0.03, 0.1], (i + s) % 2 ? 2 : 1, i === 1);
  k.lathe([[0, 0], [0.04, 0], [0.058, 0.04], [0.05, 0.1], [0.034, 0.13], [0.042, 0.16], [0.036, 0.16], [0.028, 0.13]], [iw * 0.36, 0.555, 0.1], { surface: 'ceramic', colour: 2, sides: 14 }).tube([[iw * 0.36 + 0.036, 0.7, 0.1], [iw * 0.36 + 0.08, 0.69, 0.1], [iw * 0.36 + 0.055, 0.6, 0.1]], 0.007, { surface: 'ceramic', colour: 2, sides: 4 });
});

const cup = (s: Record<string, number>) => ({ w: 0.6 + 0.6 * val(s, 'width'), d: 0.34, h: 0.5 + 0.3 * val(s, 'height') });
piece({
  id: 'wall-cupboard', name: 'Wall cupboard', category: 'kitchen', mount: 'wall', price: 42,
  parts: ['Doors', 'Trim', 'Handles'], look: look('tide', 'oak', 'sun'), ...sized(cup),
  sliders: [{ id: 'width', name: 'Width', def: 0.5 }, { id: 'height', name: 'Height', def: 0.5 }, { id: 'open', name: 'Open shelf', def: 0, low: 'All doors', high: 'Wide shelf' }],
  uses: [{ id: 'biscuit', label: 'Find the biscuits', anim: 'eat', spot: { x: 0, z: 0.66 }, face: Math.PI, gives: { rest: 8 }, minutes: 10 }], tags: ['kitchen'],
}, (k) => {
  const { w, d, h } = cup(k.look.shape), c = { surface: 'paint', colour: 0 } as const, t = { surface: 'wood', colour: 1 } as const, y0 = 0.03, y1 = h - 0.035, tall = y1 - y0, y = (y0 + y1) / 2, gap = k.s('open') < 0.15 ? 0 : 0.16 + (w - 0.52) * k.s('open'), bw = (w - 0.02 - gap) / 2, doors = gap ? 1 : w > 0.95 ? 2 : 1;
  k.box([w, 0.035, d], [0, h - 0.0175, d / 2], { ...t, round: 0.008 }).box([w, 0.03, d - 0.005], [0, 0.015, d / 2 - 0.0025], { ...t, round: 0.006 });
  for (const s of [-1, 1]) {
    const x = s * (gap / 2 + bw / 2);
    k.box([bw, tall, d - 0.045], [x, y, (d - 0.045) / 2], { ...c, shade: -0.12, round: 0.002 });
    for (let i = 0; i < doors; i++) { const dw = bw / doors, dx = x + (i - (doors - 1) / 2) * dw; k.box([dw - 0.007, tall - 0.008, 0.02], [dx, y, d - 0.03], { ...c, round: 0.004 }); handle(k, dx, y0 + 0.055, d - 0.02, Math.min(0.13, dw - 0.05), 2); }
  }
  if (!gap) return;
  k.box([gap, tall, 0.012], [0, y, 0.008], { ...t, shade: 0.12, round: 0 }).box([gap, 0.02, d - 0.06], [0, y0 + tall * 0.52, (d - 0.06) / 2], { ...t, round: 0.004 });
  const n = Math.max(1, Math.floor(gap / 0.19)), b = 0.075, py = y0 + tall * 0.52 + 0.01;
  for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) bowl(k, b * (1 - j * 0.05), 0.06, [(i - (n - 1) / 2) * (gap / n), y0 + j * 0.026, 0.17], ['white', 2, 'white'][j] as Colour, j === 2);
  stores(k, -gap / 2 + 0.02, gap / 2 - 0.01, py, 0.17, tall * 0.4, 1, 23);
});

const spice = (s: Record<string, number>) => { const n = 1 + Math.round(val(s, 'rows') * 2); return { w: 0.36 + 0.34 * val(s, 'width'), d: 0.1, h: 0.07 + n * 0.135 }; };
piece({
  id: 'spice-shelf', name: 'Spice shelf', category: 'kitchen', mount: 'wall', price: 20,
  parts: ['Shelf', 'Back and lids', 'Labels'], look: look('oak', 'cream', 'coral'), printable: true, printOn: 1, printSlot: 2, ...sized(spice),
  sliders: [{ id: 'width', name: 'Width', def: 0.45 }, { id: 'rows', name: 'Rows', def: 0.5, low: 'One', high: 'Three' }, { id: 'jars', name: 'Jars', def: 0.85, low: 'Salt and pepper', high: 'The lot' }],
  uses: [{ id: 'sniff', label: 'Sniff each one', anim: 'think', spot: { x: 0, z: 0.6 }, face: Math.PI, gives: { purpose: 6, rest: 2 }, minutes: 10 }], tags: ['kitchen'],
}, (k) => {
  const { w, d, h } = spice(k.look.shape), n = Math.round((h - 0.07) / 0.135), wood = { surface: 'wood', colour: 0 } as const, iw = w - 0.03, slots = Math.floor((iw - 0.01) / 0.058), step = iw / slots, rand = rng(17);
  k.box([iw, h - 0.03, 0.01], [0, h / 2, 0.006], { surface: 'paint', colour: 1, print: true, round: 0 });
  for (const s of [-1, 1]) k.extrude([[0, 0], [d * 0.55, 0], [d, 0.035], [d, h - 0.1], [d * 0.5, h - 0.03], [d * 0.3, h], [0, h]], 0.016, [s * (w / 2 - 0.008), 0, 0], { ...wood, rot: [0, -UP, 0], round: 0.003 });
  const hues = ['#c4532d', '#d9a02c', '#7d5a2f', '#6f8a4a', '#e6d9b8', '#8c2f28', '#3d3a34', '#c98a3a'];
  for (let i = 0; i < n; i++) {
    const y = 0.045 + i * 0.135, some = Math.max(2, Math.round(slots * k.s('jars')));
    k.box([iw, 0.014, d - 0.016], [0, y - 0.007, d / 2], { ...wood, round: 0.003 }).box([iw, 0.01, 0.008], [0, y + 0.022, d - 0.009], { ...wood, round: 0 });
    for (let j = 0; j < some; j++) {
      const x = -iw / 2 + (j + 0.5) * step, z = 0.05, fill = 0.03 + rand() * 0.028;
      k.lathe([[0.0195, 0.003], [0.0195, fill], [0, fill + 0.003]], [x, y, z], { surface: 'plastic', colour: hues[(i * 3 + j * 5) % hues.length], sides: 8 });
      k.lathe([[0.022, 0], [0.022, 0.062], [0.018, 0.07]], [x, y, z], { surface: 'glass', colour: 'white', sides: 8 });
      k.lathe([[0.0205, 0.069], [0.0205, 0.087], [0, 0.087]], [x, y, z], { surface: 'plastic', colour: 1, shade: -0.08, sides: 8 }).geometry(new PlaneGeometry(0.026, 0.024), { surface: 'paper', colour: 2, matrix: place([x, y + 0.036, z + 0.0225]) });
    }
  }
});

const bar = (s: Record<string, number>) => ({ w: 1 + 0.8 * val(s, 'length'), d: 0.42, h: H });
piece({
  id: 'breakfast-bar', name: 'Breakfast bar', category: 'tables', mount: 'floor', price: 65, top: H,
  parts: ['Top', 'Legs', 'Foot rail'], look: look('oak', 'ink', 'sun'), ...sized(bar),
  sliders: [{ id: 'length', name: 'Length', def: 0.4 }, { id: 'corners', name: 'Corners', def: 0.3, low: 'Square', high: 'Round' }, { id: 'legs', name: 'Legs', def: 0.3, low: 'Slender', high: 'Sturdy' }],
  uses: [{ id: 'toast', label: 'Eat toast standing up', anim: 'eat', spot: { x: -0.25, z: 0.5 }, face: Math.PI, gives: { rest: 8, company: 2 }, minutes: 15 }, { id: 'brew', label: 'Linger over a coffee', anim: 'drink', spot: { x: 0.25, z: -0.5 }, face: 0, gives: { rest: 7, company: 3 }, minutes: 20 }], tags: ['kitchen'],
}, (k) => {
  const { w, d } = bar(k.look.shape), c = k.s('corners'), r = 0.015 + 0.024 * k.s('legs'), rc = 0.02 + c * (d / 2 - 0.02), x = w / 2 - 0.13 - c * 0.07, z = d / 2 - 0.06, steel = { surface: 'metal', colour: 1 } as const, y = 0.24;
  k.extrude(rounded(w, d, rc, rc > 0.06 ? 6 : 3), 0.045, [0, H - 0.0225, 0], { surface: 'wood', colour: 0, round: 0.008, rot: [-UP, 0, 0] });
  for (const s of [-1, 1]) {
    // Each end is one bent bar: foot, leg, shoulder, leg, foot.
    for (const q of [-1, 1]) k.cylinder(r, r * 0.8, H - 0.05, [s * (x + 0.025), (H - 0.05) / 2, q * (z - 0.008)], { ...steel, sides: 12, rot: [-q * 0.03, 0, s * 0.05] }).cylinder(r * 1.25, r * 1.3, 0.014, [s * (x + 0.049), 0.007, q * (z + 0.008)], { surface: 'rubber', colour: 'soot', sides: 12, round: 0 });
    k.box([r * 1.8, 0.03, z * 2 + r], [s * (x + 0.004), H - 0.06, 0], { ...steel, round: 0.006 }).cylinder(r * 0.8, r * 0.8, z * 2, [s * (x + 0.036), y, 0], { ...steel, rot: [UP, 0, 0], sides: 10 });
  }
  k.box([x * 2, 0.03, 0.03], [0, H - 0.06, 0], { ...steel, round: 0.006 });
  for (const q of [-1, 1]) k.cylinder(0.013, 0.013, x * 2 + 0.07, [0, y, q * (z - 0.004)], { surface: 'chrome', colour: 2, rot: [0, 0, UP], sides: 10 });
});
