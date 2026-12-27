import { SphereGeometry } from 'three';
import type { Kit, PartOptions } from '@/art/contracts';
import { blade, place } from '@/art/parts';
import { piece, sized, val } from '@/art/piece';
import { Tris } from '@/art/shapes';
import { rng } from '@/core/util';
import type { Use } from '@/data/defs';
import { look } from '@/data/palette';
import { barrel, beam, bloom, cloth, core, dome, leaves, pipe, rod, shape, type Spot, type V } from './plants2';

type S = Record<string, number>;
const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos;
const seat = (id: string, x: number, z: number, y: number, extra: Partial<Use> = {}): Use => ({ id, label: 'Sit down', anim: 'sit-relax', spot: { x, z, y }, face: 0, gives: { rest: 14 }, minutes: 60, fromChair: false, ...extra });
const stand = (id: string, label: string, anim: string, x: number, z: number, gives: Use['gives'], minutes: number, face = Math.PI): Use => ({ id, label, anim, spot: { x, z }, face, gives, minutes });

const sling = (s: S) => ({ w: 0.62 + 0.28 * val(s, 'width'), d: 0.92 + 0.36 * val(s, 'lean'), h: 1.08 - 0.28 * val(s, 'lean') });
piece({
  id: 'deckchair', name: 'Deckchair', category: 'outdoor', mount: 'floor', price: 26,
  parts: ['Sling', 'Frame', 'Headrest'], look: look('coral', 'oak', 'cream'), printable: true, printSlot: 2, ...sized(sling),
  sliders: [{ id: 'width', name: 'Width', def: 0.35, low: 'For one', high: 'Roomy' }, { id: 'lean', name: 'Lean', def: 0.5, low: 'Upright', high: 'Nearly flat' }, { id: 'pillow', name: 'Headrest', def: 0.5, low: 'Slim', high: 'Plump' }],
  uses: [seat('sit', 0, 0.06, 0.37, { label: 'Put your feet up', gives: { rest: 16 } }), seat('read', 0, 0.06, 0.37, { label: 'Read in the sun', anim: 'read', gives: { rest: 9, purpose: 7 }, minutes: 75 })], tags: ['outdoor', 'soft'],
}, (k) => {
  const { w, d, h } = sling(k.look.shape), x = w / 2 - 0.02, xi = x - 0.042, wood = { surface: 'wood', colour: 1, round: 0.006 } as const, bz = -d / 2 + 0.02, fz = d / 2 - 0.03, by = h - 0.05, p = k.s('pillow');
  for (const s of [-1, 1]) {
    beam(k, [s * x, 0.012, fz - 0.05], [s * x, by + 0.02, bz], 0.032, 0.05, wood); beam(k, [s * xi, 0.012, bz + 0.09], [s * xi, 0.43, fz], 0.032, 0.05, { ...wood, shade: -0.05 });
    // Prop from the back rail down to the notches.
    beam(k, [s * (x + 0.002), by * 0.7, bz * 0.5], [s * (xi - 0.0), 0.05, bz + 0.1], 0.022, 0.036, { ...wood, shade: -0.08 });
    k.cylinder(0.012, 0.012, 0.09, [s * (x - 0.018), 0.225, 0.01], { surface: 'metal', colour: 'slate', rot: [0, 0, Math.PI / 2] });
  }
  for (const [y, z, l] of [[by, bz + 0.012, x], [0.405, fz - 0.005, xi], [0.075, fz - 0.11, x], [0.06, bz + 0.14, xi]]) k.cylinder(0.017, 0.017, l * 2, [0, y, z], { ...wood, rot: [0, 0, Math.PI / 2], sides: 10 });
  // The cloth hangs in one curve between the two top bars. The low part stays put, so whoever sits here does too.
  const F: V = [0, 0.424, fz], B: V = [0, by + 0.018, bz + 0.012], C: V = [0, 0.13, -0.1], half = xi - 0.03;
  const at = (v: number): V => { const q = 1 - v; return [0, q * q * F[1] + 2 * q * v * C[1] + v * v * B[1], q * q * F[2] + 2 * q * v * C[2] + v * v * B[2]]; };
  cloth(k, (u, v) => { const c = at(v), s = u * 2 - 1; return [s * half * (1 - 0.05 * sin(v * Math.PI)), c[1] - 0.022 * (1 - s * s) * sin(v * Math.PI), c[2]]; }, 6, 14, [half * 2, 1.35], { surface: 'fabric', colour: 0, print: true }, { back: { shade: -0.12 }, thick: 0.006, chunk: 1 });
  for (const c of [F, B]) k.cylinder(0.0225, 0.0225, half * 2, [0, c[1] - 0.02, c[2] - 0.002], { surface: 'fabric', colour: 0, print: true, rot: [0, 0, Math.PI / 2], sides: 10 });
  const c = at(0.83), n = at(0.93), a = Math.atan2(n[2] - c[2], n[1] - c[1]); k.cushion([half * 1.75, 0.17, 0.05 + 0.055 * p], [0, c[1] + 0.01 * p, c[2] + 0.03 + 0.02 * p], 0.7, { surface: 'fabric', colour: 2, rot: [a, 0, 0] });
  for (const s of [-1, 1]) k.box([0.022, 0.16, 0.006], [s * half * 0.6, c[1] + 0.13, c[2] - 0.075 * Math.tan(-a) * 0.9], { surface: 'fabric', colour: 2, shade: -0.12, rot: [a, 0, 0], round: 0 });
});

const swing = (s: S) => ({ w: 2.5 + 0.5 * val(s, 'length'), d: 0.98, h: 1.2 });
piece({
  id: 'hammock', name: 'Hammock', category: 'outdoor', mount: 'floor', price: 88,
  parts: ['Cloth', 'Frame', 'Pillow and fringe'], look: look('tide', 'oak', 'cream'), printable: true, printSlot: 2, ...sized(swing),
  sliders: [{ id: 'length', name: 'Length', def: 0.4 }, { id: 'sag', name: 'Hang', def: 0.5, low: 'Taut', high: 'Deep' }, { id: 'fringe', name: 'Fringe', def: 0.5, low: 'Neat', high: 'Long' }],
  // Not `sleep`: residents would then take it for a bed and spend the night out here.
  uses: [seat('doze', -0.14, 0, 0.48, { label: 'Doze a while', anim: 'sit-doze', face: Math.PI / 2, gives: { rest: 18 }, minutes: 90 }), seat('read', 0.05, 0.1, 0.48, { label: 'Read and sway', anim: 'read', gives: { rest: 10, purpose: 7 }, minutes: 75 })], tags: ['outdoor', 'soft'],
}, (k) => {
  const { w } = swing(k.look.shape), E = w / 2 - 0.03, L = E - 0.42, rise = 0.12 + 0.24 * k.s('sag'), wood = { surface: 'wood', colour: 1 } as const, rope = { surface: 'fabric', colour: 'sand', sides: 5 } as const, half = 0.39;
  // One long bow of bent timber on two feet.
  pipe(k, Array.from({ length: 21 }, (_, i): V => { const t = i / 10 - 1; return [t * E, 0.085 + 1.06 * Math.abs(t) ** 2.7, 0]; }), (t) => 0.043 - 0.014 * Math.abs(t * 2 - 1), wood, 8);
  for (const s of [-1, 1]) { k.box([0.085, 0.05, 0.94], [s * 0.52, 0.025, 0], { ...wood, round: 0.014 }).box([0.1, 0.1, 0.1], [s * 0.52, 0.08, 0], { ...wood, round: 0.014, shade: -0.06 }); k.sphere(0.034, [s * E, 1.15, 0], wood); }
  const y0 = 0.45, top = y0 + rise + 0.055;
  const f = (u: number, v: number): V => { const s = u * 2 - 1, q = v * 2 - 1; return [s * L, y0 + rise * s * s + 0.055 * q * q * (1 + s * s * 0) , -q * half * (1 - 0.07 * (1 - s * s))]; };
  cloth(k, f, 14, 8, [L * 2.08, half * 2], { surface: 'fabric', colour: 0, print: true }, { back: { shade: -0.1 }, thick: 0.007, chunk: 1 });
  for (const s of [-1, 1]) {
    k.cylinder(0.019, 0.019, half * 2 + 0.08, [s * (L + 0.012), top - 0.004, 0], { ...wood, rot: [Math.PI / 2, 0, 0], sides: 10 });
    const ring: V = [s * (E - 0.1), 1.075, 0]; for (let i = 0; i < 7; i++) rod(k, [s * (L + 0.012), top + 0.008, (i / 3 - 1) * half * 0.94], ring, 0.0048, rope);
    rod(k, ring, [s * (E - 0.008), 1.13, 0], 0.008, { surface: 'metal', colour: 'slate', sides: 6 }); k.sphere(0.02, ring, { surface: 'metal', colour: 'slate' });
    // Knotted fringe: points that hang from both long sides.
    const drop = 0.03 + 0.17 * k.s('fringe'), n = 44, t = new Tris(), side: V = [0, 0.15, s];
    for (let i = 0; i < n; i++) { const a = f((i + 0.06) / n, s > 0 ? 0 : 1), b = f((i + 0.94) / n, s > 0 ? 0 : 1), m: V = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - drop, a[2] + s * 0.012]; t.quad([a[0], a[1] + 0.004, a[2] + s * 0.004], [b[0], b[1] + 0.004, b[2] + s * 0.004], [m[0] + 0.006, m[1], m[2]], [m[0] - 0.006, m[1], m[2]], side); }
    k.geometry(t.build(), { surface: 'leaf', colour: 2 });
  }
  const px = -L * 0.74, slope = Math.atan2(2 * rise * (px / L), L); k.cushion([0.3, 0.1, 0.52], [px, y0 + rise * (px / L) ** 2 + 0.062, 0], 0.8, { surface: 'fabric', colour: 2, rot: [0, 0, slope] });
});

