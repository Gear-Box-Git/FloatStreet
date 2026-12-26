import { knob, place } from '@/art/parts';
import { piece, sized, val } from '@/art/piece';
import { look } from '@/data/palette';
import { basket, cord, loft, panel, poly, shrink, slab, type Vec } from './softwork';

type Shape = Record<string, number>;
const TAU = Math.PI * 2;

const round = (s: Shape) => { const w = 0.95 + 0.4 * val(s, 'width') + (val(s, 'cloth') > 0.5 ? 0.03 : 0); return { w, d: w, h: 0.74 }; };
piece({
  id: 'round-table', name: 'Round table', category: 'tables', mount: 'floor', price: 95, top: 0.74,
  parts: ['Table', 'Cloth', 'Feet'], look: look('oak', 'cream', 'walnut'), printable: true, printOn: 1, printSlot: 2, ...sized(round),
  sliders: [{ id: 'width', name: 'Width', def: 0.45 }, { id: 'cloth', name: 'Cloth', def: 0, low: 'A mat', high: 'To the knees' }, { id: 'stem', name: 'Pedestal', def: 0.45, low: 'Slender', high: 'Stout' }],
  uses: [
    { id: 'lay', label: 'Lay the table', anim: 'work-hands', spot: { x: 0, z: 0.88 }, face: Math.PI, gives: { purpose: 8, company: 3 }, minutes: 15 },
    { id: 'tea', label: 'Stop for tea', anim: 'drink', spot: { x: 0.88, z: 0 }, face: -Math.PI / 2, gives: { rest: 6, company: 4 }, minutes: 15 },
  ],
}, (k) => {
  const { h } = round(k.look.shape), c = k.s('cloth'), R = 0.475 + 0.2 * k.s('width'), b = 0.035 + 0.035 * k.s('stem'), wood = { surface: 'wood', colour: 0 } as const, foot = R * 0.72, cloth = { surface: 'fabric', colour: 1, print: true } as const;
  const lay = 0.003, over = Math.max(0, (c - 0.45) / 0.55) * 0.3, flat = Math.min(R - 0.012, R * 0.5 + (c / 0.45) * R * 0.5);
  k.lathe([[R * 0.55, 0], [R - 0.05, 0.008], [R - 0.012, 0.018], [R, 0.03], [R - 0.004, 0.038], [R - 0.012, 0.042], [0, 0.042]], [0, h - lay - 0.042, 0], { ...wood, sides: 36 });
  k.cylinder(R * 0.58, R * 0.54, 0.03, [0, h - 0.058, 0], { ...wood, shade: -0.08, sides: 24 });
  k.lathe([[0.03, 0.1], [b * 1.5, 0.12], [b * 1.7, 0.16], [b * 1.1, 0.2], [b * 0.8, 0.24], [b * 1.35, 0.33], [b * 1.5, 0.4], [b * 0.95, 0.5], [b * 0.75, 0.56], [b * 1.3, 0.6], [0.15, 0.67]], [0, 0, 0], { ...wood, sides: 18 });
  // Four swept feet, each a board seen from the side.
  const leg = poly([[0, 0.12], [0, 0.29, 0.02], [foot * 0.5, 0.2, 0.16], [foot - 0.02, 0.05, 0.03], [foot, 0, 0.012], [foot - 0.09, 0, 0.012], [foot * 0.5, 0.11, 0.14]], 4);
  for (let i = 0; i < 4; i++) k.geometry(slab(leg, 0.05, 0.012, 1), { surface: 'wood', colour: 2, matrix: place([0, 0, 0], [0, (i + 0.5) * Math.PI / 2, 0]) });
  if (over < 0.02) { k.cylinder(flat, flat, lay, [0, h - lay / 2, 0], { ...cloth, round: 0, sides: 36 }); if (c < 0.4) k.lathe([[flat, 0], [flat + 0.009, 0], [flat + 0.009, lay], [flat, lay]], [0, h - lay, 0], { surface: 'fabric', colour: 1, shade: -0.2, sides: 36 }); return; }
  // A cloth long enough to hang falls into folds that deepen towards the hem.
  const n = 60, folds = 12, ring = (r: number, y: number, wave: number) => Array.from({ length: n }, (_, i): Vec => { const a = (i / n) * TAU, q = r + wave * Math.cos(a * folds); return [Math.sin(a) * q, y, Math.cos(a) * q]; });
  k.geometry(loft([ring(0.02, h, 0), ring(R - 0.004, h, 0), ring(R + 0.006, h - 0.008, 0), ring(R + 0.01, h - over * 0.4, over * 0.03), ring(R + 0.012, h - over, over * 0.06)]), { ...cloth });
  cord(k, [...ring(R + 0.012, h - over + 0.006, over * 0.06), ring(R + 0.013, h - over + 0.006, over * 0.06)[0]], 0.005, 60, { surface: 'fabric', colour: 1, shade: -0.18 }, 3);
});

