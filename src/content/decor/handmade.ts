import { bush, pot } from '@/art/parts';
import { piece, sized, val } from '@/art/piece';
import { look } from '@/data/palette';

/**
 * Things people make themselves as they get better at what they love. They arrive in the chest one at
 * a time; once somebody has really got the hang of it, the pattern can be had from the shop too.
 */
const MADE = (who: string) => `Made by hand. It turns up in the shop once ${who}.`;
const wood = { surface: 'wood' } as const, card = { surface: 'paper', round: 0 } as const;

const canvas = (s: Record<string, number>) => { const w = 0.38 + 0.6 * val(s, 'size'); return { w, d: 0.035, h: w * 0.8 }; };
piece({
  id: 'made-picture', name: 'Homemade seascape', category: 'walls', mount: 'wall', price: 30, locked: MADE('somebody here can really paint'),
  parts: ['Water', 'Boat', 'Frame'], look: look('lagoon', 'orange', 'white'), ...sized(canvas),
  sliders: [{ id: 'size', name: 'Size', def: 0.35, low: 'Postcard', high: 'Over the sofa' }, { id: 'swell', name: 'Weather', def: 0.4, low: 'Flat calm', high: 'Best stay in' }],
  uses: [{ id: 'look', label: 'Tilt their head at it', anim: 'think', spot: { x: 0, z: 0.8 }, face: Math.PI, gives: { purpose: 7 }, minutes: 10 }],
}, (k) => {
  const { w, d, h } = canvas(k.look.shape), f = 0.028, frame = { ...wood, colour: 2, round: 0.005 } as const, iw = w - f * 2, ih = h - f * 2, sw = k.s('swell'), sea = f + ih * 0.42;
  for (const s of [-1, 1]) k.box([w, f, d], [0, h / 2 + s * (h - f) / 2, d / 2], frame).box([f, ih, d], [s * (w - f) / 2, h / 2, d / 2], frame);
  k.box([iw, ih, 0.012], [0, h / 2, 0.012], { ...card, colour: 'sky' });
  // Brush marks: a pale stripe of cloud, and a sun that got a bit away from them.
  k.box([iw * 0.5, ih * 0.05, 0.001], [-iw * 0.18, f + ih * 0.8, 0.0188], { ...card, colour: 'white', rot: [0, 0, 0.03] }).box([iw * 0.3, ih * 0.04, 0.001], [iw * 0.02, f + ih * 0.72, 0.0188], { ...card, colour: 'white', rot: [0, 0, -0.02] });
  k.sphere(ih * 0.1, [iw * 0.32, f + ih * 0.79, 0.018], { ...card, colour: 'sun', squash: [1, 0.92, 0.04] });
  const wave = (y: number, amp: number, phase: number): [number, number][] => [[-iw / 2, f], [iw / 2, f], ...Array.from({ length: 13 }, (_, i): [number, number] => { const t = 1 - i / 12; return [(t - 0.5) * iw, y + Math.sin(t * 11 + phase) * amp * ih]; })];
  k.extrude(wave(sea, 0.012 + 0.05 * sw, 0), 0.0012, [0, 0, 0.0189], { ...card, colour: 0, shade: 0.12 });
  // The boat leans with the weather, and is a little too big for the sea.
  const b = iw * 0.2, lean = -0.05 - 0.3 * sw, bx = -iw * 0.06, by = sea + ih * 0.005, z = 0.0202;
  k.extrude([[-b, b * 0.32], [-b * 0.7, -b * 0.1], [b * 0.62, -b * 0.1], [b * 1.05, b * 0.4]], 0.0012, [bx, by, z], { ...card, colour: 1, rot: [0, 0, lean] });
  k.extrude([[-b * 0.1, b * 0.4], [b * 0.75, b * 0.45], [-b * 0.1, b * 1.75]], 0.0012, [bx, by, z], { ...card, colour: 'white', rot: [0, 0, lean] }).extrude([[-b * 0.2, b * 0.4], [-b * 0.7, b * 0.42], [-b * 0.2, b * 1.4]], 0.0012, [bx, by, z], { ...card, colour: 'cream', shade: -0.1, rot: [0, 0, lean] });
  k.extrude(wave(sea - ih * 0.12, 0.014 + 0.05 * sw, 2), 0.0012, [0, 0, 0.0214], { ...card, colour: 0 }).extrude(wave(sea - ih * 0.27, 0.012 + 0.04 * sw, 4.4), 0.0012, [0, 0, 0.0226], { ...card, colour: 0, shade: -0.16 });
});