const shadeR = (s: S) => 0.98 + 0.32 * val(s, 'size');
const parasol = (s: S) => { const w = shadeR(s) * 2 * 0.98; return { w, d: w, h: 2.3 }; };
/** The canopy hangs over its own stools, so the piece keeps the whole shaded circle to itself. */
piece({
  id: 'parasol-table', name: 'Parasol table', category: 'outdoor', mount: 'floor', price: 120, top: 0.72,
  parts: ['Parasol', 'Trim and pads', 'Table and stools'], look: look('marigold', 'white', 'oak'), printable: true, printSlot: 1, ...sized(parasol),
  sliders: [{ id: 'size', name: 'Shade', def: 0.4, low: 'Neat', high: 'Wide' }, { id: 'frill', name: 'Frill', def: 0.45, low: 'Plain', high: 'Deep' }, { id: 'stools', name: 'Stools', def: 1, low: 'Two', high: 'Four' }],
  uses: [
    { ...seat('left', -0.72, 0, 0.47, { label: 'Have a drink in the shade', anim: 'drink', gives: { rest: 9, company: 9 }, minutes: 45 }), face: Math.PI / 2 },
    { ...seat('right', 0.72, 0, 0.47, { label: 'Have lunch outside', anim: 'eat', gives: { rest: 12, company: 7 }, minutes: 40 }), face: -Math.PI / 2 },
  ], tags: ['outdoor'],
}, (k) => {
  const R = shadeR(k.look.shape), wood = { surface: 'wood', colour: 2 } as const, y = 1.93, rise = 0.3, n = 8, step = TAU / n, chord = 2 * R * sin(step / 2), slant = Math.hypot(R, rise);
  // Table: slatted round top with a band, on a pedestal.
  const r = 0.46; for (let i = 0; i < 7; i++) { const z = (i - 3) * 0.128, l = Math.sqrt(r * r - (Math.abs(z) + 0.02) ** 2) * 2; k.box([l, 0.026, 0.12], [0, 0.707, z], { ...wood, round: 0, shade: i % 2 ? -0.05 : 0.02 }); }
  k.lathe([[r - 0.01, 0.655], [r + 0.008, 0.655], [r + 0.012, 0.66], [r + 0.012, 0.714], [r + 0.006, 0.72], [r - 0.012, 0.72], [r - 0.012, 0.69]], [0, 0, 0], { ...wood, sides: 28 }); k.cylinder(r - 0.01, r - 0.01, 0.01, [0, 0.688, 0], { ...wood, shade: -0.55, round: 0, sides: 16 });
  k.lathe([[0, 0], [0.25, 0], [0.26, 0.02], [0.24, 0.045], [0.08, 0.075], [0.045, 0.14], [0.04, 0.6], [0.1, 0.68], [0.1, 0.69]], [0, 0, 0], { ...wood, shade: -0.05, sides: 14 });
  k.cylinder(0.019, 0.019, y + rise - 0.62, [0, (y + rise + 0.68) / 2, 0], { ...wood, sides: 10 }); k.sphere(0.034, [0, y + rise + 0.032, 0], wood); k.cylinder(0.034, 0.034, 0.05, [0, y - 0.16, 0], { surface: 'metal', colour: 'pebble', sides: 10 });
  // Eight gores pulled tight between the ribs, dipping a little in the middle of each.
  const frill = 0.05 + 0.15 * k.s('frill');
  const rim = (u: number) => (R * cos(step / 2)) / cos((u - 0.5) * step) * (1 - 0.02 * sin(u * Math.PI));
  for (let i = 0; i < n; i++) {
    const a0 = (i - 0.5) * step;
    cloth(k, (u, v) => { const a = a0 + u * step, q = rim(u) * (1 - v * 0.985); return [sin(a) * q, y + rise * (v + 0.17 * sin(v * Math.PI)) - 0.03 * sin(u * Math.PI) * (1 - v), cos(a) * q]; }, 4, 4, [1, 1], { surface: 'fabric', colour: 0, print: true }, { back: { shade: -0.16 }, thick: 0.006, chunk: 2, uv: (u, v) => [(u - 0.5) * chord * (1 - v), v * slant] });
    cloth(k, (u, v) => { const a = a0 + u * step, q = rim(u) + 0.004, low = 0.62 + 0.38 * Math.abs(sin(u * TAU)) ** 0.7; return [sin(a) * (q + 0.012 * (1 - v)), y - 0.03 * sin(u * Math.PI) + 0.006 - frill * low * (1 - v), cos(a) * (q + 0.012 * (1 - v))]; }, 6, 1, [chord, frill], { surface: 'fabric', colour: 1 }, { back: { shade: -0.12 }, thick: 0.005 });
    const s = sin(a0), c = cos(a0); rod(k, [s * 0.03, y + rise - 0.02, c * 0.03], [s * (R - 0.012), y - 0.012, c * (R - 0.012)], 0.0065, { ...wood, sides: 5 }); rod(k, [s * 0.03, y - 0.15, c * 0.03], [s * R * 0.5, y + rise * 0.56, c * R * 0.5], 0.006, { ...wood, sides: 5 });
  }
  const four = k.s('stools') > 0.34 ? (k.s('stools') > 0.67 ? 4 : 3) : 2, spots: [number, number][] = [[-0.74, 0], [0.74, 0], [0, 0.74], [0, -0.74]];
  for (const [x, z] of spots.slice(0, four)) {
    k.cylinder(0.165, 0.158, 0.034, [x, 0.415, z], { ...wood, round: 0, sides: 16 }); k.lathe([[0.158, 0], [0.166, 0.014], [0.146, 0.038], [0, 0.046]], [x, 0.43, z], { surface: 'fabric', colour: 1, sides: 16 });
    for (let i = 0; i < 4; i++) { const a = (i + 0.5) * Math.PI / 2, s = sin(a), c = cos(a); rod(k, [x + s * 0.165, 0, z + c * 0.165], [x + s * 0.115, 0.4, z + c * 0.115], 0.012, { ...wood, sides: 5 }, 0.0155); }
    for (const e of [0, 1]) k.box([0.205, 0.018, 0.014], [x, 0.16 + e * 0.02, z], { ...wood, rot: [0, e ? Math.PI / 4 : -Math.PI / 4, 0], round: 0 });
  }
});

/** One tongue of flame, leaning and twisting as it rises. */
function flame(k: Kit, x: number, z: number, y: number, h: number, r: number, ph: number, colour: PartOptions['colour'], shade: number): void {
  const t = new Tris(), n = 7, rows = 7, R = (s: number) => r * Math.min(1, (s + 0.12) * 3.4) * (1 - s) ** 0.75, c = (s: number): [number, number] => [x * (1 - 0.45 * s) + sin(s * 4.2 + ph) * r * 0.55 * s, z * (1 - 0.45 * s) + cos(s * 3.6 + ph) * r * 0.45 * s];
  const p = (s: number, i: number): V => { const a = (i / n) * TAU + s * 1.2, [cx, cz] = c(s); return [cx + sin(a) * R(s), y + s * h, cz + cos(a) * R(s)]; }, m = (s: number, i: number): V => { const a = (i / n) * TAU + s * 1.2; return [sin(a), s * 0.6 - 0.1, cos(a)]; };
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const a = j / rows, b = (j + 1) / rows; t.quad(p(a, i), p(a, i + 1), p(b, i + 1), p(b, i), m(a, i), m(a, i + 1), m(b, i + 1), m(b, i)); }
  k.geometry(t.build(), { surface: 'glow', colour, shade });
}
const fire = (s: S) => { const w = 0.66 + 0.34 * val(s, 'width'); return { w, d: w, h: 0.2 + 0.24 * val(s, 'legs') + 0.24 + 0.36 * val(s, 'fire') }; };
piece({
  id: 'fire-bowl', name: 'Fire bowl', category: 'outdoor', mount: 'floor', price: 64,
  parts: ['Bowl', 'Legs', 'Flames'], look: look('slate', 'ink', '#f08a2c'), ...sized(fire),
  sliders: [{ id: 'width', name: 'Bowl', def: 0.45, low: 'Small', high: 'Wide' }, { id: 'legs', name: 'Legs', def: 0.4, low: 'Low', high: 'Tall' }, { id: 'fire', name: 'Fire', def: 0.6, low: 'Glowing', high: 'Roaring' }],
  uses: [stand('warm', 'Warm your hands', 'work-hands', 0, 0.78, { rest: 11, company: 4 }, 25), stand('tale', 'Tell a story by the fire', 'talk', -0.78, 0, { company: 13, rest: 3 }, 35, Math.PI / 2)], tags: ['outdoor', 'light'],
}, (k) => {
  const { w } = fire(k.look.shape), R = w / 2 - 0.05, lip = 0.2 + 0.24 * k.s('legs'), deep = 0.15, f = k.s('fire'), steel = { surface: 'metal', colour: 0 } as const, iron = { surface: 'metal', colour: 1 } as const, y = lip - 0.055;
  k.lathe([[0, 0], [R * 0.36, 0.004], [R * 0.7, deep * 0.3], [R * 0.93, deep * 0.72], [R, deep], [R + 0.035, deep + 0.004], [R + 0.035, deep + 0.014], [R - 0.012, deep + 0.014], [R * 0.9, deep * 0.74]], [0, lip - deep, 0], { ...steel, sides: 26 });
  k.lathe([[R * 0.9, 0.03], [R * 0.6, 0.012], [0, 0]], [0, y - 0.02, 0], { surface: 'rubber', colour: '#2b2422', sides: 20 });
  for (let i = 0; i < 3; i++) { const a = i * TAU / 3, s = sin(a), c = cos(a); pipe(k, [[s * (R + 0.03), 0.012, c * (R + 0.03)], [s * R * 0.94, lip * 0.35, c * R * 0.94], [s * R * 0.86, lip - deep * 0.62, c * R * 0.86]], 0.0135, iron, 7); k.sphere(0.02, [s * (R + 0.03), 0.014, c * (R + 0.03)], { ...iron, squash: [1.3, 0.7, 1.3] }); }
  for (const s of [-1, 1]) pipe(k, Array.from({ length: 7 }, (_, i): V => { const a = (i / 6) * Math.PI; return [s * (R + 0.02 + sin(a) * 0.045), lip - 0.01, cos(a) * 0.075]; }), 0.0085, iron, 5);
  // Logs leaning together over embers.
  for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + 0.35, s = sin(a), c = cos(a), q = R * 0.72, up = 0.085 + 0.05 * (i % 2); rod(k, [s * q, y + 0.022, c * q], [-s * 0.02, y + up + 0.045, -c * 0.02], 0.03, { surface: 'wood', colour: i % 2 ? 'walnut' : 'bark', sides: 8 }, 0.034); k.cylinder(0.025, 0.025, 0.006, [s * (q + 0.002), y + 0.021, c * (q + 0.002)], { surface: 'wood', colour: 'sand', rot: [Math.PI / 2 - 0.3, a, 0], sides: 8, round: 0 }); }
  const rand = rng(3); for (let i = 0; i < 9; i++) { const a = i * 2.4, q = R * 0.5 * Math.sqrt((i + 1) / 9); k.sphere(0.021 + rand() * 0.0035, [sin(a) * q, y + 0.018, cos(a) * q], { surface: 'glow', colour: 2, shade: -0.45 + rand() * 0.35, squash: [1, 0.7, 1] }); }
  const H = 0.27 + 0.36 * f, base = y + 0.02, fr = 0.066 + 0.05 * f;
  flame(k, 0, 0, base, H, fr, 0.4, 2, 0);
  for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + 0.5; flame(k, sin(a) * R * 0.34, cos(a) * R * 0.34, base, H * (0.52 + 0.2 * ((i * 0.618) % 1)), fr * 0.62, i * 1.7, 2, i % 2 ? -0.12 : -0.02); }
  for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + 0.6; flame(k, sin(a) * R * 0.2 + 0.0, cos(a) * R * 0.2 + 0.03, base, H * 0.55, fr * 0.46, i * 2.2 + 1, '#ffdf7e', 0); }
  k.anchor('light', [0, base + H * 0.6, 0], { colour: '#ffb066', power: 0.8 + 0.7 * f, reach: 3 + 1.5 * f });
});

