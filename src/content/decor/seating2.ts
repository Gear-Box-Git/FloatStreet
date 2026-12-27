import { place } from '@/art/parts';
import { piece, sized, val } from '@/art/piece';
import { look } from '@/data/palette';
import { basket, bun, buttoned, cord, gore, poly, seat, sideOn, shrink, slab, squircle, type Pt, type Vec } from './softwork';

type Shape = Record<string, number>;

/** Rolled arms, a humped back and deep buttons: the grandmother of the sofa next door. */
const two = (s: Shape) => ({ w: 1.4 + 0.4 * val(s, 'width'), d: 0.92, h: 0.84 + 0.2 * val(s, 'back') });
piece({
  id: 'sofa-two', name: 'Buttoned two-seater', category: 'seating', mount: 'floor', price: 120,
  parts: ['Fabric', 'Buttons and piping', 'Feet'], look: look('plum', 'blush', 'walnut'), printable: true, printSlot: 1, ...sized(two),
  sliders: [{ id: 'width', name: 'Width', def: 0.5, low: 'Cosy', high: 'Roomy' }, { id: 'back', name: 'Back height', def: 0.5 }, { id: 'buttons', name: 'Buttons', def: 0.5, low: 'A few', high: 'Lots' }],
  uses: [-0.27, 0.27].map((x, i) => seat(`seat${i}`, x, 0.12, 0.5)), tags: ['sofa', 'soft'],
}, (k) => {
  const { w, d, h } = two(k.look.shape), f = { surface: 'fabric', colour: 0, print: true } as const, trim = { surface: 'fabric', colour: 1 } as const, R = 0.105, iw = w - R * 4 + 0.06, front = d / 2;
  k.box([w - 0.14, 0.2, d - 0.12], [0, 0.23, 0], { ...f, round: 0.04 });
  // The back is drawn upright round its foot, then leaned.
  const lean = place([0, 0.3, -0.27], [-0.13, 0, 0]), bw = w - 0.1, side = h - 0.44, hump = 0.075;
  const rise = (x: number) => side - hump + hump * (0.5 + 0.5 * Math.cos(Math.min(1, Math.abs(x) / (bw * 0.42)) * Math.PI));
  const line = Array.from({ length: 11 }, (_, i): Pt => { const x = (i / 10 - 0.5) * (bw - 0.12); return [x, rise(x)]; });
  k.geometry(slab([[bw / 2 - 0.02, -0.1], ...line.slice().reverse(), [-bw / 2 + 0.02, -0.1]], 0.14, 0.03), { ...f, matrix: lean.clone().multiply(place([0, 0, -0.06])) });
  buttoned(k, bw - 0.14, 0.4, 0.34 - 0.13 * k.s('buttons'), 0.05, { ...f, shade: 0.03, matrix: lean }, 1, (x, y, z) => { const t = (y + 0.2) / 0.4; return [x, 0.08 + t * (rise(x) - 0.08), z]; });
  const roll = line.map(([x, y]): Vec => [x, y + 0.012, -0.035]);
  cord(k, roll, 0.066, 10, { ...f, matrix: lean }, 7);
  for (const p of [roll[0], roll[10]]) k.sphere(0.0595, p, { ...f, matrix: lean, squash: [1.05, 1.1, 1.1] });
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - R), y = 0.545, face = front - 0.045;
    k.box([R * 1.55, 0.34, d - 0.13], [x - s * 0.005, 0.33, 0], { ...f, round: 0.03 });
    k.cylinder(R, R, d - 0.13, [x, y, -0.005], { ...f, rot: [Math.PI / 2, 0, 0], round: 0.025, sides: 14 });
    // Scroll on the front of the arm, corded round the edge.
    const ring = Array.from({ length: 11 }, (_, i): Vec => { const a = -2.35 + (i / 10) * 4.7; return [x + Math.sin(a) * R * 0.86, y + Math.cos(a) * R * 0.86, face - 0.018]; });
    cord(k, [[x - R * 0.68, 0.19, face - 0.02], ...ring, [x + R * 0.68, 0.19, face - 0.02]], 0.0085, 19, trim, 4);
    k.cylinder(0.022, 0.022, 0.018, [x, y, face - 0.018], { ...trim, rot: [Math.PI / 2, 0, 0], sides: 10, round: 0 });
    for (const z of [-1, 1]) bun(k, s * (w / 2 - 0.13), z * (d / 2 - 0.12), 0.14, 0.042, 2);
  }
  const one = (iw + 0.02) / 2;
  for (const s of [-1, 1]) k.cushion([one, 0.17, d - 0.3], [s * one / 2, 0.42, 0.12], 0.6, { ...f, round: 0.06, shade: 0.05 });
  k.cylinder(0.009, 0.009, w - 0.18, [0, 0.145, front - 0.062], { ...trim, rot: [0, 0, Math.PI / 2], sides: 6 });
});