const cake = (s: Record<string, number>) => ({ w: 0.27, d: 0.27, h: 0.115 + 0.075 * Math.round(val(s, 'layers') * 2) + (val(s, 'candles') > 0.05 ? 0.075 : 0.022) });
piece({
  id: 'made-cake', name: 'Leaning cake', category: 'clutter', mount: 'surface', price: 12, locked: MADE('somebody here can really bake'),
  parts: ['Icing', 'Berries', 'Plate'], look: look('blush', 'red', 'white'), ...sized(cake),
  sliders: [{ id: 'layers', name: 'Layers', def: 0.5, low: 'Modest', high: 'Ambitious' }, { id: 'lean', name: 'Lean', def: 0.35, low: 'Upright', high: 'Structural concern' }, { id: 'candles', name: 'Candles', def: 0, low: 'None', high: 'Somebody’s day' }], tags: ['cake'],
}, (k) => {
  const n = 1 + Math.round(k.s('layers') * 2), lean = k.s('lean') * 0.02, c = Math.round(k.s('candles') * 8);
  k.lathe([[0, 0], [0.07, 0], [0.08, 0.008], [0.135, 0.02], [0.133, 0.026], [0, 0.018]], [0, 0, 0], { surface: 'ceramic', colour: 2, sides: 28 });
  let top = 0.02, x = 0;
  for (let i = 0; i < n; i++) {
    const r = 0.105 - i * 0.016; x = i * lean;
    k.cylinder(r * 0.985, r * 0.985, 0.03, [x, top + 0.015, 0], { surface: 'rubber', colour: '#d9a45e', sides: 24, round: 0 });
    k.lathe([[r * 0.99, 0.02], [r * 1.03, 0.024], [r * 1.02, 0.04], [r * 0.9, 0.049], [0, 0.05]], [x, top + 0.024, 0], { surface: 'ceramic', colour: 0, sides: 24 });
    // Icing that set on its way down.
    for (let j = 0; j < 9; j++) { const a = j * 0.7 + i, l = 0.4 + ((j * 5 + i) % 4) * 0.25; k.sphere(0.0115, [x + Math.cos(a) * r, top + 0.044 - l * 0.012, Math.sin(a) * r], { surface: 'ceramic', colour: 0, squash: [1, 0.8 + l * 1.1, 0.8] }); }
    top += 0.075;
  }
  const r = 0.105 - (n - 1) * 0.016, count = 7;
  for (let j = 0; j < count; j++) { const a = (j / count) * Math.PI * 2; k.sphere(0.0115, [x + Math.cos(a) * r * 0.72, top + 0.006, Math.sin(a) * r * 0.72], { surface: 'plastic', colour: 1, shade: (j % 3) * 0.06 - 0.05 }); }
  for (let j = 0; j < c; j++) { const a = (j / c) * Math.PI * 2 + 0.4, p = j === 0 && c % 2 ? 0 : r * 0.42, cx = x + Math.cos(a) * p, cz = Math.sin(a) * p; k.cylinder(0.0035, 0.0035, 0.05, [cx, top + 0.022, cz], { surface: 'plastic', colour: j % 2 ? 1 : 'white', sides: 6, round: 0 }).sphere(0.005, [cx, top + 0.056, cz], { surface: 'glow', colour: 'sun', squash: [0.8, 1.7, 0.8] }); }
});

const jar = (s: Record<string, number>) => { const w = 0.1 + 0.08 * val(s, 'size'); return { w, d: w, h: w * 1.75 }; };
piece({
  id: 'made-jar', name: 'Jar of good ones', category: 'clutter', mount: 'surface', price: 10, locked: MADE('somebody here knows their shells'),
  parts: ['Shells', 'More shells', 'Lid'], look: look('peach', 'white', 'oak'), ...sized(jar),
  sliders: [{ id: 'size', name: 'Jar', def: 0.5, low: 'Jam', high: 'Pickle' }, { id: 'full', name: 'Shells', def: 0.7, low: 'A start', high: 'To the brim' }],
}, (k) => {
  const { w } = jar(k.look.shape), r = w / 2, h = w * 1.75, body = h * 0.8, fill = body * (0.25 + 0.6 * k.s('full')), rows = Math.max(2, Math.round(fill / (r * 0.42)));
  k.lathe([[0, 0.002], [r * 0.9, 0.002], [r, 0.012], [r, body * 0.88], [r * 0.82, body], [r * 0.82, body * 1.06]], [0, 0, 0], { surface: 'glass', colour: 'mist', sides: 24 });
  for (let j = 0; j < rows; j++) for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + j * 0.55, p = i === 6 ? 0 : r * 0.62, y = 0.012 + (j + 0.4) * (fill / rows);
    k.cylinder(0.002, r * 0.27, r * 0.34, [Math.cos(a) * p, y, Math.sin(a) * p], { surface: 'ceramic', colour: (i + j) % 3 ? 0 : 1, shade: ((i * 3 + j) % 5) * 0.05 - 0.12, rot: [i * 1.3 + j, a, j * 0.9], sides: 7, round: 0 });
  }
  k.cylinder(r * 0.86, r * 0.86, h - body * 1.03, [0, (h + body * 1.03) / 2, 0], { ...wood, colour: 2, round: 0.004 });
});

/** A small hull, bow towards +x, with its deck at y = 0. */
const hull = (k: Parameters<Parameters<typeof piece>[1]>[0], at: [number, number, number], l: number, b: number, colour: 0 | 1 | 2, rot: [number, number, number] = [0, 0, 0]) => {
  const plan: [number, number][] = [[-0.5, -0.36], [-0.5, 0.36], [-0.1, 0.5], [0.25, 0.38], [0.5, 0], [0.25, -0.38], [-0.1, -0.5]], layers = 4;
  for (let i = 0; i < layers; i++) { const t = 1 - i * 0.2; k.extrude(plan.map(([x, z]) => [x * l * (0.9 + 0.1 * t), z * b * t] as [number, number]), l * 0.052, [at[0], at[1] - l * 0.026 - i * l * 0.05, at[2]], { ...wood, colour, shade: -i * 0.05, rot: [Math.PI / 2 + rot[0], rot[1], rot[2]], round: 0 }); }
};
const boat = (s: Record<string, number>) => { const l = 0.22 + 0.24 * val(s, 'size'); return { w: l * 1.04, d: l * 0.42, h: l * (0.62 + 0.62 * val(s, 'mast')) + 0.03 }; };
piece({
  id: 'made-boat', name: 'Model boat', category: 'clutter', mount: 'surface', price: 24, locked: MADE('somebody here has built a few'),
  parts: ['Hull', 'Sails', 'Stand'], look: look('navy', 'cream', 'walnut'), ...sized(boat),
  sliders: [{ id: 'size', name: 'Size', def: 0.5, low: 'Pocket', high: 'Mantelpiece' }, { id: 'mast', name: 'Rig', def: 0.6, low: 'Sensible', high: 'Showing off' }],
}, (k) => {
  const { w, h } = boat(k.look.shape), l = w / 1.04, deck = l * 0.3 + 0.012, mast = h - deck;
  k.box([l * 0.62, 0.014, l * 0.4], [0, 0.007, 0], { ...wood, colour: 2, round: 0.004 });
  for (const s of [-1, 1]) k.box([0.012, l * 0.14, l * 0.2], [s * l * 0.17, 0.014 + l * 0.06, 0], { ...wood, colour: 2, round: 0.003 });
  hull(k, [0, deck, 0], l, l * 0.34, 0);
  k.box([l * 0.86, 0.004, l * 0.24], [-l * 0.03, deck + 0.001, 0], { ...wood, colour: 'sand', round: 0 }).box([l * 0.2, l * 0.06, l * 0.14], [-l * 0.24, deck + l * 0.03, 0], { ...wood, colour: 'sand', round: 0.004 });
  k.cylinder(l * 0.008, l * 0.013, mast, [l * 0.06, deck + mast / 2, 0], { ...wood, colour: 'oak', sides: 6 }).cylinder(l * 0.008, l * 0.008, l * 0.46, [-l * 0.16, deck + mast * 0.16, 0], { ...wood, colour: 'oak', rot: [0, 0, Math.PI / 2], sides: 6 });
  k.extrude([[0, 0], [-l * 0.42, 0], [0, mast * 0.78]], 0.003, [l * 0.045, deck + mast * 0.18, 0.003], { surface: 'fabric', colour: 1 }).extrude([[0, 0], [l * 0.38, -mast * 0.06], [0, mast * 0.64]], 0.003, [l * 0.085, deck + mast * 0.14, -0.002], { surface: 'fabric', colour: 1, shade: -0.06 });
  k.extrude([[0, 0], [-l * 0.11, l * 0.03], [0, l * 0.06]], 0.002, [l * 0.055, deck + mast - l * 0.065, 0], { surface: 'fabric', colour: 'red' });
});