const pots = (s: S) => { const n = 1 + Math.round(val(s, 'pots') * 2), q = 0.85 + 0.3 * val(s, 'size'), pw = 0.62 * q; return { n, q, pw, w: n === 3 ? pw * 2 + 0.04 : pw + 0.06, d: 0.46 * q + 0.24, h: (n > 1 ? 2 : 1) * 0.385 * q + 0.01 }; };
/** A crab pot: slatted floor, three hoops, laths and netting, with the way in at each end. */
function creel(k: Kit, x: number, y: number, z: number, q: number, turn: number, seed: number): void {
  const m = place([x, y, z], [0, turn, 0], 'YXZ', [q, q, q]), W = 0.29, D = 0.205, H = 0.31, y0 = 0.055, wood = { surface: 'wood', colour: 1, matrix: m, round: 0 } as const, net = { surface: 'leaf', colour: 0, matrix: m } as const, arc = (a: number, X: number, out = 0): V => { const c = cos(a), s = sin(a); return [X, y0 + (H + out) * Math.max(0, s) ** 0.8, (D + out) * Math.sign(c) * Math.abs(c) ** 0.7]; };
  for (const s of [-1, 1]) k.box([W * 2 + 0.03, 0.035, 0.035], [0, 0.0175, s * (D - 0.035)], wood);
  for (let i = 0; i < 7; i++) k.box([0.05, 0.018, D * 2 + 0.03], [(i - 3) * 0.093, 0.044, 0], { ...wood, shade: i % 2 ? -0.06 : 0.02, round: 0 });
  for (const X of [-W, 0, W]) pipe(k, Array.from({ length: 10 }, (_, i) => arc((i / 9) * Math.PI, X)), 0.0125, wood, 4);
  for (const a of [0.42, 1.15, Math.PI - 1.15, Math.PI - 0.42]) { const p = arc(a, 0, 0.008); k.box([W * 2 + 0.03, 0.022, 0.011], [0, p[1], p[2]], { ...wood, rot: [a < 1.57 ? a - Math.PI / 2 + 0.25 : a - Math.PI / 2 - 0.25, 0, 0], round: 0, matrix: m }); }
  const t = new Tris(), nx = 7, na = 7, th = 0.0046, strand = (a: V, b: V, n: V) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], s: V = [dy * n[2] - dz * n[1], dz * n[0] - dx * n[2], dx * n[1] - dy * n[0]], l = Math.hypot(...s) / th, o: V = [s[0] / l, s[1] / l, s[2] / l]; t.quad([a[0] - o[0], a[1] - o[1], a[2] - o[2]], [a[0] + o[0], a[1] + o[1], a[2] + o[2]], [b[0] + o[0], b[1] + o[1], b[2] + o[2]], [b[0] - o[0], b[1] - o[1], b[2] - o[2]], n); };
  for (let i = 0; i < nx; i++) for (let j = 0; j < na; j++) { const x0 = -W + (i / nx) * W * 2, x1 = x0 + (W * 2) / nx, a0 = 0.02 + (j / na) * (Math.PI - 0.04), a1 = 0.02 + ((j + 1) / na) * (Math.PI - 0.04), n: V = [0, sin((a0 + a1) / 2), cos((a0 + a1) / 2)]; strand(arc(a0, x0), arc(a1, x1), n); strand(arc(a1, x0), arc(a0, x1), n); }
  for (const s of [-1, 1]) {
    const eye = Array.from({ length: 7 }, (_, i): V => [s * (W - 0.07), y0 + 0.13 + sin((i / 7) * TAU) * 0.06, cos((i / 7) * TAU) * 0.06]); pipe(k, eye, 0.008, { ...wood, shade: 0.1 }, 3, true);
    for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU, h: V = [s * W, 0, 0], u = a < Math.PI ? arc(a, s * W) : [s * W, y0, (D * (a - Math.PI * 1.5)) / (Math.PI / 2)] as V, b = Math.round((i / 14) * 7) % 7; h[1] = u[1]; h[2] = u[2]; strand(h, eye[b], [s, 0.2, 0]); }
  }
  k.geometry(t.build(), { ...net, shade: (seed % 3) * 0.05 });
}
piece({
  id: 'crab-pots', name: 'Crab pots', category: 'outdoor', mount: 'floor', price: 30,
  parts: ['Netting', 'Frame', 'Buoys'], look: look('lagoon', 'sand', 'orange'), ...sized((s) => { const { w, d, h } = pots(s); return { w, d, h }; }),
  sliders: [{ id: 'pots', name: 'Pots', def: 1, low: 'One', high: 'Three' }, { id: 'size', name: 'Size', def: 0.5 }, { id: 'buoys', name: 'Buoys', def: 0.6, low: 'One', high: 'A bunch' }],
  uses: [stand('mend', 'Mend the nets', 'work-hands', 0, 0.66, { purpose: 15, rest: 3 }, 50)], tags: ['outdoor', 'fish'],
}, (k) => {
  const { n, q, pw, w, d } = pots(k.look.shape), z = -d / 2 + 0.225 * q + 0.012, up = 0.378 * q, b = 1 + Math.round(k.s('buoys') * 3), front = d / 2, rope = { surface: 'fabric', colour: '#d8c49a' } as const, x0 = 0;
  if (n === 3) { creel(k, -pw / 2 - 0.01, 0, z, q, 0.02, 1); creel(k, pw / 2 + 0.01, 0, z, q, -0.03, 2); creel(k, 0.03, up, z, q, 0.09, 3); } else { creel(k, x0, 0, z, q, 0, 1); if (n > 1) creel(k, x0, up, z, q, 0.08, 3); }
  // A coil of rope, and buoys on short lines from it.
  const cx = -w * 0.2, cz = front - 0.105; for (let j = 0; j < 2; j++) pipe(k, Array.from({ length: 12 }, (_, i): V => { const a = (i / 12) * TAU + j, r = 0.082 - j * 0.013; return [cx + sin(a) * r, 0.013 + j * 0.018, cz + cos(a) * r]; }), 0.0125, { ...rope, shade: j * 0.05 - 0.06 }, 4, true);
  const at = [[w * 0.16, 0], [w * 0.33, 0.012], [w * 0.015, 0.03], [w * 0.245, 0.075]];
  for (let i = 0; i < b; i++) {
    const [x, y] = [at[i][0], i === 3 ? 0.15 : 0.066], bz = i === 3 ? cz + 0.0 : cz + 0.02, tilt: V = [1.2, i * 0.9 - 0.8, 0], m = place([x, y, bz], tilt);
    k.lathe([[0, -0.078], [0.026, -0.074], [0.056, -0.04], [0.066, 0], [0.056, 0.038], [0.022, 0.075], [0, 0.09]], [0, 0, 0], { surface: 'plastic', colour: 2, shade: i === 2 ? 0.1 : 0, sides: 9, matrix: m }); k.lathe([[0.0655, -0.014], [0.068, -0.012], [0.068, 0.012], [0.0655, 0.014]], [0, 0, 0], { surface: 'plastic', colour: 'white', sides: 9, matrix: m });
  }
  pipe(k, [[cx + 0.07, 0.03, cz + 0.03], [cx + 0.16, 0.012, cz + 0.07], [w * 0.06, 0.012, cz + 0.075], [w * 0.14, 0.03, cz + 0.07]], 0.009, rope, 5);
});

