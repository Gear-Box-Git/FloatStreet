import { BufferAttribute, BufferGeometry, CatmullRomCurve3, PlaneGeometry, RingGeometry, Shape as Outline, ShapeGeometry, SphereGeometry, TorusGeometry, Vector2, Vector3 } from 'three';
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js';
import type { PartOptions } from '@/art/contracts';
import { blade, place } from '@/art/parts';
import { piece, sized, val } from '@/art/piece';
import { rng } from '@/core/util';
import { look } from '@/data/palette';
import { disc, fit, web } from './wallart';

type Colour = PartOptions['colour'];
type P = [number, number];
type V = [number, number, number];
type Shape = Record<string, number>;
const TAU = Math.PI * 2, OUT: V = [Math.PI / 2, 0, 0], lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const upright = (s: Shape) => ({ w: 1.25 + 0.35 * val(s, 'width'), d: 1, h: 1.2 });
piece({
  id: 'piano', name: 'Upright piano', category: 'fun', mount: 'floor', price: 190, top: 1.2,
  parts: ['Case', 'Stool pad', 'Pattern and trim'], look: look('walnut', 'tide', 'sun'), printable: true, printOn: 1, printSlot: 2, ...sized(upright),
  sliders: [{ id: 'width', name: 'Width', def: 0.4, low: 'Cottage', high: 'Concert' }, { id: 'legs', name: 'Legs', def: 0.5, low: 'Plain', high: 'Turned' }, { id: 'music', name: 'Music', def: 0.6, low: 'By ear', high: 'All the parts' }],
  uses: [
    { id: 'play', label: 'Play something slow', anim: 'sit-keys', spot: { x: 0, z: 0.33, y: 0.5 }, face: Math.PI, gives: { purpose: 16, rest: 5 }, minutes: 60 },
    { id: 'singalong', label: 'Start a singalong', anim: 'sit-keys', spot: { x: 0, z: 0.33, y: 0.5 }, face: Math.PI, gives: { company: 16, purpose: 6 }, minutes: 60 },
  ], tags: ['music'],
}, (k) => {
  const { w, h } = upright(k.look.shape), back = -0.5, face = -0.2, wood = { surface: 'wood', colour: 0 } as const, trim = { surface: 'metal', colour: 2 } as const, iw = w - 0.09, turn = k.s('legs');
  k.box([w - 0.05, h - 0.07, 0.27], [0, 0.04 + (h - 0.07) / 2, back + 0.145], { ...wood, shade: -0.06 }).box([w, 0.034, 0.35], [0, h - 0.017, back + 0.175], { ...wood, round: 0.011 }).box([w - 0.02, 0.025, 0.315], [0, h - 0.046, back + 0.16], { ...wood, shade: -0.1 });
  k.box([w, 0.06, 0.32], [0, 0.03, back + 0.16], { ...wood, round: 0.01 });
  // Front panels, each with an inlaid line.
  const panel = (y: number, ph: number, pw: number, x: number) => {
    k.box([pw, ph, 0.014], [x, y, face - 0.008], { ...wood, round: 0.006, shade: 0.03 });
    for (const s of [-1, 1]) k.box([pw - 0.06, 0.005, 0.003], [x, y + s * (ph / 2 - 0.03), face], { ...trim, round: 0 }).box([0.005, ph - 0.06, 0.003], [x + s * (pw / 2 - 0.03), y, face], { ...trim, round: 0 });
  };
  panel(0.34, 0.5, iw, 0); for (const s of [-1, 0, 1]) panel(1.0, 0.27, s ? iw * 0.27 : iw * 0.44, s * iw * 0.365);
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.035), r = lerp(0.024, 0.036, turn), n = lerp(0.024, 0.016, turn);
    k.box([0.06, h - 0.08, 0.3], [x, h / 2, back + 0.155], wood).box([0.07, 0.15, 0.31], [x, 0.7, -0.07], { ...wood, round: 0.022 }).box([0.075, 0.06, 0.32], [x, 0.03, -0.065], { ...wood, round: 0.012 });
    k.lathe([[n * 1.2, 0], [n * 1.3, 0.05], [n, 0.09], [r, 0.2], [r * 0.95, 0.3], [n, 0.42], [n * 1.5, 0.45], [n, 0.48], [n * 1.5, 0.57]], [x, 0.058, 0.045], { ...wood, sides: 10 });
  }
  k.box([w - 0.1, 0.05, 0.3], [0, 0.655, -0.065], { ...wood, shade: -0.05 }).box([w - 0.13, 0.035, 0.018], [0, 0.69, 0.076], { ...wood, round: 0.006 });
  // Fewer, wider keys than the real thing: they read better from across a room.
  const kw = w - 0.15, n = Math.round(kw / 0.036 / 7) * 7 + 1, q = kw / n;
  for (let i = 0; i < n; i++) k.box([q - 0.003, 0.024, 0.15], [-kw / 2 + (i + 0.5) * q, 0.697, -0.01], { surface: 'plastic', colour: 'white', round: 0 });
  k.box([kw, 0.02, 0.146], [0, 0.692, -0.011], { surface: 'plastic', colour: 'soot', round: 0 });
  for (let i = 1; i < n; i++) if (![0, 3].includes(i % 7)) k.box([q * 0.52, 0.022, 0.092], [-kw / 2 + i * q, 0.716, -0.039], { surface: 'plastic', colour: 'soot', round: 0 });
  k.box([kw, 0.006, 0.012], [0, 0.712, -0.09], { surface: 'fabric', colour: 'red', round: 0 });
  k.box([w - 0.11, 0.15, 0.02], [0, 0.785, -0.135], { ...wood, rot: [-0.55, 0, 0], round: 0.007 }).box([0.16, 0.018, 0.003], [0, 0.785, -0.1235], { ...trim, rot: [-0.55, 0, 0], round: 0 });
  k.box([iw * 0.5, 0.02, 0.06], [0, 0.868, face + 0.024], { ...wood, round: 0.006 });
  const pages = Math.round(k.s('music') * 3), pw = 0.15, ph = 0.21;
  for (let i = 0; i < pages; i++) {
    const x = (i - (pages - 1) / 2) * (pw + 0.008), tilt = -0.13; k.box([pw, ph, 0.003], [x, 0.98, face + 0.028], { surface: 'paper', colour: i % 2 ? 'white' : 'cream', rot: [tilt, 0, 0], round: 0 });
    for (let r = 0; r < 5; r++) { const Y = 0.075 - r * 0.036; k.box([pw * 0.8, 0.009, 0.001], [x, 0.98 + Y * Math.cos(tilt), face + 0.0305 + Y * Math.sin(tilt)], { surface: 'paper', colour: 'slate', rot: [tilt, 0, 0], round: 0 }); }
  }
  for (const s of [-1, 1]) k.box([0.03, 0.01, 0.09], [s * 0.045, 0.075, face + 0.035], { ...trim, round: 0.004 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.cylinder(0.021, 0.015, 0.4, [x * 0.26, 0.2, 0.33 + z * 0.11], { ...wood, sides: 8 });
  k.box([0.62, 0.06, 0.31], [0, 0.405, 0.33], { ...wood, round: 0.012 }).cushion([0.6, 0.075, 0.29], [0, 0.462, 0.33], 0.55, { surface: 'fabric', colour: 1, print: true, round: 0.028 });
});