const bottle = (s: Record<string, number>) => { const l = 0.26 + 0.14 * val(s, 'size'); return { w: l, d: l * 0.4, h: l * 0.4 + 0.035 }; };
piece({
  id: 'made-bottle', name: 'Boat in a bottle', category: 'clutter', mount: 'surface', price: 32, locked: MADE('somebody here can do the fiddly ones'),
  parts: ['Sea', 'Boat', 'Stand'], look: look('lagoon', 'red', 'oak'), ...sized(bottle),
  sliders: [{ id: 'size', name: 'Bottle', def: 0.4, low: 'Medicine', high: 'Magnum' }, { id: 'tide', name: 'Tide', def: 0.4, low: 'Out', high: 'In' }],
}, (k) => {
  const { w: l } = bottle(k.look.shape), r = l * 0.19, y = 0.035 + r, body = l * 0.66, x0 = -l / 2, tide = -0.35 + 0.3 * k.s('tide');
  for (const s of [-1, 1]) k.box([0.016, 0.04, r * 2], [x0 + body * (0.5 + s * 0.3), 0.02, 0], { ...wood, colour: 2, round: 0.004 });
  k.box([body * 0.75, 0.012, 0.03], [x0 + body * 0.5, 0.008, 0], { ...wood, colour: 2, round: 0.003 });
  const outline: [number, number][] = [[0, 0], [r * 0.9, 0.002], [r, 0.012], [r, body * 0.85], [r * 0.8, body], [r * 0.34, body + l * 0.07], [r * 0.32, l * 0.93]];
  k.lathe(outline, [x0, y, 0], { surface: 'glass', colour: 'mist', sides: 22, rot: [0, 0, -Math.PI / 2] });
  k.cylinder(r * 0.33, r * 0.28, l * 0.09, [l / 2 - l * 0.045, y, 0], { ...wood, colour: 'sand', rot: [0, 0, -Math.PI / 2], sides: 12 });
  k.sphere(1, [x0 + body * 0.46, y + r * (tide - 0.32), 0], { surface: 'plastic', colour: 0, squash: [body * 0.42, r * 0.34, r * 0.82] });
  const b = body * 0.46, by = y + r * (tide + 0.14); hull(k, [x0 + body * 0.46, by, 0], b, b * 0.32, 1);
  k.cylinder(0.0015, 0.002, r * 0.95, [x0 + body * 0.48, by + r * 0.36, 0], { ...wood, colour: 'oak', sides: 5, round: 0 }).extrude([[0, 0], [-b * 0.4, 0], [0, r * 0.7]], 0.0015, [x0 + body * 0.47, by + r * 0.08, 0.001], { ...card, colour: 'white' }).extrude([[0, 0], [b * 0.36, 0], [0, r * 0.58]], 0.0015, [x0 + body * 0.49, by + r * 0.08, 0], { ...card, colour: 'cream' });
});

const duck = (s: Record<string, number>) => { const l = 0.17 + 0.16 * val(s, 'size'); return { w: l, d: l * 0.5, h: l * (0.7 + 0.12 * val(s, 'neck')) }; };
piece({
  id: 'made-duck', name: 'Doubtful duck', category: 'clutter', mount: 'surface', price: 14, locked: MADE('somebody here can really whittle'),
  parts: ['Body', 'Head', 'Beak'], look: look('oak', 'bottle', 'marigold'), ...sized(duck),
  sliders: [{ id: 'size', name: 'Size', def: 0.4, low: 'Duckling', high: 'Goose, nearly' }, { id: 'neck', name: 'Neck', def: 0.4, low: 'Huddled', high: 'Curious' }],
}, (k) => {
  const { w: l, h } = duck(k.look.shape), r = l * 0.155, hy = h - r, hx = l * 0.24;
  k.sphere(1, [-l * 0.03, l * 0.22, 0], { ...wood, colour: 0, squash: [l * 0.43, l * 0.22, l * 0.24] }).box([l * 0.5, l * 0.05, l * 0.3], [-l * 0.02, l * 0.025, 0], { ...wood, colour: 0, shade: -0.2, round: 0.006 });
  k.extrude([[0, 0], [-l * 0.17, l * 0.12], [-l * 0.05, -l * 0.08]], l * 0.17, [-l * 0.33, l * 0.27, 0], { ...wood, colour: 0, round: 0.004 });
  for (const s of [-1, 1]) k.sphere(1, [-l * 0.08, l * 0.25, s * l * 0.2], { ...wood, colour: 0, shade: -0.14, squash: [l * 0.26, l * 0.12, l * 0.05], rot: [0, 0, -0.15] });
  k.tube([[l * 0.2, l * 0.27, 0], [hx - l * 0.02, (l * 0.3 + hy) / 2, 0], [hx, hy, 0]], l * 0.085, { ...wood, colour: 1, sides: 12 }).sphere(r, [hx, hy, 0], { ...wood, colour: 1, squash: [1.05, 1, 0.92] }).cylinder(l * 0.103, l * 0.107, l * 0.03, [hx - l * 0.022, l * 0.4, 0], { ...wood, colour: 'white', sides: 14 });
  k.sphere(1, [hx + r * 1.25, hy - r * 0.15, 0], { ...wood, colour: 2, squash: [r * 0.62, r * 0.24, r * 0.42] });
  // One eye is higher than the other. It gives it that look.
  for (const s of [-1, 1]) k.sphere(r * 0.15, [hx + r * 0.5, hy + r * (s > 0 ? 0.34 : 0.2), s * r * 0.76], { surface: 'plastic', colour: 'soot' });
});