/** A small round garden bird. */
function bird(k: Kit, at: V, turn: number, back: string, breast: string, peck = 0): void {
  const m = place(at, [peck, turn, 0], 'YXZ', [1.25, 1.25, 1.25]), f = { surface: 'fabric', matrix: m } as const;
  const ball = (r: number, x: number, y: number, z: number, sq: V, colour: string, shade = 0, n = 8) => k.geometry(new SphereGeometry(r, n, n - 3).scale(...sq).translate(x, y, z), { ...f, colour, shade });
  ball(0.036, 0, 0.045, 0, [0.88, 0.95, 1.2], back); ball(0.03, 0, 0.041, 0.017, [0.86, 0.95, 1.05], breast); ball(0.0245, 0, 0.083, 0.027, [1, 1, 1], back); ball(0.018, 0, 0.076, 0.036, [1, 1, 1], breast, 0, 6);
  k.cylinder(0.0, 0.0055, 0.018, [0, 0.081, 0.057], { surface: 'plastic', colour: 'ink', rot: [Math.PI / 2, 0, 0], sides: 5, matrix: m }).box([0.022, 0.006, 0.06], [0, 0.052, -0.058], { ...f, colour: back, shade: -0.2, rot: [0.35, 0, 0], round: 0 });
  for (const s of [-1, 1]) { k.box([0.006, 0.0065, 0.0065], [s * 0.0195, 0.089, 0.04], { surface: 'plastic', colour: 'soot', matrix: m, round: 0 }).cylinder(0.0022, 0.0022, 0.02, [s * 0.012, 0.009, 0.004], { surface: 'plastic', colour: 'bark', sides: 3, matrix: m }); ball(0.026, s * 0.022, 0.05, -0.008, [0.42, 0.7, 1.25], back, -0.18, 6); }
}
const table = (s: S) => ({ w: 0.56, d: 0.5, h: 1.36 + 0.4 * val(s, 'height') + 0.16 * val(s, 'roof') });
const perched = (s: S) => { const t = table(s); return val(s, 'birds') > 0.375 ? { ...t, h: t.h + 0.12 } : t; };
piece({
  id: 'bird-table', name: 'Bird table', category: 'outdoor', mount: 'floor', price: 28,
  parts: ['Roof', 'Post', 'Tray'], look: look('tide', 'oak', 'cream'), ...sized(perched),
  sliders: [{ id: 'height', name: 'Height', def: 0.45 }, { id: 'roof', name: 'Roof', def: 0.5, low: 'Shallow', high: 'Steep' }, { id: 'birds', name: 'Visitors', def: 0.6, low: 'Nobody yet', high: 'Word got round' }],
  uses: [stand('watch', 'Count the birds', 'think', 0, 0.78, { purpose: 8, rest: 5 }, 25), stand('feed', 'Put some seed out', 'work-hands', 0, 0.62, { purpose: 9 }, 8)], tags: ['outdoor'],
}, (k) => {
  const { h } = table(k.look.shape), rise = 0.1 + 0.16 * k.s('roof'), eave = h - rise - 0.02, y = eave - 0.27, wood = { surface: 'wood', colour: 1 } as const, tray = { surface: 'paint', colour: 2, round: 0.004 } as const, vis = Math.round(k.s('birds') * 4);
  for (const a of [0, 1]) k.box(a ? [0.06, 0.045, 0.48] : [0.48, 0.045, 0.06], [0, 0.0225 + a * 0.001, 0], { ...wood, round: 0.01 });
  k.box([0.062, y - 0.02, 0.062], [0, y / 2, 0], { ...wood, round: 0.008 });
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, s = Math.round(sin(a)), c = Math.round(cos(a)); beam(k, [s * 0.03, 0.2, c * 0.03], [s * 0.17, 0.04, c * 0.17], 0.03, 0.03, { ...wood, shade: -0.06 }); beam(k, [s * 0.03, y - 0.17, c * 0.03], [s * 0.15, y - 0.025, c * 0.15], 0.026, 0.026, { ...wood, shade: -0.06 }); }
  for (let i = 0; i < 4; i++) k.box([0.44, 0.016, 0.092], [0, y, (i - 1.5) * 0.096], { ...tray, shade: -0.03 });
  for (const s of [-1, 1]) k.box([0.47, 0.046, 0.016], [0, y + 0.012, s * 0.198], tray).box([0.016, 0.046, 0.38], [s * 0.227, y + 0.012, 0], tray);
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.box([0.026, eave - y + 0.02, 0.026], [x * 0.205, (y + eave) / 2 + 0.01, z * 0.155], { ...wood, round: 0.005 });
  // Gable ends, then two slopes of overlapping boards.
  const hz = 0.235, a = Math.atan2(rise, hz), l = Math.hypot(rise, hz) + 0.012, rows = 3;
  for (const s of [-1, 1]) k.extrude([[-0.19, 0], [0.19, 0], [0, rise * 0.81]], 0.016, [s * 0.207, eave, 0], { surface: 'paint', colour: 2, rot: [0, Math.PI / 2, 0], round: 0.002 });
  for (const s of [-1, 1]) for (let i = 0; i < rows; i++) { const t = (i + 0.5) / rows, z = s * hz * (1 - t), yy = eave + rise * t + 0.012; k.box([0.54, 0.014, l / rows + 0.022], [0, yy + 0.004, z], { surface: 'paint', colour: 0, shade: -0.04 + 0.05 * (i % 2), rot: [s * (a - 0.07), 0, 0], round: 0.004 }); }
  k.box([0.555, 0.022, 0.05], [0, h - 0.012, 0], { surface: 'paint', colour: 0, shade: -0.12, round: 0.009 });
  const rand = rng(5), seed = new Tris(); for (let i = 0; i < 60; i++) { const x = (rand() - 0.5) * 0.34, z = (rand() - 0.5) * 0.28, q = 0.005 + rand() * 0.003, u: V = [0, 1, 0], sy = y + 0.0145; seed.tri([x - q, sy, z], [x + q, sy, z + q * 0.6], [x, sy + 0.004, z - q], u); seed.tri([x - q, sy, z], [x + q, sy, z + q * 0.6], [x + q * 0.4, sy + 0.003, z + q * 1.4], u); } k.geometry(seed.build(), { surface: 'leaf', colour: 'bark' });
  // A coconut half on a string at the front.
  k.lathe([[0, 0.036], [0.034, 0.03], [0.043, 0.0], [0.039, 0], [0, 0.012]], [0.12, y + 0.105, 0.18], { surface: 'wood', colour: 'walnut', sides: 12 }); rod(k, [0.12, y + 0.14, 0.18], [0.12, eave + 0.03, 0.18], 0.0025, { surface: 'fabric', colour: 'sand', sides: 3 });
  const who: [V, number, string, string, number][] = [[[-0.09, y + 0.034, 0.198], 0.7, '#7c5f45', '#d9632f', 0], [[0.13, h - 0.004, 0], 0.5, '#5b7f9e', '#e9c04a', 0], [[0.05, y + 0.008, 0.05], -0.9, '#5b7f9e', '#e9c04a', 0.45], [[-0.06, y + 0.008, -0.05], 1.6, '#8b7355', '#cdb591', 0.3]];
  who.slice(0, vis).forEach((b) => bird(k, ...b));
});

const bed = (s: S) => { const wall = 0.24 + 0.36 * val(s, 'wall'); return { w: 1.0 + 0.8 * val(s, 'length'), d: 0.6, h: wall + 0.2 + 0.26 * val(s, 'growth'), wall }; };
piece({
  id: 'herb-bed', name: 'Herb bed', category: 'outdoor', mount: 'floor', price: 48,
  parts: ['Timber', 'Greens', 'Flowers'], look: look('sand', '#58a043', 'lilac'), ...sized((s) => { const { w, d, h } = bed(s); return { w, d, h }; }),
  sliders: [{ id: 'length', name: 'Length', def: 0.4 }, { id: 'wall', name: 'Bed', def: 0.35, low: 'Low', high: 'Waist high' }, { id: 'growth', name: 'Growth', def: 0.6, low: 'Clipped', high: 'Run wild' }],
  uses: [stand('weed', 'Weed the herbs', 'garden', 0, 0.62, { purpose: 14, rest: 3 }, 40), stand('pick', 'Pick something for supper', 'work-hands', 0.3, 0.62, { purpose: 9 }, 12)], tags: ['plant', 'outdoor'],
}, (k) => {
  const { w, d, h, wall } = bed(k.look.shape), wood = { surface: 'wood', colour: 0 } as const, rows = Math.max(2, Math.round(wall / 0.14)), bh = (wall - 0.02) / rows, soil = wall - 0.045, g = k.s('growth'), rand = rng(27), up = h - soil;
  for (let i = 0; i < rows; i++) { const y = bh * (i + 0.5), o = { ...wood, round: 0, shade: (i % 2 ? -0.05 : 0.02) }; for (const s of [-1, 1]) k.box([w - 0.05, bh - 0.007, 0.028], [0, y, s * (d / 2 - 0.03)], o).box([0.028, bh - 0.007, d - 0.09], [s * (w / 2 - 0.03), y, 0], o); }
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.box([0.06, wall - 0.012, 0.06], [x * (w / 2 - 0.045), (wall - 0.012) / 2, z * (d / 2 - 0.045)], { ...wood, round: 0, shade: -0.08 });
  for (const s of [-1, 1]) k.box([w, 0.022, 0.07], [0, wall - 0.011, s * (d / 2 - 0.035)], { ...wood, round: 0.006, shade: 0.06 }).box([0.07, 0.022, d - 0.14], [s * (w / 2 - 0.035), wall - 0.011, 0], { ...wood, round: 0.006, shade: 0.06 });
  k.box([w - 0.08, 0.02, d - 0.08], [0, soil - 0.01, 0], { surface: 'rubber', colour: '#3a2a20', round: 0 });
  // Lavender along the back, then a patchwork of different leaves in front.
  const iw = w - 0.2, nl = Math.round(iw / 0.052 * (1.25 - iw * 0.32));
  for (let i = 0; i < nl; i++) {
    const x = -iw / 2 + (iw * (i + 0.5)) / nl + (rand() - 0.5) * 0.03, z = -0.125 + (rand() - 0.5) * 0.08, l = up * (0.78 + rand() * 0.2), tx = x + (rand() - 0.5) * 0.11, tz = z + (rand() - 0.65) * 0.08, b: V = [x, soil, z], e: V = [tx, soil + l, tz];
    rod(k, b, e, 0.0024, { surface: 'leaf', colour: '#7d9a78', sides: 3 }); const f: V = [x + (tx - x) * 0.68, soil + l * 0.7, z + (tz - z) * 0.68]; rod(k, f, e, 0.0115, { surface: 'leaf', colour: 2, shade: (rand() - 0.6) * 0.25, sides: 5 }, 0.004);
    if (i % 2) for (let j = 0; j < 3; j++) blade(k, [x, soil - 0.005, z], up * (0.4 + rand() * 0.16), { width: shape(0.008, 0.6, 1, 0.05), curl: 0.5, cup: 0, steps: 2, across: 1 }, rand() * TAU, 0.25 + rand() * 0.4, '#8aa588', -0.15 + rand() * 0.2);
  }
  const clumps = Math.max(3, Math.round(iw / 0.31)), cw = iw / clumps, thin = Math.min(1, 3 / clumps);
  for (let i = 0; i < clumps; i++) {
    const x = -iw / 2 + cw * (i + 0.5), z = 0.075, kind = i % 4, y = up * (0.32 + 0.2 * g);
    if (kind === 0) { const c: V = [x, soil + y * 0.45, z], s: V = [cw * 0.56, y * 0.72, 0.1]; core(k, c, s, 1, -0.45, 0.72); leaves(k, dome(c, s, Math.round(62 * thin), -0.45, i + 3), 0.072, 0.03, { seed: i, colour: 1, shade: 0.12, droop: 0.25, deep: 0.45 }); }
    else if (kind === 1) for (let j = 0; j < 26; j++) { const a = j * 2.4, q = Math.sqrt(j / 26) * 0.05, l = up * (0.42 + rand() * 0.18) * (0.75 + 0.3 * g); blade(k, [x + sin(a) * q, soil - 0.004, z + cos(a) * q], l, { width: (t) => 0.005 * (1 - t ** 3) + 0.0004, curl: 0.4 + rand() * 0.6, cup: 0, steps: 3, across: 1 }, a, q * 5, 1, -0.22 + rand() * 0.25); if (j % 5 === 1) bloom(k, [x + sin(a) * q * 1.6, soil + l * 0.96, z + cos(a) * q * 1.6], [sin(a) * 0.4, 1, 0.4], 0.021, { colour: 2, petals: 7, rings: 2, cup: 0.5, eyeSize: 0, shade: 0.1 }); }
    else if (kind === 2) { const c: V = [x, soil + y * 0.35, z], s: V = [cw * 0.54, y * 0.62, 0.108]; core(k, c, s, '#8aa58c', -0.4, 0.72); leaves(k, dome(c, s, Math.round(64 * thin), -0.4, i + 5), 0.082, 0.018, { seed: i, colour: '#9db79c', shade: 0.05, droop: 0.1, deep: 0.36 }); }
    else { const c: V = [x, soil + y * 0.2, z + 0.025], s: V = [cw * 0.58, y * 0.42, 0.14]; core(k, c, s, 1, -0.5, 0.8); const p: Spot[] = dome(c, s, Math.round(90 * thin), -0.25, i + 9); leaves(k, p, 0.034, 0.012, { seed: i, colour: 1, shade: 0.2, droop: 0, plain: true }); p.filter((_, j) => j % 9 === 2).forEach((q) => bloom(k, [q.p[0], q.p[1] + 0.012, q.p[2]], [q.n[0] * 0.5, 1, q.n[2] * 0.5], 0.014, { colour: 2, petals: 5, cup: 0.2, eye: 'lemon', eyeSize: 0.3, shade: 0.15 })); }
    // A slate label for each, which nobody will read.
    k.box([0.05, 0.036, 0.004], [x + cw * 0.34, soil + 0.058, d / 2 - 0.085], { surface: 'paper', colour: 'ink', rot: [-0.25, 0, 0.05], round: 0 }).box([0.008, 0.06, 0.004], [x + cw * 0.34, soil + 0.02, d / 2 - 0.088], { surface: 'wood', colour: 'sand', round: 0 }).box([0.032, 0.004, 0.001], [x + cw * 0.34, soil + 0.062, d / 2 - 0.0835], { surface: 'paper', colour: 'white', rot: [-0.25, 0, 0.05], round: 0 });
  }
});