/** Low and square, with a long end to put your feet up on. */
const corner = (s: Shape) => ({ w: 2.15 + 0.65 * val(s, 'width'), d: 1.6, h: 0.74 + 0.16 * val(s, 'back') });
piece({
  id: 'sofa-corner', name: 'Corner sofa', category: 'seating', mount: 'floor', price: 210,
  parts: ['Fabric', 'Cushions and throw', 'Base'], look: look('sage', 'cream', 'walnut'), printable: true, printSlot: 1, ...sized(corner),
  sliders: [{ id: 'width', name: 'Width', def: 0.5 }, { id: 'side', name: 'Long end', def: 0, low: 'Left', high: 'Right' }, { id: 'back', name: 'Back height', def: 0.5 }],
  // Whoever takes the long end puts their feet up; the others sit as usual.
  uses: [-0.6, 0, 0.6].map((x, i) => seat(`seat${i}`, x, -0.2, 0.5, x ? { animFor: (s) => (x < 0 === (s.side ?? 0) < 0.5 ? 'sit-stretch' : 'sit-relax') } : {})), tags: ['sofa', 'soft'],
}, (k) => {
  const { w, d, h } = corner(k.look.shape), f = { surface: 'fabric', colour: 0, print: true } as const, wood = { surface: 'wood', colour: 2 } as const, s = k.s('side') < 0.5 ? -1 : 1;
  const arm = 0.17, deep = 0.94, long = 0.78, back = -d / 2, bz = back + deep / 2, lx = s * (w / 2 - arm - long / 2), rest = w - arm * 2 - long, rx = -s * (w / 2 - arm - rest / 2), top = h - 0.1;
  k.box([w - 0.14, 0.05, deep - 0.14], [0, 0.085, bz], wood).box([long - 0.02, 0.05, d - 0.14], [lx, 0.085, 0], wood);
  for (const [x, z] of [[-1, back + 0.12], [1, back + 0.12], [-s, back + deep - 0.12]] as const) k.box([0.06, 0.065, 0.06], [x * (w / 2 - 0.12), 0.0325, z], wood);
  for (const q of [-1, 1]) k.box([0.06, 0.065, 0.06], [lx + q * (long / 2 - 0.08), 0.0325, d / 2 - 0.12], wood);
  k.box([w - 0.03, 0.2, deep - 0.03], [0, 0.21, bz], { ...f, round: 0.035 }).box([long + 0.02, 0.2, d - 0.03], [lx, 0.21, 0], { ...f, round: 0.035 });
  k.box([w - 0.02, top - 0.12, 0.19], [0, 0.12 + (top - 0.12) / 2, back + 0.1], { ...f, round: 0.055 });
  for (const q of [-1, 1]) k.box([arm, 0.42, deep - 0.02], [q * (w - arm) / 2, 0.36, bz + 0.005], { ...f, round: 0.055 });
  const n = 2, one = rest / n, soft = { ...f, shade: 0.05 }, bh = h - 0.46;
  k.cushion([long - 0.006, 0.18, d - 0.24], [lx, 0.4, 0.105], 0.45, { ...soft, round: 0.055 });
  for (let i = 0; i < n; i++) k.cushion([one - 0.008, 0.18, deep - 0.23], [rx + (i - (n - 1) / 2) * one, 0.4, bz + 0.105], 0.5, { ...soft, round: 0.055 });
  // Loose back cushions stand a little proud of the frame.
  for (const [x, cw] of [[lx, long - 0.03], ...Array.from({ length: n }, (_, i) => [rx + (i - (n - 1) / 2) * one, one - 0.02])]) k.cushion([cw, bh, 0.19], [x, 0.47 + bh / 2, back + 0.27], 0.6, { ...soft, round: 0.065, rot: [-0.13, 0, 0] });
  const small = 0.25 + 0.07 * k.s('back');
  k.cushion([0.38, small, 0.13], [s * (w / 2 - arm - 0.22), 0.49 + small / 2, back + 0.43], 0.75, { surface: 'fabric', colour: 1, rot: [-0.3, -s * 0.3, s * 0.06], round: 0.05 });
  k.cushion([0.36, small, 0.13], [-s * (w / 2 - arm - 0.21), 0.49 + small / 2, back + 0.43], 0.75, { surface: 'fabric', colour: 1, shade: 0.35, rot: [-0.3, s * 0.3, -s * 0.05], round: 0.05 });
  // A throw across the long end, its fringe over the edge.
  const tz = d / 2 - 0.3, over = long + 0.034;
  k.cushion([over, 0.2, 0.34], [lx, 0.402, tz], 0.3, { surface: 'fabric', colour: 1, round: 0.05 });
  for (const q of [-1, 1]) for (let i = 0; i < 5; i++) k.box([0.006, 0.05, 0.028], [lx + q * (over / 2 - 0.004), 0.292, tz - 0.128 + i * 0.064], { surface: 'fabric', colour: 1, shade: 0.25, round: 0 });
});

