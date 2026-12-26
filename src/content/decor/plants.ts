import { blade, bush, pot } from '@/art/parts';
import { piece, sized, val } from '@/art/piece';
import { rng } from '@/core/util';
import type { Use } from '@/data/defs';
import { look } from '@/data/palette';

const water = (z: number): Use => ({ id: 'water', label: 'Water it', anim: 'garden', spot: { x: 0, z }, face: Math.PI, gives: { purpose: 9 }, minutes: 12 });
const paddle = (w: number) => (t: number) => w * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)) * (1.05 - 0.12 * t) + 0.002;

const big = (s: Record<string, number>) => { const w = 0.72 + 0.4 * val(s, 'spread'); return { w, d: w, h: 0.95 + 0.6 * val(s, 'height') }; };
piece({
  id: 'plant-bigleaf', name: 'Paddle plant', category: 'plants', mount: 'floor', price: 30,
  parts: ['Leaves', 'Stems', 'Pot'], look: look('#2f9a5e', '#2b8048', 'chalk'), ...sized(big),
  sliders: [{ id: 'height', name: 'Height', def: 0.5 }, { id: 'spread', name: 'Spread', def: 0.45 }, { id: 'leaves', name: 'Leaves', def: 0.5, low: 'A few', high: 'Lush' }],
  uses: [water(0.62)], tags: ['plant'],
}, (k) => {
  const { w, h } = big(k.look.shape), n = 6 + Math.round(k.s('leaves') * 5), rand = rng(21), soil = pot(k, 0.2, 0.33, [0, 0, 0], 2), size = 0.35 * h / 1.25;
  for (let i = 0; i < n; i++) {
    const inner = i >= n * 0.65, a = i * 2.399 + rand() * 0.3, lean = inner ? 0.1 + rand() * 0.12 : 0.3 + rand() * 0.16, out = (w / 2 - 0.13) * (inner ? 0.42 : 1), l = size * (0.88 + rand() * 0.24);
    const top = h - l * (inner ? 0.98 : 1.2) - rand() * 0.16 * h * (inner ? 0.4 : 1), x = Math.sin(a), z = Math.cos(a), px = x * out * 0.82, pz = z * out * 0.82;
    k.tube([[x * 0.035, soil - 0.02, z * 0.035], [px * 0.45, soil + (top - soil) * 0.55, pz * 0.45], [px, top + 0.03, pz]], 0.0125, { surface: 'leaf', colour: 1, sides: 6 });
    blade(k, [px, top, pz], l, { width: paddle(l * 0.34), curl: 0.3, cup: -0.1, steps: 8, across: 4 }, a, lean * 0.9, 0, Math.min(0.02, (inner ? -0.02 : -0.12) + (rand() - 0.5) * 0.24));
  }
});

const spiky = (s: Record<string, number>) => { const w = 0.7 + 0.5 * val(s, 'spread'); return { w, d: w, h: 0.62 + 0.4 * val(s, 'height') }; };
piece({
  id: 'plant-spiky', name: 'Spider plant', category: 'plants', mount: 'floor', price: 24,
  parts: ['Leaves', 'Leaf tips', 'Pot'], look: look('#3aa45c', '#5cbf72', 'cream'), ...sized(spiky),
  sliders: [{ id: 'height', name: 'Height', def: 0.5 }, { id: 'spread', name: 'Spread', def: 0.5 }, { id: 'leaves', name: 'Leaves', def: 0.5, low: 'A few', high: 'Wild' }],
  uses: [water(0.6)], tags: ['plant'],
}, (k) => {
  const { w, h } = spiky(k.look.shape), n = 9 + Math.round(k.s('leaves') * 12), rand = rng(5), soil = pot(k, 0.18, 0.3, [0, 0, 0], 2);
  for (let i = 0; i < n; i++) {
    // Tall and straight in the middle, long and arching round the outside.
    const t = i / (n - 1), curl = 0.5 + t * 1.75, lean = 0.06 + t * 0.4;
    // How far a leaf one metre long would reach out and up along its curve.
    let out = 0, up = 0; for (let j = 0; j < 7; j++) { const a = lean + (curl * (j + 0.5)) / 7; out += Math.sin(a) / 7; up = Math.max(up, up + Math.cos(a) / 7); }
    const l = Math.min((h - soil) / up, (w / 2 - 0.01) / out) * (0.9 + rand() * 0.1);
    blade(k, [0, soil - 0.02, 0], l, { width: (u) => 0.024 * (1 - u ** 2.2) * (0.55 + 0.45 * Math.min(1, u * 5)) + 0.001, curl, cup: 0.35, steps: 7 }, i * 2.399, lean, i % 3 ? 0 : 1, -rand() * 0.18);
  }
});