const guitar = (s: Shape) => { const S = 0.72 + 0.5 * val(s, 'size'); return { S, box: { w: 0.42 * S + 0.02, d: 0.4, h: 0.09 + 1.0 * S } }; };
piece({
  id: 'guitar-stand', name: 'Guitar on a stand', category: 'fun', mount: 'floor', price: 58,
  parts: ['Front', 'Sides and neck', 'Pattern and binding'], look: look('amber', 'walnut', 'cream'), printable: true, printSlot: 2, ...sized((s) => guitar(s).box),
  sliders: [{ id: 'size', name: 'Size', def: 0.5, low: 'Ukulele', high: 'Bass' }, { id: 'waist', name: 'Waist', def: 0.5, low: 'Straight', high: 'Pinched' }, { id: 'body', name: 'Body', def: 0.5, low: 'Slim', high: 'Deep' }],
  uses: [{ id: 'strum', label: 'Strum the three chords', anim: 'work-hands', spot: { x: 0, z: 0.65 }, face: 0, gives: { purpose: 12, company: 6 }, minutes: 40 }], tags: ['music'],
}, (k) => {
  const { S } = guitar(k.look.shape), dp = (0.05 + 0.07 * k.s('body')) * S, waist = 0.165 - 0.065 * k.s('waist'), tilt = -0.2, m = place([0, 0.105, 0.075], [tilt, 0, 0]);
  const half = new CatmullRomCurve3(([[0, 0], [0.09, 0.004], [0.168, 0.045], [0.198, 0.13], [0.175, 0.215], [waist, 0.292], [0.128, 0.37], [0.132, 0.43], [0.09, 0.48], [0, 0.492]] as P[]).map(([x, y]) => new Vector3(x * S, y * S, 0))).getPoints(22).map((p): P => [p.x, p.y]);
  const edge: P[] = [...half, ...half.slice(1, -1).reverse().map(([x, y]): P => [-x, y])], inset = (f: number): P[] => edge.map(([x, y]) => [x * f, (y - 0.24 * S) * f + 0.24 * S]), wood = { surface: 'wood', colour: 1, matrix: m } as const, z = dp / 2;
  k.extrude(edge, dp, [0, 0, 0], { ...wood, round: 0.006 }).extrude(inset(0.985), 0.004, [0, 0, z + 0.001], { surface: 'plastic', colour: 2, matrix: m });
  k.geometry(new ShapeGeometry(new Outline(inset(0.945).map(([a, b]) => new Vector2(a, b)))), { surface: 'wood', colour: 0, print: true, matrix: m.clone().multiply(place([0, 0, z + 0.0045])) });
  const flat = (x: number, y: number, r: number, lift: number, colour: Colour) => k.cylinder(r, r, 0.002, [x, y, z + lift], { surface: 'plastic', colour, rot: OUT, matrix: m, round: 0, sides: 24 }), hole = 0.335 * S;
  flat(0, hole, 0.057 * S, 0.0045, 2); flat(0, hole, 0.051 * S, 0.0055, 1); flat(0, hole, 0.045 * S, 0.0065, 'soot');
  k.extrude([[0.03, -0.02], [0.075, -0.06], [0.1, -0.03], [0.095, 0.02], [0.06, 0.03]].map(([a, b]) => [a * S, b * S + hole - 0.03 * S] as P), 0.002, [0, 0, z + 0.006], { surface: 'plastic', colour: 1, shade: -0.45, matrix: m });
  k.box([0.115 * S, 0.026 * S, 0.012], [0, 0.13 * S, z + 0.009], { ...wood, shade: -0.35, round: 0.004 }).box([0.075 * S, 0.006, 0.006], [0, 0.134 * S, z + 0.016], { surface: 'plastic', colour: 'white', round: 0, matrix: m });
  // Neck, frets, headstock with a splayed top, and six strings.
  const nut = 0.845 * S, fb = z + 0.012;
  k.box([0.046 * S, nut - 0.47 * S, 0.026], [0, (nut + 0.47 * S) / 2, z - 0.006], { ...wood, round: 0.01 }).box([0.048 * S, nut - 0.385 * S, 0.008], [0, (nut + 0.385 * S) / 2, fb], { surface: 'wood', colour: 'bark', matrix: m, round: 0.002 });
  for (let i = 1; i < 12; i++) { const y = nut - (nut - 0.135 * S) * (1 - 2 ** (-i / 12)); k.box([0.047 * S, 0.0025, 0.002], [0, y, fb + 0.0045], { surface: 'metal', colour: 'chalk', matrix: m, round: 0 }); if ([3, 5, 7, 9].includes(i)) flat(0, y + 0.012 * S, 0.0045 * S, fb - z + 0.0045, 2); }
  k.extrude([[-0.024, 0], [0.024, 0], [0.036, 0.03], [0.041, 0.145], [0.02, 0.155], [0, 0.148], [-0.02, 0.155], [-0.041, 0.145], [-0.036, 0.03]].map(([a, b]) => [a * S, b * S] as P), 0.018, [0, nut, z - 0.002], { ...wood, round: 0.004 });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.cylinder(0.004, 0.004, 0.02, [s * 0.044 * S, nut + (0.045 + i * 0.037) * S, z - 0.004], { surface: 'metal', colour: 'chalk', matrix: m, rot: [0, 0, Math.PI / 2], sides: 5 }).box([0.013, 0.018, 0.009], [s * (0.044 * S + 0.013), nut + (0.045 + i * 0.037) * S, z - 0.004], { surface: 'plastic', colour: 2, matrix: m, round: 0.003 });
  for (let i = 0; i < 6; i++) k.box([0.0018, nut - 0.13 * S, 0.0015], [(i - 2.5) * 0.0075 * S, (nut + 0.13 * S) / 2, fb + 0.0085], { surface: 'metal', colour: 'chalk', matrix: m, round: 0 });
  // The stand: two splayed front legs, a back strut, padded hooks.
  const iron = { surface: 'metal', colour: 'ink', sides: 7 } as const, knee: V = [0, 0.44 * S, -0.02 - dp / 2 - 0.05 * S];
  for (const s of [-1, 1]) k.tube([knee, [s * 0.09, 0.13, 0.02], [s * 0.17, 0.012, 0.16]], 0.009, iron).tube([[s * 0.095, 0.1, 0.03], [s * 0.095, 0.085, 0.09 + dp / 2], [s * 0.095, 0.13, 0.125 + dp / 2]], 0.01, { surface: 'rubber', colour: 'ink', sides: 7 });
  k.tube([[-0.1, 0.1, 0.028], [0.1, 0.1, 0.028]], 0.008, iron).tube([knee, [0, 0.012, -0.19]], 0.009, iron);
  for (const [x, zz] of [[-0.17, 0.16], [0.17, 0.16], [0, -0.19]]) k.sphere(0.013, [x, 0.012, zz], { surface: 'rubber', colour: 'soot' });
});

const scope = (s: Shape) => {
  const L = 0.72 + 0.5 * val(s, 'length'), t = 0.12 + 0.75 * val(s, 'tilt'), y = 0.88 + 0.35 * val(s, 'height'), out = (L / 2) * Math.cos(t);
  return { L, t, y, box: { w: Math.max(0.74, 2 * out * Math.sin(0.75) + 0.08), d: Math.max(0.7, 2 * out * Math.cos(0.75) + 0.08), h: y + 0.05 + (L / 2) * Math.sin(t) + 0.045 * Math.cos(t) } };
};
piece({
  id: 'telescope', name: 'Telescope', category: 'fun', mount: 'floor', price: 95,
  parts: ['Tube', 'Brass', 'Tripod'], look: look('white', '#c9a24c', 'oak'), ...sized((s) => scope(s).box),
  sliders: [{ id: 'height', name: 'Height', def: 0.5 }, { id: 'length', name: 'Length', def: 0.5, low: 'Pocket', high: 'Observatory' }, { id: 'tilt', name: 'Aim', def: 0.45, low: 'Across the bay', high: 'At the stars' }],
  uses: [{ id: 'stars', label: 'Look for Saturn', anim: 'think', spot: { x: -0.5, z: 0.62 }, face: 2.4, gives: { purpose: 12, rest: 5 }, minutes: 45 }, { id: 'spy', label: 'See who is on the ferry', anim: 'think', spot: { x: -0.5, z: 0.62 }, face: 2.4, gives: { company: 9, purpose: 3 }, minutes: 20 }], tags: ['stars'],
}, (k) => {
  const { L, t, y } = scope(k.look.shape), m = place([0, y + 0.05, 0], [-(Math.PI / 2 - t), -0.75, 0]), tube = { surface: 'paint', colour: 0, matrix: m } as const, brass = { surface: 'metal', colour: 1 } as const, b = { ...brass, matrix: m };
  // Objective end up, eyepiece end down, all along the tube's own y.
  k.cylinder(0.045, 0.04, L * 0.66, [0, L * 0.1, 0], { ...tube, sides: 20, round: 0 });
  k.lathe([[0.045, 0], [0.056, 0.008], [0.058, 0.09], [0.053, 0.097], [0.048, 0.09], [0.046, 0.02], [0, 0.02]], [0, L / 2 - 0.097, 0], { ...b, sides: 22 });
  k.cylinder(0.046, 0.046, 0.002, [0, L / 2 - 0.03, 0], { surface: 'screen', colour: 'navy', matrix: m, round: 0, sides: 20 });
  for (const at of [-0.22, 0.05, 0.3]) k.lathe([[0.041, 0], [0.049, 0.003], [0.049, 0.015], [0.041, 0.018]], [0, L * at, 0], { ...b, sides: 20 });
  k.cylinder(0.031, 0.029, L * 0.13, [0, -L * 0.29, 0], { ...b, sides: 16 }).cylinder(0.02, 0.02, L * 0.1, [0, -L * 0.39, 0], { ...b, sides: 14 }).lathe([[0, 0], [0.018, 0], [0.027, 0.006], [0.027, 0.018], [0.018, 0.034], [0, 0.034]], [0, -L / 2, 0], { surface: 'rubber', colour: 'soot', matrix: m, sides: 14 });
  k.cylinder(0.012, 0.012, 0.05, [0.04, -L * 0.29, 0], { ...b, rot: [0, 0, Math.PI / 2] }).cylinder(0.017, 0.017, 0.012, [0.066, -L * 0.29, 0], { ...b, rot: [0, 0, Math.PI / 2] });
  k.cylinder(0.012, 0.012, L * 0.24, [0, -L * 0.05, -0.068], { ...tube, sides: 10 }).cylinder(0.016, 0.016, 0.022, [0, L * 0.07, -0.068], { ...b, sides: 10 }).cylinder(0.014, 0.012, 0.02, [0, -L * 0.17, -0.068], { ...b, sides: 10 });
  for (const s of [-0.12, 0.03]) k.box([0.008, 0.012, 0.03], [0, L * s, -0.052], { ...b, round: 0 });
  // Yoke and tripod.
  const yaw = place([0, 0, 0], [0, -0.75, 0]); for (const s of [-1, 1]) k.box([0.01, 0.11, 0.035], [s * 0.056, y + 0.015, 0], { ...brass, matrix: yaw, round: 0.003 }).cylinder(0.02, 0.02, 0.016, [s * 0.066, y + 0.05, 0], { ...brass, matrix: yaw, rot: [0, 0, Math.PI / 2], sides: 12 });
  k.box([0.122, 0.014, 0.036], [0, y - 0.045, 0], { ...brass, matrix: yaw, round: 0.003 }).cylinder(0.035, 0.05, 0.05, [0, y - 0.07, 0], { ...brass, sides: 16 }).cylinder(0.062, 0.062, 0.02, [0, y - 0.1, 0], { surface: 'wood', colour: 2, sides: 18 });
  const top = y - 0.105;
  for (let i = 0; i < 3; i++) {
    const a = Math.PI / 12 + (i * TAU) / 3, x = Math.sin(a), z = Math.cos(a), at = (r: number, h: number): V => [x * r, h, z * r];
    k.tube([at(0.05, top), at(0.36, 0.03)], 0.0165, { surface: 'wood', colour: 2, sides: 8 }).tube([at(0.355, 0.045), at(0.375, 0)], 0.0145, { ...brass, sides: 8 }).tube([at(0.17, top * 0.6), at(0.195, top * 0.52)], 0.021, { ...brass, sides: 10 });
    k.tube([at(0.02, top * 0.42), at(0.22, top * 0.44)], 0.006, brass);
  }
  k.cylinder(0.03, 0.03, 0.012, [0, top * 0.42, 0], { ...brass, sides: 14 });
});