const stool = (s: Record<string, number>) => { const w = 0.34 + 0.12 * val(s, 'seat'); return { w, d: w, h: 0.38 + 0.16 * val(s, 'height') }; };
piece({
  id: 'made-stool', name: 'Stool with a wedge', category: 'seating', mount: 'floor', price: 26, locked: MADE('somebody here can really use a plane'),
  parts: ['Seat', 'Legs', 'Wedge'], look: look('oak', 'white', 'orange'), ...sized(stool),
  sliders: [{ id: 'seat', name: 'Seat', def: 0.5 }, { id: 'height', name: 'Height', def: 0.5, low: 'Milking', high: 'Tall' }],
  uses: [{ id: 'sit', label: 'Sit, carefully', anim: 'sit', spot: { x: 0, z: 0, y: 0.46 }, face: 0, gives: { rest: 9 }, minutes: 20 }],
}, (k) => {
  const { w, h } = stool(k.look.shape), r = w / 2;
  k.lathe([[0, h - 0.05], [r * 0.92, h - 0.05], [r, h - 0.036], [r, h - 0.012], [r * 0.93, h], [r * 0.5, h - 0.008], [0, h - 0.01]], [0, 0, 0], { ...wood, colour: 0, sides: 28 });
  for (let i = 0; i < 3; i++) { const a = i * (Math.PI * 2 / 3) + Math.PI / 2, x = Math.cos(a), z = Math.sin(a), lift = i ? 0 : 0.02; k.tube([[x * r * 0.88, lift, z * r * 0.88], [x * r * 0.5, h - 0.045, z * r * 0.5]], 0.019, { ...wood, colour: 1, sides: 10 }); }
  for (let i = 0; i < 3; i++) { const a = i * (Math.PI * 2 / 3) + Math.PI / 2, b = a + Math.PI * 2 / 3, q = r * 0.74; k.tube([[Math.cos(a) * q, h * 0.36, Math.sin(a) * q], [Math.cos(b) * q, h * 0.36, Math.sin(b) * q]], 0.009, { ...wood, colour: 1, sides: 8 }); }
  // One leg came out shorter. This is the fix, and it has been painted so it looks meant.
  k.box([0.06, 0.02, 0.05], [0, 0.01, r * 0.9], { ...wood, colour: 2, round: 0.003 });
});

const flags = (s: Record<string, number>) => ({ w: 0.8 + 1.2 * val(s, 'length'), d: 0.03, h: 0.3 + 0.16 * val(s, 'sag') });
piece({
  id: 'made-bunting', name: 'Knitted bunting', category: 'walls', mount: 'wall', price: 22, printable: true, locked: MADE('somebody here cannot stop knitting'),
  parts: ['Wool', 'Other wool', 'String'], look: look('coral', 'marigold', 'cream'), ...sized(flags),
  sliders: [{ id: 'length', name: 'Length', def: 0.4, low: 'A yard', high: 'Got carried away' }, { id: 'sag', name: 'Sag', def: 0.5 }],
}, (k) => {
  const { w, h } = flags(k.look.shape), n = Math.max(4, Math.round(w / 0.2)), drop = h - 0.21, y = (t: number) => h - 0.012 - drop * 4 * t * (1 - t);
  k.tube(Array.from({ length: 13 }, (_, i): [number, number, number] => [(i / 12 - 0.5) * (w - 0.02), y(i / 12), 0.012]), 0.005, { surface: 'fabric', colour: 2 });
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, tilt = -Math.atan((drop * 4 * (1 - 2 * t)) / w), f = (w / n) * 0.42, l = 0.15 + ((i * 7) % 3) * 0.018, c = i % 2 ? 1 : 0;
    k.extrude([[-f, 0], [f, 0], [f * 0.12, -l], [-f * 0.12, -l]], 0.011, [(t - 0.5) * (w - 0.02), y(t), 0.013], { surface: 'fabric', colour: c, print: c === 0, rot: [0, 0, tilt], round: 0.004 }).sphere(0.013, [(t - 0.5) * (w - 0.02) + Math.sin(tilt) * l, y(t) - l, 0.014], { surface: 'fabric', colour: 2, squash: [1, 1, 0.8] });
  }
  for (const s of [-1, 1]) k.sphere(0.017, [s * (w / 2 - 0.015), h - 0.017, 0.014], { surface: 'fabric', colour: 2, squash: [1, 1, 0.75] });
});