const line = (s: S) => ({ w: 1.9 + 1.1 * val(s, 'length'), d: 0.62, h: 1.82 });
piece({
  id: 'washing-line', name: 'Washing line', category: 'outdoor', mount: 'floor', price: 24,
  parts: ['Sheets', 'Clothes', 'Posts'], look: look('sky', 'coral', 'oak'), printable: true, printSlot: 1, ...sized(line),
  sliders: [{ id: 'length', name: 'Line', def: 0.45, low: 'Short', high: 'Long' }, { id: 'wash', name: 'Washing', def: 0.7, low: 'A few bits', high: 'Everything' }, { id: 'wind', name: 'Wind', def: 0.45, low: 'Still', high: 'Fresh' }],
  uses: [stand('peg', 'Peg out the washing', 'work-hands', 0, 0.68, { purpose: 13, rest: 2 }, 25)], tags: ['outdoor'],
}, (k) => {
  const { w, h } = line(k.look.shape), wood = { surface: 'wood', colour: 2 } as const, X = w / 2 - 0.05, blow = 0.03 + 0.27 * k.s('wind'), ly = h - 0.09, full = k.s('wash');
  for (const s of [-1, 1]) {
    k.box([0.07, h - 0.02, 0.07], [s * X, (h - 0.02) / 2, 0], { ...wood, round: 0.012 }).box([0.06, 0.055, 0.5], [s * X, ly - 0.005, 0], { ...wood, round: 0.012, shade: 0.03 }).box([0.09, 0.05, 0.56], [s * X, 0.025, 0], { ...wood, round: 0.012, shade: -0.06 });
    for (const z of [-1, 1]) { beam(k, [s * X, 0.32, z * 0.02], [s * X, 0.045, z * 0.23], 0.04, 0.035, { ...wood, round: 0, shade: -0.04 }); beam(k, [s * X, ly - 0.24, z * 0.02], [s * X, ly - 0.02, z * 0.19], 0.034, 0.03, { ...wood, round: 0, shade: -0.04 }); }
    k.sphere(0.04, [s * X, h - 0.026, 0], { ...wood, squash: [1, 0.7, 1] });
  }
  const sagAt = (x: number) => ly + 0.02 - 0.05 * (1 - (x / X) ** 2), F = 0.17;
  for (const z of [-F, F]) pipe(k, Array.from({ length: 9 }, (_, i): V => { const x = (i / 4 - 1) * X; return [x, sagAt(x), z]; }), 0.005, { surface: 'fabric', colour: 'white' }, 4);
  const peg = (x: number, z: number) => k.box([0.011, 0.055, 0.016], [x, sagAt(x) - 0.006, z], { surface: 'wood', colour: 'sand', round: 0 });
  /** One flat cloth hung by its top edge; `wv` is how it swings, further the lower down. */
  const hung = (x: number, z: number, cw: number, ch: number, colour: 0 | 1 | string, print: boolean, ph: number, taper = 0, nu = 8) => cloth(k, (u, v) => { const q = 1 - v, px = x + (u - 0.5) * cw * (1 + taper * q); return [px, sagAt(px) + 0.004 - q * ch * (1 - blow * 0.25 * q), z + blow * q ** 1.4 * ch * (0.42 + 0.2 * sin(u * 5.2 + ph)) + 0.014 * sin(u * 11 + ph) * (0.4 + q)]; }, nu, 5, [cw, ch], { surface: 'fabric', colour, print }, { back: { shade: -0.05 }, thick: 0.004, chunk: 3 });
  const inner = X - 0.1, sw = Math.min(1.05, inner * 0.95);
  // Back line: the sheet and a towel. Front line: small things.
  hung(-inner + sw / 2 + 0.02, -F, sw, 0.98, 0, true, 0.6, 0, 12); for (const t of [-0.46, 0, 0.46]) peg(-inner + sw / 2 + 0.02 + t * sw, -F);
  const left = -inner + sw + 0.1, room = inner - left; if (full > 0.35 && room > 0.3) { const tw = Math.min(0.5, room); hung(left + tw / 2, -F, tw, 0.72, 0, false, 2, 0, 6); hung(left + tw / 2, -F + 0.006, tw * 0.999, 0.08, 'white', false, 2, 0, 6); for (const t of [-0.44, 0.44]) peg(left + tw / 2 + t * tw, -F); }
  const shirt = (x: number, colour: 1 | string, q: number, print = false) => {
    hung(x, F, 0.3 * q, 0.46 * q, colour, print, x * 3, 0.12, 5); const top = sagAt(x) + 0.004;
    for (const s of [-1, 1]) { const z = F + 0.004; cloth(k, (u, v) => { const t = s > 0 ? u : 1 - u, sw2 = blow * 0.16 * t; return [x + s * (0.145 * q + t * 0.16 * q), top - t * 0.17 * q - (1 - v) * (0.13 - 0.03 * t) * q * (1 + 0.3 * t), z + sw2 + 0.01 * sin(t * 5 + v * 2)]; }, 3, 2, [0.18 * q, 0.12 * q], { surface: 'fabric', colour, print, shade: -0.05 }, { back: { shade: -0.12 }, thick: 0.004 }); peg(x + s * 0.12 * q, F); }
  };
  const sock = (x: number, colour: 1 | string) => { const y = sagAt(x), b = blow * 0.06; for (const e of [0, 1]) { const X0 = x + e * 0.095; pipe(k, [[X0, y, F], [X0, y - 0.12, F + b], [X0 + 0.004, y - 0.17, F + b * 1.6], [X0 + 0.035, y - 0.197, F + b * 1.8], [X0 + 0.07, y - 0.2, F + b * 1.8], [X0 + 0.086, y - 0.198, F + b * 1.8]], (t) => (t > 0.97 ? 0.012 : 0.025), { surface: 'fabric', colour, shade: e * -0.05 }, 7); k.cylinder(0.0265, 0.0265, 0.024, [X0, y - 0.014, F], { surface: 'fabric', colour: 'white', sides: 8 }); peg(X0, F); } };
  const slots = 1 + Math.round(full * (w > 2.5 ? 4 : w > 2.2 ? 3 : 2)), gap = (inner * 2) / slots;
  for (let i = 0; i < slots; i++) { const x = -inner + gap * (i + 0.5); if (i % 4 === 0) shirt(x, 1, slots === 1 ? 1 : Math.min(1, gap / 0.62)); else if (i % 4 === 1) sock(x - 0.07, 'cream'); else if (i % 4 === 2) shirt(x, 1, Math.min(0.74, gap / 0.62), false); else sock(x - 0.07, 1); }
  // Basket underneath with what is left.
  const bx = X - 0.42; k.lathe([[0, 0], [0.13, 0], [0.14, 0.01], [0.17, 0.17], [0.182, 0.175], [0.182, 0.195], [0.165, 0.2], [0.13, 0.03]], [bx, 0, 0.09], { surface: 'wood', colour: 'sand', sides: 18 }); for (const t of [0.05, 0.1]) k.lathe([[0.14 + t * 0.2, t], [0.148 + t * 0.2, t + 0.012], [0.144 + t * 0.2, t + 0.024]], [bx, 0, 0.09], { surface: 'wood', colour: 'sand', shade: -0.15, sides: 18 });
  k.cushion([0.23, 0.12, 0.2], [bx - 0.01, 0.17, 0.09], 0.9, { surface: 'fabric', colour: 0, rot: [0.1, 0.4, 0.1] }).cushion([0.15, 0.08, 0.14], [bx + 0.05, 0.225, 0.11], 0.9, { surface: 'fabric', colour: 1, rot: [0.2, 0.9, 0.1] });
});