const hall = (s: Shape) => ({ w: 0.95 + 0.6 * val(s, 'width'), d: 0.36, h: 0.8 });
piece({
  id: 'console-table', name: 'Hall table', category: 'tables', mount: 'floor', price: 48, top: 0.8,
  parts: ['Top and legs', 'Drawers', 'Handles'], look: look('walnut', 'cream', 'sun'), printable: true, printOn: 1, printSlot: 2, ...sized(hall),
  sliders: [{ id: 'width', name: 'Width', def: 0.45 }, { id: 'drawers', name: 'Drawers', def: 0.5, low: 'One', high: 'Three' }, { id: 'shelf', name: 'Lower shelf', def: 1, low: 'Bare', high: 'Baskets' }],
  uses: [{ id: 'post', label: 'Sort the post', anim: 'work-hands', spot: { x: 0, z: 0.5 }, face: Math.PI, gives: { purpose: 7 }, minutes: 15 }], tags: ['hall'],
}, (k) => {
  const { w, d, h } = hall(k.look.shape), n = 1 + Math.round(k.s('drawers') * 2), wood = { surface: 'wood', colour: 0 } as const, iw = w - 0.12, dw = iw / n, shelf = k.s('shelf');
  k.box([w, 0.028, d], [0, h - 0.014, 0], { ...wood, round: 0.009 });
  k.box([w - 0.07, 0.13, d - 0.05], [0, h - 0.093, -0.002], { ...wood, shade: -0.06 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    k.box([0.042, 0.14, 0.042], [x * (w / 2 - 0.045), h - 0.098, z * (d / 2 - 0.04)], wood);
    k.lathe([[0.012, 0], [0.018, 0.02], [0.013, 0.05], [0.017, 0.1], [0.02, 0.17], [0.02, 0.2], [0.014, 0.23], [0.022, 0.46], [0.014, 0.57], [0.022, 0.6], [0.022, h - 0.16]], [x * (w / 2 - 0.045), 0, z * (d / 2 - 0.04)], { ...wood, sides: 10 });
  }
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * dw;
    panel(k, [dw - 0.014, 0.104, 0.018], [x, h - 0.093, d / 2 - 0.026], { surface: 'paint', colour: 1 });
    if (n === 1) for (const s of [-1, 1]) knob(k, x + s * dw * 0.27, h - 0.093, d / 2 - 0.018, 2, 0.015); else knob(k, x, h - 0.093, d / 2 - 0.018, 2, 0.015);
  }
  k.box([w - 0.07, 0.022, d - 0.07], [0, 0.185, 0], { ...wood, round: 0.006 });
  const m = w > 1.25 ? 3 : 2, bw = (w - 0.2) / m;
  if (shelf > 0.2) for (let i = 0; i < Math.max(1, Math.round(shelf * m)); i++) {
    const x = (i - (m - 1) / 2) * bw, bh = 0.2;
    basket(k, Math.min(bw - 0.03, 0.4), d - 0.09, bh, [x, 0.196, 0], '#c99a5c');
    k.cushion([Math.min(bw - 0.07, 0.36), 0.08, d - 0.14], [x, 0.196 + bh - 0.035, 0], 0.7, { round: 0.03, surface: 'fabric', colour: i % 2 ? 'mist' : 'cream' });
  }
});