const fish = (s: Record<string, number>) => { const w = 0.45 + 0.75 * val(s, 'story'); return { w, d: 0.085, h: 0.26 + 0.1 * val(s, 'story') }; };
piece({
  id: 'made-fish', name: 'The one that got away', category: 'walls', mount: 'wall', price: 28, locked: MADE('somebody here has stopped exaggerating'),
  parts: ['Fish', 'Fins', 'Board'], look: look('mist', 'salmon', 'walnut'), ...sized(fish),
  sliders: [{ id: 'story', name: 'How big', def: 0.35, low: 'It was this big', high: 'Bigger every time' }, { id: 'grin', name: 'Bend', def: 0.4, low: 'Asleep', high: 'Leaping' }],
}, (k) => {
  const { w, h } = fish(k.look.shape), l = w * 0.8, r = h * 0.25, arch = k.s('grin') * h * 0.13, cy = h * 0.5 - arch * 0.4, z = 0.04;
  k.extrude(Array.from({ length: 24 }, (_, i): [number, number] => { const a = (i / 24) * Math.PI * 2, e = 0.55; return [Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** e * w / 2, h / 2 + Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** e * h / 2]; }), 0.018, [0, 0, 0.01], { ...wood, colour: 2, round: 0.005 });
  const mid = (t: number): [number, number] => [(-0.5 + t) * l, cy + arch * 4 * t * (1 - t)], fat = (t: number) => r * (0.16 + 0.84 * Math.sin(Math.PI * (0.02 + 0.93 * t) ** 0.82) ** 0.8) * (t > 0.96 ? 0.5 : 1);
  // One smooth side of a fish, bent along the arch, with a paler belly let into it.
  const side = (scale: number, drop: number): [number, number][] => [...Array.from({ length: 15 }, (_, i): [number, number] => { const t = i / 14, [x, y] = mid(0.04 + t * 0.93); return [x, y + drop - fat(t) * scale]; }), ...Array.from({ length: 15 }, (_, i): [number, number] => { const t = 1 - i / 14, [x, y] = mid(0.04 + t * 0.93); return [x, y + (drop ? drop : fat(t) * scale)]; })];
  k.extrude(side(1, 0), 0.036, [0, 0, z], { surface: 'ceramic', colour: 0, round: 0.012 }).extrude(side(0.72, -r * 0.18), 0.004, [0, 0, z + 0.019], { surface: 'ceramic', colour: 0, shade: 0.3, round: 0 });
  for (let i = 0; i < 4; i++) { const [x, y] = mid(0.3 + i * 0.11); k.sphere(r * 0.13, [x, y + r * 0.34, z + 0.018], { surface: 'ceramic', colour: 0, shade: -0.2, squash: [1.2, 0.8, 0.25] }); }
  const [tx, ty] = mid(0.07), [fx, fy] = mid(0.45), [hx, hy] = mid(0.86);
  k.extrude([[0.02, 0], [-l * 0.11, r * 1.0], [-l * 0.075, 0], [-l * 0.12, -r * 0.95]], 0.014, [tx, ty, z - 0.004], { surface: 'ceramic', colour: 1, round: 0.004 }).extrude([[-l * 0.14, 0], [l * 0.12, 0], [-l * 0.1, r * 0.72]], 0.01, [fx, fy + r * 0.82, z - 0.006], { surface: 'ceramic', colour: 1, round: 0.003 }).extrude([[0, 0], [-l * 0.1, -r * 0.5], [-l * 0.02, -r * 0.62]], 0.008, [fx + l * 0.12, fy - r * 0.2, z + 0.03], { surface: 'ceramic', colour: 1, round: 0.003 });
  k.sphere(r * 0.2, [hx, hy + r * 0.22, z + 0.022], { surface: 'plastic', colour: 'white', squash: [1, 1, 0.6] }).sphere(r * 0.1, [hx + r * 0.03, hy + r * 0.22, z + 0.034], { surface: 'plastic', colour: 'soot', squash: [1, 1, 0.6] });
  k.box([w * 0.22, 0.028, 0.006], [0, h * 0.13, 0.021], { surface: 'metal', colour: 'amber', round: 0.002 });
});

const chart = (s: Record<string, number>) => { const w = 0.46 + 0.5 * val(s, 'size'); return { w, d: 0.04, h: w * 0.86 + 0.05 }; };
piece({
  id: 'made-chart', name: 'Homemade star chart', category: 'walls', mount: 'wall', price: 26, locked: MADE('somebody here knows their way about up there'),
  parts: ['Sky', 'Stars', 'Rods'], look: look('navy', 'lemon', 'oak'), ...sized(chart),
  sliders: [{ id: 'size', name: 'Size', def: 0.4 }, { id: 'stars', name: 'Stars', def: 0.5, low: 'Cloudy', high: 'Every one' }],
}, (k) => {
  const { w, h } = chart(k.look.shape), cw = w - 0.05, ch = h - 0.05, n = 12 + Math.round(k.s('stars') * 24), cy = h / 2, R = Math.min(cw, ch) * 0.44, ink = { ...card, colour: 1 } as const;
  for (const s of [-1, 1]) k.cylinder(0.012, 0.012, w - 0.02, [0, cy + s * (h / 2 - 0.013), 0.018], { ...wood, colour: 2, rot: [0, 0, Math.PI / 2], sides: 10 }).sphere(0.0165, [s * (w / 2 - 0.0165), h - 0.0165, 0.018], { ...wood, colour: 2 }).sphere(0.0165, [s * (w / 2 - 0.0165), 0.0165, 0.018], { ...wood, colour: 2 });
  k.box([cw, ch, 0.004], [0, cy, 0.012], { surface: 'paper', colour: 0, round: 0 });
  const at = (a: number, r: number): [number, number] => [Math.cos(a) * r * R, cy + Math.sin(a) * r * R], line = (a: [number, number], b: [number, number], t = 0.0022) => k.box([Math.hypot(b[0] - a[0], b[1] - a[1]), t, 0.001], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0.0146], { ...ink, shade: -0.18, rot: [0, 0, Math.atan2(b[1] - a[1], b[0] - a[0])] });
  for (const r of [1, 0.62]) for (let i = 0; i < 20; i++) line(at(i * 0.31416, r), at((i + 1) * 0.31416, r));
  for (let i = 0; i < n; i++) { const [x, y] = at(i * 2.39996, Math.sqrt((i + 0.5) / n) * 0.95), s = 0.0035 + (i * 7 % 5) * 0.0011; k.sphere(s, [x, y, 0.0148], { ...ink, squash: [1, 1, 0.3] }); }
  // The Plough, the Chair, and one they are calling the Kettle.
  for (const g of [[[2.6, 0.75], [2.3, 0.62], [2.05, 0.5], [1.8, 0.36], [1.2, 0.42], [1.35, 0.66], [1.82, 0.62]], [[-0.2, 0.8], [-0.05, 0.62], [0.14, 0.74], [0.3, 0.58], [0.46, 0.74]], [[-2.3, 0.4], [-2.0, 0.42], [-1.75, 0.62], [-2.05, 0.8], [-2.35, 0.7], [-2.3, 0.4]]] as [number, number][][]) { g.slice(1).forEach((p, i) => line(at(...g[i]), at(...p), 0.003)); for (const p of g) { const [x, y] = at(...p); k.sphere(0.0085, [x, y, 0.015], { ...ink, squash: [1, 1, 0.3] }); } }
});

