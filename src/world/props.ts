import { BufferAttribute, BufferGeometry, Matrix4, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import type { Kit, PartOptions } from '@/art/contracts';
import { rng } from '@/core/util';
import { JETTY_Y } from './berths';
import type { Sign } from './signs';

/** Things that stand about on jetties. Each draws into a Kit at a place in the world, on the planks. */
type Vec = [number, number, number];
const Y = JETTY_Y;
const wood = (colour: string, shade = 0): PartOptions => ({ surface: 'wood', colour, shade, round: 0 });
const paint = (colour: string): PartOptions => ({ surface: 'paint', colour, round: 0.012 });
const up = new Vector3(0, 1, 0);

/** Thin line between two points. */
export function wire(k: Kit, a: Vec, b: Vec, r: number, colour = '#2a2422'): void {
  const p = new Vector3(...a), d = new Vector3(...b).sub(p), len = d.length(), m = new Matrix4();
  const side = new Vector3().crossVectors(d.normalize(), Math.abs(d.y) > 0.99 ? new Vector3(1, 0, 0) : up).normalize(), top = new Vector3().crossVectors(side, d);
  m.makeBasis(side, d, top.negate()).setPosition(p.addScaledVector(d, len / 2));
  k.cylinder(r, r, len, [0, 0, 0], { surface: 'rubber', colour, sides: 4, open: true, matrix: m });
}
/** A rope that hangs between two points. */
export function swag(k: Kit, a: Vec, b: Vec, sag: number, r = 0.022, colour = '#d8c49a', n = 6): void {
  const at = (t: number): Vec => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
  for (let i = 0; i < n; i++) wire(k, at(i / n), at((i + 1) / n), r, colour);
}
export function bollard(k: Kit, x: number, y: number, z: number): void {
  k.lathe([[0.13, 0], [0.075, 0.05], [0.07, 0.2], [0.12, 0.24], [0.12, 0.29], [0, 0.31]], [x, y, z], { surface: 'metal', colour: '#2b3136', sides: 10 });
}
export function bench(k: Kit, x: number, z: number, back = false, colour = '#c98d54'): void {
  const s = back ? -1 : 1;
  for (let i = 0; i < 4; i++) k.box([1.7, 0.035, 0.1], [x, Y + 0.44, z + s * (-0.17 + i * 0.115)], wood(colour));
  for (let i = 0; i < 2; i++) k.box([1.7, 0.1, 0.035], [x, Y + 0.6 + i * 0.14, z - s * (0.25 + i * 0.03)], wood(colour));
  for (const e of [-1, 1]) {
    k.box([0.06, 0.42, 0.42], [x + e * 0.65, Y + 0.21, z], { surface: 'metal', colour: '#2f4650', round: 0 });
    k.box([0.05, 0.45, 0.05], [x + e * 0.65, Y + 0.6, z - s * 0.29], { surface: 'metal', colour: '#2f4650', rot: [-s * 0.12, 0, 0], round: 0 });
  }
}
/** Iron post with a lantern. Returns where its light is. */
export function lampPost(k: Kit, x: number, z: number, h = 2.7): Vector3 {
  const iron: PartOptions = { surface: 'paint', colour: '#22383f' };
  k.lathe([[0.12, 0], [0.12, 0.08], [0.06, 0.16], [0.045, 0.3], [0.035, h], [0, h]], [x, Y, z], { ...iron, sides: 8 });
  k.box([0.5, 0.035, 0.035], [x, Y + h - 0.35, z], { ...iron, round: 0 });
  k.cylinder(0.1, 0.075, 0.03, [x, Y + h, z], { ...iron, sides: 6, round: 0 });
  k.cylinder(0.13, 0.085, 0.27, [x, Y + h + 0.15, z], { surface: 'glow', colour: '#fff0cf', sides: 6, round: 0 });
  k.lathe([[0.18, 0], [0.09, 0.09], [0.03, 0.14], [0, 0.2]], [x, Y + h + 0.28, z], { ...iron, sides: 6 });
  return new Vector3(x, Y + h + 0.15, z);
}
/** Red and white ring, facing the front, on whatever stands behind it. */
export function lifeRing(k: Kit, x: number, y: number, z: number, rot = 0): void {
  for (let i = 0; i < 8; i++) {
    const g = new TorusGeometry(0.25, 0.065, 6, 3, Math.PI / 4), m = new Matrix4().makeRotationZ((i * Math.PI) / 4).premultiply(new Matrix4().makeRotationY(rot)).setPosition(x, y, z);
    k.geometry(g, { surface: 'plastic', colour: i % 2 ? '#f6f4ee' : '#dc5a38', matrix: m });
  }
}
export function ringStand(k: Kit, x: number, z: number): void {
  k.box([0.1, 1.35, 0.1], [x, Y + 0.67, z], paint('#f1efe8')); k.box([0.62, 0.72, 0.04], [x, Y + 1.05, z + 0.06], paint('#f1efe8')); lifeRing(k, x, Y + 1.05, z + 0.13);
}
export function crate(k: Kit, x: number, z: number, rot = 0, y = 0, s = 0.6, colour = '#c69258'): void {
  const m = new Matrix4().makeRotationY(rot).setPosition(x, Y + y, z), h = s * 0.72, o = (shade = 0): PartOptions => ({ ...wood(colour, shade), matrix: m });
  k.box([s - 0.05, h - 0.04, s - 0.05], [0, h / 2, 0], o(-0.45));
  for (const e of [-1, 1]) for (let i = 0; i < 3; i++) { const v = (h / 3) * (i + 0.5); k.box([s, h / 3 - 0.03, 0.025], [0, v, e * (s / 2 - 0.012)], o()); k.box([0.025, h / 3 - 0.03, s - 0.05], [e * (s / 2 - 0.012), v, 0], o(-0.08)); }
  for (let i = 0; i < 4; i++) k.box([s, 0.022, s / 4 - 0.02], [0, h, (i - 1.5) * (s / 4)], o(0.06));
}
/** Half-round wicker pot with a net end. */
export function lobsterPot(k: Kit, x: number, z: number, rot = 0, y = 0): void {
  const m = new Matrix4().makeRotationY(rot).setPosition(x, Y + y, z), rope: PartOptions = { surface: 'rubber', colour: '#3f6f63', matrix: m, round: 0 };
  k.box([0.8, 0.04, 0.5], [0, 0.03, 0], { ...wood('#8a6a48'), matrix: m });
  for (const s of [-0.38, 0, 0.38]) for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI, b = ((i + 1) / 6) * Math.PI, p = [Math.cos(a) * 0.24, Math.sin(a) * 0.36], q = [Math.cos(b) * 0.24, Math.sin(b) * 0.36]; k.box([0.03, Math.hypot(q[0] - p[0], q[1] - p[1]) + 0.01, 0.03], [s, 0.05 + (p[1] + q[1]) / 2, (p[0] + q[0]) / 2], { ...wood('#8a6a48'), rot: [Math.atan2(q[0] - p[0], q[1] - p[1]), 0, 0], matrix: m }); }
  for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI; k.box([0.78, 0.02, 0.02], [0, 0.05 + Math.sin(a) * 0.35, Math.cos(a) * 0.235], rope); }
  k.box([0.012, 0.3, 0.38], [0.36, 0.19, 0], { ...rope, shade: -0.3 }); k.box([0.012, 0.3, 0.38], [-0.36, 0.19, 0], { ...rope, shade: -0.3 });
}
export function ropeCoil(k: Kit, x: number, z: number, r = 0.32, colour = '#d8c49a'): void {
  for (let i = 0; i < 4; i++) k.geometry(new TorusGeometry(r - i * 0.012, 0.035, 5, 14).rotateX(Math.PI / 2), { surface: 'rubber', colour, shade: i % 2 ? -0.12 : 0, matrix: new Matrix4().setPosition(x + (i % 2) * 0.01, Y + 0.035 + i * 0.06, z) });
}
/** Long trough of flowers. */
export function planter(k: Kit, x: number, z: number, len = 1.5, bloom = '#e6785c', trough = '#8d979b'): void {
  const r = rng(Math.round(x * 31 + z * 7));
  k.box([len, 0.36, 0.42], [x, Y + 0.18, z], paint(trough)); k.box([len - 0.08, 0.02, 0.34], [x, Y + 0.355, z], { surface: 'paint', colour: '#3e2c22', round: 0 });
  const n = Math.round(len * 5);
  for (let i = 0; i < n; i++) { const size = 0.13 + r() * 0.05, at: Vec = [x - len / 2 + 0.14 + ((len - 0.28) * i) / (n - 1), Y + 0.44 + r() * 0.06, z + (r() - 0.5) * 0.16]; k.geometry(new SphereGeometry(size, 9, 6).scale(1, 0.85, 1), { surface: 'leaf', colour: ['#3f8a4a', '#4f9a48', '#377a45'][i % 3], matrix: new Matrix4().setPosition(...at) }); }
  for (let i = 0; i < n * 2; i++) k.box([0.075, 0.05, 0.075], [x - len / 2 + 0.1 + r() * (len - 0.2), Y + 0.55 + r() * 0.09, z + (r() - 0.35) * 0.3], { surface: 'leaf', colour: i % 3 ? bloom : '#fbeedd', rot: [r(), r() * 3, r()], round: 0 });
}
/** Barrel for water, herring or sitting on. */
export function barrel(k: Kit, x: number, z: number, colour = '#9a6a3e'): void {
  k.lathe([[0.25, 0], [0.31, 0.2], [0.32, 0.4], [0.31, 0.6], [0.25, 0.8], [0.22, 0.8], [0.22, 0.75], [0, 0.75]], [x, Y, z], { surface: 'wood', colour, sides: 12 });
  for (const h of [0.14, 0.62]) k.cylinder(0.312, 0.306, 0.05, [x, Y + h, z], { surface: 'metal', colour: '#3b464b', sides: 12, open: true });
}