const angle = (s: S) => { const n = 1 + Math.round(val(s, 'rods') * 2); return { w: 1.08 + 0.12 * (n - 1), d: 1.24, h: 1.65 + 0.75 * val(s, 'length'), n }; };
piece({
  id: 'fishing-stand', name: 'Fishing spot', category: 'outdoor', mount: 'floor', price: 46,
  parts: ['Rods', 'Stool seat', 'Tackle box'], look: look('red', 'bottle', 'lagoon'), printable: true, printOn: 1, printSlot: 2, ...sized((s) => { const { w, d, h } = angle(s); return { w, d, h }; }),
  sliders: [{ id: 'rods', name: 'Rods', def: 0.5, low: 'One', high: 'Three' }, { id: 'length', name: 'Rod length', def: 0.3 }, { id: 'catch', name: 'Catch', def: 0.6, low: 'Nothing yet', high: 'Supper sorted' }],
  uses: [{ ...seat('fish', -0.16, -0.36, 0.45, { label: 'See what is biting', anim: 'fish', gives: { purpose: 14, rest: 8 }, minutes: 90 }) }, stand('tackle', 'Sort the tackle', 'work-hands', 0, -0.78, { purpose: 8, rest: 3 }, 20, 0)], tags: ['outdoor', 'fish'],
}, (k) => {
  const { w, d, h, n } = angle(k.look.shape), x0 = -0.16, sz = -0.36, wood = { surface: 'wood', colour: 'oak' } as const, c = Math.round(k.s('catch') * 4), span = 0.17 * (n - 1) + 0.2, rx = w / 2 - span / 2 - 0.05;
  // Folding stool: crossed legs, cloth seat.
  for (const s of [-1, 1]) for (const e of [-1, 1]) rod(k, [x0 + s * 0.16, 0.0, sz + e * 0.16], [x0 + s * 0.16, 0.425, sz - e * 0.15], 0.013, { ...wood, sides: 7, shade: e * 0.04 });
  for (const e of [-1, 1]) { k.cylinder(0.014, 0.014, 0.37, [x0, 0.43, sz + e * 0.15], { ...wood, rot: [0, 0, Math.PI / 2] }); k.cylinder(0.011, 0.011, 0.32, [x0, 0.06, sz + e * 0.135], { ...wood, rot: [0, 0, Math.PI / 2] }); }
  cloth(k, (u, v) => { const q = v * 2 - 1; return [x0 + (u - 0.5) * 0.3, 0.43 + 0.018 * Math.abs(q) ** 4 - 0.012 * (1 - q * q), sz - q * 0.166 + 0]; }, 3, 8, [0.3, 0.34], { surface: 'fabric', colour: 1, print: true }, { thick: 0.008, back: { shade: -0.15 } });
  // Rod rest: two uprights and a notched bar, with the butts in cups on a foot board.
  const z1 = 0.24, z0 = -0.08, by = 0.62;
  k.box([span + 0.04, 0.04, 0.14], [rx, 0.02, z0], { ...wood, round: 0.01 }).box([span + 0.02, 0.035, 0.05], [rx, by, z1], { ...wood, round: 0.01 });
  for (const s of [-1, 1]) { rod(k, [rx + s * (span / 2 - 0.03), 0, z1 + 0.12], [rx + s * (span / 2 - 0.03), by, z1], 0.014, { ...wood, sides: 7 }); beam(k, [rx + s * (span / 2 - 0.03), 0.03, z0], [rx + s * (span / 2 - 0.03), by - 0.02, z1 - 0.01], 0.024, 0.02, { ...wood, shade: -0.06 }); }
  for (let i = 0; i < n; i++) {
    const x = rx + (i - (n - 1) / 2) * 0.17, H = h - 0.02 - (i % 2) * 0.1 - (i === 2 ? 0.04 : 0), lean = (z1 - z0 + 0.005) / (by - 0.06), tipZ = d / 2 - 0.02, at = (t: number): V => { const y = 0.05 + (H - 0.05) * t, z = z0 + lean * (y - 0.05); return [x + (x - rx) * 0.35 * t, y, Math.min(tipZ, z0 + (tipZ - z0) * (1 - (1 - Math.min(1, (z - z0) / (tipZ - z0) * 0.62)) ** 1.5))]; };
    k.cylinder(0.024, 0.026, 0.09, [x, 0.075, z0 + 0.012], { surface: 'metal', colour: 'slate', sides: 10 });
    pipe(k, Array.from({ length: 9 }, (_, j) => at(0.26 + (0.74 * j) / 8)), (t) => 0.0115 - 0.0078 * t, { surface: 'plastic', colour: 0 }, 5); pipe(k, [at(0), at(0.09), at(0.18), at(0.265)], 0.0145, { surface: 'fabric', colour: 'sand' }, 7);
    const r = at(0.23); k.cylinder(0.031, 0.031, 0.045, [r[0] - 0.034, r[1], r[2] - 0.022], { surface: 'chrome', colour: 'chalk', rot: [0, 0, Math.PI / 2], sides: 14 }); k.cylinder(0.022, 0.022, 0.05, [r[0] - 0.034, r[1], r[2] - 0.022], { surface: 'metal', colour: 0, rot: [0, 0, Math.PI / 2], sides: 12 }); rod(k, [r[0] - 0.06, r[1], r[2] - 0.022], [r[0] - 0.066, r[1] - 0.034, r[2] - 0.03], 0.0045, { surface: 'metal', colour: 'slate', sides: 5 });
    for (const t of [0.52, 0.76, 1]) { const p = at(t); k.lathe([[0.007, -0.002], [0.0105, 0], [0.007, 0.002]], [p[0], p[1], p[2] - 0.011], { surface: 'chrome', colour: 'chalk', sides: 5 }); }
    // Line from the tip to a float swinging just clear of the deck.
    const t = at(1), fy = 0.72 + i * 0.09; rod(k, t, [t[0], fy + 0.05, t[2]], 0.0016, { surface: 'plastic', colour: 'white', sides: 3 }); k.lathe([[0, -0.034], [0.012, -0.016], [0.0175, 0.004], [0.017, 0.006]], [t[0], fy, t[2]], { surface: 'plastic', colour: 'white', sides: 8 }); k.lathe([[0.017, 0.006], [0.013, 0.022], [0.004, 0.034], [0.003, 0.055]], [t[0], fy, t[2]], { surface: 'plastic', colour: 0, sides: 8 });
  }
  // Tackle box, open, and a bucket for the lucky ones.
  const tx = -w / 2 + 0.15, tz = 0.12; const box = { surface: 'metal', colour: 2, round: 0.008 } as const;
  k.box([0.3, 0.13, 0.2], [tx + 0.01, 0.065, tz], box).box([0.27, 0.004, 0.17], [tx + 0.01, 0.131, tz], { surface: 'paper', colour: 'ink', round: 0 }); k.box([0.3, 0.05, 0.2], [tx + 0.01, 0.222, tz - 0.125], { ...box, rot: [-1.35, 0, 0], shade: 0.04 });
  for (let i = 0; i < 6; i++) k.box([0.035, 0.014, 0.06], [tx - 0.095 + i * 0.042, 0.137, tz + (i % 2 ? 0.035 : -0.03)], { surface: 'plastic', colour: ['sun', 'coral', 'white', 'fern', 'orange', 'sky'][i], round: 0 });
  const bx = tx + 0.02, bz = 0.42, tub = 'pebble'; k.lathe([[0, 0], [0.095, 0], [0.1, 0.008], [0.125, 0.2], [0.132, 0.204], [0.132, 0.212], [0.12, 0.212], [0.1, 0.03]], [bx, 0, bz], { surface: 'metal', colour: tub, sides: 18 }); k.cylinder(0.113, 0.113, 0.004, [bx, 0.14, bz], { surface: 'screen', colour: 'teal', round: 0, sides: 16 }); pipe(k, Array.from({ length: 9 }, (_, i): V => { const a = (i / 8) * Math.PI; return [bx + cos(a) * 0.128, 0.205 + sin(a) * 0.035, bz + sin(a) * 0.12]; }), 0.0045, { surface: 'metal', colour: 'slate' }, 5);
  for (let i = 0; i < c; i++) { const a = i * 1.7 + 0.4, m = place([bx + sin(a) * 0.045, 0.17 + (i % 2) * 0.015, bz + cos(a) * 0.045], [0.35, a, 0]), f = { surface: 'metal', colour: i % 2 ? 'mist' : 'chalk', matrix: m } as const; k.sphere(0.0245, [0, 0.03, 0], { ...f, squash: [0.67, 3.2, 1.22] }); k.extrude([[-0.034, 0.05], [0, 0], [0.034, 0.05], [0, 0.034]], 0.005, [0, 0.092, 0], { ...f, rot: [0, Math.PI / 2, 0], shade: -0.15 }); }
});