const wing = (s: Shape) => ({ w: 0.86, d: 0.96 + 0.03 * val(s, 'back'), h: 1 + 0.28 * val(s, 'back') });
piece({
  id: 'wing-chair', name: 'Wing chair', category: 'seating', mount: 'floor', price: 105,
  parts: ['Fabric', 'Piping', 'Legs'], look: look('bottle', 'sun', 'bark'), printable: true, printSlot: 1, ...sized(wing),
  sliders: [{ id: 'back', name: 'Back height', def: 0.5 }, { id: 'wings', name: 'Wings', def: 0.5, low: 'Slight', high: 'Hide in it' }, { id: 'buttons', name: 'Buttons', def: 0.45, low: 'None', high: 'Lots' }],
  uses: [seat('sit', 0, 0.12, 0.5), seat('read', 0, 0.12, 0.5, { label: 'Read out of the draught', anim: 'read', gives: { rest: 10, purpose: 9 }, minutes: 80 })], tags: ['soft'],
}, (k) => {
  const { w, d, h } = wing(k.look.shape), f = { surface: 'fabric', colour: 0, print: true } as const, trim = { surface: 'fabric', colour: 1 } as const, b = k.s('buttons'), g = 0.16 * k.s('wings'), iw = w - 0.24, top = h - 0.3;
  k.box([w - 0.1, 0.18, d - 0.16], [0, 0.27, 0.02], { ...f, round: 0.035 });
  const lean = place([0, 0.3, -0.27], [-0.13, 0, 0]);
  k.geometry(slab(poly([[iw / 2 + 0.05, -0.08], [iw / 2 + 0.05, top - 0.05, 0.13], [0, top + 0.06, 0.4], [-iw / 2 - 0.05, top - 0.05, 0.13], [-iw / 2 - 0.05, -0.08]], 5), 0.15, 0.045), { ...f, matrix: lean.clone().multiply(place([0, 0, -0.055])) });
  const ph = top - 0.2;
  if (b > 0.12) buttoned(k, iw - 0.02, ph, 0.33 - 0.15 * b, 0.055, { ...f, shade: 0.03, matrix: lean }, 1, (x, y, z) => { const e = Math.max(0, 1 - Math.abs(x) / (iw / 2 - 0.005)); return [x, 0.12 + ph / 2 + y, 0.012 + z * Math.min(1, e * 6)]; });
  else k.cushion([iw - 0.02, ph, 0.12], [0, 0.12 + ph / 2, 0.01], 0.5, { ...f, shade: 0.03, matrix: lean });
  k.cushion([iw - 0.02, 0.17, d - 0.28], [0, 0.425, 0.13], 0.6, { ...f, round: 0.06, shade: 0.05 });
  for (const s of [-1, 1]) {
    // Arm and wing are one board, seen from the side as [z, y].
    const side = poly([[-0.4, 0.22], [0.4, 0.22, 0.03], [0.4, 0.56, 0.05], [-0.1 + g * 0.5, 0.57, 0.12], [-0.13 + g, 0.8, 0.12], [-0.16 + g, h - 0.1, 0.13], [-0.43, h - 0.045, 0.09]], 3), x = s * (w / 2 - 0.085);
    k.geometry(slab(side, 0.085, 0.034), { ...f, matrix: sideOn([x, 0, 0]) });
    k.cylinder(0.068, 0.068, 0.42, [x + s * 0.012, 0.575, 0.215], { ...f, rot: [Math.PI / 2, 0, 0], round: 0.024, sides: 14 });
    k.sphere(0.017, [x + s * 0.012, 0.575, 0.424], { ...trim, squash: [1, 1, 0.5] });
    const edge = shrink(side, 0.009).slice(10, -3).map(([z, y]): Vec => [x + s * 0.034, y, z]);
    cord(k, edge, 0.0085, 18, trim, 4);
    k.lathe([[0, 0], [0.026, 0], [0.032, 0.018], [0.017, 0.045], [0.022, 0.1], [0.038, 0.17], [0.038, 0.19]], [s * (w / 2 - 0.11), 0, d / 2 - 0.1], { surface: 'wood', colour: 2, sides: 8 });
    k.tube([[s * (w / 2 - 0.13), 0.2, -0.3], [s * (w / 2 - 0.12), 0, -0.36]], 0.02, { surface: 'wood', colour: 2, sides: 8 });
  }
  k.cylinder(0.008, 0.008, w - 0.17, [0, 0.19, d / 2 - 0.058], { ...trim, rot: [0, 0, Math.PI / 2], sides: 6 });
});