/** A place to wait out of the wind, open to the front. */
export function shelter(k: Kit, x: number, z: number, signs: Sign[]): void {
  const w = 4, d = 1.5, white = '#f1efe8';
  for (const sx of [-1, 1]) { for (const sz of [-1, 1]) k.box([0.12, 2.3, 0.12], [x + sx * (w / 2 - 0.1), Y + 1.15, z + sz * (d / 2 - 0.1)], paint(white)); k.box([0.05, 1, d - 0.2], [x + sx * (w / 2 - 0.1), Y + 0.6, z], paint('#2f5f78')); }
  k.box([w - 0.2, 1.0, 0.06], [x, Y + 0.6, z - d / 2 + 0.1], paint('#2f5f78')); k.box([w - 0.2, 0.08, 0.1], [x, Y + 1.13, z - d / 2 + 0.1], paint(white));
  for (const t of [-0.5, 0, 0.5]) k.box([0.06, 1.1, 0.06], [x + t * (w - 0.2) / 2, Y + 1.7, z - d / 2 + 0.1], paint(white));
  for (let i = 0; i < 9; i++) k.box([0.02, 0.92, 0.012], [x - w / 2 + 0.4 + i * 0.4, Y + 0.6, z - d / 2 + 0.135], { ...paint('#244e63'), round: 0 });
  // A roof with a little fall to the back, and the name on the front of it.
  k.box([w + 0.5, 0.1, d + 0.7], [x, Y + 2.42, z + 0.05], { surface: 'shingle', colour: '#2b3f4d', rot: [0.1, 0, 0], round: 0 });
  k.box([w + 0.54, 0.26, 0.06], [x, Y + 2.43, z + d / 2 + 0.38], paint(white));
  k.box([w - 0.5, 0.05, 0.42], [x, Y + 0.46, z - d / 2 + 0.36], wood('#c98d54')); for (const s of [-1.4, 0, 1.4]) k.box([0.06, 0.44, 0.36], [x + s, Y + 0.22, z - d / 2 + 0.36], paint('#22383f'));
  k.cylinder(0.06, 0.045, 0.08, [x, Y + 2.24, z + 0.1], { surface: 'glow', colour: '#fff0cf', sides: 8 });
  signs.push({ id: 'times', x: x + 1.4, y: Y + 1.62, z: z - d / 2 + 0.145, w: 0.5, h: 0.7 });
  k.box([0.56, 0.76, 0.03], [x + 1.4, Y + 1.62, z - d / 2 + 0.12], paint(white));
}
/** Two tall posts with the ferry's name between them, at the edge it comes alongside. */
export function ferryArch(k: Kit, x: number, z: number, signs: Sign[]): void {
  for (const s of [-1, 1]) { k.box([0.17, 3.2, 0.17], [x + s * 1.5, Y + 1.6, z], paint('#f1efe8')); k.sphere(0.12, [x + s * 1.5, Y + 3.28, z], { surface: 'metal', colour: '#caa04a' }); k.box([0.24, 0.3, 0.24], [x + s * 1.5, Y + 0.15, z], paint('#1f3a5f')); }
  k.box([3.1, 0.66, 0.1], [x, Y + 2.72, z], paint('#1f3a5f')); k.box([3.24, 0.07, 0.15], [x, Y + 3.07, z], paint('#f1efe8')); k.box([3.24, 0.07, 0.15], [x, Y + 2.37, z], paint('#f1efe8'));
  signs.push({ id: 'ferry', x, y: Y + 2.72, z: z + 0.056, w: 2.4, h: 0.6 }, { id: 'ferry', x, y: Y + 2.72, z: z - 0.056, w: 2.4, h: 0.6, rot: Math.PI });
}
/** Noor's stall: striped awning, bread under it, and a shelf that is always nearly empty. */
export function stall(k: Kit, x: number, z: number, signs: Sign[]): void {
  const w = 2.6, d = 1.15, r = rng(77), cream = '#f7efdc', coral = '#d9603f';
  k.box([w, 0.82, 0.6], [x, Y + 0.41, z + 0.22], paint('#2f7078')); k.box([w + 0.12, 0.06, 0.72], [x, Y + 0.85, z + 0.22], wood('#d2a066'));
  for (let i = 0; i < 6; i++) k.box([0.025, 0.7, 0.012], [x - w / 2 + (w / 6) * (i + 0.5), Y + 0.42, z + 0.527], { ...paint('#255c63'), round: 0 });
  for (const sx of [-1, 1]) { k.box([0.07, 2.35, 0.07], [x + sx * (w / 2 - 0.02), Y + 1.17, z - d / 2 + 0.1], paint(cream)); k.box([0.07, 2.0, 0.07], [x + sx * (w / 2 - 0.02), Y + 1.0, z + d / 2 - 0.08], paint(cream)); }
  const n = 8, bw = (w + 0.4) / n, tilt = 0.3;
  for (let i = 0; i < n; i++) {
    const c = i % 2 ? cream : coral, bx = x - (w + 0.4) / 2 + bw * (i + 0.5);
    k.box([bw, 0.035, d + 0.66], [bx, Y + 2.2, z + 0.14], { surface: 'fabric', colour: c, rot: [tilt, 0, 0], round: 0 });
    k.cylinder(bw / 2, bw / 2, 0.03, [bx, Y + 1.915, z + 0.14 + (d + 0.66) / 2 * Math.cos(tilt)], { surface: 'fabric', colour: c, rot: [Math.PI / 2, 0, 0], sides: 10 });
  }
  // Loaves, rolls and one ambitious cake.
  for (let i = 0; i < 5; i++) k.sphere(0.13, [x - 1.05 + i * 0.27, Y + 0.96, z + 0.1 + (i % 2) * 0.05], { surface: 'paper', colour: ['#c58a48', '#b8793c', '#d09a58'][i % 3], squash: [0.85, 0.62, 1.35] });
  for (let i = 0; i < 9; i++) k.sphere(0.065, [x + 0.42 + (i % 3) * 0.13, Y + 0.93 + (i > 5 ? 0.02 : 0), z + 0.12 + Math.floor(i / 3) * 0.13], { surface: 'paper', colour: r() > 0.5 ? '#d9a864' : '#cb9450' });
  k.cylinder(0.15, 0.15, 0.12, [x + 1.02, Y + 0.98, z + 0.24], { surface: 'paper', colour: '#fbeedd', sides: 14 }); k.sphere(0.035, [x + 1.02, Y + 1.06, z + 0.24], { surface: 'plastic', colour: '#cf4238' });
  k.box([w - 0.1, 0.045, 0.24], [x, Y + 1.36, z - d / 2 + 0.14], wood('#d2a066')); for (let i = 0; i < 3; i++) k.sphere(0.11, [x - 0.8 + i * 0.32, Y + 1.46, z - d / 2 + 0.14], { surface: 'paper', colour: '#c58a48', squash: [1.2, 0.7, 0.8] });
  k.cylinder(0.055, 0.04, 0.09, [x, Y + 1.86, z + 0.1], { surface: 'glow', colour: '#fff0cf', sides: 8 });
  k.box([1.5, 0.4, 0.04], [x, Y + 0.44, z + 0.55], paint(coral)); signs.push({ id: 'bread', x, y: Y + 0.44, z: z + 0.575, w: 1.36, h: 0.34 });
  crate(k, x + w / 2 + 0.42, z + 0.1, 0.2, 0, 0.52); for (let i = 0; i < 5; i++) k.sphere(0.085, [x + w / 2 + 0.3 + (i % 3) * 0.13, Y + 0.43, z + (i > 2 ? 0.2 : 0.03)], { surface: 'plastic', colour: ['#cf4238', '#e9b93c', '#7c9c6b'][i % 3] });
}
export function noticeBoard(k: Kit, x: number, z: number, signs: Sign[]): void {
  for (const s of [-1, 1]) k.box([0.1, 1.95, 0.1], [x + s * 0.8, Y + 0.97, z], wood('#6b4530'));
  k.box([1.62, 1.12, 0.06], [x, Y + 1.3, z], wood('#7b5234')); signs.push({ id: 'board', x, y: Y + 1.3, z: z + 0.034, w: 1.46, h: 0.97 });
  for (const s of [-1, 1]) k.box([1.95, 0.05, 0.3], [x, Y + 2.02, z + s * 0.11], { surface: 'shingle', colour: '#2b3f4d', rot: [s * 0.5, 0, 0], round: 0 });
}