const LIDR = 0.235, tip = (s: S) => { const a = 1.35 * val(s, 'lid'); let zm = -LIDR, top = LIDR; for (let i = 0; i <= 12; i++) { const t = (i / 12) * Math.PI, z = LIDR + LIDR * cos(t), y = LIDR * sin(t); zm = Math.min(zm, -LIDR + z * cos(a) - y * sin(a)); top = Math.max(top, z * sin(a) + y * cos(a)); } return { a, back: zm, top }; };
const grill = (s: S) => { const t = tip(s), y = 0.78; return { w: 1.12 + 0.36 * val(s, 'size'), d: LIDR + 0.09 - t.back + 0.01, h: y + t.top + 0.02 }; };
piece({
  id: 'barbecue', name: 'Barbecue', category: 'outdoor', mount: 'floor', price: 78,
  parts: ['Drum', 'Stand', 'Shelves and handles'], look: look('red', 'ink', 'oak'), ...sized(grill),
  sliders: [{ id: 'size', name: 'Size', def: 0.4 }, { id: 'lid', name: 'Lid', def: 0.8, low: 'Shut', high: 'Thrown open' }, { id: 'food', name: 'On the grill', def: 0.6, low: 'Just coals', high: 'Street party' }],
  uses: [stand('grill', 'Burn some sausages', 'cook', 0, 0.78, { purpose: 12, company: 8 }, 45), stand('chat', 'Give advice', 'talk', 0.55, 0.82, { company: 13 }, 25)], tags: ['outdoor', 'cook'],
}, (k) => {
  const { w, d } = grill(k.look.shape), R = LIDR, L = w - 0.44, y = 0.78, { a: open } = tip(k.look.shape), zc = -d / 2 + 0.005 - tip(k.look.shape).back, x0 = -0.17 + 0.0, steel = { surface: 'metal', colour: 0 } as const, iron = { surface: 'metal', colour: 1 } as const, wood = { surface: 'wood', colour: 2 } as const, half = L / 2;
  // Half drums, one for the coals and one for the lid, which swings on its back edge.
  const low = (X: number, t: number, r = R): V => [X, y - r * sin(t), zc + r * cos(t)], lid = (X: number, t: number, r = R + 0.004): V => { const z = R + r * cos(t), Y = r * sin(t) + 0.006; return [X, y + z * sin(open) + Y * cos(open), zc - R + z * cos(open) - Y * sin(open)]; };
  cloth(k, (u, v) => low(x0 + (u - 0.5) * L, Math.PI - v * Math.PI), 1, 14, [L, 0.75], steel, { back: { colour: '#2a2523' }, thick: 0.008 }); cloth(k, (u, v) => lid(x0 + (u - 0.5) * L, v * Math.PI), 1, 14, [L, 0.75], { ...steel, shade: 0.03 }, { back: { colour: '#3a3230' }, thick: 0.008 });
  for (const s of [-1, 1]) for (const f of [low, lid]) { const t = new Tris(), X = x0 + s * half; for (let i = 0; i < 14; i++) for (const [e, q] of [[s, X], [-s, X - s * 0.008]]) t.tri(f(q, 0.0001 + Math.PI / 2, 0.001), f(q, (i / 14) * Math.PI), f(q, ((i + 1) / 14) * Math.PI), [e, 0, 0]); k.geometry(t.build(), { ...steel, shade: -0.06 }); pipe(k, Array.from({ length: 13 }, (_, i) => f(X, (i / 12) * Math.PI)), 0.0075, { ...steel, shade: -0.12 }, 3); }
  rod(k, low(x0 - half, 0), low(x0 + half, 0), 0.008, { ...steel, shade: -0.12, sides: 6 });
  const h0 = lid(x0, 0.42, R + 0.05); for (const s of [-1, 1]) rod(k, lid(x0 + s * L * 0.28, 0.42), lid(x0 + s * L * 0.28, 0.42, R + 0.05), 0.007, { ...iron, sides: 6 }); k.cylinder(0.0145, 0.0145, L * 0.68, h0, { ...wood, rot: [0, 0, Math.PI / 2], sides: 10 });
  const dial = place(lid(x0, 0.95, R + 0.006), [Math.PI / 2 - 0.95 - open, 0, 0]); k.cylinder(0.032, 0.032, 0.012, [0, 0, 0], { surface: 'chrome', colour: 'chalk', sides: 14, round: 0, matrix: dial }); k.cylinder(0.025, 0.025, 0.004, [0, 0.0065, 0], { surface: 'paper', colour: 'white', round: 0, sides: 12, matrix: dial });
  // Stand: two pairs of legs, a slatted shelf, and wheels at one end.
  for (const s of [-1, 1]) { const X = x0 + s * (half - 0.06), wh = s < 0 ? 0.085 : 0.0; for (const z of [-1, 1]) rod(k, [X, wh, zc + z * 0.23], [X, y - 0.14, zc + z * 0.175], 0.014, { ...iron, sides: 8 }); rod(k, [X, 0.25, zc - 0.215], [X, 0.25, zc + 0.215], 0.01, { ...iron, sides: 6 }); if (s < 0) { rod(k, [X, wh, zc - 0.25], [X, wh, zc + 0.25], 0.009, { ...iron, sides: 6 }); for (const z of [-1, 1]) k.cylinder(0.085, 0.085, 0.032, [X, wh, zc + z * 0.257], { surface: 'rubber', colour: 'soot', rot: [Math.PI / 2, 0, 0], sides: 14 }).cylinder(0.04, 0.04, 0.036, [X, wh, zc + z * 0.257], { ...steel, round: 0, rot: [Math.PI / 2, 0, 0], sides: 12 }); } }
  for (let i = 0; i < 5; i++) k.box([L - 0.06, 0.018, 0.068], [x0, 0.265, zc + (i - 2) * 0.082], { ...wood, shade: i % 2 ? -0.05 : 0.02, round: 0 });
  k.box([0.24, 0.27, 0.17], [x0 + half * 0.3, 0.41, zc], { surface: 'paper', colour: 'sand', round: 0.03 }).box([0.13, 0.09, 0.003], [x0 + half * 0.3, 0.42, zc + 0.087], { surface: 'paper', colour: 0, round: 0 });
  // Side shelf with plates and a bottle.
  const sx = x0 + half + 0.19, sy = y - 0.03; for (let i = 0; i < 4; i++) k.box([0.33, 0.02, 0.088], [sx, sy, zc + (i - 1.5) * 0.094], { ...wood, round: 0, shade: i % 2 ? -0.04 : 0.03 }); for (const z of [-1, 1]) { k.box([0.36, 0.024, 0.016], [sx - 0.01, sy - 0.02, zc + z * 0.13], iron); beam(k, [x0 + half - 0.02, sy - 0.16, zc + z * 0.13], [sx + 0.1, sy - 0.025, zc + z * 0.13], 0.014, 0.014, iron); }
  k.lathe([[0, 0], [0.05, 0], [0.078, 0.01], [0.08, 0.016], [0.05, 0.011], [0, 0.011]], [sx + 0.04, sy + 0.01, zc + 0.07], { surface: 'ceramic', colour: 'white', sides: 18 }); k.lathe([[0, 0], [0.027, 0], [0.03, 0.01], [0.03, 0.085], [0.012, 0.11], [0.006, 0.145], [0, 0.146]], [sx - 0.05, sy + 0.01, zc - 0.08], { surface: 'plastic', colour: 'sun', sides: 8 });
  // Coals, bars and supper.
  if (open < 0.15) return;
  const rand = rng(8); k.box([L - 0.02, 0.01, R * 1.6], [x0, y - 0.09, zc], { surface: 'rubber', colour: '#231d1b', round: 0 }); for (let i = 0; i < 9; i++) k.sphere(0.024, [x0 + (((i * 0.618) % 1) - 0.5) * (L - 0.1), y - 0.076, zc + (((i * 0.414) % 1) - 0.5) * 0.3], { surface: i % 2 ? 'glow' : 'rubber', colour: i % 2 ? '#e8622a' : '#4a4441', shade: i % 2 ? -0.2 : rand() * 0.2, squash: [1.1, 0.8, 1] });
  const bars = Math.round(L / 0.056), gy = y - 0.014; for (let i = 0; i < bars; i++) k.box([0.007, 0.007, R * 1.96], [x0 + (i / (bars - 1) - 0.5) * (L - 0.04), gy, zc], { surface: 'chrome', colour: 'pebble', round: 0 }); for (const z of [-0.12, 0.12]) k.box([L - 0.02, 0.006, 0.007], [x0, gy - 0.006, zc + z], { surface: 'chrome', colour: 'pebble', round: 0 });
  const n = Math.round(k.s('food') * 8), fx = (i: number) => x0 + ((i + 0.5) / 4 - 0.5) * (L - 0.1);
  for (let i = 0; i < n; i++) {
    const x = fx(i % 4), z = zc + (i < 4 ? 0.085 : -0.09), kind = [0, 1, 0, 2, 1, 2, 0, 1][i], Y = gy + 0.004;
    if (kind === 0) for (const e of [-1, 1]) pipe(k, [[x - 0.054, Y + 0.012, z + e * 0.03], [x - 0.046, Y + 0.017, z + e * 0.03], [x, Y + 0.017, z + e * 0.036], [x + 0.046, Y + 0.017, z + e * 0.03], [x + 0.054, Y + 0.012, z + e * 0.03]], (t) => (t < 0.05 || t > 0.95 ? 0.007 : 0.0165), { surface: 'plastic', colour: '#9c4f2a', shade: e * 0.08 }, 5);
    else if (kind === 1) { k.cylinder(0.046, 0.046, 0.022, [x, Y + 0.012, z], { surface: 'rubber', colour: '#6d3a22', round: 0, sides: 12 }); k.box([0.066, 0.004, 0.066], [x, Y + 0.0245, z], { surface: 'plastic', colour: 'sun', rot: [0, 0.5, 0], round: 0 }); }
    else { rod(k, [x - 0.06, Y + 0.018, z - 0.02], [x + 0.06, Y + 0.018, z + 0.02], 0.0195, { surface: 'plastic', colour: '#f0c43e', sides: 9 }, 0.013); rod(k, [x - 0.09, Y + 0.018, z - 0.03], [x - 0.055, Y + 0.018, z - 0.018], 0.012, { surface: 'leaf', colour: 'fern', sides: 6 }, 0.019); }
  }
  k.anchor('steam', [x0, y + 0.08, zc]);
});