const rocker = (s: Shape) => ({ w: 0.62, d: 0.92, h: 0.96 + 0.24 * val(s, 'back') });
piece({
  id: 'rocking-chair', name: 'Rocking chair', category: 'seating', mount: 'floor', price: 64,
  parts: ['Frame', 'Spindles', 'Cushion'], look: look('oak', 'walnut', 'coral'), printable: true, printOn: 2, printSlot: 0, ...sized(rocker),
  sliders: [{ id: 'back', name: 'Back height', def: 0.5 }, { id: 'spindles', name: 'Spindles', def: 0.5, low: 'Four', high: 'Nine' }, { id: 'pad', name: 'Cushion', def: 0.5, low: 'Thin', high: 'With a pillow' }],
  uses: [seat('rock', 0, 0.05, 0.5, { label: 'Rock a while', gives: { rest: 16 } }), seat('knit', 0, 0.05, 0.5, { label: 'Get on with the knitting', anim: 'work-hands', gives: { rest: 7, purpose: 9 }, minutes: 75 })], tags: ['outdoor'],
}, (k) => {
  const { h } = rocker(k.look.shape), wood = { surface: 'wood', colour: 0 } as const, pad = k.s('pad'), R = 1.05, n = 4 + Math.round(k.s('spindles') * 5);
  // Everything above the rockers hangs off one lean, so the back, the seat and the arms agree.
  const arc = (a: number, r: number): Pt => [Math.sin(a) * r, R - Math.cos(a) * r], span = 0.43, bend = Array.from({ length: 11 }, (_, i) => -span + (i / 10) * span * 2), floor = (z: number) => R - Math.sqrt(R * R - z * z) + 0.03;
  const post = (y: number): number => -0.2 - (y - 0.44) * 0.3;
  for (const s of [-1, 1]) {
    const x = s * 0.25;
    k.geometry(slab([...bend.map((a) => arc(a, R)), ...bend.slice().reverse().map((a) => arc(a, R - 0.048 + 0.018 * Math.abs(a / span)))], 0.036, 0.009, 1), { ...wood, matrix: sideOn([x, 0, 0]) });
    k.lathe([[0.014, 0], [0.019, 0.08], [0.024, 0.2], [0.018, 0.34], [0.023, 0.41], [0.016, 0.52], [0.014, 0.62]], [x, 0.045, 0.2], { ...wood, sides: 9 });
    k.tube([[x, floor(0.25), -0.25], [x * 0.96, 0.44, -0.19]], 0.018, { ...wood, sides: 8 });
    k.tube([[x * 0.88, 0.42, -0.19], [x * 0.92, h - 0.1, post(h - 0.1)]], 0.018, { ...wood, sides: 8 });
    k.geometry(slab(poly([[s * 0.215, -0.29, 0.02], [s * 0.225, 0.02, 0.2], [s * 0.225, 0.26, 0.05], [s * 0.315, 0.26, 0.05], [s * 0.3, 0, 0.2], [s * 0.26, -0.29, 0.02]], 3), 0.026, 0.01, 1), { ...wood, matrix: place([0, 0.672, 0], [Math.PI / 2 - 0.04, 0, 0]) });
    k.cylinder(0.011, 0.011, 0.44, [x, 0.24, -0.02], { ...wood, rot: [Math.PI / 2 - 0.02, 0, 0], sides: 7 });
    k.tube([[s * 0.255, 0.45, 0.03], [s * 0.265, 0.665, 0.03]], 0.009, { surface: 'wood', colour: 1, sides: 6 });
  }
  k.cylinder(0.012, 0.012, 0.5, [0, 0.27, 0.2], { ...wood, rot: [0, 0, Math.PI / 2], sides: 7 }).cylinder(0.012, 0.012, 0.48, [0, 0.22, -0.23], { ...wood, rot: [0, 0, Math.PI / 2], sides: 7 });
  k.geometry(slab(poly([[-0.24, 0.23, 0.08], [-0.28, -0.24, 0.12], [0.28, -0.24, 0.12], [0.24, 0.23, 0.08]]), 0.038, 0.014), { ...wood, matrix: place([0, 0.436, 0.01], [-Math.PI / 2 - 0.05, 0, 0]) });
  // Curved crest rail.
  k.geometry(slab(poly([[-0.27, 0, 0.03], [-0.26, 0.1, 0.06], [0, 0.16, 0.26], [0.26, 0.1, 0.06], [0.27, 0, 0.03], [0, 0.022, 0.3]], 5), 0.03, 0.011), { ...wood, matrix: place([0, h - 0.155, post(h - 0.08) + 0.002], [-0.29, 0, 0]) });
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n - 0.5, y = h - 0.11; k.tube([[t * 0.4, 0.44, -0.2 - 0.02 * (1 - 4 * t * t)], [t * 0.41, (y + 0.44) / 2, post((y + 0.44) / 2) - 0.018 * (1 - 4 * t * t)], [t * 0.42, y, post(y)]], 0.0085, { surface: 'wood', colour: 1, sides: 5 }); }
  k.cushion([0.44, 0.035 + 0.035 * pad, 0.42], [0, 0.468 + 0.014 * pad, 0.02], 0.7, { surface: 'fabric', colour: 2, print: true, rot: [-0.05, 0, 0] });
  if (pad > 0.3) k.cushion([0.36, 0.14 + 0.12 * pad, 0.1], [0, 0.62 + 0.06 * pad, post(0.65) + 0.075], 0.8, { surface: 'fabric', colour: 2, print: true, shade: 0.04, rot: [-0.29, 0, 0] });
});