const trough = (s: Record<string, number>) => ({ w: 0.7 + 1.1 * val(s, 'length'), d: 0.42, h: 0.5 + 0.2 * val(s, 'height') });
piece({
  id: 'planter-box', name: 'Planter box', category: 'plants', mount: 'floor', price: 34,
  parts: ['Trough', 'Flowers', 'Leaves'], look: look('#969da0', 'peach', '#4f9a48'), ...sized(trough),
  sliders: [{ id: 'length', name: 'Length', def: 0.5 }, { id: 'height', name: 'Growth', def: 0.4, low: 'Clipped', high: 'Bushy' }, { id: 'flowers', name: 'Flowers', def: 0.6, low: 'Leaves only', high: 'In full bloom' }],
  uses: [{ ...water(0.55), label: 'Tend the flowers' }], tags: ['plant', 'outdoor'],
}, (k) => {
  const { w, d, h } = trough(k.look.shape), b = 0.31, t = 0.028, box = { surface: 'paint', colour: 0, round: 0.006 } as const, top = h - b, clumps = Math.max(2, Math.round(w / 0.42)), step = (w - 0.08) / clumps;
  for (const s of [-1, 1]) k.box([w, b, t], [0, b / 2, s * (d - t) / 2], box).box([t, b, d - t * 2 + 0.004], [s * (w - t) / 2, b / 2, 0], box);
  k.box([w - 0.04, 0.01, d - 0.04], [0, b - 0.035, 0], { surface: 'rubber', colour: '#3a2a20', round: 0 });
  for (let i = 0; i < clumps; i++) bush(k, { at: [(i - (clumps - 1) / 2) * step, b - 0.03, (i % 2 ? 0.02 : -0.02)], size: [step * 0.52, top * 0.8, d / 2 - 0.06], leaves: Math.round(66 / clumps ** 0.8), r: 0.062, seed: 11 + i, colour: 2, flowers: Math.round(k.s('flowers') * 34 / clumps ** 0.7), flower: 1 });
});

piece({
  id: 'flower-pot', name: 'Flower pot', category: 'plants', mount: 'surface', price: 10,
  parts: ['Pot', 'Flowers', 'Leaves'], look: look('cream', 'marigold', '#57993f'), ...sized((s) => { const r = 0.2 + 0.1 * val(s, 'height'); return { w: r, d: r, h: 0.24 + 0.14 * val(s, 'height') }; }),
  sliders: [{ id: 'height', name: 'Growth', def: 0.5 }, { id: 'flowers', name: 'Flowers', def: 0.5, low: 'Leaves only', high: 'In full bloom' }], tags: ['plant'],
}, (k) => {
  const g = k.s('height'), h = 0.24 + 0.14 * g, r = 0.1 + 0.05 * g, soil = pot(k, 0.062, 0.11, [0, 0, 0], 0), up = (h - soil) / 2;
  bush(k, { at: [0, soil + up * 0.95, 0], size: [r * 0.84, up * 0.82, r * 0.84], leaves: 32, r: 0.034, sides: 7, seed: 3, colour: 2, flowers: Math.round(k.s('flowers') * 32), flower: 1, full: true });
});

const tree = (s: Record<string, number>) => { const w = 0.8 + 0.5 * val(s, 'crown'); return { w, d: w, h: 1.55 + 0.8 * val(s, 'height') }; };
piece({
  id: 'tree-pot', name: 'Round tree', category: 'plants', mount: 'floor', price: 58,
  parts: ['Leaves', 'Trunk', 'Pot'], look: look('#5aa34a', 'walnut', 'pebble'), ...sized(tree),
  sliders: [{ id: 'height', name: 'Height', def: 0.5 }, { id: 'crown', name: 'Crown', def: 0.5, low: 'Clipped', high: 'Full' }],
  uses: [water(0.7), { id: 'shade', label: 'Stand in the shade', anim: 'idle', spot: { x: 0.35, z: 0.72 }, face: 0, gives: { rest: 6 }, minutes: 20 }], tags: ['plant', 'outdoor'],
}, (k) => {
  const { w, h } = tree(k.look.shape), r = w / 2, cy = h - r, soil = 0.33;
  k.lathe([[0, 0], [0.17, 0], [0.18, 0.01], [0.225, 0.33], [0.24, 0.335], [0.24, 0.38], [0.21, 0.38], [0.2, 0.33], [0, 0.33]], [0, 0, 0], { surface: 'ceramic', colour: 2, sides: 20 });
  k.cylinder(0.2, 0.2, 0.01, [0, soil, 0], { surface: 'rubber', colour: '#3b2a20', round: 0, sides: 14 });
  k.tube([[0, soil - 0.02, 0], [0.02, soil + (cy - soil) * 0.5, 0.01], [0, cy, 0]], 0.03, { surface: 'wood', colour: 1, sides: 8 });
  k.tube([[0.012, cy - r * 0.85, 0], [r * 0.4, cy - r * 0.3, 0.05]], 0.014, { surface: 'wood', colour: 1 }).tube([[0.012, cy - r * 0.9, 0], [-r * 0.35, cy - r * 0.3, -0.08]], 0.014, { surface: 'wood', colour: 1 });
  bush(k, { at: [0, cy, 0], size: [r * 0.83, r * 0.83, r * 0.83], leaves: 58, r: r * 0.29, seed: 17, colour: 0, full: true, sides: 8 });
});
