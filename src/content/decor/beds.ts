import { knob } from '@/art/parts';
import { piece, sized, val } from '@/art/piece';
import { look } from '@/data/palette';

const bed = (s: Record<string, number>) => ({ w: 1.4 + 0.4 * val(s, 'width'), d: 2.08, h: 0.75 + 0.6 * val(s, 'head') });
piece({
  id: 'bed-double', name: 'Double bed', category: 'beds', mount: 'floor', price: 190,
  parts: ['Blanket', 'Throw', 'Frame'], look: look('mist', 'marigold', 'oak'), printable: true, printSlot: 1, ...sized(bed),
  sliders: [{ id: 'width', name: 'Width', def: 0.5 }, { id: 'head', name: 'Headboard', def: 0.5 }, { id: 'throw', name: 'Throw', def: 0.5, low: 'Folded', high: 'Spread out' }],
  uses: [-0.38, 0.38].map((x, i) => ({ id: `side${i}`, label: i ? 'Sleep on the right' : 'Sleep on the left', anim: 'sleep', spot: { x, z: -0.05, y: 0.52 }, face: 0, gives: { rest: 12 }, minutes: 480, fromChair: false })), tags: ['bed', 'soft'],
}, (k) => {
  const { w, d, h } = bed(k.look.shape), t = 0.28 + 0.5 * k.s('throw'), wood = { surface: 'wood', colour: 2 } as const, back = -d / 2, front = d / 2;
  k.box([w, h - 0.04, 0.055], [0, 0.04 + (h - 0.04) / 2, back + 0.0275], { ...wood, round: 0.02 });
  k.box([w - 0.02, 0.17, d - 0.06], [0, 0.205, 0.025], { ...wood, round: 0.014 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.box([0.06, 0.13, 0.06], [x * (w / 2 - 0.06), 0.065, z * (d / 2 - 0.07)], { ...wood, shade: -0.1 });
  const mw = w - 0.07, md = d - 0.12;
  k.cushion([mw, 0.22, md], [0, 0.37, 0.025], 0.12, { surface: 'fabric', colour: 'white', round: 0.05 });
  // Bedclothes are shallow shells over the mattress with rolled edges, tucked in at the foot.
  const start = back + 0.66, len = front - 0.03 - start, cover = (from: number, to: number, y: number, over: number, colour: 0 | 1, shade = 0) =>
    k.cushion([mw + over * 2, 0.19, to - from], [0, y, (from + to) / 2], 0.1, { surface: 'fabric', colour, print: colour === 0, round: 0.045, shade });
  cover(start, start + len, 0.408, 0.014, 0);
  k.cushion([mw + 0.034, 0.075, 0.2], [0, 0.473, start + 0.06], 0.25, { surface: 'fabric', colour: 'white', round: 0.034 });
  cover(front - 0.06 - t, front - 0.06, 0.42, 0.026, 1);
  for (const s of [-1, 1]) k.cushion([w * 0.37, 0.14, 0.4], [s * w * 0.225, 0.545, back + 0.29], 0.85, { surface: 'fabric', colour: 'white', round: 0.06, rot: [0.24, s * 0.05, 0] });
});

piece({
  id: 'cot', name: 'Little cot', category: 'beds', mount: 'floor', price: 65,
  parts: ['Frame', 'Blanket', 'Knobs'], look: look('white', 'sky', 'oak'), printable: true, printOn: 1, printSlot: 0, ...sized((s) => ({ w: 0.7, d: 1.3, h: 0.7 + 0.24 * val(s, 'height') })),
  sliders: [{ id: 'height', name: 'Side height', def: 0.4 }, { id: 'bars', name: 'Bars', def: 0.5, low: 'Few', high: 'Many' }],
  uses: [{ id: 'nap', label: 'Tuck in', anim: 'sleep', spot: { x: 0, z: -0.02, y: 0.42 }, face: 0, gives: { rest: 13 }, minutes: 420, fromChair: false }], tags: ['bed', 'child'],
}, (k) => {
  const h = 0.7 + 0.24 * k.s('height'), n = 5 + Math.round(k.s('bars') * 6), frame = { surface: 'paint', colour: 0 } as const, X = 0.32, Z = 0.62;
  for (const x of [-X, X]) {
    for (const z of [-Z, Z]) { k.cylinder(0.024, 0.02, h - 0.03, [x, (h - 0.03) / 2, z], frame); k.sphere(0.03, [x, h - 0.03, z], { surface: 'wood', colour: 2 }); }
    k.box([0.028, 0.032, Z * 2], [x, h - 0.09, 0], frame).box([0.028, 0.05, Z * 2], [x, 0.3, 0], frame);
    for (let i = 1; i < n; i++) k.cylinder(0.0085, 0.0085, h - 0.4, [x, 0.3 + (h - 0.4) / 2, -Z + (i / n) * Z * 2], frame);
  }
  for (const z of [-Z, Z]) k.box([X * 2, h - 0.32, 0.024], [0, 0.27 + (h - 0.32) / 2, z], { ...frame, round: 0.01 });
  k.cushion([0.59, 0.13, 1.2], [0, 0.35, 0], 0.2, { surface: 'fabric', colour: 'white', round: 0.045 });
  k.cushion([0.605, 0.12, 0.74], [0, 0.372, 0.2], 0.25, { surface: 'fabric', colour: 1, print: true, round: 0.045 });
  k.cushion([0.4, 0.09, 0.24], [0, 0.44, -0.44], 0.8, { surface: 'fabric', colour: 'cream' });
  // A small bear keeps watch.
  k.sphere(0.05, [0.16, 0.45, -0.25], { surface: 'fabric', colour: 'amber' }).sphere(0.042, [0.16, 0.525, -0.25], { surface: 'fabric', colour: 'amber' });
  for (const s of [-1, 1]) k.sphere(0.016, [0.16 + s * 0.032, 0.56, -0.25], { surface: 'fabric', colour: 'amber', shade: -0.15 });
});

const robe = (s: Record<string, number>) => ({ w: 0.9 + 0.5 * val(s, 'width'), d: 0.58, h: 1.7 + 0.45 * val(s, 'height') });
piece({
  id: 'wardrobe', name: 'Wardrobe', category: 'storage', mount: 'floor', price: 120,
  parts: ['Case', 'Doors', 'Knobs'], look: look('oak', 'cream', 'sun'), ...sized(robe),
  sliders: [{ id: 'width', name: 'Width', def: 0.45 }, { id: 'height', name: 'Height', def: 0.5 }, { id: 'drawer', name: 'Bottom drawer', def: 0.5, low: 'None', high: 'Deep' }],
  uses: [{ id: 'change', label: 'Try something on', anim: 'pose', spot: { x: 0, z: 0.72 }, face: Math.PI, gives: { purpose: 9 }, minutes: 20 }], tags: ['clothes'],
}, (k) => {
  const { w, d, h } = robe(k.look.shape), q = k.s('drawer') * 0.34, wood = { surface: 'wood', colour: 0 } as const, dr = q > 0.06 ? q : 0;
  k.box([w - 0.06, 0.07, d - 0.08], [0, 0.035, -0.01], { ...wood, shade: -0.35 });
  k.box([w - 0.03, h - 0.1, d - 0.05], [0, 0.06 + (h - 0.1) / 2, -0.015], wood);
  k.box([w, 0.045, d], [0, h - 0.0225, 0], { ...wood, round: 0.014 });
  const base = 0.09 + dr, dh = h - 0.07 - base, dw = (w - 0.07) / 2, z = d / 2 - 0.032;
  for (const s of [-1, 1]) {
    const x = s * (dw / 2 + 0.002);
    k.box([dw - 0.008, dh, 0.022], [x, base + dh / 2, z], { surface: 'paint', colour: 1, round: 0.006 });
    k.box([dw - 0.13, dh - 0.16, 0.01], [x, base + dh / 2, z + 0.012], { surface: 'paint', colour: 1, shade: -0.07, round: 0.004 });
    knob(k, s * 0.045, base + dh * 0.5, z + 0.011, 2);
  }
  if (dr) { k.box([w - 0.075, dr - 0.012, 0.022], [0, 0.084 + dr / 2, z], { surface: 'paint', colour: 1, round: 0.006 }); for (const s of [-1, 1]) knob(k, s * w * 0.24, 0.084 + dr / 2, z + 0.011, 2); }
});