const pouf = (s: Shape) => { const w = 0.5 + 0.28 * val(s, 'size'); return { w, d: w, h: 0.42 }; };
piece({
  id: 'pouffe', name: 'Stitched pouffe', category: 'seating', mount: 'floor', price: 26,
  parts: ['Panels', 'Other panels', 'Stitching'], look: look('amber', 'cream', 'bark'), printable: true, printSlot: 2, ...sized(pouf),
  sliders: [{ id: 'size', name: 'Size', def: 0.4 }, { id: 'square', name: 'Shape', def: 0, low: 'Round', high: 'Square' }, { id: 'panels', name: 'Panels', def: 0.5, low: 'Six', high: 'Fourteen' }],
  uses: [seat('sit', 0, 0.02, 0.43, { label: 'Perch', anim: 'sit', gives: { rest: 9 }, minutes: 30 })], tags: ['soft'],
}, (k) => {
  const { w, h } = pouf(k.look.shape), n = 6 + 2 * Math.round(k.s('panels') * 4), plan = squircle(w / 2 - 0.01, 2 + 4 * k.s('square')), step = (Math.PI * 2) / n;
  const at = (a: number, t: number, out = 0): Vec => {
    const p = t * Math.PI, c = Math.cos(p), y = (h / 2) * (1 - Math.sign(c) * Math.abs(c) ** 0.72), seam = Math.abs(Math.sin((a * n) / 2)) ** 0.6, sw = Math.sin(p) ** 0.52, r = (plan(a) * (0.955 + 0.045 * seam) + out) * sw;
    return [Math.sin(a) * r, y - 0.012 * (1 - seam) * Math.max(0, -c) + out * Math.max(0, -c), Math.cos(a) * r];
  };
  for (let i = 0; i < n; i++) {
    k.geometry(gore(at, i * step, (i + 1) * step, 4, 12), { surface: 'fabric', colour: i % 2 ? 1 : 0, print: i % 2 === 0 });
    cord(k, Array.from({ length: 9 }, (_, j) => at(i * step, 0.1 + (j / 8) * 0.87, 0.001)), 0.006, 10, { surface: 'fabric', colour: 2 }, 4);
  }
  k.lathe([[0.04, 0], [0.037, 0.01], [0.02, 0.017], [0, 0.018]], [0, h - 0.014, 0], { surface: 'fabric', colour: 2, sides: 14 });
});