const hifi = (s: Shape) => { const top = 0.56 + 0.2 * val(s, 'legs'); return { w: 0.72 + 0.55 * val(s, 'width'), d: 0.44, h: top + 0.42, top }; };
const SLEEVES = ['coral', 'navy', 'sun', 'white', 'teal', 'plum', 'orange', 'sky', 'bottle', 'cream', 'soot', 'rose'];
piece({
  id: 'record-player', name: 'Record player', category: 'fun', mount: 'floor', price: 88,
  parts: ['Cabinet', 'Speaker cloth', 'Pattern and label'], look: look('oak', 'sand', 'coral', 'chequer'), printable: true, printOn: 1, printSlot: 2, ...sized((s) => { const { w, d, h } = hifi(s); return { w, d, h }; }),
  sliders: [{ id: 'width', name: 'Width', def: 0.4 }, { id: 'legs', name: 'Legs', def: 0.5, low: 'Short', high: 'Long' }, { id: 'records', name: 'Records', def: 0.6, low: 'Just the hits', high: 'Everything' }],
  uses: [{ id: 'dance', label: 'Dance to side two', anim: 'dance', spot: { x: 0, z: 0.8 }, face: 0, gives: { rest: 6, company: 7 }, minutes: 30 }, { id: 'choose', label: 'Choose a record', anim: 'think', spot: { x: 0, z: 0.55 }, face: Math.PI, gives: { purpose: 6, rest: 5 }, minutes: 20 }], tags: ['music'],
}, (k) => {
  const { w, top } = hifi(k.look.shape), d = 0.42, up = top - 0.42, wood = { surface: 'wood', colour: 0 } as const, t = 0.022, sw = (w - t * 4) * 0.25, mid = w - t * 4 - sw * 2, y0 = up + t, ih = top - up - t * 2, front = d / 2, brass = { surface: 'metal', colour: 'sun' } as const;
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.tube([[x * (w / 2 - 0.09), up + 0.01, z * 0.13], [x * (w / 2 - 0.05), 0.02, z * 0.175]], 0.015, { ...wood, sides: 8 }).cylinder(0.0145, 0.012, 0.03, [x * (w / 2 - 0.05), 0.015, z * 0.176], { ...brass, sides: 8 });
  k.box([w, t, d], [0, top - t / 2, 0], { ...wood, round: 0.008 }).box([w, t, d], [0, up + t / 2, 0], { ...wood, round: 0.008 }).box([w - 0.02, ih, 0.012], [0, y0 + ih / 2, -d / 2 + 0.012], { ...wood, shade: -0.25 });
  for (const s of [-1, 1]) {
    k.box([t, ih + 0.01, d], [s * (w - t) / 2, y0 + ih / 2, 0], { ...wood, round: 0.006 }).box([t, ih, d - 0.02], [s * (mid / 2 + t / 2), y0 + ih / 2, -0.005], { ...wood, round: 0.004 });
    const x = s * (mid / 2 + t + sw / 2); k.box([sw, ih, 0.02], [x, y0 + ih / 2, front - 0.032], { surface: 'fabric', colour: 1, print: true, round: 0 });
    k.box([sw, 0.008, 0.012], [x, y0 + 0.004, front - 0.016], { ...wood, round: 0 }).box([0.03, 0.012, 0.004], [x, y0 + 0.035, front - 0.02], { ...brass, round: 0 });
  }
  // Sleeves in the middle bay, a few leaning into the gap.
  const rand = rng(12), full = mid * lerp(0.22, 0.92, k.s('records')); let x = -mid / 2 + 0.006, last = 0;
  while (x < -mid / 2 + full) { const q = 0.007 + rand() * 0.006, h = 0.3 + rand() * 0.012; last = (last + 1 + Math.floor(rand() * 9)) % SLEEVES.length; k.box([q, h, 0.3], [x + q / 2, y0 + h / 2, 0.02 + rand() * 0.012], { surface: 'paper', colour: SLEEVES[last], round: 0 }); x += q + 0.0015; }
  if (mid / 2 - x > 0.09) k.box([0.01, 0.3, 0.3], [x + 0.04, y0 + 0.147, 0.03], { surface: 'paper', colour: 2, round: 0, rot: [0, 0, 0.2] });
  // The deck: plinth, platter, a record going round, arm across it, clear lid up.
  const pw = 0.46, y = top + 0.012, py = y + 0.055, px = -0.055; for (const a of [-1, 1]) for (const b of [-1, 1]) k.cylinder(0.018, 0.018, 0.014, [a * 0.19, top + 0.006, b * 0.14], { surface: 'rubber', colour: 'soot', sides: 10 });
  k.box([pw, 0.055, 0.36], [0, y + 0.0275, 0.01], { ...wood, shade: -0.12, round: 0.01 }).box([pw - 0.016, 0.004, 0.344], [0, py, 0.01], { surface: 'metal', colour: 'chalk', round: 0 });
  k.cylinder(0.152, 0.152, 0.014, [px, py + 0.009, 0.015], { surface: 'metal', colour: 'pebble', sides: 32 }).lathe([[0, 0], [0.148, 0], [0.148, 0.003], [0.143, 0.004], [0.05, 0.003], [0, 0.003]], [px, py + 0.016, 0.015], { surface: 'screen', colour: 'soot', sides: 36 });
  for (const r of [0.085, 0.118]) k.geometry(new TorusGeometry(r, 0.001, 3, 28).rotateX(Math.PI / 2), { surface: 'screen', colour: 'slate', matrix: place([px, py + 0.0196, 0.015]) });
  k.cylinder(0.049, 0.049, 0.002, [px, py + 0.0205, 0.015], { surface: 'paper', colour: 2, round: 0, sides: 20 }).cylinder(0.02, 0.02, 0.002, [px, py + 0.022, 0.015], { surface: 'paper', colour: 'white', round: 0, sides: 14 }).cylinder(0.004, 0.004, 0.016, [px, py + 0.028, 0.015], { surface: 'metal', colour: 'chalk', sides: 6 });
  k.cylinder(0.024, 0.026, 0.03, [0.17, py + 0.016, -0.1], { surface: 'metal', colour: 'chalk', sides: 14 }).tube([[0.172, py + 0.04, -0.135], [0.17, py + 0.042, -0.08], [0.165, py + 0.038, 0.04], [0.125, py + 0.03, 0.09], [0.075, py + 0.027, 0.1]], 0.0045, { surface: 'chrome', colour: 'chalk', sides: 6 }).box([0.03, 0.012, 0.016], [0.066, py + 0.026, 0.101], { surface: 'plastic', colour: 'ink', rot: [0, 0.1, 0] }).cylinder(0.014, 0.014, 0.026, [0.172, py + 0.04, -0.145], { surface: 'metal', colour: 'slate', rot: OUT, sides: 12 });
  for (const z of [0.12, 0.155]) k.cylinder(0.011, 0.012, 0.012, [0.185, py + 0.007, z], { ...brass, sides: 10 });
  const lid = place([0, py + 0.006, -0.168], [-0.22, 0, 0]), glass = { surface: 'glass', colour: 'mist', matrix: lid, round: 0 } as const;
  k.box([pw - 0.01, 0.32, 0.005], [0, 0.16, -0.002], glass).box([pw - 0.01, 0.005, 0.05], [0, 0.32, 0.024], glass); for (const s of [-1, 1]) k.box([0.005, 0.32, 0.05], [s * (pw / 2 - 0.0075), 0.16, 0.024], glass).box([0.04, 0.02, 0.012], [s * 0.15, 0, -0.003], { surface: 'metal', colour: 'chalk', matrix: lid });
});

