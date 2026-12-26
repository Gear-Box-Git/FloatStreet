import { blade, legs, pot } from '@/art/parts';
import { piece, sized, val } from '@/art/piece';
import { look } from '@/data/palette';

const canvas = (s: Record<string, number>) => ({ w: 0.62 + 0.2 * val(s, 'canvas'), d: 0.62, h: 1.35 + 0.4 * val(s, 'height') });
piece({
  id: 'easel', name: 'Easel', category: 'fun', mount: 'floor', price: 42,
  parts: ['Easel', 'Picture', 'Paint'], look: look('oak', 'lagoon', 'coral'), ...sized(canvas),
  sliders: [{ id: 'height', name: 'Height', def: 0.5 }, { id: 'canvas', name: 'Canvas', def: 0.5, low: 'Postcard', high: 'Grand' }],
  uses: [{ id: 'paint', label: 'Paint the harbour', anim: 'work-hands', spot: { x: 0.05, z: 0.72 }, face: Math.PI, gives: { purpose: 20 }, minutes: 90 }], tags: ['art'],
}, (k) => {
  const { w, h } = canvas(k.look.shape), wood = { surface: 'wood', colour: 0, sides: 8 } as const, cw = w - 0.06, ch = cw * 0.8, y = 0.72 + ch / 2, a = -0.14, z = (Y: number) => 0.2 + (Y - 0.7) * Math.tan(a);
  for (const s of [-1, 1]) k.tube([[s * 0.29, 0, 0.29], [s * 0.05, h - 0.03, z(h) - 0.02]], 0.017, wood);
  k.tube([[0, 0, -0.29], [0, h - 0.12, z(h) - 0.05]], 0.016, wood);
  k.box([0.05, 0.12, 0.04], [0, h - 0.06, z(h) - 0.02], wood);
  k.box([w, 0.03, 0.075], [0, 0.7, 0.225], { ...wood, round: 0.006 });
  const on = (px: number, py: number, pw: number, ph: number, lift: number, colour: 0 | 1 | 2 | string) => k.box([pw, ph, 0.004], [px, py, z(py) + 0.018 + lift], { surface: 'paper', colour, rot: [a, 0, 0], round: 0 });
  k.box([cw, ch, 0.026], [0, y, z(y) + 0.004], { surface: 'paper', colour: 'white', rot: [a, 0, 0], round: 0.004 });
  // Half a harbour: sky, water, a hull and a sail still to be finished.
  on(0, y + ch * 0.18, cw - 0.05, ch * 0.54, 0.001, 'sky'); on(0, y - ch * 0.25, cw - 0.05, ch * 0.36, 0.0015, 1); on(cw * 0.1, y - ch * 0.08, cw * 0.36, ch * 0.09, 0.003, 2);
  k.extrude([[0, 0], [cw * 0.2, 0], [0, ch * 0.34]], 0.004, [cw * 0.09, y - ch * 0.02, z(y + ch * 0.1) + 0.022], { surface: 'paper', colour: 'white', rot: [a, 0, 0] });
  k.cylinder(0.03, 0.028, 0.06, [-w * 0.34, 0.745, 0.235], { surface: 'glass', colour: 'sky' });
  for (let i = 0; i < 3; i++) k.tube([[-w * 0.34 + (i - 1) * 0.008, 0.73, 0.235], [-w * 0.34 + (i - 1) * 0.03, 0.88, 0.23]], 0.004, { surface: 'wood', colour: ['sand', 'walnut', 'amber'][i], sides: 5 });
  for (const [i, c] of (['sun', 2, 'navy'] as const).entries()) k.cylinder(0.013, 0.016, 0.045, [w * 0.12 + i * 0.05, 0.733, 0.235], { surface: 'plastic', colour: c });
});

