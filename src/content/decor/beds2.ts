import type { Kit, PartOptions } from '@/art/contracts';
import { knob, place } from '@/art/parts';
import { piece, sized, val } from '@/art/piece';
import type { Use } from '@/data/defs';
import { look } from '@/data/palette';
import { cord, gathered, poly, seat, slab, type Pt, type Vec } from './softwork';

type Shape = Record<string, number>;
const sleep = (id: string, label: string, x: number, z: number, y: number, face = 0): Use => ({ id, label, anim: 'sleep', spot: { x, z, y }, face, gives: { rest: 12 }, minutes: 480, fromChair: false });

/** Mattress with its bedclothes, head at -z. `y` is the slats. The sleeper lies 0.21 above them. */
function made(k: Kit, w: number, d: number, at: Vec, cover: PartOptions, fold: PartOptions['colour']): void {
  const [x, y, z] = at, foot = z + d / 2, start = z - d / 2 + 0.56, len = foot + 0.008 - start;
  k.box([w, 0.18, d], [x, y + 0.09, z], { surface: 'fabric', colour: 'white', round: 0.04 });
  k.box([w + 0.03, 0.17, len], [x, y + 0.117, start + len / 2], { ...cover, round: 0.045 });
  k.cushion([w + 0.042, 0.07, 0.17], [x, y + 0.174, start + 0.06], 0.25, { surface: 'fabric', colour: fold, round: 0.032 });
}
const pillow = (k: Kit, w: number, at: Vec, lean = 0.24) => k.cushion([w, 0.13, 0.36], at, 0.85, { surface: 'fabric', colour: 'white', round: 0.055, rot: [lean, 0, 0] });

const single = (s: Shape) => ({ w: 1.02, d: 2.08, h: 0.86 + 0.4 * val(s, 'head') });
piece({
  id: 'bed-single', name: 'Single bed', category: 'beds', mount: 'floor', price: 120,
  parts: ['Quilt', 'Blanket', 'Frame'], look: look('sky', 'coral', 'white'), printable: true, printSlot: 1, ...sized(single),
  sliders: [{ id: 'head', name: 'Headboard', def: 0.5 }, { id: 'foot', name: 'Footboard', def: 0.45, low: 'None', high: 'Tall' }, { id: 'under', name: 'Underneath', def: 1, low: 'Clear', high: 'Drawers' }],
  uses: [sleep('sleep', 'Turn in', 0, -0.05, 0.5)], tags: ['bed', 'soft'],
}, (k) => {
  const { w, d, h } = single(k.look.shape), paint = { surface: 'paint', colour: 2 } as const, foot = k.s('foot'), under = k.s('under') >= 0.5, side = (w - 0.09) / 2;
  // A board with an arched top between two posts, planked like a cabin door.
  const end = (z: number, top: number) => {
    const arch: Pt[] = poly([[-side, 0.24], [side, 0.24], [side, top - 0.13, 0.05], [0, top + 0.02, 0.55], [-side, top - 0.13, 0.05]], 6);
    k.geometry(slab(arch, 0.03, 0.009), { ...paint, matrix: place([0, 0, z]) });
    for (let i = -2; i <= 2; i++) k.box([0.006, top - 0.47 - Math.abs(i) * 0.018, 0.004], [i * 0.15, 0.32 + (top - 0.47 - Math.abs(i) * 0.018) / 2, z + 0.0155], { ...paint, shade: -0.22, round: 0 });
    for (const s of [-1, 1]) { k.box([0.058, top - 0.07, 0.058], [s * (w / 2 - 0.029), (top - 0.07) / 2, z], { ...paint, round: 0.012 }); k.sphere(0.034, [s * (w / 2 - 0.029), top - 0.045, z], paint); }
  };
  end(-d / 2 + 0.034, h);
  if (foot > 0.12) end(d / 2 - 0.034, 0.5 + 0.28 * foot);
  else for (const s of [-1, 1]) k.box([0.058, 0.3, 0.058], [s * (w / 2 - 0.029), 0.15, d / 2 - 0.034], { ...paint, round: 0.012 });
  k.box([w - 0.05, 0.13, d - 0.09], [0, 0.245, 0], { ...paint, round: 0.012 });
  if (under) {
    k.box([w - 0.12, 0.16, d - 0.2], [0, 0.11, 0], { ...paint, shade: -0.05 });
    for (const s of [-1, 1]) for (const z of [-1, 1]) { const m = place([s * (w / 2 - 0.05), 0.105, z * 0.44], [0, s * Math.PI / 2, 0]); k.box([0.84, 0.15, 0.018], [0, 0, 0], { ...paint, matrix: m, round: 0.006 }); for (const q of [-1, 1]) k.sphere(0.017, [q * 0.22, 0, 0.018], { surface: 'wood', colour: 'oak', matrix: m }); }
  }
  made(k, w - 0.085, d - 0.13, [0, 0.29, 0], { surface: 'fabric', colour: 0, print: true }, 'white');
  k.box([w - 0.03, 0.172, 0.42], [0, 0.415, d / 2 - 0.36], { surface: 'fabric', colour: 1, round: 0.045 });
  k.box([w - 0.027, 0.174, 0.045], [0, 0.4155, d / 2 - 0.53], { surface: 'fabric', colour: 1, shade: 0.35, round: 0.04 });
  pillow(k, 0.6, [0, 0.52, -d / 2 + 0.29]);
});