const butt = (s: S) => { const r = 0.27 + 0.05 * val(s, 'belly'); return { w: r * 2 + 0.05, d: r * 2 + 0.34, h: 0.98 + 0.4 * val(s, 'height'), r }; };
piece({
  id: 'water-butt', name: 'Water butt', category: 'outdoor', mount: 'floor', price: 36,
  parts: ['Barrel', 'Hoops', 'Watering can'], look: look('oak', 'slate', 'fern'), ...sized((s) => { const { w, d, h } = butt(s); return { w, d, h }; }),
  sliders: [{ id: 'height', name: 'Height', def: 0.4 }, { id: 'belly', name: 'Barrel', def: 0.6, low: 'Straight', high: 'Round' }, { id: 'can', name: 'Can', def: 0.5, low: 'Little', high: 'Big' }],
  uses: [stand('fill', 'Fill the watering can', 'garden', 0, 0.72, { purpose: 8 }, 8), stand('splash', 'Splash your face', 'wash', 0.12, 0.7, { rest: 7 }, 5)], tags: ['outdoor', 'water'],
}, (k) => {
  const { d, h, r } = butt(k.look.shape), z = -d / 2 + r + 0.02, base = 0.26, H = h - base - 0.075, wood = { surface: 'wood', colour: 0 } as const, belly = 0.02 + 0.15 * k.s('belly'), q = 0.78 + 0.34 * k.s('can'), metal = { surface: 'metal', colour: 2 } as const;
  for (const s of [-1, 1]) { k.box([0.075, base - 0.05, r * 1.5], [s * r * 0.62, (base - 0.05) / 2, z], { ...wood, shade: -0.22, round: 0.008 }); k.box([r * 1.75, 0.055, 0.12], [0, base - 0.026, z + s * r * 0.5], { ...wood, shade: -0.12, round: 0.008 }); } k.box([r * 1.75, 0.055, 0.12], [0, base - 0.026, z], { ...wood, shade: -0.16, round: 0.008 });
  barrel(k, [0, base, z], r, H, belly, 0, 1, [0.09, 0.32, 0.68, 0.91], 18, 5);
  // Boarded lid with a knob.
  const rt = r * (1 - belly) + 0.012; k.cylinder(rt, rt, 0.026, [0, h - 0.06, z], { ...wood, shade: 0.03, sides: 28 }); for (const s of [-1, 0, 1]) k.box([rt * 1.72 - Math.abs(s) * 0.1, 0.012, 0.055], [0, h - 0.042, z + s * rt * 0.5], { ...wood, shade: -0.12, round: 0.004 }); k.lathe([[0.02, 0], [0.012, 0.012], [0.026, 0.028], [0.02, 0.042], [0, 0.046]], [0, h - 0.04, z], { surface: 'wood', colour: 1, sides: 12 });
  // Brass tap over the can.
  const ty = base + 0.085, tz = z + r * (1 - belly * (2 * 0.1 - 1) ** 2), brass = { surface: 'chrome', colour: 'sun', sides: 8 } as const; k.cylinder(0.026, 0.026, 0.014, [0, ty, tz + 0.006], { ...brass, rot: [Math.PI / 2, 0, 0], sides: 12 }); pipe(k, [[0, ty, tz - 0.01], [0, ty, tz + 0.06], [0, ty - 0.008, tz + 0.082], [0, ty - 0.03, tz + 0.09], [0, ty - 0.045, tz + 0.09]], 0.0125, brass, 8); k.cylinder(0.009, 0.009, 0.03, [0, ty + 0.022, tz + 0.05], brass).box([0.062, 0.01, 0.014], [0, ty + 0.04, tz + 0.05], { ...brass, round: 0.004 });
  const cz = d / 2 - 0.115 * q - 0.012, m = place([-0.035, 0, cz], [0, 0.0, 0], 'YXZ', [q, q, q]);
  k.lathe([[0, 0], [0.1, 0], [0.104, 0.008], [0.1, 0.02], [0.092, 0.17], [0.096, 0.176], [0.09, 0.182], [0.082, 0.17], [0.07, 0.12]], [0, 0, 0], { ...metal, sides: 18, matrix: m }); k.cylinder(0.083, 0.083, 0.004, [0, 0.145, 0], { surface: 'screen', colour: 'lagoon', round: 0, sides: 14, matrix: m }); k.lathe([[0.099, 0.06], [0.1015, 0.066], [0.098, 0.074]], [0, 0, 0], { ...metal, shade: -0.18, sides: 18, matrix: m });
  pipe(k, [[0.08, 0.045, 0], [0.13, 0.09, 0], [0.165, 0.16, 0], [0.2, 0.215, 0]], (t) => 0.018 - 0.007 * t, { ...metal, matrix: m }, 7); k.cylinder(0.034, 0.012, 0.03, [0.212, 0.23, 0], { ...metal, shade: 0.08, rot: [0, 0, -0.9], matrix: m, sides: 12 });
  pipe(k, [[-0.09, 0.05, 0], [-0.15, 0.09, 0], [-0.16, 0.16, 0], [-0.11, 0.22, 0], [-0.02, 0.24, 0], [0.05, 0.215, 0], [0.085, 0.175, 0]], 0.0085, { ...metal, matrix: m, shade: -0.06 }, 6);
});

const glide = (s: S) => ({ w: 1.62 + 0.5 * val(s, 'width'), d: 1.22, h: 1.92 + 0.22 * val(s, 'roof') });
piece({
  id: 'garden-bench-swing', name: 'Swing seat', category: 'outdoor', mount: 'floor', price: 135,
  parts: ['Canopy and seat', 'Frame', 'Trim and cushions'], look: look('fern', 'white', 'cream'), printable: true, printSlot: 2, ...sized(glide),
  sliders: [{ id: 'width', name: 'Width', def: 0.4 }, { id: 'roof', name: 'Canopy', def: 0.55, low: 'Flat', high: 'Arched' }, { id: 'frill', name: 'Frill', def: 0.45, low: 'Plain', high: 'Deep' }],
  uses: [seat('left', -0.34, 0.02, 0.5, { label: 'Swing gently', gives: { rest: 16, company: 3 } }), seat('right', 0.34, 0.02, 0.5, { label: 'Swing and gossip', anim: 'sit-relax', gives: { rest: 12, company: 9 } }), seat('read', -0.34, 0.02, 0.5, { label: 'Read, badly', anim: 'read', gives: { rest: 10, purpose: 6 }, minutes: 60 })], tags: ['outdoor', 'sofa', 'soft'],
}, (k) => {
  const { w, h } = glide(k.look.shape), arch = 0.03 + 0.21 * k.s('roof'), y = h - arch - 0.03, X = w / 2 - 0.06, D = 0.57, tube = { surface: 'metal', colour: 1 } as const, cloth0 = { surface: 'fabric', colour: 0, print: true } as const, frill = 0.05 + 0.13 * k.s('frill'), n = 10;
  const top = (v: number): [number, number] => [D - v * D * 2, y + arch * sin(v * Math.PI) ** 0.9];
  for (const s of [-1, 1]) {
    for (const z of [-1, 1]) { rod(k, [s * X, 0, z * 0.55], [s * X, y + 0.0, z * 0.2], 0.021, { ...tube, sides: 10 }); k.cylinder(0.026, 0.036, 0.022, [s * X, 0.011, z * 0.55], { ...tube, round: 0, sides: 12 }); }
    rod(k, [s * X, 0.3, -0.485], [s * X, 0.3, 0.485], 0.014, { ...tube, sides: 8 }); rod(k, [s * X, y, -D], [s * X, y, D], 0.017, { ...tube, sides: 8 });
    pipe(k, Array.from({ length: 11 }, (_, i): V => { const [z, Y] = top(i / 10); return [s * (X + 0.02), Y - 0.014, z]; }), 0.011, tube, 4);
  }
  for (const z of [-0.2, 0.2]) k.cylinder(0.019, 0.019, X * 2, [0, y - 0.014, z], { ...tube, rot: [0, 0, Math.PI / 2], sides: 10 }); k.cylinder(0.015, 0.015, X * 2, [0, 0.3, -0.485], { ...tube, rot: [0, 0, Math.PI / 2], sides: 8 }); for (const z of [-D, D]) k.cylinder(0.012, 0.012, X * 2, [0, y, z], { ...tube, rot: [0, 0, Math.PI / 2], sides: 7 });
  // Canopy: one cloth over the hoops, scalloped all round.
  const W = X * 2 + 0.07; cloth(k, (u, v) => { const [z, Y] = top(v); return [(u - 0.5) * W, Y + 0.02 - 0.012 * sin(u * Math.PI) * sin(v * Math.PI), z * 1.02]; }, 4, n, [W, D * 2 + arch], cloth0, { back: { shade: -0.15 }, thick: 0.007, chunk: 1 });
  const wave = (t: number, m: number) => 0.6 + 0.4 * Math.abs(sin(t * Math.PI * m)) ** 0.7, m = Math.round(W / 0.2), md = 6;
  for (const s of [-1, 1]) {
    cloth(k, (u, v) => { const x = (u - 0.5) * W * s; return [x, y + 0.024 - frill * wave(u, m) * (1 - v), s * (D * 1.02 + 0.006 + 0.012 * (1 - v))]; }, m * 3, 1, [W, frill], { surface: 'fabric', colour: 2 }, { back: { shade: -0.1 }, thick: 0.005 });
    cloth(k, (u, v) => { const [z, Y] = top(s > 0 ? u : 1 - u); return [s * (W / 2 + 0.004 + 0.008 * (1 - v)), Y + 0.024 - frill * wave(u, md) * (1 - v), z * 1.02]; }, md * 3, 1, [D * 2, frill], { surface: 'fabric', colour: 2 }, { back: { shade: -0.1 }, thick: 0.005 });
  }
  // The seat hangs on four rods from the cross bars.
  const sw = X * 2 - 0.16, hx = sw / 2 + 0.015, f = { surface: 'metal', colour: 1, round: 0.008 } as const; k.box([sw, 0.035, 0.52], [0, 0.375, 0.02], f).box([sw, 0.03, 0.03], [0, 0.93, -0.33], f);
  for (const s of [-1, 1]) { rod(k, [s * hx, 0.37, 0.26], [s * hx, 0.64, 0.24], 0.014, { ...tube, sides: 8 }); rod(k, [s * hx, 0.37, -0.22], [s * hx, 0.95, -0.335], 0.015, { ...tube, sides: 8 }); k.box([0.05, 0.026, 0.5], [s * hx, 0.65, -0.0], { surface: 'wood', colour: 'oak', round: 0.01 }); rod(k, [s * hx, 0.65, 0.17], [s * hx, y, 0.2], 0.0065, { surface: 'chrome', colour: 'chalk', sides: 6 }); rod(k, [s * hx, 0.65, -0.2], [s * hx, y, -0.2], 0.0065, { surface: 'chrome', colour: 'chalk', sides: 6 }); }
  const one = (sw - 0.03) / 2; for (const s of [-1, 1]) { k.cushion([one - 0.006, 0.12, 0.52], [s * one / 2, 0.45, 0.035], 0.55, { ...cloth0, round: 0.045, shade: 0.04 }); k.cushion([one - 0.006, 0.5, 0.12], [s * one / 2, 0.73, -0.245], 0.55, { ...cloth0, round: 0.045, rot: [-0.2, 0, 0] }); k.cushion([0.32, 0.32, 0.13], [s * (sw / 2 - 0.19), 0.655, -0.11], 0.75, { surface: 'fabric', colour: 2, rot: [-0.32, -s * 0.25, s * 0.08], round: 0.045 }); }
});