/** Hull of a small boat: sections along z from stern to bow, open on top. Returns geometry about its own middle. */
export function hullShape(len: number, beam: number, depth: number, solid = false): BufferGeometry {
  const n = 7, pos: number[] = [], tri = (a: Vec, b: Vec, c: Vec) => pos.push(...a, ...b, ...c), quad = (a: Vec, b: Vec, c: Vec, d: Vec) => { tri(a, b, c); tri(a, c, d); };
  const half = (t: number) => (beam / 2) * (t < 0.55 ? 0.8 + 0.2 * Math.sin((t / 0.55) * Math.PI / 2) : Math.max(0.02, 1 - ((t - 0.55) / 0.45) ** 2.2)), top = (t: number) => depth * (0.72 + 0.28 * Math.abs(t - 0.35) ** 1.4 * 1.8), keel = (t: number) => -depth * 0.35 + depth * 0.5 * Math.max(0, t - 0.7) ** 1.5 * 3;
  const at = (i: number, s: number, k: number, inset = 0): Vec => { const t = i / n, b = Math.max(0, half(t) - inset); return k === 0 ? [s * b, top(t), (t - 0.5) * len] : k === 1 ? [s * b * 0.72, keel(t) + depth * 0.2 + inset, (t - 0.5) * len] : [0, keel(t) + inset, (t - 0.5) * len]; };
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) for (let k = 0; k < 2; k++) {
    const [a, b, c, d] = [at(i, s, k), at(i + 1, s, k), at(i + 1, s, k + 1), at(i, s, k + 1)];
    if (s > 0) quad(a, d, c, b); else quad(a, b, c, d);
    if (!solid) { const e = 0.045, [p, q, r, o] = [at(i, s, k, e), at(i + 1, s, k, e), at(i + 1, s, k + 1, e), at(i, s, k + 1, e)]; if (s > 0) quad(p, q, r, o); else quad(p, o, r, q); if (!k) { if (s > 0) quad(a, b, q, p); else quad(a, p, q, b); } }
  }
  if (solid) for (let i = 0; i < n; i++) quad(at(i, -1, 0), at(i, 1, 0), at(i + 1, 1, 0), at(i + 1, -1, 0));
  // Transom.
  tri(at(0, -1, 0), at(0, -1, 1), at(0, 1, 1)); tri(at(0, -1, 0), at(0, 1, 1), at(0, 1, 0)); tri(at(0, -1, 1), at(0, 0, 2), at(0, 1, 1));
  if (!solid) { const f = (i: number, s: number): Vec => { const p = at(i, s, 1, 0.05); return [p[0], p[1] + 0.03, p[2]]; }; for (let i = 0; i < n; i++) quad(f(i, -1), f(i, 1), f(i + 1, 1), f(i + 1, -1)); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.computeVertexNormals();
  return g;
}
/** Rowing boat on the water. */
export function dinghy(k: Kit, x: number, z: number, rot: number, colour = '#2f8f9d', len = 2.9): void {
  const m = new Matrix4().makeRotationY(rot).setPosition(x, 0.1, z);
  k.geometry(hullShape(len, 1.2, 0.5), { surface: 'paint', colour, matrix: m });
  for (const t of [-0.75, 0.15]) k.box([0.98, 0.04, 0.24], [0, 0.26, t], { ...wood('#d2a066'), matrix: m });
  for (const s of [-1, 1]) k.box([0.05, 0.035, 1.9], [s * 0.2, 0.31, -0.1], { ...wood('#e0b77c'), rot: [0.03, s * 0.07, 0], matrix: m });
}