const bag = (s: Shape) => { const r = 0.42 + 0.13 * val(s, 'size'); return { w: r * 2, d: r * 2, h: 0.52 + 0.36 * val(s, 'back') }; };
piece({
  id: 'beanbag', name: 'Beanbag', category: 'seating', mount: 'floor', price: 34,
  parts: ['Fabric', 'Side panels', 'Handle'], look: look('lagoon', 'teal', 'sun'), printable: true, printSlot: 2, ...sized(bag),
  sliders: [{ id: 'size', name: 'Size', def: 0.5 }, { id: 'back', name: 'Back', def: 0.5, low: 'Lump', high: 'Proper back' }, { id: 'sat', name: 'Slump', def: 0.45, low: 'Freshly plumped', high: 'Well sat in' }],
  uses: [seat('flop', 0, 0, 0.29, { label: 'Flop down', gives: { rest: 15 } }), seat('read', 0, 0, 0.29, { label: 'Read comics', anim: 'read', gives: { rest: 9, purpose: 5 }, minutes: 45 })], tags: ['soft', 'child'],
}, (k) => {
  const { w, h } = bag(k.look.shape), R = w / 2, sat = k.s('sat'), smooth = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
  const at = (a: number, t: number): Vec => {
    const p = t * Math.PI, c = Math.cos(p), sw = Math.sin(p) ** 0.55, x = Math.sin(a) * sw, z = Math.cos(a) * sw;
    // Height of the bag over this spot: low where you sit, up at the back, up at the sides once it knows you.
    const top = 0.29 + (h - 0.29) * smooth((-z - 0.12) / 0.62) + (0.05 + 0.15 * sat) * smooth((Math.abs(x) - 0.3) / 0.6) * smooth((0.75 - z) / 1) + 0.05 * (1 - sat) * smooth(1 - Math.hypot(x, z - 0.6));
    const up = 0.5 * (1 - Math.sign(c) * Math.abs(c) ** 0.8), seam = Math.abs(Math.sin(a * 3)) ** 0.5, crease = 0.012 * Math.sin(a * 9 + t * 5) * Math.sin(p) * (0.4 + sat);
    const r = R * (0.95 + 0.04 * seam) * (1 - 0.13 * smooth((up - 0.3) / 0.7)) + crease;
    return [x * r, Math.min(up * top, h), z * r - 0.06 * up * (z < 0 ? -z : 0)];
  };
  for (let i = 0; i < 6; i++) { const a = (i + 0.5) * (Math.PI / 3) - Math.PI / 3 * 1; k.geometry(gore(at, a, a + Math.PI / 3, 7, 16), { surface: 'fabric', colour: i % 3 === 0 ? 0 : 1, print: i % 3 === 0 }); }
  const [, y, z] = at(Math.PI, 0.72);
  cord(k, [[-0.09, y - 0.01, z + 0.0], [-0.075, y + 0.045, z - 0.03], [0, y + 0.06, z - 0.04], [0.075, y + 0.045, z - 0.03], [0.09, y - 0.01, z + 0.0]], 0.013, 12, { surface: 'fabric', colour: 2 }, 7);
});