const float = (s: Record<string, number>) => { const w = 0.16 + 0.14 * val(s, 'size'); return { w, d: w, h: w * 1.12 }; };
piece({
  id: 'made-float', name: 'Glass float', category: 'clutter', mount: 'surface', price: 18, locked: 'Found, not made. The shop starts keeping a few once somebody here is a real swimmer.',
  parts: ['Glass', 'Rope', 'Ring'], look: look('#5fb7a6', 'sand', 'walnut'), ...sized(float),
  sliders: [{ id: 'size', name: 'Size', def: 0.45 }, { id: 'rope', name: 'Rope', def: 0.5, low: 'Barely tied', high: 'Very tied' }],
}, (k) => {
  const { w } = float(k.look.shape), r = w * 0.47, y = r + 0.018, n = 2 + Math.round(k.s('rope') * 3), t = r * 1.02;
  k.lathe([[r * 0.42, 0], [r * 0.6, 0], [r * 0.6, 0.022], [r * 0.42, 0.022]], [0, 0, 0], { ...wood, colour: 2, sides: 18 });
  k.sphere(r, [0, y, 0], { surface: 'chrome', colour: 0, shade: 0.05 }).sphere(r * 0.2, [-r * 0.36, y + r * 0.5, r * 0.66], { surface: 'glow', colour: 'white', squash: [1, 0.7, 0.25] });
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI, b = 0.35 * (i % 2 ? 1 : -1); k.tube(Array.from({ length: 13 }, (_, j): [number, number, number] => { const q = (j / 12) * Math.PI * 2; return [Math.cos(q) * Math.cos(a + b * Math.sin(q)) * t, y + Math.sin(q) * t, Math.cos(q) * Math.sin(a + b * Math.sin(q)) * t]; }), 0.0042, { surface: 'fabric', colour: 1, sides: 4 }); }
  k.tube(Array.from({ length: 13 }, (_, j): [number, number, number] => { const q = (j / 12) * Math.PI * 2; return [Math.cos(q) * r * 0.16, w * 1.12 - r * 0.2 + Math.sin(q) * r * 0.16, 0]; }), 0.006, { surface: 'fabric', colour: 1, sides: 6 });
});

const box = (s: Record<string, number>) => { const w = 0.24 + 0.2 * val(s, 'puff'); return { w, d: 0.2, h: 0.21 }; };
piece({
  id: 'made-squeezebox', name: 'Rebuilt squeezebox', category: 'fun', mount: 'surface', price: 40, locked: MADE('somebody here has finished the tune'),
  parts: ['Bellows', 'Ends', 'Buttons'], look: look('red', 'walnut', 'sun'), ...sized(box),
  sliders: [{ id: 'puff', name: 'Puff', def: 0.4, low: 'Breathed out', high: 'Breathed in' }, { id: 'buttons', name: 'Buttons', def: 0.5, low: 'Two notes', high: 'All of them' }], tags: ['music'],
}, (k) => {
  const { w } = box(k.look.shape), n = 7, in_ = w - 0.07, end = { ...wood, colour: 1 as const, rot: [0, 0, Math.PI / 2] as [number, number, number], sides: 6 }, count = 2 + Math.round(k.s('buttons') * 7);
  for (let i = 0; i < n; i++) k.cylinder(i % 2 ? 0.078 : 0.092, i % 2 ? 0.078 : 0.092, in_ / n, [(-0.5 + (i + 0.5) / n) * in_, 0.1, 0], { surface: 'fabric', colour: 0, shade: i % 2 ? -0.25 : 0, rot: [0, 0, Math.PI / 2], sides: 6, round: 0.003 });
  for (const s of [-1, 1]) {
    k.cylinder(0.103, 0.103, 0.03, [s * (w / 2 - 0.021), 0.1, 0], end).tube([[s * (w / 2 - 0.004), 0.06, 0.05], [s * (w / 2 + 0.004), 0.1, 0.066], [s * (w / 2 - 0.004), 0.14, 0.05]], 0.006, { surface: 'fabric', colour: 'bark' });
    for (let i = 0; i < count; i++) k.cylinder(0.007, 0.007, 0.008, [s * (w / 2 - 0.004), 0.135 - Math.floor(i / 3) * 0.026, -0.03 + (i % 3) * 0.024], { surface: 'ceramic', colour: 2, rot: [0, 0, Math.PI / 2], sides: 8 });
  }
});