const cart = (s: Shape) => ({ w: 0.68 + 0.27 * val(s, 'length'), d: 0.44, h: 0.88 });
piece({
  id: 'tea-trolley', name: 'Tea trolley', category: 'tables', mount: 'floor', price: 46, top: 0.7,
  parts: ['Frame', 'Trays', 'Wheels'], look: look('sun', 'white', 'ink'), printable: true, printOn: 1, printSlot: 2, ...sized(cart),
  sliders: [{ id: 'length', name: 'Length', def: 0.4 }, { id: 'wheels', name: 'Wheels', def: 0.7, low: 'Castors', high: 'Cartwheels' }, { id: 'things', name: 'Lower tray', def: 0.7, low: 'Bare', high: 'Ready for guests' }],
  uses: [{ id: 'pour', label: 'Pour the tea', anim: 'drink', spot: { x: 0, z: 0.55 }, face: Math.PI, gives: { rest: 6, company: 5 }, minutes: 15 }], tags: ['tea'],
}, (k) => {
  const { w, d } = cart(k.look.shape), metal = { surface: 'metal', colour: 0 } as const, r = 0.045 + 0.115 * k.s('wheels'), X = w / 2 - 0.085, Z = d / 2 - 0.045, low = 0.27, rim = 0.009, full = k.s('things');
  // Each end is one bent tube: up a leg, over as a handle, down the other leg.
  for (const s of [-1, 1]) {
    const foot = s > 0 ? r : 0.055, x = s * X, out = s < 0 ? 0.045 : 0.02, high = s < 0 ? 0.865 : 0.79;
    cord(k, [[x, foot, -Z], [x, 0.66, -Z], [x + s * out * 0.7, high - 0.045, -Z], [x + s * out, high, -Z + 0.05], [x + s * out, high, 0], [x + s * out, high, Z - 0.05], [x + s * out * 0.7, high - 0.045, Z], [x, 0.66, Z], [x, foot, Z]], rim, 24, metal, 6);
    if (s < 0) k.cylinder(0.014, 0.014, d - 0.2, [x - out, high, 0], { surface: 'wood', colour: 2, rot: [Math.PI / 2, 0, 0], sides: 10 });
    for (const z of [-1, 1]) {
      const wz = z * (Z + (s > 0 ? 0.016 : 0));
      if (s < 0 || r < 0.075) { const q = s < 0 ? 0.04 : r * 0.85; k.cylinder(q, q, 0.022, [x, q, wz], { surface: 'rubber', colour: 2, rot: [Math.PI / 2, 0, 0], sides: 14 }); k.cylinder(q * 0.45, q * 0.45, 0.028, [x, q, wz], { ...metal, rot: [Math.PI / 2, 0, 0], sides: 10 }); continue; }
      k.lathe([[r - 0.018, -0.008], [r - 0.002, -0.008], [r - 0.002, 0.008], [r - 0.018, 0.008], [r - 0.018, -0.008]], [x, r, wz], { surface: 'rubber', colour: 2, rot: [Math.PI / 2, 0, 0], sides: 20 });
      k.cylinder(0.02, 0.02, 0.026, [x, r, wz], { ...metal, rot: [Math.PI / 2, 0, 0], sides: 10 });
      for (let i = 0; i < 4; i++) k.cylinder(0.0045, 0.0045, (r - 0.012) * 2, [x, r, wz], { ...metal, rot: [0, 0, (i * Math.PI) / 4 + 0.2], sides: 5 });
    }
  }
  for (const y of [low, 0.7]) {
    k.box([X * 2 - 0.012, 0.018, Z * 2 - 0.006], [0, y - 0.009, 0], { surface: 'paint', colour: 1, print: true, round: 0.004 });
    // Gallery rail so nothing slides off on a swell.
    const g = 0.042, u = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
    u.forEach(([a, b], i) => { const [p, q] = u[(i + 1) % 4]; k.tube([[a * X, y + g, b * Z], [p * X, y + g, q * Z]], 0.0055, { ...metal, sides: 6 }).tube([[a * X, y - 0.009, b * Z], [p * X, y - 0.009, q * Z]], 0.0095, { ...metal, sides: 6 }); });
    for (const z of [-1, 1]) for (let i = 1; i < 4; i++) k.box([0.006, g, 0.006], [-X + (i / 4) * X * 2, y + g / 2, z * Z], { ...metal, round: 0 });
  }
  if (full > 0.15) {
    // Milk jug and biscuit tin, then a cake under its dome.
    k.lathe([[0, 0], [0.034, 0], [0.042, 0.03], [0.034, 0.075], [0.028, 0.095], [0.036, 0.115]], [X - 0.08, low, 0.06], { surface: 'ceramic', colour: 'mist', sides: 14 });
    k.cylinder(0.06, 0.06, 0.08, [X - 0.1, low + 0.04, -0.09], { surface: 'paint', colour: 'coral', sides: 18 }).cylinder(0.062, 0.062, 0.016, [X - 0.1, low + 0.087, -0.09], { surface: 'paint', colour: 'cream', sides: 18 });
  }
  if (full > 0.5) {
    const x = -X + 0.17;
    k.lathe([[0, 0], [0.05, 0], [0.022, 0.012], [0.02, 0.03], [0.12, 0.044], [0, 0.044]], [x, low, 0], { surface: 'ceramic', colour: 'white', sides: 20 });
    k.cylinder(0.08, 0.082, 0.05, [x, low + 0.07, 0], { surface: 'paper', colour: '#b9763c', round: 0, sides: 18 }).cylinder(0.083, 0.081, 0.018, [x, low + 0.1, 0], { surface: 'paper', colour: 'blush', round: 0.007, sides: 18 });
    for (let i = 0; i < 6; i++) k.sphere(0.011, [x + Math.sin(i * TAU / 6) * 0.06, low + 0.115, Math.cos(i * TAU / 6) * 0.06], { surface: 'paper', colour: 'red' });
  }
});