const bunk = (s: Shape) => ({ w: 1.08, d: 2.08, h: 1.7 + 0.22 * val(s, 'rail') });
piece({
  id: 'bed-bunk', name: 'Bunk bed', category: 'beds', mount: 'floor', price: 185,
  parts: ['Blankets', 'Curtain and turn-downs', 'Frame'], look: look('tide', 'marigold', 'oak'), printable: true, printSlot: 1, ...sized(bunk),
  sliders: [{ id: 'rail', name: 'Top rail', def: 0.5, low: 'Low', high: 'High' }, { id: 'bars', name: 'Bars', def: 0.4, low: 'Few', high: 'Many' }, { id: 'den', name: 'Den curtain', def: 0, low: 'None', high: 'Closed' }],
  uses: [sleep('bottom', 'Take the bottom bunk', -0.03, -0.05, 0.47), sleep('top', 'Bags the top bunk', -0.03, -0.05, 1.41)], tags: ['bed', 'child'],
}, (k) => {
  const { d, h } = bunk(k.look.shape), wood = { surface: 'wood', colour: 2 } as const, cx = -0.03, w = 1.0, X = w / 2 - 0.03, Z = d / 2 - 0.034, n = 3 + Math.round(k.s('bars') * 4), den = k.s('den');
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.box([0.06, h - 0.02, 0.06], [cx + x * X, (h - 0.02) / 2, z * Z], { ...wood, round: 0.014 });
  for (const [y, top] of [[0.24, 0.72], [1.18, h - 0.04]]) {
    for (const x of [-1, 1]) k.box([0.034, 0.13, Z * 2 - 0.05], [cx + x * X, y - 0.02, 0], { ...wood, round: 0.01 });
    k.box([X * 2, 0.02, Z * 2], [cx, y, 0], { ...wood, shade: -0.25, round: 0 });
    for (const z of [-1, 1]) {
      k.box([X * 2 - 0.05, 0.13, 0.034], [cx, y - 0.02, z * Z], { ...wood, round: 0.01 }).box([X * 2 - 0.05, 0.07, 0.03], [cx, top - 0.035, z * Z], { ...wood, round: 0.01 });
      for (let i = 0; i < n; i++) k.box([0.034, top - y - 0.1, 0.016], [cx + ((i + 0.5) / n - 0.5) * (X * 2 - 0.08), (top + y) / 2 - 0.01, z * Z], { ...wood, round: 0 });
    }
    made(k, w - 0.1, d - 0.16, [cx, y + 0.01, 0], { surface: 'fabric', colour: 0, print: true, shade: y > 1 ? 0 : 0.05 }, 1);
    pillow(k, 0.6, [cx, y + 0.23, -d / 2 + 0.28], 0.18);
  }
  // Guard rails: all along the wall side, and up to the ladder on the other.
  const gap = Z - 0.5, guard = (x: number, z0: number, z1: number) => {
    const m = Math.max(3, Math.round(((z1 - z0) / 1.95) * (n + 3)));
    k.box([0.028, 0.06, z1 - z0], [cx + x, h - 0.07, (z0 + z1) / 2], { ...wood, round: 0.009 });
    for (let i = 0; i <= m; i++) if (i || z0 > -Z + 0.1) if (i < m || z1 < Z - 0.1) k.box([0.015, h - 1.3, 0.034], [cx + x, 1.22 + (h - 1.3) / 2, z0 + 0.017 + (i / m) * (z1 - z0 - 0.034)], { ...wood, round: 0 });
  };
  guard(-X, -Z, Z); guard(X, -Z, gap);
  const lz = Z - 0.25, lx = cx + X + 0.045;
  for (const s of [-1, 1]) k.box([0.034, h - 0.12, 0.045], [lx, (h - 0.12) / 2, lz + s * 0.19], { ...wood, round: 0.01 });
  for (let i = 0; i < 4; i++) k.cylinder(0.016, 0.016, 0.36, [lx, 0.3 + i * 0.27, lz], { ...wood, rot: [Math.PI / 2, 0, 0], sides: 9 });
  if (den > 0.05) {
    const len = 0.22 + den * (Z * 2 - 0.62), z = -Z + 0.05 + len / 2;
    k.cylinder(0.008, 0.008, Z * 2 - 0.06, [cx + X - 0.05, 1.075, 0], { surface: 'metal', colour: 'ink', rot: [Math.PI / 2, 0, 0], sides: 6 });
    k.geometry(gathered(0.8, len / 2, 0.022, Math.max(3, Math.round(len / 0.12))), { surface: 'fabric', colour: 1, matrix: place([cx + X - 0.05, 1.085, z], [0, Math.PI / 2, 0]) });
  }
});