const bell = (s: Record<string, number>) => { const w = 0.24 + 0.12 * val(s, 'size'); return { w, d: w * 0.6, h: w * 1.25 }; };
piece({
  id: 'made-bell', name: 'Bon voyage bell', category: 'clutter', mount: 'surface', price: 20, locked: 'Left behind by somebody who set sail. You can’t buy one, and wouldn’t want to need to.',
  parts: ['Bell', 'Stand', 'Rope'], look: look('sun', 'walnut', 'white'), ...sized(bell),
  sliders: [{ id: 'size', name: 'Size', def: 0.5 }, { id: 'rope', name: 'Rope', def: 0.5, low: 'Tucked up', high: 'Within reach' }],
  uses: [{ id: 'ring', label: 'Ring it, once', anim: 'wave', spot: { x: 0, z: 0.55 }, face: Math.PI, gives: { company: 6, purpose: 4 }, minutes: 4 }],
}, (k) => {
  const { w, d, h } = bell(k.look.shape), r = w * 0.3, top = h - 0.022, l = 0.3 + 0.55 * k.s('rope');
  k.box([w, 0.024, d], [0, 0.012, 0], { ...wood, colour: 1, round: 0.006 });
  for (const s of [-1, 1]) k.box([0.022, top, 0.034], [s * (w / 2 - 0.03), top / 2, 0], { ...wood, colour: 1, round: 0.004 });
  k.box([w - 0.02, 0.028, 0.04], [0, top + 0.006, 0], { ...wood, colour: 1, round: 0.006 });
  k.lathe([[r, 0], [r * 0.96, r * 0.12], [r * 0.7, r * 0.5], [r * 0.6, r * 1.1], [r * 0.46, r * 1.42], [0, r * 1.52]], [0, top - r * 1.62, 0], { surface: 'metal', colour: 0, sides: 26 }).cylinder(r * 0.06, r * 0.06, r * 0.2, [0, top - r * 0.08, 0], { surface: 'metal', colour: 0 }).sphere(r * 0.16, [0, top - r * 1.64, 0], { surface: 'metal', colour: 0, shade: -0.2 });
  k.tube([[0, top - r * 1.7, 0], [0.004, top - r * 1.7 - h * 0.18 * l, 0.004], [0, top - r * 1.7 - h * 0.42 * l, 0]], 0.006, { surface: 'fabric', colour: 2, sides: 6 }).sphere(0.012, [0, top - r * 1.7 - h * 0.42 * l, 0], { surface: 'fabric', colour: 2 });
});

const parrot = (s: Record<string, number>) => { const h = 0.26 + 0.2 * val(s, 'size'); return { w: h * 0.52, d: h * 0.62, h }; };
piece({
  id: 'made-parrot', name: 'Card-sharp parrot', category: 'clutter', mount: 'surface', price: 26, locked: 'Carved a long way off, and brought home by somebody who sailed there and back.',
  parts: ['Feathers', 'Wings', 'Perch'], look: look('red', 'blue', 'walnut'), ...sized(parrot),
  sliders: [{ id: 'size', name: 'Size', def: 0.5, low: 'Pocket', high: 'Shoulder' }, { id: 'tilt', name: 'Look', def: 0.45, low: 'Innocent', high: 'Raising you' }],
  uses: [{ id: 'cards', label: 'Lose to it at cards', anim: 'laugh', spot: { x: 0, z: 0.55 }, face: Math.PI, gives: { company: 8, purpose: 3 }, minutes: 8 }],
}, (k) => {
  const { w, h } = parrot(k.look.shape), y = h * 0.3, r = h * 0.15, tilt = 0.5 * k.s('tilt'), hx = Math.sin(tilt) * h * 0.06, hy = h - r * 1.05;
  k.cylinder(w * 0.4, w * 0.46, h * 0.05, [0, h * 0.025, 0], { ...wood, colour: 2, sides: 22, round: 0.004 }).cylinder(h * 0.02, h * 0.025, y - h * 0.05, [0, (y + h * 0.05) / 2, 0], { ...wood, colour: 2, sides: 8 });
  k.cylinder(h * 0.022, h * 0.022, w * 0.94, [0, y, 0], { ...wood, colour: 2, sides: 10, rot: [0, 0, Math.PI / 2] });
  // Leaning back a little, with the tail hanging behind the perch.
  k.sphere(1, [0, y + h * 0.22, -h * 0.01], { ...wood, colour: 0, squash: [h * 0.145, h * 0.24, h * 0.155], rot: [-0.16, 0, 0] });
  k.box([h * 0.1, h * 0.3, h * 0.03], [0, y - h * 0.08, -h * 0.13], { ...wood, colour: 1, shade: -0.08, round: 0.004, rot: [0.3, 0, 0] }).box([h * 0.05, h * 0.27, h * 0.03], [0, y - h * 0.05, -h * 0.112], { ...wood, colour: 0, shade: -0.12, round: 0.004, rot: [0.3, 0, 0] });
  for (const s of [-1, 1]) {
    k.sphere(1, [s * h * 0.125, y + h * 0.2, -h * 0.03], { ...wood, colour: 1, squash: [h * 0.04, h * 0.19, h * 0.11], rot: [0.12, 0, s * 0.08] }).cylinder(h * 0.05, h * 0.066, h * 0.012, [s * h * 0.164, y + h * 0.25, -h * 0.015], { ...wood, colour: 'sun', rot: [0.12, 0, s * -Math.PI / 2 + s * 0.1], sides: 14, round: 0 });
    k.box([h * 0.055, h * 0.036, h * 0.07], [s * h * 0.055, y + h * 0.015, h * 0.045], { ...wood, colour: 'slate', round: 0.004 });
  }
  k.sphere(r, [hx, hy, h * 0.015], { ...wood, colour: 0, squash: [0.95, 1, 1.02], rot: [0, 0, -tilt] });
  // Flat eyes on the sides of the head, looking at your cards.
  for (const s of [-1, 1]) k.cylinder(r * 0.36, r * 0.42, r * 0.14, [hx + s * r * 0.86, hy + r * 0.14, h * 0.015 + r * 0.42], { ...wood, colour: 'white', rot: [0, s * -0.42, s * -Math.PI / 2], sides: 14, round: 0 }).cylinder(r * 0.16, r * 0.16, r * 0.06, [hx + s * r * 0.95, hy + r * 0.16, h * 0.015 + r * 0.47], { surface: 'plastic', colour: 'soot', rot: [0, s * -0.42, s * -Math.PI / 2], sides: 10, round: 0 });
  k.sphere(0.05, [hx, hy - r * 0.08, h * 0.015 + r * 1.05], { surface: 'plastic', colour: 'soot', squash: [r * 6, r * 10, r * 9] }).sphere(0.05, [hx, hy - r * 0.48, h * 0.015 + r * 1.2], { surface: 'plastic', colour: 'soot', squash: [r * 3.2, r * 6.8, r * 4] });
});