// Rough coastlines in degrees: enough points to be recognised across a room.
const LAND: P[][] = [
  [[-166, 66], [-150, 71], [-125, 70], [-108, 72], [-94, 71], [-82, 68], [-94, 59], [-82, 54], [-78, 61], [-64, 58], [-56, 51], [-66, 45], [-75, 38], [-81, 31], [-81, 25], [-90, 30], [-97, 26], [-96, 19], [-88, 21], [-88, 15], [-78, 8], [-85, 11], [-96, 15], [-106, 21], [-112, 29], [-118, 34], [-124, 42], [-124, 49], [-134, 57], [-150, 60], [-164, 55]],
  [[-78, 8], [-71, 12], [-60, 9], [-50, 1], [-35, -7], [-39, -17], [-48, -27], [-57, -36], [-65, -43], [-69, -54], [-74, -48], [-71, -30], [-70, -18], [-80, -5]],
  [[-17, 15], [-10, 30], [-5, 35], [10, 37], [20, 32], [33, 31], [43, 12], [51, 12], [40, -4], [40, -16], [32, -29], [19, -34], [12, -18], [9, 0], [6, 5], [-8, 5]],
  [[-9, 37], [-9, 43], [-1, 45], [-4, 49], [8, 54], [9, 58], [22, 55], [22, 60], [17, 61], [11, 58], [5, 60], [14, 68], [27, 71], [42, 67], [60, 69], [75, 73], [104, 77], [130, 72], [160, 70], [178, 67], [163, 60], [157, 52], [141, 58], [140, 50], [128, 39], [122, 38], [121, 28], [109, 20], [106, 9], [101, 13], [103, 2], [98, 9], [92, 22], [80, 14], [77, 8], [72, 20], [60, 25], [56, 26], [59, 21], [44, 13], [35, 28], [36, 36], [27, 37], [23, 38], [16, 40], [8, 44], [0, 39]],
  [[114, -22], [122, -17], [131, -12], [137, -15], [142, -11], [146, -19], [153, -27], [150, -37], [140, -37], [131, -32], [116, -35]],
  [[-45, 60], [-22, 70], [-20, 80], [-40, 83], [-65, 79], [-53, 68]],
  [[-5, 50], [1, 52], [-2, 57], [-6, 58], [-4, 54]], [[131, 32], [141, 37], [144, 43], [139, 40]], [[44, -25], [50, -15], [47, -25]], [[95, 5], [106, -6], [118, -8], [118, 5], [108, 2]], [[168, -46], [175, -37], [177, -40]],
];
const orb = (s: Shape) => { const R = 0.17 + 0.13 * val(s, 'size'), y = R + 0.07 + 0.42 * val(s, 'stand'); return { R, y, box: { w: R * 2.36, d: R * 2.36, h: y + R * 1.09 + 0.02 } }; };
/** Every coast once, on a ball of radius 1. */
let coasts: BufferGeometry[] | undefined;
const land = (): BufferGeometry[] => (coasts ??= LAND.map((l) => {
  const g = new TessellateModifier(17, 5).modify(new ShapeGeometry(new Outline(l.map(([a, b]) => new Vector2(a, b))))), p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { const a = (p.getX(i) * Math.PI) / 180, b = (p.getY(i) * Math.PI) / 180, v: V = [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)]; n.setXYZ(i, ...v); p.setXYZ(i, ...v); }
  return g;
}));
piece({
  id: 'globe', name: 'Library globe', category: 'fun', mount: 'floor', price: 62,
  parts: ['Sea', 'Land', 'Stand'], look: look('#8fb9bd', 'sand', 'walnut'), ...sized((s) => orb(s).box),
  sliders: [{ id: 'size', name: 'Size', def: 0.5 }, { id: 'stand', name: 'Stand', def: 0.6, low: 'Low', high: 'Tall' }, { id: 'turn', name: 'Turned to', def: 0.4, low: 'West', high: 'East' }],
  uses: [{ id: 'spin', label: 'Spin it and point', anim: 'point', spot: { x: 0, z: 0.62 }, face: Math.PI, gives: { purpose: 9 }, minutes: 15 }],
}, (k) => {
  const { R, y } = orb(k.look.shape), wood = { surface: 'wood', colour: 2 } as const, brass = { surface: 'metal', colour: '#c9a24c' } as const, ring = R * 1.17;
  const m = place([0, y, 0], [0, 0, -0.4], 'XYZ').multiply(place([0, 0, 0], [0, (0.35 - k.s('turn')) * 3.1, 0]));
  k.sphere(R, [0, 0, 0], { surface: 'paint', colour: 0, matrix: m });
  for (const g of land()) k.geometry(g.clone().scale(R * 1.016, R * 1.016, R * 1.016), { surface: 'paint', colour: 1, matrix: m });
  k.geometry(new TorusGeometry(R * 1.055, R * 0.022, 6, 40), { ...brass, matrix: place([0, y, 0]) });
  for (const s of [-1, 1]) k.cylinder(R * 0.03, R * 0.03, R * 0.12, [0, s * R * 1.03, 0], { ...brass, matrix: place([0, y, 0], [0, 0, -0.4]), sides: 8 });
  k.lathe([[R * 1.045, -0.012], [ring - 0.004, -0.012], [ring, -0.006], [ring, 0.008], [ring - 0.005, 0.013], [R * 1.045, 0.013], [R * 1.045, -0.012]], [0, y, 0], { ...wood, sides: 36 });
  const low = y - R * 1.12, foot = Math.min(0.075, low * 0.6 + 0.01), leg = y - 0.012;
  for (let i = 0; i < 4; i++) {
    const a = ((i + 0.5) / 4) * TAU, x = Math.sin(a) * (ring - 0.02), z = Math.cos(a) * (ring - 0.02);
    k.lathe([[0.009, 0], [0.014, 0.014], [0.01, 0.03], [0.017, leg * 0.3], [0.01, leg * 0.52], [0.016, leg * 0.56], [0.011, leg * 0.6], [0.018, leg * 0.85], [0.012, leg]], [x, 0, z], { ...wood, sides: 10 });
    k.tube([[x, foot, z], [0, foot, 0]], 0.0085, wood);
  }
  k.lathe([[0, -0.014], [0.026, -0.012], [0.032, 0], [0.022, 0.016], [0.012, 0.026], [0.014, Math.max(0.03, low - foot)], [0, Math.max(0.032, low - foot + 0.004)]], [0, foot, 0], { ...wood, sides: 14 });
});

const ship = (s: Shape) => { const L = 0.36 + 0.34 * val(s, 'size'), rig = L * (0.78 + 0.45 * val(s, 'rig')); return { L, rig, box: { w: L * 1.14, d: L * 0.3, h: 0.05 + L * 0.2 + rig } }; };
piece({
  id: 'model-boat', name: 'Model boat', category: 'fun', mount: 'surface', price: 34,
  parts: ['Hull', 'Sails', 'Pattern and stripe'], look: look('teal', 'white', 'coral', 'stripe-breton'), printable: true, printOn: 1, printSlot: 2, ...sized((s) => ship(s).box),
  sliders: [{ id: 'size', name: 'Size', def: 0.45 }, { id: 'rig', name: 'Rig', def: 0.5, low: 'Stumpy', high: 'Racing' }, { id: 'masts', name: 'Masts', def: 0, low: 'One', high: 'Two' }], tags: ['boat'],
}, (k) => {
  const { L, rig } = ship(k.look.shape), D = L * 0.17, B = L * 0.115, y0 = 0.05, two = k.s('masts') > 0.5, wood = { surface: 'wood', colour: 'oak' } as const;
  const beam = (t: number) => B * (t > 0 ? Math.max(0, 1 - t ** 2.3) ** 0.75 : 1 - 0.34 * t * t), rim = (t: number) => y0 + D * (1 + 0.2 * t * t + (t > 0 ? 0.16 * t ** 3 : 0)), keel = (t: number) => y0 + D * (t > 0 ? 0.95 * t ** 6 : 0.32 * t * t);
  const ts = Array.from({ length: 15 }, (_, i) => -1 + (i / 14) * 2), at = (t: number, a: number, s: number): V => [t * L * 0.48, rim(t) - (rim(t) - keel(t)) * Math.sin(a), s * beam(t) * Math.cos(a) ** 0.62];
  const bands: [number[], Colour, number][] = [[[0, 0.18, 0.36], 0, 0], [[0.36, 0.5], 2, 0], [[0.5, 0.8, 1.1, 1.35, Math.PI / 2], 0, -0.38]];
  for (const s of [-1, 1]) for (const [as, colour, shade] of bands) web(k, as.map((a) => ts.map((t) => at(t, a, -s)).sort((p, q) => s * (q[0] - p[0]))), null, false, { surface: 'paint', colour, shade });
  // Transom, planked deck, capping rail and keel.
  const stern = [0, 0.4, 0.8, 1.2, Math.PI / 2].map((a) => at(-1, a, 1)), end: P[] = [...stern.map((p): P => [p[2], p[1]]), ...stern.slice(0, -1).reverse().map((p): P => [-p[2], p[1]])];
  k.extrude(end, 0.004, [0, 0, 0], { surface: 'wood', colour: 'oak', matrix: place([-L * 0.48, 0, 0], [0, Math.PI / 2, 0]) });
  web(k, [-1, 1].map((s) => ts.map((t): V => [t * L * 0.48, rim(t) - 0.012, s * beam(t)])), null, false, { surface: 'wood', colour: 'sand' });
  for (const s of [-1, 1]) k.tube(ts.filter((_, i) => i % 2 === 0).map((t): V => [t * L * 0.48, rim(t), s * beam(t)]), 0.004, wood);
  k.box([L * 0.62, 0.02, 0.008], [-L * 0.03, y0 - 0.002, 0], { surface: 'paint', colour: 0, shade: -0.45, round: 0 });
  k.box([L * 0.2, L * 0.05, B * 0.95], [-L * 0.2, rim(-0.4) + L * 0.018, 0], { surface: 'paint', colour: 'white', round: 0.005 }).box([L * 0.22, 0.007, B * 1.1], [-L * 0.2, rim(-0.4) + L * 0.046, 0], { ...wood, round: 0.003 });
  for (const s of [-1, 1]) for (const x of [-0.25, -0.15]) k.cylinder(L * 0.011, L * 0.011, 0.003, [x * L, rim(-0.4) + L * 0.022, s * B * 0.48], { surface: 'screen', colour: 'ink', rot: OUT, sides: 10 });
  const deck = y0 + D, sail = (a: V, b: V, top: V, belly: number) => {
    const rows = Array.from({ length: 7 }, (_, i) => Array.from({ length: 6 }, (_, j): V => { const u = j / 5, v = i / 6, p = [0, 1, 2].map((n) => lerp(lerp(a[n], b[n], u), top[n], v)) as V; p[2] += belly * Math.sin(u * Math.PI) * (1 - v) * Math.sin(0.5 + v * 2.2) * 1.5; return p; }));
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(rows.flat(2)), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(rows.flat().length * 2), 2)); fit(g, L * 0.42, (a[1] + top[1]) / 2);
    const uv = g.attributes.uv; web(k, rows, (i, j) => [uv.getX(i * 6 + j), uv.getY(i * 6 + j)], true, { surface: 'fabric', colour: 1, print: true });
  };
  const mast = (x: number, tall: number, boom: number) => {
    k.cylinder(0.003, 0.0055, tall, [x, deck + tall / 2 - 0.01, 0], { ...wood, sides: 7 }).cylinder(0.0035, 0.0035, boom, [x - boom / 2, deck + L * 0.12, 0.004], { ...wood, rot: [0, 0, Math.PI / 2], sides: 6 });
    sail([x - boom * 0.97, deck + L * 0.13, 0.004], [x - 0.006, deck + L * 0.13, 0.004], [x - 0.006, deck + tall * 0.95, 0], L * 0.05);
  };
  const mx = two ? L * 0.13 : L * 0.05, tall = rig - 0.01;
  mast(mx, tall, two ? L * 0.3 : L * 0.42); if (two) mast(-L * 0.27, tall * 0.68, L * 0.24);
  sail([mx + 0.012, deck + L * 0.07, 0], [L * 0.5, rim(1) + 0.012, 0], [mx + 0.006, deck + tall * 0.84, 0], L * 0.045);
  k.tube([[L * 0.4, rim(0.85), 0], [L * 0.56, rim(1) + L * 0.03, 0]], 0.0045, wood);
  for (const s of [-1, 1]) k.tube([[mx - L * 0.03, rim(0), s * beam(0) * 0.96], [mx, deck + tall * 0.9, 0]], 0.0011, { surface: 'fabric', colour: 'ink', sides: 3 });
  k.extrude([[0, 0], [0, 0.026], [-L * 0.13, 0.013]], 0.002, [mx, deck + tall - 0.034, 0], { surface: 'fabric', colour: 2 });
  // Cradle.
  k.box([L * 0.56, 0.014, L * 0.25], [-L * 0.02, 0.007, 0], { surface: 'wood', colour: 'walnut', round: 0.005 }).box([L * 0.16, 0.007, 0.002], [-L * 0.02, 0.0075, L * 0.125], { surface: 'metal', colour: 'sun', round: 0 });
  for (const x of [-0.2, 0.17]) { const Y = keel(x * 2.08) - 0.012, q = B * 0.72; k.extrude([[-q * 0.9, -Y], [q * 0.9, -Y], [q, D * 0.42], [q * 0.85, D * 0.42], [q * 0.4, 0.012], [0, 0.002], [-q * 0.4, 0.012], [-q * 0.85, D * 0.42], [-q, D * 0.42]], 0.012, [0, 0, 0], { surface: 'wood', colour: 'walnut', matrix: place([x * L, Y + 0.012, 0], [0, Math.PI / 2, 0]) }); }
});