const bay = (s: Shape) => ({ w: 1.05 + 0.75 * val(s, 'width'), d: 0.52, h: 0.76 });
piece({
  id: 'window-seat', name: 'Window seat', category: 'seating', mount: 'floor', price: 88,
  parts: ['Chest', 'Seat pad', 'Cushions'], look: look('white', 'mist', 'marigold'), printable: true, printOn: 1, printSlot: 2, ...sized(bay),
  sliders: [{ id: 'width', name: 'Width', def: 0.5 }, { id: 'front', name: 'Front', def: 0, low: 'Panelled', high: 'Baskets' }, { id: 'cushions', name: 'Cushions', def: 0.6, low: 'One', high: 'A nest' }],
  uses: [...[-0.24, 0.24].map((x, i) => seat(`seat${i}`, x, 0.06, 0.48, { label: 'Watch the boats', gives: { rest: 12, purpose: 3 } })), seat('read', 0, 0.06, 0.48, { label: 'Read in the good light', anim: 'read', gives: { rest: 7, purpose: 10 }, minutes: 60 })], tags: ['soft', 'storage'],
}, (k) => {
  const { w, d } = bay(k.look.shape), paint = { surface: 'paint', colour: 0 } as const, c = k.s('cushions'), iw = w - 0.1, n = Math.max(2, Math.round(iw / 0.5)), cell = iw / n, front = d / 2 - 0.03, open = k.s('front') >= 0.5;
  k.box([w - 0.05, 0.07, d - 0.07], [0, 0.035, -0.005], { ...paint, shade: -0.12 });
  for (const s of [-1, 1]) k.geometry(slab(poly([[-0.24, 0.05], [0.24, 0.05, 0.01], [0.24, 0.6, 0.1], [0.06, 0.7, 0.2], [-0.24, 0.72, 0.04]]), 0.05, 0.012), { ...paint, matrix: sideOn([s * (w / 2 - 0.025), 0, 0]) });
  k.box([iw + 0.01, 0.03, d - 0.01], [0, 0.405, 0], { ...paint, round: 0.01 }).box([iw, 0.03, d - 0.05], [0, 0.085, -0.01], { ...paint, round: 0 });
  k.box([iw, 0.33, 0.02], [0, 0.24, open ? -d / 2 + 0.03 : front - 0.02], { ...paint, shade: open ? -0.25 : -0.02 });
  for (let i = 0; i <= n; i++) if (i && i < n || !open) k.box([0.045, 0.3, open ? d - 0.05 : 0.018], [Math.max(-iw / 2 + 0.022, Math.min(iw / 2 - 0.022, -iw / 2 + i * cell)), 0.245, open ? -0.01 : front - 0.004], { ...paint, round: 0.005 });
  for (let i = 0; i < n; i++) {
    const x = -iw / 2 + (i + 0.5) * cell;
    if (open) { basket(k, cell - 0.09, d - 0.12, 0.2, [x, 0.1, 0], '#c99a5c'); k.box([cell - 0.14, 0.09, d - 0.18], [x, 0.275, 0], { round: 0.03, surface: 'fabric', colour: i % 2 ? 1 : 2, shade: 0.12 }); }
    else { for (const y of [0.125, 0.365]) k.box([cell - 0.03, 0.045, 0.016], [x, y, front - 0.005], { ...paint, round: 0.005 }); k.box([cell - 0.13, 0.13, 0.012], [x, 0.245, front - 0.006], { ...paint, shade: 0.03, round: 0.005 }); }
  }
  k.cushion([iw - 0.015, 0.075, d - 0.05], [0, 0.452, 0.005], 0.35, { surface: 'fabric', colour: 1, print: true, round: 0.03 });
  // Each leans back in its own direction, so the end ones rest on the ends.
  const pillow = (x: number, z: number, q: number, tone: 1 | 2, shade: number, yaw: number, lean: number) => k.cushion([q, q, 0.12], [0, q / 2, 0], 0.8, { surface: 'fabric', colour: tone, shade, matrix: place([x, 0.482, z], [-lean, yaw, 0]), round: 0.045 });
  pillow(-iw / 2 + 0.12, 0, 0.32, 2, 0, 1.4, 0.2);
  if (c > 0.25) pillow(iw / 2 - 0.12, 0, 0.32, 2, 0, -1.4, 0.2);
  if (c > 0.5) pillow(iw / 2 - 0.25, -0.02, 0.26, 1, 0.35, -1.1, 0.32);
  if (c > 0.8) pillow(-iw / 2 + 0.25, -0.02, 0.26, 1, 0.35, 1.1, 0.32);
});