const day = (s: Shape) => ({ w: 2.08, d: 0.98, h: 0.8 + 0.28 * val(s, 'back') });
piece({
  id: 'bed-day', name: 'Daybed', category: 'beds', mount: 'floor', price: 135,
  parts: ['Cover', 'Cushions', 'Frame'], look: look('cream', 'lagoon', 'walnut'), printable: true, printSlot: 1, ...sized(day),
  sliders: [{ id: 'back', name: 'Back height', def: 0.5 }, { id: 'cushions', name: 'Cushions', def: 0.7, low: 'A bolster', high: 'A pile' }, { id: 'under', name: 'Underneath', def: 0, low: 'Clear', high: 'Spare bed' }],
  uses: [sleep('sleep', 'Bed down for the night', 0, 0.06, 0.48, Math.PI / 2), { ...sleep('nap', 'Have a nap', 0, 0.06, 0.48, Math.PI / 2), gives: { rest: 15 }, minutes: 90 }, ...[-0.4, 0.4].map((x, i) => seat(`seat${i}`, x, 0.2, 0.48))], tags: ['bed', 'sofa', 'soft'],
}, (k) => {
  const { w, d, h } = day(k.look.shape), wood = { surface: 'wood', colour: 2 } as const, c = k.s('cushions'), Z = d / 2 - 0.035, X = w / 2 - 0.035, arm = h - 0.14;
  for (const s of [-1, 1]) {
    k.lathe([[0.024, 0], [0.019, 0.05], [0.03, 0.17], [0.03, 0.36], [0.02, 0.41], [0.028, arm - 0.1], [0.022, arm - 0.03]], [s * X, 0, Z], { ...wood, sides: 9 });
    k.lathe([[0.024, 0], [0.019, 0.05], [0.03, 0.17], [0.03, 0.36], [0.02, 0.41], [0.028, h - 0.15], [0.02, h - 0.07]], [s * X, 0, -Z], { ...wood, sides: 9 });
    k.sphere(0.033, [s * X, h - 0.036, -Z], wood);
    // The end rail sweeps down from the back post and scrolls over the front one.
    cord(k, [[s * X, h - 0.1, -Z], [s * X, arm + 0.035, -Z * 0.4], [s * X, arm, Z * 0.3], [s * X, arm - 0.005, Z], [s * X, arm - 0.045, Z + 0.035]], 0.024, 11, wood, 8);
    k.box([0.034, 0.12, Z * 2], [s * X, 0.25, 0], { ...wood, round: 0.01 });
    for (let i = 1; i < 7; i++) { const z = -Z + (i / 7) * Z * 2, top = arm + 0.04 * Math.max(0, -z / Z); k.cylinder(0.009, 0.009, top - 0.3, [s * X, 0.3 + (top - 0.3) / 2, z], { ...wood, sides: 6, open: true }); }
  }
  k.box([X * 2, 0.12, 0.034], [0, 0.25, Z - 0.01], { ...wood, round: 0.01 }).box([X * 2, 0.12, 0.034], [0, 0.25, -Z], { ...wood, round: 0.01 });
  k.geometry(slab(poly([[-X, h - 0.17], [X, h - 0.17], [X, h - 0.1, 0.05], [X * 0.45, h - 0.06, 0.2], [0, h + 0.03, 0.35], [-X * 0.45, h - 0.06, 0.2], [-X, h - 0.1, 0.05]], 4), 0.034, 0.011), { ...wood, matrix: place([0, 0, -Z]) });
  for (let i = 1; i < 15; i++) k.cylinder(0.009, 0.009, h - 0.46, [-X + (i / 15) * X * 2, 0.3 + (h - 0.46) / 2, -Z], { ...wood, sides: 6, open: true });
  k.box([X * 2 - 0.05, 0.19, Z * 2 - 0.05], [0, 0.375, 0], { surface: 'fabric', colour: 0, print: true, round: 0.055 });
  if (k.s('under') >= 0.5) { k.box([X * 2 - 0.12, 0.15, d - 0.13], [0, 0.105, 0.04], { ...wood, round: 0.01, shade: -0.06 }); for (const s of [-1, 1]) knob(k, s * 0.42, 0.11, d / 2 - 0.026, 'sun', 0.018); }
  k.cylinder(0.085, 0.085, d - 0.2, [-X + 0.12, 0.545, 0], { surface: 'fabric', colour: 1, rot: [Math.PI / 2, 0, 0], round: 0.03, sides: 13 });
  const pad = (x: number, q: number, shade: number, yaw: number) => k.cushion([q, q, 0.13], [0, q / 2, 0], 0.8, { surface: 'fabric', colour: 1, shade, round: 0.045, matrix: place([x, 0.48, -Z + 0.18], [-0.28, yaw, 0]) });
  if (c > 0.2) k.cylinder(0.085, 0.085, d - 0.2, [X - 0.12, 0.545, 0], { surface: 'fabric', colour: 1, rot: [Math.PI / 2, 0, 0], round: 0.03, sides: 13 });
  const big = Math.min(0.38, h - 0.47);
  if (c > 0.35) { pad(-0.52, big, 0.35, 0.08); pad(0.52, big, 0.35, -0.08); }
  if (c > 0.65) pad(0.02, big + 0.01, 0, 0.03);
  if (c > 0.85) pad(-0.26, 0.28, 0.6, 0.1);
});