const doll = (s: Shape) => { const w = 0.62 + 0.36 * val(s, 'width'), n = 1 + Math.round(val(s, 'floors') * 2), roof = w * (0.24 + 0.24 * val(s, 'roof')); return { w, n, roof, box: { w: w + 0.06, d: 0.42, h: 0.07 + n * 0.29 + roof + 0.02 } }; };
piece({
  id: 'dolls-house', name: 'Dolls’ house', category: 'fun', mount: 'floor', price: 72,
  parts: ['Walls', 'Roof', 'Wallpaper'], look: look('blush', 'tide', 'coral', 'floral'), printable: true, printOn: 'cream', printSlot: 2, ...sized((s) => doll(s).box),
  sliders: [{ id: 'floors', name: 'Floors', def: 0.5, low: 'Bungalow', high: 'Town house' }, { id: 'width', name: 'Width', def: 0.45 }, { id: 'roof', name: 'Roof', def: 0.5, low: 'Low', high: 'Steep' }],
  uses: [{ id: 'play', label: 'Rearrange the furniture', anim: 'work-hands', spot: { x: 0, z: 0.6 }, face: Math.PI, gives: { purpose: 12, company: 3 }, minutes: 45 }], tags: ['child'],
}, (k) => {
  const { w, n, roof } = doll(k.look.shape), d = 0.34, H = 0.29, y0 = 0.07, t = 0.016, top = y0 + n * H, wall = { surface: 'paint', colour: 0, round: 0.004 } as const, white = { surface: 'paint', colour: 'white', round: 0.004 } as const, sill = { ...white, round: 0 } as const, back = -d / 2, split = w * 0.06;
  k.box([w + 0.04, 0.035, d + 0.06], [0, 0.0525, 0], { surface: 'wood', colour: 'oak', round: 0.008 }); for (const a of [-1, 1]) for (const b of [-1, 1]) k.sphere(0.022, [a * (w / 2 - 0.05), 0.02, b * 0.13], { surface: 'wood', colour: 'oak' });
  for (const s of [-1, 1]) {
    k.box([t, n * H, d], [s * (w - t) / 2, y0 + (n * H) / 2, 0], wall).box([0.026, n * H, 0.022], [s * (w / 2 - 0.011), y0 + (n * H) / 2, d / 2 - 0.004], white);
    for (let i = 0; i < n; i++) k.box([0.008, 0.13, 0.11], [s * (w / 2 + 0.001), y0 + (i + 0.54) * H, 0], sill).box([0.008, 0.1, 0.08], [s * (w / 2 + 0.003), y0 + (i + 0.54) * H, 0], { surface: 'screen', colour: 'sky', round: 0 }).box([0.012, 0.012, 0.13], [s * (w / 2 + 0.004), y0 + (i + 0.54) * H - 0.07, 0], sill).box([0.005, 0.1, 0.007], [s * (w / 2 + 0.006), y0 + (i + 0.54) * H, 0], sill);
  }
  k.box([w - 0.01, n * H, 0.012], [0, y0 + (n * H) / 2, back + 0.006], wall);
  for (let i = 0; i <= n; i++) k.box([w - t * 2, 0.014, d - 0.012], [0, y0 + i * H + (i === n ? -0.007 : 0.007), 0.004], { surface: 'wood', colour: 'sand', round: 0 }).box([w - 0.03, 0.02, 0.012], [0, y0 + i * H + (i === n ? -0.008 : 0.008), d / 2 + 0.001], sill);
  const it = (sz: V, x: number, y: number, z: number, colour: Colour, surface: PartOptions['surface'] = 'wood', round = 0) => k.box(sz, [x, y + sz[1] / 2, z], { surface, colour, round });
  const tiny: ((x: number, y: number, rw: number) => void)[] = [
    (x, y) => { // parlour: sofa, rug, picture
      it([0.15, 0.03, 0.07], x, y + 0.012, back + 0.075, 'lagoon', 'fabric', 0.01); it([0.15, 0.075, 0.025], x, y + 0.012, back + 0.045, 'lagoon', 'fabric', 0.01); for (const s of [-1, 1]) it([0.022, 0.05, 0.07], x + s * 0.075, y + 0.012, back + 0.075, 'lagoon', 'fabric', 0.009);
      it([0.17, 0.003, 0.1], x, y, 0.06, 'cream', 'fabric', 0); it([0.075, 0.006, 0.045], x, y + 0.032, 0.06, 'walnut'); for (const s of [-1, 1]) it([0.006, 0.032, 0.036], x + s * 0.03, y, 0.06, 'walnut', 'wood', 0); it([0.055, 0.042, 0.005], x, y + 0.155, back + 0.017, 'sun', 'wood', 0); it([0.043, 0.03, 0.004], x, y + 0.161, back + 0.02, 'sky', 'paper', 0);
    },
    (x, y) => { // kitchen: range, dresser top, table laid for tea
      it([0.075, 0.09, 0.055], x - 0.045, y, back + 0.042, 'white', 'ceramic'); it([0.05, 0.04, 0.003], x - 0.045, y + 0.02, back + 0.071, 'ink', 'screen', 0); it([0.08, 0.085, 0.055], x + 0.04, y, back + 0.042, 'sage', 'paint'); it([0.16, 0.006, 0.06], x - 0.002, y + 0.088, back + 0.043, 'oak'); it([0.13, 0.006, 0.03], x, y + 0.17, back + 0.03, 'oak');
      for (let i = 0; i < 3; i++) k.cylinder(0.009, 0.008, 0.018, [x - 0.035 + i * 0.035, y + 0.185, back + 0.03], { surface: 'ceramic', colour: ['red', 'white', 'sun'][i], sides: 8 });
      k.cylinder(0.042, 0.042, 0.006, [x, y + 0.055, 0.055], { surface: 'wood', colour: 'oak', sides: 16 }).cylinder(0.006, 0.018, 0.054, [x, y + 0.027, 0.055], { surface: 'wood', colour: 'oak', sides: 8 }); k.sphere(0.011, [x, y + 0.067, 0.055], { surface: 'ceramic', colour: 'blue' }); for (const s of [-1, 1]) k.cylinder(0.016, 0.016, 0.032, [x + s * 0.062, y + 0.016, 0.065], { surface: 'wood', colour: 'red', sides: 10 });
    },
    (x, y) => { // bedroom
      it([0.105, 0.03, 0.17], x + 0.02, y + 0.01, back + 0.105, 'oak'); it([0.1, 0.022, 0.16], x + 0.02, y + 0.034, back + 0.107, 'white', 'fabric', 0.008); it([0.108, 0.02, 0.105], x + 0.02, y + 0.04, back + 0.14, 'marigold', 'fabric', 0.008); it([0.105, 0.09, 0.01], x + 0.02, y, back + 0.02, 'oak'); it([0.06, 0.018, 0.035], x + 0.02, y + 0.054, back + 0.048, 'white', 'fabric', 0.007);
      it([0.04, 0.05, 0.04], x - 0.065, y, back + 0.036, 'oak'); k.cylinder(0.01, 0.017, 0.022, [x - 0.065, y + 0.077, back + 0.036], { surface: 'glow', colour: 'cream', sides: 10 }).cylinder(0.004, 0.006, 0.018, [x - 0.065, y + 0.058, back + 0.036], { surface: 'metal', colour: 'sun', sides: 6 });
    },
    (x, y) => { // bath, on a checked mat
      k.box([0.15, 0.05, 0.075], [x, y + 0.036, back + 0.07], { surface: 'ceramic', colour: 'white', round: 0.022 }); it([0.125, 0.004, 0.05], x, y + 0.059, back + 0.07, 'sky', 'water', 0); k.sphere(0.009, [x + 0.03, y + 0.068, back + 0.07], { surface: 'plastic', colour: 'sun' });
      it([0.09, 0.003, 0.055], x, y, 0.03, 'mint', 'fabric', 0); it([0.045, 0.065, 0.005], x - 0.02, y + 0.13, back + 0.017, 'chalk', 'screen', 0);
    },
  ];
  for (let i = 0; i < n; i++) {
    const y = y0 + i * H + 0.014, s = i % 2 ? -1 : 1, x0 = -w / 2 + t, x1 = w / 2 - t, m = s * split, order = n === 1 ? [0, 1] : i === 0 ? [0, 1] : i === 1 ? [3, 2] : [2, 0];
    k.box([0.012, H - 0.02, d - 0.03], [m, y + (H - 0.02) / 2, -0.005], wall).box([0.016, H - 0.02, 0.012], [m, y + (H - 0.02) / 2, d / 2 - 0.018], sill);
    for (const [j, [a, b]] of ([[x0, m - 0.006], [m + 0.006, x1]] as P[]).entries()) {
      const rw = b - a, x = (a + b) / 2, papered = (i + j) % 2 === 0;
      k.geometry(fit(new PlaneGeometry(rw, H - 0.02), 0.15), { surface: 'paper', colour: papered ? 'cream' : 2, shade: papered ? 0 : 0.35, print: papered, matrix: place([x, y + (H - 0.02) / 2, back + 0.0135]) });
      k.box([rw, 0.014, 0.004], [x, y + 0.007, back + 0.016], { ...white, round: 0 }); tiny[order[j]](x, y, rw);
    }
  }
  // Roof: gable at the back, two slopes with eaves, a room under them and a chimney.
  const half = w / 2 + 0.03, a = Math.atan2(roof, w / 2), len = Math.hypot(half, half * Math.tan(a)) + 0.004;
  k.extrude([[-w / 2, 0], [w / 2, 0], [0, roof]], 0.012, [0, top, back + 0.006], wall);
  for (const s of [-1, 1]) {
    const cx = (s * half) / 2, cy = top + roof - (half / 2) * Math.tan(a) + 0.008; k.box([len, 0.02, d + 0.05], [cx, cy, 0.0], { surface: 'shingle', colour: 1, rot: [0, 0, -s * a], round: 0.004 }).box([len, 0.026, 0.012], [cx, cy, d / 2 + 0.028], { ...white, rot: [0, 0, -s * a] });
  }
  const cy = top + roof * 0.72; k.box([0.055, roof * 0.5 + 0.02, 0.06], [w * 0.24, cy + 0.01 - roof * 0.12, -0.05], { surface: 'brick', colour: 'brick', round: 0.003 });
  if (roof > 0.2) { const y = top; it([0.09, 0.05, 0.06], -0.07, y, back + 0.07, 'walnut'); it([0.092, 0.012, 0.062], -0.07, y + 0.05, back + 0.07, 'oak'); it([0.05, 0.045, 0.045], 0.06, y, back + 0.06, 'sand', 'paper', 0); k.sphere(0.022, [0.02, y + 0.022, 0.03], { surface: 'plastic', colour: 'red' }); disc(k, 0, y + roof * 0.55, back + 0.014, 0.03, 'sky', 0, 16); }
});