const vanity = (s: Shape) => ({ w: 0.95 + 0.4 * val(s, 'width'), d: 0.48, h: 1.24 + 0.36 * val(s, 'mirror') });
piece({
  id: 'dressing-table', name: 'Dressing table', category: 'tables', mount: 'floor', price: 92, top: 0.74,
  parts: ['Table', 'Drawer fronts', 'Trim'], look: look('white', 'blush', 'sun'), printable: true, printOn: 1, printSlot: 2, ...sized(vanity),
  sliders: [{ id: 'width', name: 'Width', def: 0.45 }, { id: 'mirror', name: 'Mirror height', def: 0.5 }, { id: 'arch', name: 'Mirror shape', def: 1, low: 'Square', high: 'Oval' }],
  uses: [
    { id: 'face', label: 'Put a face on', anim: 'pose', spot: { x: 0, z: 0.6 }, face: Math.PI, gives: { purpose: 7, company: 3 }, minutes: 20 },
    { id: 'rummage', label: 'Look for the other earring', anim: 'work-hands', spot: { x: 0.2, z: 0.6 }, face: Math.PI, gives: { purpose: 6 }, minutes: 15 },
  ], tags: ['clothes'],
}, (k) => {
  const { w, d, h } = vanity(k.look.shape), paint = { surface: 'paint', colour: 0 } as const, top = 0.74, a = k.s('arch'), pw = 0.29, px = w / 2 - 0.035 - pw / 2;
  // The front edge dips in the middle to let your knees through.
  k.geometry(slab(poly([[-w / 2, d / 2, 0.05], [-w / 2, -d / 2, 0.05], [-w * 0.22, -d / 2, 0.06], [-w * 0.12, -d / 2 + 0.05, 0.08], [w * 0.12, -d / 2 + 0.05, 0.08], [w * 0.22, -d / 2, 0.06], [w / 2, -d / 2, 0.05], [w / 2, d / 2, 0.05]], 3), 0.032, 0.009, 1), { ...paint, matrix: place([0, top - 0.016, 0], [-Math.PI / 2, 0, 0]) });
  k.box([w - pw * 2 - 0.09, 0.085, d - 0.15], [0, top - 0.074, -0.02], { ...paint, shade: -0.03 });
  panel(k, [w - pw * 2 - 0.11, 0.068, 0.016], [0, top - 0.074, d / 2 - 0.09], { surface: 'paint', colour: 1 });
  k.sphere(0.013, [0, top - 0.074, d / 2 - 0.07], { surface: 'metal', colour: 2 });
  for (const s of [-1, 1]) {
    const x = s * px;
    k.box([pw, 0.36, d - 0.06], [x, top - 0.212, -0.01], { ...paint, round: 0.01 });
    for (const [y, q] of [[top - 0.095, 0.105], [top - 0.208, 0.105], [top - 0.32, 0.105]]) { panel(k, [pw - 0.03, q, 0.016], [x, y, d / 2 - 0.035], { surface: 'paint', colour: 1 }); k.box([0.075, 0.011, 0.013], [x, y, d / 2 - 0.012], { surface: 'metal', colour: 2, round: 0.004 }).box([0.045, 0.008, 0.016], [x, y, d / 2 - 0.022], { surface: 'metal', colour: 2, round: 0 }); }
    for (const z of [-1, 1]) for (const q of [-1, 1]) k.lathe([[0.012, 0], [0.009, 0.03], [0.02, 0.26], [0.024, 0.31], [0.024, 0.355]], [x + q * (pw / 2 - 0.035), 0, -0.01 + z * (d / 2 - 0.07)], { ...paint, sides: 7 });
  }
  // Tilting mirror between two posts.
  const mh = h - top - 0.075, mw = Math.min(w * 0.52, 0.56), z = -d / 2 + 0.085, my = top + 0.055 + mh / 2, r = 0.03 + a * (Math.min(mw, mh) / 2 - 0.03);
  const plan = poly([[-mw / 2, -mh / 2, r * 1.6], [mw / 2, -mh / 2, r * 1.6], [mw / 2, mh / 2, r * 1.6], [-mw / 2, mh / 2, r * 1.6]], 6), tilt: Vec = [-0.09, 0, 0];
  k.geometry(slab(plan, 0.026, 0.009), { ...paint, matrix: place([0, my, z], tilt) });
  k.geometry(slab(shrink(plan, 0.026), 0.026, 0.003, 1), { surface: 'metal', colour: 2, matrix: place([0, my, z + 0.0015], tilt) });
  k.geometry(slab(shrink(plan, 0.035), 0.026, 0.001, 1), { surface: 'screen', colour: '#b9d0da', shade: 0.12, matrix: place([0, my, z + 0.0028], tilt) });
  const l = Math.min(mw, mh) * 0.22;
  for (const [x, t] of [[-0.05, 0.045], [0.03, 0.018]]) k.extrude([[x - t / 2 - l / 2, -l], [x + t / 2 - l / 2, -l], [x + t / 2 + l / 2, l], [x - t / 2 + l / 2, l]], 0.001, [0, 0, 0], { surface: 'screen', colour: '#b9d0da', shade: 0.55, matrix: place([0, my, z + 0.0166], tilt) });
  for (const s of [-1, 1]) {
    const x = s * (mw / 2 + 0.028), up = my + 0.03;
    k.lathe([[0.022, 0], [0.022, 0.012], [0.01, 0.03], [0.013, 0.1], [0.009, up - top - 0.02], [0.015, up - top]], [x, top, z], { ...paint, sides: 9 }).sphere(0.018, [x, up + 0.012, z], { surface: 'metal', colour: 2 });
    k.cylinder(0.007, 0.007, 0.05, [x - s * 0.02, my, z], { surface: 'metal', colour: 2, rot: [0, 0, Math.PI / 2], sides: 6 });
  }
  k.box([mw + 0.1, 0.02, 0.07], [0, top + 0.01, z], { ...paint, round: 0.007 });
  // Scent and a powder pot, back out of the way.
  k.box([0.045, 0.05, 0.03], [w / 2 - 0.09, top + 0.025, -0.13], { surface: 'glass', colour: 'coral' }).box([0.04, 0.03, 0.025], [w / 2 - 0.09, top + 0.017, -0.13], { surface: 'plastic', colour: 'rose' }).sphere(0.014, [w / 2 - 0.09, top + 0.062, -0.13], { surface: 'metal', colour: 2 });
  k.lathe([[0, 0], [0.036, 0], [0.042, 0.02], [0.038, 0.036], [0.041, 0.038], [0.02, 0.054], [0, 0.057]], [-w / 2 + 0.1, top, -0.13], { surface: 'ceramic', colour: 'mint', sides: 14 }).sphere(0.009, [-w / 2 + 0.1, top + 0.062, -0.13], { surface: 'metal', colour: 2 });
});