const poster = (s: Shape) => ({ w: 1.5 + 0.35 * val(s, 'width'), d: 2.16, h: 1.95 + 0.35 * val(s, 'height') });
piece({
  id: 'bed-poster', name: 'Four-poster', category: 'beds', mount: 'floor', price: 320,
  parts: ['Drapes', 'Bedspread', 'Frame'], look: look('sage', 'cream', 'walnut'), printable: true, printSlot: 1, ...sized(poster),
  sliders: [{ id: 'width', name: 'Width', def: 0.5 }, { id: 'height', name: 'Height', def: 0.5 }, { id: 'drapes', name: 'Drapes', def: 0.25, low: 'Tied back', high: 'Half drawn' }],
  uses: [-0.36, 0.36].map((x, i) => sleep(`side${i}`, i ? 'Sleep on the right' : 'Sleep on the left', x, -0.05, 0.53)), tags: ['bed', 'soft'],
}, (k) => {
  const { w, d, h } = poster(k.look.shape), wood = { surface: 'wood', colour: 2 } as const, q = k.s('drapes'), X = w / 2 - 0.04, Z = d / 2 - 0.04, cloth = { surface: 'fabric', colour: 0, print: true } as const;
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.lathe([[0.034, 0], [0.04, 0.42], [0.024, 0.47], [0.036, 0.6], [0.02, h - 0.5], [0.026, h - 0.09], [0.034, h - 0.05], [0, h]], [x * X, 0, z * Z], { ...wood, sides: 9 });
  for (const s of [-1, 1]) {
    k.box([0.04, 0.16, Z * 2], [s * X, 0.28, 0], { ...wood, round: 0.012 }).box([0.04, 0.06, Z * 2], [s * X, h - 0.09, 0], { ...wood, round: 0 }).box([X * 2, 0.06, 0.04], [0, h - 0.09, s * Z], { ...wood, round: 0 });
  }
  k.box([X * 2, 0.16, 0.04], [0, 0.28, Z], { ...wood, round: 0.012 }).box([X * 2, 0.02, Z * 2], [0, 0.27, 0], { ...wood, shade: -0.25, round: 0 });
  k.geometry(slab(poly([[-X, 0.2], [X, 0.2], [X, 0.98, 0.04], [X * 0.5, 1.02, 0.2], [0, 1.18, 0.4], [-X * 0.5, 1.02, 0.2], [-X, 0.98, 0.04]], 4), 0.034, 0.011), { ...wood, matrix: place([0, 0, -Z]) });
  made(k, X * 2 - 0.07, d - 0.17, [0, 0.31, 0.01], { surface: 'fabric', colour: 1 }, 'white');
  k.box([X * 2 - 0.02, 0.185, 0.36], [0, 0.424, Z - 0.42], { ...cloth, round: 0.045 });
  for (const s of [-1, 1]) pillow(k, 0.6, [s * X * 0.47, 0.55, -Z + 0.29], 0.3);
  k.cushion([0.3, 0.28, 0.11], [0, 0.63, -Z + 0.42], 0.8, { ...cloth, rot: [-0.45, 0, 0.03], round: 0.045 }); // Between the two sleepers.
  // A short frill all round, then a drape at each corner.
  const skirt = (len: number, at: Vec, turn: number) => k.geometry(gathered(0.17, len / 2, 0.014, Math.round(len / 0.2)), { ...cloth, shade: 0.05, matrix: place(at, [0, turn, 0]) });
  skirt(X * 2 - 0.03, [0, h - 0.1, Z], 0); for (const s of [-1, 1]) skirt(Z * 2 - 0.03, [s * X, h - 0.1, 0], Math.PI / 2);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const deep = 0.13 + 0.24 * q, tie = Math.max(0, 0.6 - q * 0.65), long = h - 0.42;
    k.geometry(gathered(long, deep, 0.013, 2 + Math.round(q * 5), 0.52, tie), { ...cloth, matrix: place([x * (X - 0.03), h - 0.1, z * (Z - 0.03 - deep)], [0, Math.PI / 2, 0]) });
    if (tie > 0.05) k.lathe([[0.9, -0.018], [1, 0], [0.9, 0.018]], [0, 0, 0], { surface: 'fabric', colour: 1, sides: 12, matrix: place([x * (X - 0.03), h - 0.1 - long * 0.52, z * (Z - 0.03 - deep)], [0, 0, 0], 'YXZ', [0.032, 1, deep * (1.03 - tie) + 0.008]) });
  }
});