const sewing = (s: Shape) => ({ w: 0.85 + 0.4 * val(s, 'width'), d: 0.52, h: 1.06 });
piece({
  id: 'sewing-table', name: 'Sewing table', category: 'fun', mount: 'floor', price: 84, top: 0.74,
  parts: ['Table', 'Machine and pattern', 'Cloth'], look: look('oak', 'teal', 'peach', 'floral'), printable: true, printOn: 2, printSlot: 1, ...sized(sewing),
  sliders: [{ id: 'width', name: 'Width', def: 0.4 }, { id: 'cloth', name: 'Cloth', def: 0.6, low: 'A hem', high: 'Whole curtain' }, { id: 'threads', name: 'Threads', def: 0.6, low: 'Black, white', high: 'Every colour' }],
  uses: [{ id: 'sew', label: 'Run something up', anim: 'work-hands', spot: { x: 0, z: 0.62, y: 0.48 }, face: Math.PI, gives: { purpose: 20 }, minutes: 90 }], tags: ['craft'],
}, (k) => {
  const { w, d } = sewing(k.look.shape), h = 0.74, iron = { surface: 'metal', colour: 'ink', sides: 5 } as const, wood = { surface: 'wood', colour: 0 } as const, mx = -0.04, mz = -0.09, paint = { surface: 'ceramic', colour: 1 } as const, brass = { surface: 'metal', colour: 'sun' } as const;
  k.box([w, 0.032, d], [0, h - 0.016, 0], { ...wood, round: 0.01 }).box([w - 0.12, 0.07, d - 0.12], [0, h - 0.066, -0.005], { ...wood, shade: -0.1 });
  for (const s of [-1, 1]) { k.box([0.2, 0.055, 0.02], [s * (w / 2 - 0.19), h - 0.064, d / 2 - 0.058], { ...wood, round: 0.006, shade: 0.03 }); k.sphere(0.011, [s * (w / 2 - 0.19), h - 0.064, d / 2 - 0.04], brass); }
  // Cast ends in the old treadle shape, with a pedal between them.
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.1); k.tube([[x, h - 0.09, -0.17], [x, 0.4, -0.06], [x, 0.26, -0.1], [x, 0.02, -0.22]], 0.013, iron).tube([[x, h - 0.09, 0.17], [x, 0.4, 0.06], [x, 0.26, 0.1], [x, 0.02, 0.22]], 0.013, iron);
    k.geometry(new TorusGeometry(0.062, 0.008, 5, 14).rotateY(Math.PI / 2), { ...iron, matrix: place([x, 0.33, 0]) }).box([0.026, 0.022, 0.4], [x, h - 0.105, 0], { ...iron, round: 0 }).box([0.03, 0.018, 0.07], [x, 0.009, 0.215], { ...iron, round: 0 }).box([0.03, 0.018, 0.07], [x, 0.009, -0.215], { ...iron, round: 0 });
  }
  k.cylinder(0.01, 0.01, w - 0.2, [0, 0.33, 0], { ...iron, rot: [0, 0, Math.PI / 2], sides: 8 }).cylinder(0.008, 0.008, w - 0.2, [0, 0.1, 0], { ...iron, rot: [0, 0, Math.PI / 2], sides: 8 }).box([0.32, 0.014, 0.2], [-0.02, 0.115, 0.0], { ...iron, rot: [0.16, 0, 0], round: 0 }); for (let i = 0; i < 4; i++) k.box([0.28, 0.005, 0.02], [-0.02, 0.125 - (i - 1.5) * 0.0075, -0.066 + i * 0.044], { ...iron, colour: 'slate', rot: [0.16, 0, 0], round: 0 });
  // The machine: bed, pillar, arm, head.
  k.box([0.42, 0.034, 0.18], [mx, h + 0.017, mz], { ...paint, round: 0.012 }).box([0.4, 0.005, 0.165], [mx, h + 0.0355, mz], { surface: 'metal', colour: 'chalk', round: 0 });
  k.extrude([[-0.055, 0], [0.055, 0], [0.047, 0.08], [0.052, 0.2], [0.04, 0.245], [0, 0.262], [-0.24, 0.254], [-0.268, 0.235], [-0.272, 0.12], [-0.21, 0.118], [-0.2, 0.165], [-0.06, 0.158], [-0.044, 0.13]], 0.09, [mx + 0.145, h + 0.034, mz], { ...paint, round: 0.016 });
  k.box([0.13, 0.012, 0.001], [mx + 0.02, h + 0.245, mz + 0.0455], { ...brass, round: 0 }).lathe([[0, 0], [0.02, 0], [0.022, 0.004], [0, 0.006]], [mx + 0.145, h + 0.13, mz + 0.045], { ...brass, rot: OUT, sides: 14 }).cylinder(0.012, 0.012, 0.016, [mx + 0.145, h + 0.225, mz + 0.052], { surface: 'metal', colour: 'chalk', rot: OUT, sides: 12 });
  k.lathe([[0, 0], [0.02, 0], [0.024, 0.012], [0.05, 0.01], [0.06, 0.018], [0.06, 0.03], [0.05, 0.034], [0, 0.036]], [mx + 0.196, h + 0.225, mz], { surface: 'chrome', colour: 'chalk', rot: [0, 0, -Math.PI / 2], sides: 18 });
  k.cylinder(0.004, 0.004, 0.075, [mx - 0.096, h + 0.122, mz], { surface: 'chrome', colour: 'chalk' }).box([0.026, 0.004, 0.034], [mx - 0.096, h + 0.05, mz + 0.004], { surface: 'chrome', colour: 'chalk', round: 0 }).cylinder(0.0018, 0.0012, 0.05, [mx - 0.096, h + 0.07, mz + 0.008], { surface: 'chrome', colour: 'chalk' }).cylinder(0.014, 0.014, 0.01, [mx - 0.096, h + 0.2, mz + 0.05], { surface: 'chrome', colour: 'chalk', rot: OUT, sides: 12 });
  k.cylinder(0.003, 0.003, 0.06, [mx + 0.05, h + 0.316, mz], brass).cylinder(0.014, 0.014, 0.035, [mx + 0.05, h + 0.312, mz], { surface: 'fabric', colour: 2, sides: 12 });
  // Cloth under the needle, gathered a little, then over the front edge.
  const c = k.s('cloth'), cw = lerp(0.17, 0.36, c), drop = lerp(0.05, 0.42, c), f = d / 2 + 0.008, path: P[] = [[mz - 0.09, 0.0465], [mz, 0.0405], [mz + 0.085, 0.041], [mz + 0.12, 0.012], [f - 0.09, 0.008], [f - 0.012, 0.006], [f, -0.006], [f + 0.004, -drop * 0.35], [f + 0.012, -drop * 0.7], [f + 0.014, -drop]]; let run = 0; const runs = path.map((p, i) => (run += i ? Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]) : 0));
  const cx = mx - 0.096 + cw * 0.12, rows = path.map(([z, y], i) => Array.from({ length: 11 }, (_, j): V => { const u = j / 10 - 0.5, fold = 0.5 + 0.5 * Math.sin(u * 20); return [cx + u * cw * lerp(0.94, 1.12, i / 9), h + y + (i > 2 && i < 6 ? fold * 0.012 : 0), z + (i > 5 ? fold * 0.026 * Math.min(1, (i - 5) / 2) : 0)]; }));
  web(k, rows, (i, j) => [(j / 10) * cw, -runs[i]], true, { surface: 'fabric', colour: 2, print: true });
  const spools = 2 + Math.round(k.s('threads') * 6), tray = w / 2 - 0.13;
  k.box([0.15, 0.012, 0.16], [tray, h + 0.006, -0.12], { ...wood, colour: 'walnut' });
  for (let i = 0; i < spools; i++) { const x = tray - 0.045 + (i % 3) * 0.045, z = -0.165 + Math.floor(i / 3) * 0.045; k.cylinder(0.013, 0.013, 0.036, [x, h + 0.033, z], { surface: 'fabric', colour: ['soot', 'white', 'red', 'sun', 'lagoon', 'plum', 'fern', 'orange'][i], sides: 8, round: 0 }).cylinder(0.017, 0.017, 0.005, [x, h + 0.053, z], { surface: 'wood', colour: 'sand', sides: 8, round: 0 }); }
  for (const s of [-1, 1]) k.geometry(new TorusGeometry(0.016, 0.0035, 4, 10).rotateX(Math.PI / 2), { surface: 'plastic', colour: 'red', matrix: place([tray - 0.02 + s * 0.019, h + 0.005, 0.12]) }).box([0.012, 0.003, 0.1], [tray - 0.02 - s * 0.006, h + 0.006, 0.056], { surface: 'chrome', colour: 'chalk', rot: [0, -s * 0.13, 0], round: 0 });
});