const bench = (s: Record<string, number>) => ({ w: 1.2 + 0.6 * val(s, 'width'), d: 0.62, h: 1.55 });
piece({
  id: 'workbench', name: 'Workbench', category: 'fun', mount: 'floor', price: 90, top: 0.88,
  parts: ['Bench', 'Tool board', 'Tool handles'], look: look('oak', 'tide', 'orange'), ...sized(bench),
  sliders: [{ id: 'width', name: 'Width', def: 0.35 }, { id: 'tools', name: 'Tools', def: 0.7, low: 'Tidy', high: 'Every size' }],
  uses: [{ id: 'mend', label: 'Mend something', anim: 'work-hands', spot: { x: 0, z: 0.62 }, face: Math.PI, gives: { purpose: 20 }, minutes: 75 }, { id: 'make', label: 'Make something', anim: 'work-hands', spot: { x: 0, z: 0.62 }, face: Math.PI, gives: { purpose: 22 }, minutes: 120 }], tags: ['workshop'],
}, (k) => {
  const { w, d } = bench(k.look.shape), y = 0.88, wood = { surface: 'wood', colour: 0 } as const, back = -d / 2 + 0.03, n = 3 + Math.round(k.s('tools') * 5), front = back + 0.018;
  k.box([w, 0.065, d - 0.03], [0, y - 0.0325, 0.015], { ...wood, round: 0.01 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.box([0.08, y - 0.06, 0.08], [x * (w / 2 - 0.08), (y - 0.06) / 2, z * 0.2 + 0.01], { ...wood, shade: -0.05 });
  k.box([w - 0.12, 0.028, 0.46], [0, 0.22, 0.01], { ...wood, shade: -0.08 }).box([w - 0.16, 0.07, 0.024], [0, y - 0.1, 0.2], wood);
  k.box([w - 0.02, 0.6, 0.024], [0, y + 0.35, back], { surface: 'paint', colour: 1, round: 0.006 });
  for (const s of [-1, 1]) k.box([0.04, 1.55 - y, 0.03], [s * (w / 2 - 0.02), (1.55 + y) / 2, back], wood);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.13 + (i * (w - 0.26)) / Math.max(1, n - 1), l = 0.12 + ((i * 7) % 5) * 0.022, ty = y + 0.5;
    k.box([0.024, 0.11, 0.024], [x, ty - 0.02, front + 0.012], { surface: 'wood', colour: 2, round: 0.008 });
    if (i % 3 === 0) k.box([0.1, 0.034, 0.03], [x, ty + 0.05, front + 0.012], { surface: 'metal', colour: 'slate' });
    else if (i % 3 === 1) k.box([0.06, l * 1.4, 0.004], [x, ty - 0.08 - l * 0.7, front + 0.01], { surface: 'metal', colour: 'chalk', round: 0 });
    else k.cylinder(0.006, 0.006, l, [x, ty - 0.075 - l / 2, front + 0.012], { surface: 'metal', colour: 'pebble' });
  }
  // Vice, a plank being planed, and a tin of screws.
  const vx = w / 2 - 0.22; k.box([0.15, 0.07, 0.05], [vx, y + 0.035, 0.27], { surface: 'metal', colour: 'slate' }).box([0.15, 0.09, 0.03], [vx, y + 0.0, 0.322], { surface: 'metal', colour: 'slate' }).cylinder(0.009, 0.009, 0.18, [vx, y - 0.02, 0.325], { surface: 'metal', colour: 'pebble', rot: [0, 0, Math.PI / 2] });
  k.box([0.55, 0.03, 0.12], [-w * 0.12, y + 0.016, 0.08], { surface: 'wood', colour: 'sand', rot: [0, 0.12, 0] }).box([0.2, 0.055, 0.055], [-w * 0.16, y + 0.06, 0.085], { surface: 'wood', colour: 'walnut', rot: [0, 0.12, 0], round: 0.012 });
  k.cylinder(0.045, 0.045, 0.09, [w * 0.24, y + 0.045, -0.12], { surface: 'metal', colour: 2 });
  k.box([0.38, 0.2, 0.28], [-w * 0.2, 0.335, 0.0], { surface: 'wood', colour: 'sand', round: 0.006 }).box([0.3, 0.15, 0.2], [w * 0.2, 0.31, 0], { surface: 'metal', colour: 2, round: 0.012 });
});

const chest = (s: Record<string, number>) => ({ w: 0.6 + 0.4 * val(s, 'width'), d: 0.42, h: val(s, 'toys') < 0.2 ? 0.385 : 0.5 });
piece({
  id: 'toy-box', name: 'Toy box', category: 'fun', mount: 'floor', price: 30,
  parts: ['Box', 'Trim', 'Ball'], look: look('sky', 'white', 'red'), ...sized(chest),
  sliders: [{ id: 'width', name: 'Width', def: 0.5 }, { id: 'toys', name: 'Toys', def: 0.6, low: 'Put away', high: 'Overflowing' }],
  uses: [{ id: 'play', label: 'Get everything out', anim: 'work-hands', spot: { x: 0, z: 0.52 }, face: Math.PI, gives: { purpose: 12, company: 5 }, minutes: 45 }], tags: ['child'],
}, (k) => {
  const { w, d } = chest(k.look.shape), h = 0.34, t = 0.022, c = { surface: 'paint', colour: 0, round: 0.006 } as const, trim = { surface: 'paint', colour: 1, round: 0.007 } as const, f = k.s('toys');
  for (const s of [-1, 1]) k.box([w - 0.04, h, t], [0, h / 2 + 0.03, s * (d / 2 - 0.03)], c).box([t, h, d - 0.06], [s * (w / 2 - 0.03), h / 2 + 0.03, 0], c).box([w, 0.045, 0.032], [0, h + 0.02, s * (d / 2 - 0.016)], trim).box([0.032, 0.045, d - 0.06], [s * (w / 2 - 0.016), h + 0.02, 0], trim).box([w, 0.045, 0.032], [0, 0.0225, s * (d / 2 - 0.016)], trim);
  k.box([w - 0.06, 0.02, d - 0.07], [0, f > 0.2 ? 0.24 : 0.05, 0], { surface: 'fabric', colour: 'sand', round: 0 });
  k.extrude([[0, 0.05], [0.015, 0.016], [0.05, 0.016], [0.022, -0.006], [0.032, -0.042], [0, -0.02], [-0.032, -0.042], [-0.022, -0.006], [-0.05, 0.016], [-0.015, 0.016]].map(([x, y]) => [x * 1.7, y * 1.7] as [number, number]), 0.01, [0, 0.2, d / 2 - 0.015], { surface: 'paint', colour: 'sun' });
  if (f < 0.2) return;
  k.sphere(0.09, [-w * 0.24, 0.4, 0.02], { surface: 'plastic', colour: 2 });
  k.box([0.1, 0.1, 0.1], [w * 0.02, 0.37, 0.07], { surface: 'wood', colour: 'sun', rot: [0.3, 0.6, 0.25] });
  if (f > 0.4) k.box([0.085, 0.085, 0.085], [w * 0.12, 0.35, -0.08], { surface: 'wood', colour: 'fern', rot: [0.1, 0.3, 0.5] }).sphere(0.055, [w * 0.27, 0.38, 0.03], { surface: 'fabric', colour: 'amber' }).sphere(0.047, [w * 0.27, 0.45, 0.04], { surface: 'fabric', colour: 'amber' }).sphere(0.017, [w * 0.27 - 0.035, 0.485, 0.04], { surface: 'fabric', colour: 'amber' }).sphere(0.017, [w * 0.27 + 0.035, 0.485, 0.04], { surface: 'fabric', colour: 'amber' });
  if (f > 0.8) k.cylinder(0.0, 0.06, 0.16, [-w * 0.05, 0.41, -0.08], { surface: 'plastic', colour: 'lilac', rot: [0.3, 0, -0.3] });
});

const games = (s: Record<string, number>) => ({ w: 0.68 + 0.24 * val(s, 'size'), d: 0.68 + 0.24 * val(s, 'size'), h: 0.8 });
piece({
  id: 'games-table', name: 'Draughts table', category: 'fun', mount: 'floor', price: 64, top: 0.72,
  parts: ['Table', 'Light side', 'Dark side'], look: look('walnut', 'cream', 'brick'), ...sized(games),
  sliders: [{ id: 'size', name: 'Size', def: 0.4 }, { id: 'legs', name: 'Legs', def: 0.4, low: 'Slender', high: 'Stout' }],
  uses: [
    { id: 'white', label: 'Play the light side', anim: 'think', spot: { x: 0, z: 0.68, y: 0.47 }, face: Math.PI, gives: { company: 14, purpose: 8 }, minutes: 60 },
    { id: 'black', label: 'Play the dark side', anim: 'think', spot: { x: 0, z: -0.68, y: 0.47 }, face: 0, gives: { company: 14, purpose: 8 }, minutes: 60 },
  ], tags: ['games'],
}, (k) => {
  const { w } = games(k.look.shape), h = 0.72, b = w * 0.68, q = b / 8, wood = { surface: 'wood', colour: 0 } as const, flat = { surface: 'wood', round: 0 } as const;
  k.box([w, 0.04, w], [0, h - 0.02, 0], { ...wood, round: 0.012 }).box([w - 0.14, 0.07, w - 0.14], [0, h - 0.07, 0], { ...wood, shade: -0.08 });
  legs(k, w, w, h - 0.03, 0.075, 0.022 + 0.022 * k.s('legs'), 0, 0.6);
  k.box([b + 0.03, 0.004, b + 0.03], [0, h + 0.001, 0], { ...flat, colour: 0, shade: -0.3 }).box([b, 0.004, b], [0, h + 0.002, 0], { ...flat, colour: 1 });
  for (let i = 0; i < 8; i++) for (let j = i % 2; j < 8; j += 2) {
    const x = (i - 3.5) * q, z = (j - 3.5) * q;
    k.box([q, 0.002, q], [x, h + 0.0042, z], { ...flat, colour: 2 });
    // A game already going: most of the pieces are still where they started.
    if ((j < 3 || j > 4) && (i * 3 + j) % 7 !== 0) k.cylinder(q * 0.36, q * 0.36, 0.014, [x, h + 0.012, z], { surface: 'plastic', colour: j < 3 ? 2 : 1, shade: j < 3 ? -0.35 : 0.1, sides: 10, round: 0 });
  }
});

const potting = (s: Record<string, number>) => ({ w: 0.95 + 0.5 * val(s, 'width'), d: 0.56, h: 1.37 });
piece({
  id: 'potting-table', name: 'Potting table', category: 'outdoor', mount: 'floor', price: 56, top: 0.82,
  parts: ['Table', 'Pots', 'Seedlings'], look: look('sand', 'brick', '#5aa04a'), ...sized(potting),
  sliders: [{ id: 'width', name: 'Width', def: 0.4 }, { id: 'pots', name: 'Pots', def: 0.6, low: 'A few', high: 'Too many' }],
  uses: [{ id: 'pot', label: 'Pot up seedlings', anim: 'garden', spot: { x: 0, z: 0.58 }, face: Math.PI, gives: { purpose: 18, rest: 3 }, minutes: 60 }], tags: ['plant', 'outdoor'],
}, (k) => {
  const { w, d } = potting(k.look.shape), y = 0.82, wood = { surface: 'wood', colour: 0, round: 0.006 } as const, back = -d / 2 + 0.03, n = 2 + Math.round(k.s('pots') * 3);
  for (let i = 0; i < 4; i++) k.box([w, 0.026, 0.128], [0, y - 0.013, -d / 2 + 0.07 + i * 0.14], wood);
  for (const x of [-1, 1]) { k.box([0.05, 1.28, 0.05], [x * (w / 2 - 0.04), 0.64, back], wood).box([0.05, y - 0.02, 0.05], [x * (w / 2 - 0.04), (y - 0.02) / 2, d / 2 - 0.04], wood); k.box([0.03, 0.05, d - 0.06], [x * (w / 2 - 0.04), y - 0.05, 0], wood); }
  for (let i = 0; i < 3; i++) k.box([w - 0.06, 0.025, 0.12], [0, 0.24, -0.14 + i * 0.14], { ...wood, shade: -0.05 });
  k.box([w - 0.05, 0.12, 0.018], [0, y + 0.08, back - 0.005], wood).box([w, 0.024, 0.17], [0, 1.28, back + 0.055], wood).box([w - 0.05, 0.08, 0.018], [0, 1.2, back - 0.005], wood);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.14 + (i * (w - 0.3)) / Math.max(1, n - 1) * 0.72, r = 0.062, soil = pot(k, r, 0.1, [x, y, -0.13 + (i % 2) * 0.05], 1);
    for (let j = 0; j < 4; j++) blade(k, [x, soil - 0.005, -0.13 + (i % 2) * 0.05], 0.09 + (j % 2) * 0.03, { width: (t) => 0.02 * Math.sin(Math.PI * (0.1 + 0.9 * t)) + 0.001, curl: 0.7, cup: 0.3, steps: 4 }, j * 1.6 + i, 0.35, 2, (j - 1.5) * 0.07);
  }
  // Compost tray, trowel, and empties stacked below.
  const cx = w / 2 - 0.22; k.box([0.32, 0.05, 0.22], [cx, y + 0.025, 0.1], { surface: 'plastic', colour: 'ink' }).cushion([0.28, 0.05, 0.18], [cx, y + 0.045, 0.1], 0.6, { surface: 'rubber', colour: '#4a3426' });
  k.box([0.014, 0.014, 0.12], [cx - 0.02, y + 0.09, 0.15], { surface: 'wood', colour: 'coral', rot: [0.5, 0.4, 0] });
  for (let i = 0; i < 2; i++) pot(k, 0.11, 0.17, [-w * 0.24 + i * w * 0.4, 0.252, 0.0], 1);
  k.lathe([[0, 0], [0.085, 0], [0.09, 0.012], [0.08, 0.15], [0.05, 0.16]], [0, 0.252, 0.03], { surface: 'metal', colour: 'lagoon', sides: 16 });
  k.tube([[0.08, 0.29, 0.03], [0.15, 0.36, 0.03], [0.175, 0.43, 0.03]], 0.011, { surface: 'metal', colour: 'lagoon' });
  for (const x of [-0.28, 0.2]) pot(k, 0.05, 0.08, [x * w, 1.292, back + 0.06], 1);
});