/** `growth`: leaves and a feeling, then blossom, a green bead, a green lemon, and a lemon. */
const lemon = (s: Record<string, number>) => { const w = 0.6 + 0.16 * val(s, 'crown'); return { w, d: w, h: 1.36 }; };
piece({
  id: 'theo-lemon-tree', name: 'Theo’s lemon tree', category: 'plants', mount: 'floor', price: 120, locked: 'There is only the one, and it took years. Ask Theo about it.',
  parts: ['Leaves', 'Lemon', 'Pot'], look: look('#3f8a45', '#f3cf3a', 'brick'), ...sized(lemon),
  sliders: [{ id: 'growth', name: 'Growth', def: 0, low: 'A feeling', high: 'A lemon' }, { id: 'crown', name: 'Crown', def: 0.5, low: 'Neat', high: 'Leafy' }],
  uses: [{ id: 'water', label: 'Tell it something', anim: 'garden', spot: { x: 0, z: 0.68 }, face: Math.PI, gives: { purpose: 14, rest: 3 }, minutes: 15 }], tags: ['plant', 'outdoor'],
}, (k) => {
  const { w, h } = lemon(k.look.shape), g = k.s('growth'), r = w / 2, cy = h - r * 1.02, soil = pot(k, 0.19, 0.3, [0, 0, 0], 2);
  k.tube([[0, soil - 0.02, 0], [0.025, soil + (cy - soil) * 0.5, 0.01], [0, cy, 0]], 0.02, { ...wood, colour: 'walnut', sides: 8 }).box([0.012, cy - soil + 0.1, 0.012], [-0.035, (cy + soil) / 2, -0.03], { ...wood, colour: 'sand' });
  for (const y of [0.35, 0.8]) k.cylinder(0.034, 0.034, 0.012, [-0.012, soil + (cy - soil) * y, -0.01], { surface: 'fabric', colour: 'orange', sides: 8 });
  // A label, in case it forgets.
  k.box([0.012, 0.13, 0.006], [0.1, soil + 0.05, 0.08], { ...wood, colour: 'white' }).box([0.09, 0.05, 0.006], [0.1, soil + 0.12, 0.082], { ...wood, colour: 'white' }).sphere(0.012, [0.1, soil + 0.12, 0.086], { surface: 'paint', colour: 'sun', squash: [1.4, 1, 0.3] });
  bush(k, { at: [0, cy, 0], size: [r * 0.86, r * 0.86, r * 0.86], leaves: 56, r: r * 0.27, seed: 23, colour: 0, full: true, sides: 6, flowers: g > 0.15 && g < 0.62 ? 26 : 0, flower: 'white' });
  if (g < 0.4) return;
  // On the side that faces the room, low enough to be looked at.
  const ripe = Math.min(1, (g - 0.4) / 0.35), size = 0.014 + 0.046 * ripe, x = r * 0.36, z = r * 0.86, y = cy - r * 0.42;
  k.tube([[x * 0.8, y + 0.09, z * 0.8], [x, y + 0.075, z], [x, y + size, z]], 0.004, { ...wood, colour: 0, sides: 5 });
  k.sphere(size, [x, y, z], { surface: 'ceramic', colour: g > 0.85 ? 1 : '#7fae3e', squash: [0.92, 1.22, 0.92] }).sphere(size * 0.3, [x, y - size * 1.18, z], { surface: 'ceramic', colour: g > 0.85 ? 1 : '#7fae3e' });
});

const cloche = (s: Record<string, number>) => { const w = 0.16 + 0.06 * val(s, 'glass'); return { w, d: w, h: w * 1.35 }; };
piece({
  id: 'first-lemon', name: 'The harbour’s first lemon', category: 'clutter', mount: 'surface', price: 60, locked: 'There is only the one, and it is spoken for.',
  parts: ['Lemon', 'Base', 'Ribbon'], look: look('#f3cf3a', 'walnut', 'white'), ...sized(cloche),
  sliders: [{ id: 'glass', name: 'Glass', def: 0.5 }, { id: 'slice', name: 'Slices given away', def: 0.2, low: 'None', high: 'Quite a few' }],
}, (k) => {
  const { w, h } = cloche(k.look.shape), r = w / 2, base = 0.022, l = r * 0.42, y = base + l * 0.95, gone = Math.round(k.s('slice') * 3);
  k.lathe([[0, 0], [r, 0], [r, base * 0.6], [r * 0.92, base], [0, base]], [0, 0, 0], { ...wood, colour: 1, sides: 24 });
  k.sphere(l, [0, y, 0], { surface: 'ceramic', colour: 0, squash: [0.96, 0.96, gone ? 0.86 : 1.24] }).sphere(l * 0.28, [0, y, -l * (gone ? 0.86 : 1.24)], { surface: 'ceramic', colour: 0 });
  for (let i = 0; i < gone; i++) k.cylinder(l * 0.78, l * 0.78, 0.008, [(i - 1) * l * 0.75 + 0.004, base + 0.006 + i * 0.006, l * 1.35], { surface: 'ceramic', colour: 0, sides: 18, round: 0.002 }).cylinder(l * 0.66, l * 0.66, 0.002, [(i - 1) * l * 0.75 + 0.004, base + 0.0112 + i * 0.006, l * 1.35], { surface: 'ceramic', colour: 'cream', sides: 18, round: 0 });
  k.lathe([[r * 0.88, base], [r * 0.88, h * 0.55], [r * 0.7, h * 0.78], [r * 0.3, h * 0.9], [0, h * 0.92]], [0, 0, 0], { surface: 'glass', colour: 'chalk', sides: 24 }).sphere(h * 0.045, [0, h * 0.95, 0], { ...wood, colour: 1 });
  k.tube(Array.from({ length: 17 }, (_, i): [number, number, number] => { const a = (i / 16) * Math.PI * 2; return [Math.cos(a) * r * 0.9, base + 0.008, Math.sin(a) * r * 0.9]; }), 0.005, { surface: 'fabric', colour: 2, sides: 6 }).cushion([0.03, 0.016, 0.01], [-0.014, base + 0.012, r * 0.93], 0.5, { surface: 'fabric', colour: 2, rot: [0, 0, 0.3] }).cushion([0.03, 0.016, 0.01], [0.014, base + 0.012, r * 0.93], 0.5, { surface: 'fabric', colour: 2, rot: [0, 0, -0.3] });
});