const tank = (s: Shape) => ({ w: 0.7 + 0.6 * val(s, 'width'), d: 0.42, h: 1.13 });
piece({
  id: 'fish-tank', name: 'Fish tank', category: 'fun', mount: 'floor', price: 98,
  parts: ['Cabinet', 'Fish', 'Gravel'], look: look('oak', 'orange', 'sand'), ...sized(tank),
  sliders: [{ id: 'width', name: 'Width', def: 0.45 }, { id: 'fish', name: 'Fish', def: 0.5, low: 'A pair', high: 'A crowd' }, { id: 'weed', name: 'Weed', def: 0.5, low: 'Sparse', high: 'Jungle' }],
  uses: [{ id: 'watch', label: 'Watch them go round', anim: 'think', spot: { x: 0, z: 0.6 }, face: Math.PI, gives: { rest: 12 }, minutes: 30 }], tags: ['fish', 'light'],
}, (k) => {
  const { w, d } = tank(k.look.shape), wood = { surface: 'wood', colour: 0 } as const, base = 0.6, th = 0.46, iw = w - 0.05, id = d - 0.06, y0 = base + 0.02, water = y0 + th - 0.075, rand = rng(5);
  k.box([w - 0.06, 0.05, d - 0.06], [0, 0.025, -0.01], { ...wood, shade: -0.4 }).box([w - 0.02, base - 0.07, d - 0.03], [0, 0.05 + (base - 0.07) / 2, -0.005], { ...wood, shade: -0.05 }).box([w, 0.026, d], [0, base - 0.013, 0], { ...wood, round: 0.008 });
  const doors = w > 1.02 ? 3 : 2, dw = (w - 0.05) / doors; for (let i = 0; i < doors; i++) { const x = (i - (doors - 1) / 2) * dw; k.box([dw - 0.01, base - 0.11, 0.018], [x, 0.05 + (base - 0.075) / 2, d / 2 - 0.016], { ...wood, round: 0.005 }).box([dw - 0.09, base - 0.19, 0.006], [x, 0.05 + (base - 0.075) / 2, d / 2 - 0.006], { ...wood, shade: -0.1, round: 0.003 }).sphere(0.012, [x + (i === doors - 1 ? -1 : 1) * (dw / 2 - 0.028), base * 0.62, d / 2 + 0.002], { surface: 'metal', colour: 'sun' }); }
  k.box([w - 0.03, 0.022, d - 0.04], [0, base + 0.011, 0], { surface: 'plastic', colour: 'ink', round: 0.005 });
  // A painted back makes the water look deep without a volume of it to draw.
  k.box([iw - 0.008, th - 0.03, 0.006], [0, y0 + th / 2, -id / 2 + 0.006], { surface: 'glow', colour: '#5fb3bd', round: 0 }).box([iw - 0.008, 0.11, 0.004], [0, y0 + 0.055, -id / 2 + 0.011], { surface: 'glow', colour: '#3d8f9e', round: 0 });
  web(k, Array.from({ length: 5 }, (_, i) => Array.from({ length: 13 }, (_, j): V => [(j / 12 - 0.5) * (iw - 0.012), y0 + 0.045 + 0.018 * Math.sin(j * 1.1 + i) + (1 - i / 4) * 0.03, (i / 4 - 0.5) * (id - 0.02) + 0.005])), null, false, { surface: 'rubber', colour: 2 });
  web(k, [[-1, 0], [-1, 1]].map((_, i) => Array.from({ length: 13 }, (_, j): V => [(j / 12 - 0.5) * (iw - 0.012), i ? y0 : y0 + 0.045 + 0.018 * Math.sin(j * 1.1 + 4), id / 2 - 0.006])).reverse(), null, true, { surface: 'rubber', colour: 2, shade: -0.12 });
  for (let i = 0; i < 8; i++) k.sphere(0.012 + rand() * 0.014, [(rand() - 0.5) * iw * 0.88, y0 + 0.066, (rand() - 0.3) * id * 0.6], { surface: 'ceramic', colour: i % 3 ? 2 : 'white', shade: i % 2 ? -0.22 : 0, squash: [1.2, 0.7, 1] });
  // An arch to swim through.
  const ax = iw * 0.2; k.extrude(Array.from({ length: 10 }, (_, i): P => { const a = (i / 9) * Math.PI; return [Math.cos(a) * 0.085, Math.sin(a) * 0.135]; }), 0.07, [ax, y0 + 0.055, -0.03], { surface: 'rubber', colour: 'slate', round: 0.006, holes: [Array.from({ length: 9 }, (_, i): P => { const a = (i / 8) * Math.PI; return [Math.cos(a) * 0.042, Math.sin(a) * 0.082 + 0.002]; })] });
  const clumps = 2 + Math.round(k.s('weed') * 5);
  for (let i = 0; i < clumps; i++) {
    const x = iw * [-0.36, 0.38, -0.24, 0.31, -0.08, 0.06, -0.31][i], z = -0.1 + (i % 3) * 0.05, tall = 0.16 + rand() * 0.14, green = ['fern', 'bottle', '#5aa04a'][i % 3];
    for (let j = 0; j < 6; j++) blade(k, [x + (rand() - 0.5) * 0.05, y0 + 0.05, z + (rand() - 0.5) * 0.03], tall * (0.7 + rand() * 0.4), { width: (t) => 0.011 * Math.sin(Math.PI * (0.12 + 0.88 * t)) + 0.0008, curl: 0.35 + rand() * 0.4, cup: 0.2, steps: 3 }, j * 1.05 + i, 0.05 + rand() * 0.16, green, (j - 2.5) * 0.06);
  }
  const fish = 2 + Math.round(k.s('fish') * 7);
  for (let i = 0; i < fish; i++) {
    const x = ([-0.2, 0.24, -0.02, -0.33, 0.12, 0.35, -0.27, 0.02, 0.3][i]) * iw, y = y0 + [0.22, 0.29, 0.31, 0.29, 0.16, 0.19, 0.12, 0.23, 0.34][i], z = [0.05, 0.08, -0.05, -0.02, 0.1, 0.06, 0.09, 0.11, -0.04][i], way = i % 2 ? Math.PI : 0, s = i < 2 ? 1.15 : 0.7 + (i % 3) * 0.12, m = place([x, y, z], [0, way + (i % 3 - 1) * 0.3, 0], 'YXZ', [s, s, s]), c = i % 4 === 3 ? 'white' : 1, f = { surface: 'plastic', colour: c, matrix: m } as const;
    k.geometry(new SphereGeometry(0.03, 8, 5).scale(1.35, 0.85, 0.5), f).extrude([[-0.032, 0], [-0.068, 0.027], [-0.06, 0], [-0.068, -0.027]], 0.004, [0, 0, 0], { ...f, shade: 0.18 }).extrude([[-0.015, 0.02], [0.012, 0.022], [-0.018, 0.042]], 0.003, [0, 0, 0], { ...f, shade: 0.18 });
    for (const q of [-1, 1]) k.box([0.007, 0.007, 0.004], [0.026, 0.005, q * 0.0105], { surface: 'plastic', colour: 'soot', matrix: m, round: 0 });
    if (i % 3 === 0) k.box([0.009, 0.044, 0.0325], [0.004, 0, 0], { surface: 'plastic', colour: 'white', matrix: m, round: 0 });
  }
  for (let i = 0; i < 4; i++) k.sphere(0.004 + (i % 3) * 0.002, [-iw * 0.44 + (i % 2) * 0.012, y0 + 0.1 + i * 0.048, 0.03], { surface: 'glass', colour: 'white' });
  k.box([iw - 0.01, 0.004, id - 0.01], [0, water, 0], { surface: 'glass', colour: 'sky', round: 0 });
  k.box([iw, th, id], [0, y0 + th / 2, 0], { surface: 'glass', colour: 'mint', round: 0 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) k.box([0.012, th, 0.012], [a * (iw / 2 - 0.004), y0 + th / 2, b * (id / 2 - 0.004)], { surface: 'plastic', colour: 'ink', round: 0 });
  k.box([w - 0.03, 0.05, d - 0.04], [0, y0 + th + 0.022, 0], { surface: 'plastic', colour: 'ink', round: 0.012 }).box([iw * 0.8, 0.006, 0.1], [0, y0 + th - 0.005, 0.03], { surface: 'glow', colour: 'white', round: 0 });
  k.anchor('light', [0, y0 + th - 0.06, 0.05], { colour: '#bfe9ee', power: 0.55, reach: 2 });
});

const frameSize = (s: Shape) => ({ w: 0.66 + 0.5 * val(s, 'width'), d: 0.46, h: 1.0 + 0.45 * val(s, 'height') });
piece({
  id: 'loom', name: 'Weaving loom', category: 'fun', mount: 'floor', price: 76,
  parts: ['Frame', 'Cloth', 'Pattern and yarn'], look: look('oak', 'cream', 'lagoon', 'tartan'), printable: true, printOn: 1, printSlot: 2, ...sized(frameSize),
  sliders: [{ id: 'width', name: 'Width', def: 0.4 }, { id: 'height', name: 'Height', def: 0.4 }, { id: 'woven', name: 'Progress', def: 0.5, low: 'Just begun', high: 'Nearly there' }],
  uses: [{ id: 'weave', label: 'Weave another inch', anim: 'work-hands', spot: { x: 0, z: 0.58 }, face: Math.PI, gives: { purpose: 20, rest: 3 }, minutes: 90 }], tags: ['craft', 'art'],
}, (k) => {
  const { w, d, h } = frameSize(k.look.shape), wood = { surface: 'wood', colour: 0 } as const, post = w / 2 - 0.035, lo = 0.4, hi = h - 0.1, cw = w - 0.2, z = 0.02, yarn = { surface: 'fabric', colour: 2 } as const;
  for (const s of [-1, 1]) {
    k.box([0.05, h - 0.05, 0.06], [s * post, 0.05 + (h - 0.05) / 2, -0.01], { ...wood, round: 0.012 }).box([0.06, 0.055, d], [s * post, 0.0275, 0], { ...wood, round: 0.016 });
    k.tube([[s * post, 0.05, d / 2 - 0.05], [s * post, lo - 0.05, 0.02]], 0.014, wood).tube([[s * post, 0.05, -d / 2 + 0.05], [s * post, lo - 0.05, -0.03]], 0.014, wood);
    // Ratchet and peg on each beam.
    for (const y of [lo, hi]) k.cylinder(0.036, 0.036, 0.016, [s * (post - 0.036), y, z], { ...wood, shade: -0.15, rot: [0, 0, Math.PI / 2], sides: 12 });
  }
  k.box([w - 0.1, 0.05, 0.03], [0, h - 0.03, -0.01], { ...wood, round: 0.01 }).box([w - 0.1, 0.045, 0.03], [0, 0.16, -0.01], { ...wood, round: 0.01 }).box([w - 0.1, 0.018, 0.2], [0, 0.19, 0.03], { ...wood, shade: -0.06, round: 0.006 });
  for (const y of [lo, hi]) k.cylinder(0.024, 0.024, w - 0.1, [0, y, z], { ...wood, rot: [0, 0, Math.PI / 2], sides: 14 });
  k.cylinder(0.041, 0.041, cw, [0, lo, z], { surface: 'fabric', colour: 1, print: true, rot: [0, 0, Math.PI / 2], sides: 16, round: 0.004 });
  // Warp from beam to beam; the woven part hides its lower end.
  const front = z + 0.03, n = Math.round(cw / 0.027), up = lo + (hi - lo) * lerp(0.16, 0.8, k.s('woven')), edge = up - 0.028;
  for (let i = 0; i <= n; i++) k.box([0.003, hi - up + 0.06, 0.003], [-cw / 2 + 0.006 + (i * (cw - 0.012)) / n, (hi + up) / 2 - 0.02, front - 0.004 + (i % 2) * 0.005], { surface: 'fabric', colour: 'cream', round: 0 });
  k.box([cw, edge - lo, 0.012], [0, (edge + lo) / 2, front], { surface: 'fabric', colour: 1, print: true, round: 0.004 });
  k.box([cw + 0.002, 0.009, 0.015], [0, edge + 0.004, front], { ...yarn, round: 0.004 }).box([cw + 0.002, 0.009, 0.015], [0, edge + 0.013, front], { surface: 'fabric', colour: 1, round: 0.004 }).box([cw + 0.004, 0.01, 0.016], [0, edge + 0.022, front], { ...yarn, round: 0.004 });
  // Shuttle resting where the last pass ended, heddle bar above.
  const sy = edge + 0.036; k.extrude([[-0.11, 0], [-0.075, 0.014], [0.075, 0.014], [0.11, 0], [0.075, -0.014], [-0.075, -0.014]], 0.016, [cw * 0.18, sy, front + 0.018], { surface: 'wood', colour: 'walnut', round: 0.004 }).cylinder(0.0095, 0.0095, 0.09, [cw * 0.18, sy, front + 0.026], { ...yarn, rot: [0, 0, Math.PI / 2], sides: 8 });
  k.tube([[cw * 0.18 + 0.04, sy, front + 0.03], [cw * 0.4, sy + 0.012, front + 0.03], [cw / 2 + 0.002, edge + 0.022, front + 0.004]], 0.0025, { ...yarn, sides: 4 });
  const hy = Math.min(hi - 0.06, up + (hi - up) * 0.55); k.cylinder(0.011, 0.011, w - 0.05, [0, hy, front + 0.02], { ...wood, rot: [0, 0, Math.PI / 2], sides: 10 }); for (const s of [-1, 1]) k.box([0.022, 0.028, 0.07], [s * post, hy - 0.012, front - 0.01], { ...wood, round: 0.006 });
  // Yarn waiting on the shelf.
  const cones = Math.max(3, Math.round(cw / 0.13)); for (let i = 0; i < cones; i++) { const x = (i - (cones - 1) / 2) * (cw / cones), c = [2, 'sun', 1, 'coral', 2, 'navy', 1][i % 7] as Colour; if (i % 3 === 1) k.sphere(0.046, [x, 0.24, 0.05], { surface: 'fabric', colour: c }).geometry(new TorusGeometry(0.0455, 0.003, 3, 14), { surface: 'fabric', colour: c, shade: -0.15, matrix: place([x, 0.24, 0.05], [0.5, 0.6, 0]) }).geometry(new TorusGeometry(0.0455, 0.003, 3, 14), { surface: 'fabric', colour: c, shade: -0.15, matrix: place([x, 0.24, 0.05], [1.3, -0.4, 0]) }); else k.lathe([[0.028, 0], [0.038, 0.006], [0.02, 0.1], [0.012, 0.106], [0.01, 0.125], [0, 0.125]], [x, 0.199, 0.05], { surface: 'fabric', colour: c, sides: 10 }); }
});

const NUMBERS = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
// Strokes of each digit: top, upper left, upper right, middle, lower left, lower right, bottom.
const DIGITS = ['1110111', '0010010', '1011101', '1011011', '0111010', '1101011', '1101111', '1010010', '1111111', '1111011'];
const oche = (s: Shape) => { const R = 0.17 + 0.09 * val(s, 'size'), ring = 0.012 + 0.11 * val(s, 'ring'); return { R, ring, box: { w: (R + ring) * 2, d: val(s, 'darts') < 0.1 ? 0.06 : 0.16, h: (R + ring) * 2 } }; };
piece({
  id: 'dartboard', name: 'Dartboard', category: 'fun', mount: 'wall', price: 28,
  parts: ['Surround', 'Light beds', 'Dark beds'], look: look('bottle', 'cream', 'soot'), ...sized((s) => oche(s).box),
  sliders: [{ id: 'size', name: 'Size', def: 0.5 }, { id: 'ring', name: 'Surround', def: 0.45, low: 'None', high: 'Saves the plaster' }, { id: 'darts', name: 'Darts', def: 0.6, low: 'Put away', high: 'Two players' }],
  uses: [{ id: 'throw', label: 'Throw three darts', anim: 'point', spot: { x: 0, z: 1.4 }, face: Math.PI, gives: { company: 9, purpose: 7 }, minutes: 30 }], tags: ['games'],
}, (k) => {
  const { R, ring } = oche(k.look.shape), O = R + ring, y = O, z = 0.041, T = TAU / 20, wire = { surface: 'metal', colour: 'pebble' } as const;
  k.lathe([[0, 0], [O, 0], [O, 0.022], [O - 0.008, 0.03], [R + 0.003, 0.03], [R + 0.001, 0.02]], [0, y, 0], { surface: 'fabric', colour: 0, rot: OUT, sides: 44 });
  k.lathe([[R, 0.01], [R, 0.036], [R - 0.004, 0.04], [0, 0.04]], [0, y, 0], { surface: 'paint', colour: 'soot', rot: OUT, sides: 44 });
  const arcs = (i: number, r0: number, r1: number, lift: number): V[][] => [r1, r0].map((r) => [-0.5, 0, 0.5].map((q): V => { const a = (i + q) * T; return [Math.sin(a) * r * R, y + Math.cos(a) * r * R, lift]; }));
  for (let i = 0; i < 20; i++) {
    const dark = i % 2 === 0, single = { surface: 'fabric', colour: dark ? 2 : 1 } as const, score = { surface: 'fabric', colour: dark ? 'red' : 'bottle' } as const;
    for (const [a, b, o] of [[0.075, 0.42, single], [0.42, 0.475, score], [0.475, 0.7, single], [0.7, 0.755, score]] as const) web(k, arcs(i, a, b, z), null, false, o);
    const a = (i + 0.5) * T, mid = 0.4 * R; k.box([0.0014, 0.7 * R, 0.002], [Math.sin(a) * mid, y + Math.cos(a) * mid, z + 0.001], { ...wire, rot: [0, 0, -a], round: 0 });
    // Numbers in plain strokes round the rim.
    const digits = String(NUMBERS[i]), q = R * 0.105, cx = Math.sin(i * T) * R * 0.875, cy = y + Math.cos(i * T) * R * 0.875;
    [...digits].forEach((c, j) => { const x0 = cx + (j - (digits.length - 1) / 2) * q * 0.95; [...DIGITS[+c]].forEach((on, p) => { if (on === '0') return; const flat = p % 3 === 0, t = q * 0.17, l = q * 0.62; k.geometry(new PlaneGeometry(flat ? l : t, flat ? t : l), { surface: 'paper', colour: 'white', matrix: place([x0 + (flat ? 0 : p === 1 || p === 4 ? -q * 0.27 : q * 0.27), cy + (flat ? (1 - p / 3) * q * 0.56 : p < 3 ? q * 0.28 : -q * 0.28), z + 0.0005]) }); }); });
  }
  for (const r of [0.42, 0.475, 0.7, 0.755]) k.geometry(new RingGeometry(r * R - 0.001, r * R + 0.001, 40), { ...wire, matrix: place([0, y, z + 0.0012]) });
  k.cylinder(R * 0.078, R * 0.078, 0.004, [0, y, z], { surface: 'fabric', colour: 'bottle', rot: OUT, round: 0, sides: 18 }).cylinder(R * 0.036, R * 0.036, 0.006, [0, y, z], { surface: 'fabric', colour: 'red', rot: OUT, round: 0, sides: 14 });
  const darts = Math.round(k.s('darts') * 6);
  for (let i = 0; i < darts; i++) {
    const [u, v, a, b] = [[0.02, 0.46, 0.1, 0.12], [-0.09, 0.42, -0.12, 0.05], [0.15, 0.7, 0.05, 0.2], [0.5, -0.28, 0.16, 0.1], [-0.36, -0.2, -0.2, 0.14], [0.0, -0.02, 0, 0.1]][i], m = place([u * R, y + v * R, z], [b, a, 0]), c = i < 3 ? 'orange' : 'sky';
    k.cylinder(0.0012, 0.0012, 0.02, [0, 0, 0.01], { surface: 'chrome', colour: 'chalk', rot: OUT, matrix: m }).lathe([[0, 0], [0.004, 0.004], [0.0045, 0.03], [0.0025, 0.036], [0.0022, 0.075]], [0, 0, 0.018], { surface: 'metal', colour: '#c9a24c', rot: OUT, matrix: m, sides: 7 });
    for (const q of [0, Math.PI / 2]) k.extrude([[-0.002, 0.07], [0.002, 0.07], [0.014, 0.08], [0.014, 0.104], [-0.014, 0.104], [-0.014, 0.08]], 0.0015, [0, 0, 0], { surface: 'plastic', colour: c, matrix: m.clone().multiply(place([0, 0, 0], [Math.PI / 2, 0, 0])).multiply(place([0, 0, 0], [0, q, 0])) });
  }
});
