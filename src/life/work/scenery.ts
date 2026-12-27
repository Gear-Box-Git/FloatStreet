/**
 * The things people work at out of doors: the launch, the tea hut, nets, the band's crates and the
 * harbour's tubs. Small things share the painted surface, which keeps the whole quay to a few draws. Only loaded where there is something to look at them with.
 */
import { BufferAttribute, BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, type Object3D } from 'three';
import type { ArtService, Kit, PartOptions } from '@/art/contracts';
import { bush } from '@/art/parts';
import { rng } from '@/core/util';
import { look } from '@/data/palette';
import { BAND, HUT, NETS, TUBS } from '@/content/jobs/sites';
import { JETTY_Y as Y } from '@/world/berths';
import type { WorldService } from '@/world/contracts';
import type { Launch } from './contracts';

const OAK: PartOptions = { surface: 'wood', colour: '#c08450' }, WHITE: PartOptions = { surface: 'paint', colour: '#f4f1e9' }, IRON: PartOptions = { surface: 'metal', colour: '#3a4349' }, BRASS: PartOptions = { surface: 'metal', colour: '#caa04a' }, ROPE: PartOptions = { surface: 'fabric', colour: '#d9c39a' };

/** Half a barrel, two hoops and more flowers than were asked for. */
function tub(k: Kit, x: number, z: number, n: number): void {
  const staves = 14, r = 0.34, bloom = ['#e2613f', '#e9b93c', '#d98aa6', '#f4f1e9'][n % 4];
  for (let i = 0; i < staves; i++) { const a = (i / staves) * Math.PI * 2; k.box([0.145, 0.42, 0.035], [x + Math.sin(a) * r, Y + 0.21, z + Math.cos(a) * r], { ...OAK, rot: [0, a, 0], shade: ((i * 5) % 4) * 0.05 - 0.1, round: 0.006 }); }
  for (const h of [0.09, 0.33]) k.cylinder(r + 0.024, r + 0.024, 0.035, [x, Y + h, z], { ...IRON, sides: 24, open: true });
  k.cylinder(r - 0.01, r - 0.01, 0.02, [x, Y + 0.38, z], { surface: 'fabric', colour: '#4b3626', sides: 20 });
  bush(k, { at: [x, Y + 0.38, z], size: [0.36, 0.27, 0.36], leaves: 54, r: 0.082, seed: 31 + n, colour: n % 2 ? '#5d8f56' : '#4c8262', flowers: 15, flower: bloom });
}

/** A counter with a roof on it. Open at the side, because the hatch stuck in the spring and nobody minded. */
function hut(k: Kit, x: number, z: number): void {
  const w = 1.95, front = z + 0.72, back = z - 0.72, blue: PartOptions = { surface: 'siding', colour: '#6fa3a4' };
  k.box([w + 0.1, 0.06, 1.56], [x, Y + 0.012, z], OAK);
  k.box([w, 2.6, 0.07], [x, Y + 1.31, back], blue).box([0.07, 2.6, 1.44], [x - w / 2 + 0.035, Y + 1.31, z], blue).box([w, 0.92, 0.07], [x, Y + 0.48, front], blue);
  for (const [px, pz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) k.box([0.1, 2.66, 0.1], [x + px * (w / 2 - 0.02), Y + 1.33, z + pz * 0.72], WHITE);
  // The shelf people lean on, worn where they lean.
  k.box([w + 0.16, 0.05, 0.46], [x, Y + 0.96, front + 0.1], { ...OAK, colour: '#d49a62', round: 0.015 });
  // A roof with a fall, and a striped awning, both high enough to see who is in.
  k.box([w + 0.34, 0.07, 1.7], [x, Y + 2.72, z - 0.06], { surface: 'shingle', colour: '#2f4f5e', rot: [0.1, 0, 0] });
  const n = 9, sw = (w + 0.3) / n;
  for (let i = 0; i < n; i++) { const c = i % 2 ? '#f7f2e6' : '#e2613f', ax = x - (w + 0.3) / 2 + sw * (i + 0.5); k.box([sw, 0.018, 0.36], [ax, Y + 2.7, front + 0.2], { surface: 'fabric', colour: c, rot: [0.4, 0, 0], round: 0 }); k.cylinder(sw / 2, sw / 2, 0.016, [ax, Y + 2.63, front + 0.365], { surface: 'fabric', colour: c, sides: 16, rot: [Math.PI / 2, 0, 0] }); }
  // Urn, mugs, a jar of money nobody counts and a plate under a dome.
  const c = Y + 0.985, urn = x - 0.62;
  k.lathe([[0, 0], [0.12, 0], [0.12, 0.03], [0.1, 0.05], [0.135, 0.09], [0.14, 0.3], [0.1, 0.36], [0.03, 0.39], [0.02, 0.43], [0, 0.44]], [urn, c, front - 0.02], { ...BRASS, sides: 24 }).cylinder(0.012, 0.012, 0.07, [urn, c + 0.1, front + 0.15], { ...BRASS, rot: [Math.PI / 2, 0, 0], sides: 10 });
  ['#e2613f', '#f4f1e9', '#e9b93c', '#17545c'].forEach((m, i) => k.lathe([[0, 0.004], [0.035, 0.004], [0.04, 0.09], [0.034, 0.09], [0.031, 0.02], [0, 0.018]], [x - 0.28 + i * 0.12, c, front + (i % 2) * 0.09 - 0.02], { surface: 'paint', colour: m, sides: 16 }));
  k.cylinder(0.13, 0.11, 0.018, [x + 0.55, c + 0.01, front + 0.06], { surface: 'paint', colour: '#f4f1e9', sides: 24 });
  for (let i = 0; i < 6; i++) k.sphere(0.047, [x + 0.55 + Math.cos(i * 1.26) * (i === 5 ? 0 : 0.066), c + (i === 5 ? 0.085 : 0.045), front + 0.06 + Math.sin(i * 1.26) * (i === 5 ? 0 : 0.066)], { surface: 'paint', colour: '#c98a4a', squash: [1, 0.72, 1], shade: (i % 3) * 0.06 - 0.06 });
  // Shelves of tins behind.
  for (const h of [1.25, 1.62]) { k.box([w - 0.4, 0.03, 0.2], [x + 0.05, Y + h, back + 0.14], OAK); for (let i = 0; i < 7; i++) { const t = 0.1 + ((i * 7 + h * 10) % 4) * 0.022; k.cylinder(0.055, 0.055, t, [x - 0.62 + i * 0.215, Y + h + 0.015 + t / 2, back + 0.14], { surface: 'paint', colour: ['#e9b93c', '#e2613f', '#cfdedd', '#2f6d74', '#d98aa6'][(i + (h > 1.5 ? 2 : 0)) % 5], sides: 16 }); } }
  // The sign is a mug. It says everything it needs to.
  const sx = x - w / 2 - 0.36, sy = Y + 2.0;
  k.cylinder(0.014, 0.014, 0.62, [sx + 0.1, sy + 0.32, front], { ...IRON, rot: [0, 0, Math.PI / 2], sides: 8 }).cylinder(0.25, 0.25, 0.035, [sx, sy, front], { ...WHITE, sides: 28, rot: [Math.PI / 2, 0, 0] });
  for (const f of [-1, 1]) { k.box([0.2, 0.19, 0.02], [sx - 0.02, sy - 0.02, front + f * 0.024], { surface: 'paint', colour: '#e2613f', round: 0.02 }); k.tube([[sx + 0.075, sy + 0.04, front + f * 0.026], [sx + 0.15, sy + 0.02, front + f * 0.026], [sx + 0.145, sy - 0.06, front + f * 0.026], [sx + 0.075, sy - 0.07, front + f * 0.026]], 0.012, { surface: 'paint', colour: '#e2613f', sides: 8 }); }
  // Two stools out of the way of the awning.
  for (const s of [-0.5, 0.42]) { k.cylinder(0.17, 0.16, 0.05, [x + s, Y + 0.64, front + 0.62], { ...OAK, colour: '#d49a62', sides: 22 }); for (let i = 0; i < 3; i++) { const a = i * 2.09 + s; k.cylinder(0.016, 0.02, 0.63, [x + s + Math.sin(a) * 0.11, Y + 0.31, front + 0.62 + Math.cos(a) * 0.11], { ...WHITE, sides: 8 }); } }
}

/** A drying frame with a net over it, a heap waiting its turn, and floats somebody means to paint. */
function nets(k: Kit, x: number, z: number): void {
  const w = 2.7, h = 1.32, mesh: PartOptions = { surface: 'fabric', colour: '#3f7d86' };
  for (const s of [-1, 1]) for (const f of [-1, 1]) k.cylinder(0.03, 0.035, h + 0.12, [x + s * w / 2, Y + h / 2, z + f * 0.19], { ...OAK, rot: [f * -0.27, 0, 0], sides: 10 });
  k.cylinder(0.032, 0.032, w + 0.3, [x, Y + h, z], { ...OAK, rot: [0, 0, Math.PI / 2], sides: 10 });
  // Net as real strands: it hangs in swags, deeper in the middle, with one good hole.
  const cols = 15, rows = 6, at = (i: number, j: number): [number, number, number] => { const u = i / cols, v = j / rows, sag = 0.1 * Math.sin(u * Math.PI * 3) ** 2; return [x + (u - 0.5) * (w - 0.1), Y + h + 0.03 - v * (0.82 + sag), z + 0.045 + v * 0.4 + 0.03 * Math.sin(u * 19 + v * 5)]; };
  const hole = (i: number, j: number) => i >= 8 && i <= 9 && j >= 2 && j <= 3;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { if (hole(i, j)) continue; const a = at(i, j), b = at(i + 1, j + 1), c = at(i + 1, j), d = at(i, j + 1); k.tube([a, b], 0.0065, { ...mesh, sides: 3 }).tube([c, d], 0.0065, { ...mesh, sides: 3 }); }
  k.tube(Array.from({ length: cols + 1 }, (_, i) => at(i, rows)), 0.014, { ...ROPE, sides: 5 });
  for (let i = 1; i < cols; i += 2) k.sphere(0.052, at(i, rows), { surface: 'paint', colour: i % 4 === 1 ? '#e2613f' : '#e9b93c', squash: [1.25, 1, 1] });
  // The heap.
  const r = rng(71), hx = x + 1.95, hz = z + 0.1;
  for (let i = 0; i < 9; i++) { const a = i * 0.7, q = 0.32 - i * 0.026; k.tube(Array.from({ length: 8 }, (_, n) => { const t = (n / 7) * Math.PI * 2 + a, e = q * (1 + (r() - 0.5) * 0.25); return [hx + Math.cos(t) * e, Y + 0.05 + i * 0.034 + (r() - 0.5) * 0.02, hz + Math.sin(t) * e * 0.85]; }), 0.045, { ...mesh, colour: i % 3 ? '#3f7d86' : '#4f9090', sides: 5 }); }
  for (const [fx, fz, c] of [[0.42, 0.28, '#e2613f'], [0.55, 0.02, '#f4f1e9'], [0.34, 0.5, '#e9b93c']] as const) k.sphere(0.1, [hx + fx, Y + 0.1, hz + fz], { surface: 'paint', colour: c });
  k.box([0.5, 0.3, 0.36], [x - 1.85, Y + 0.15, z + 0.15], { ...OAK, colour: '#a8713f' }).box([0.52, 0.04, 0.38], [x - 1.85, Y + 0.31, z + 0.15], { ...OAK, colour: '#d49a62' });
}

/** Two crates to stand on, a big drum and a stand that is weighed down with a stone. */
function band(k: Kit, x: number, z: number): void {
  const crate = (cx: number, cz: number, s: number, turn: number) => { k.box([s, s * 0.62, s * 0.8], [cx, Y + s * 0.31, cz], { ...OAK, colour: '#9a6a3c', rot: [0, turn, 0], round: 0.008 }); for (const h of [0.12, 0.31, 0.5]) k.box([s + 0.03, s * 0.13, s * 0.8 + 0.03], [cx, Y + h * s, cz], { ...OAK, colour: '#c98d54', rot: [0, turn, 0], round: 0.008 }); };
  crate(x - 0.95, z - 0.15, 0.6, 0.12); crate(x + 1.05, z - 0.3, 0.52, -0.3);
  const dx = x + 0.1, dy = Y + 0.44, dz = z - 0.45, flat: [number, number, number] = [Math.PI / 2, 0, 0];
  k.cylinder(0.4, 0.4, 0.34, [dx, dy, dz], { surface: 'paint', colour: '#b8432f', sides: 32, rot: flat }).cylinder(0.385, 0.385, 0.36, [dx, dy, dz], { surface: 'paper', colour: '#f3ead6', sides: 32, rot: flat });
  for (const f of [-1, 1]) k.cylinder(0.415, 0.415, 0.035, [dx, dy, dz + f * 0.15], { surface: 'paint', colour: '#e9d9ae', sides: 32, rot: flat });
  for (const s of [-1, 1]) k.box([0.06, 0.14, 0.34], [dx + s * 0.24, Y + 0.07, dz], { ...OAK, rot: [0, 0, s * 0.5] });
  const sx = x + 0.75, sz = z + 0.6;
  k.cylinder(0.012, 0.012, 1.02, [sx, Y + 0.52, sz], { ...IRON, sides: 8 }).box([0.44, 0.3, 0.014], [sx, Y + 1.12, sz], { ...IRON, rot: [0.35, 0, 0] }).box([0.4, 0.27, 0.006], [sx, Y + 1.125, sz - 0.012], { surface: 'paper', colour: '#fbf7ea', rot: [0.35, 0, 0] });
  for (let i = 0; i < 3; i++) k.cylinder(0.009, 0.009, 0.32, [sx + Math.sin(i * 2.09) * 0.12, Y + 0.09, sz + Math.cos(i * 2.09) * 0.12], { ...IRON, sides: 6, rot: [Math.cos(i * 2.09) * 0.95, 0, -Math.sin(i * 2.09) * 0.95] });
  k.sphere(0.075, [sx + 0.05, Y + 0.05, sz + 0.09], { surface: 'paint', colour: '#8d9496', squash: [1.2, 0.7, 1] });
}

/** Skin between two lines that run the length of a hull. */
function strake(a: [number, number, number][], b: [number, number, number][], flip = false): BufferGeometry {
  const n = a.length, pos = [...a, ...b].flat(), uv = [...a, ...b].flatMap((p) => [p[2], p[1]]), idx: number[] = [];
  for (let i = 0; i < n - 1; i++) idx.push(...(flip ? [i, i + 1, i + n, i + 1, i + n + 1, i + n] : [i, i + n, i + 1, i + 1, i + n, i + n + 1]));
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const flat = g.toNonIndexed(); g.computeVertexNormals(); flat.setAttribute('normal', new Float32BufferAttribute(idx.flatMap((i) => { const q = g.getAttribute('normal') as BufferAttribute; return [q.getX(i), q.getY(i), q.getZ(i)]; }), 3));
  return flat;
}
/** A stout little boat with a wheelhouse, a bench across the stern and a tyre for manners. Bow towards +z. */
function boat(k: Kit): void {
  const N = 18, half = (t: number) => 0.74 * Math.min(1, 0.8 + t * 0.7) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.45) / 0.55) ** 2.3)), sheer = (t: number) => 0.5 + 0.26 * t ** 2.2 + 0.05 * (1 - t) ** 2, zed = (t: number, rake: number) => -1.75 + t * (3.75 + rake);
  const line = (s: number, f: number, y: (t: number) => number, rake: number) => Array.from({ length: N + 1 }, (_, i): [number, number, number] => { const t = i / N; return [s * half(t) * f, y(t), zed(t, rake)]; });
  for (const s of [-1, 1]) {
    const f = s > 0, gun = line(s, 1, sheer, 0.12), rub = line(s, 0.985, (t) => sheer(t) - 0.17, 0.05), low = line(s, 0.93, (t) => 0.1 + 0.08 * t, -0.04), keel = line(s, 0.55, () => -0.2, -0.25);
    k.geometry(strake(gun, rub, f), { surface: 'paint', colour: '#f4f1e9' }).geometry(strake(rub, low, f), { surface: 'paint', colour: '#17545c' }).geometry(strake(low, keel, f), { surface: 'paint', colour: '#b8432f' });
    k.geometry(strake(line(s, 0.93, sheer, 0.04), line(s, 0.9, () => 0.17, -0.1), !f), { surface: 'wood', colour: '#b87a44' });
    k.tube(gun.map(([x, y, z]) => [x * 0.985, y + 0.012, z]), 0.036, { ...OAK, colour: '#8f5a33', sides: 6 }).tube(rub.map(([x, y, z]) => [x * 1.02, y, z]), 0.026, { ...ROPE, sides: 5 });
  }
  const deck = line(1, 0.92, () => 0.17, -0.1), port = deck.map(([x, y, z]): [number, number, number] => [-x, y, z]);
  k.geometry(strake(deck, port, false), { surface: 'plank', colour: '#c99560' });
  // Foredeck, transom and its board.
  const fore = Array.from({ length: 8 }, (_, i) => 0.7 + i * 0.0428), top = (s: number): [number, number, number][] => fore.map((t) => [s * half(t) * 0.95, sheer(t) - 0.02, zed(t, 0.1)]);
  k.geometry(strake(top(1), top(-1), false), { surface: 'plank', colour: '#d3a26c' });
  k.box([half(0) * 1.96, 0.62, 0.05], [0, 0.24, -1.75], { surface: 'paint', colour: '#17545c', round: 0.01 }).box([half(0) * 2, 0.05, 0.08], [0, 0.555, -1.75], { ...OAK, colour: '#8f5a33' });
  k.box([half(0) * 1.86, 0.05, 0.42], [0, 0.6, -1.2], { ...OAK, colour: '#d49a62' }).cushion([0.56, 0.07, 0.36], [0, 0.65, -1.2], 0.4, { surface: 'fabric', colour: '#e2613f' }).box([half(0) * 1.7, 0.4, 0.04], [0, 0.39, -1.38], { ...OAK });
  // Wheelhouse: planks to the waist, glass above, and a roof with a brim.
  const cz = 0.45, w = 0.92, d = 0.92;
  k.box([w, 0.78, d], [0, 0.56, cz], { surface: 'siding', colour: '#f4f1e9', round: 0.02 }).box([w - 0.08, 0.5, d - 0.08], [0, 1.18, cz], { surface: 'glass', colour: '#9fc6cd' });
  for (const s of [-1, 1]) for (const f of [-1, 1]) k.box([0.07, 0.56, 0.07], [s * (w / 2 - 0.035), 1.19, cz + f * (d / 2 - 0.035)], WHITE);
  k.box([w + 0.02, 0.05, d + 0.02], [0, 0.95, cz], { ...OAK, colour: '#8f5a33' }).box([w + 0.2, 0.07, d + 0.24], [0, 1.48, cz + 0.02], { surface: 'paint', colour: '#e2613f', round: 0.03 });
  k.cylinder(0.065, 0.075, 0.34, [0.22, 1.66, cz - 0.24], { surface: 'paint', colour: '#17545c', sides: 18 }).cylinder(0.082, 0.082, 0.05, [0.22, 1.82, cz - 0.24], { ...BRASS, sides: 18 });
  k.cylinder(0.012, 0.012, 0.62, [-0.25, 1.8, cz - 0.1], { ...WHITE, sides: 8 }).extrude([[0, 0], [0.3, 0.075], [0, 0.15]], 0.008, [-0.25, 1.93, cz - 0.1], { surface: 'fabric', colour: '#e9b93c' });
  k.sphere(0.05, [0, 1.56, cz + 0.42], { surface: 'glow', colour: '#ffe3ae' });
  for (const [s, z] of [[-1, -0.7], [-1, 0.75], [1, -0.7], [1, 0.75]]) { const t = (z + 1.75) / 3.8; k.tube(Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return [s * (half(t) + 0.05), 0.24 + Math.sin(a) * 0.13, z + Math.cos(a) * 0.13]; }), 0.045, { surface: 'rubber', colour: '#262b2e', sides: 8 }); }
  k.tube(Array.from({ length: 25 }, (_, i) => { const a = i * 0.72; return [Math.cos(a) * (0.13 - i * 0.002), sheer(0.8) + 0.02 + i * 0.0025, 1.3 + Math.sin(a) * (0.13 - i * 0.002)]; }), 0.016, { ...ROPE, sides: 5 });
}

/** Two pale lines that open out behind, gone as soon as it stops. */
function wake(): Mesh {
  const pos: number[] = [], col: number[] = [], idx: number[] = [], n = 14;
  for (const s of [-1, 1]) for (let i = 0; i <= n; i++) { const t = i / n, z = 0.9 - t * 8.5, x = 0.55 + t * 2.1, a = (1 - t) ** 1.6 * Math.min(1, t * 6), w = 0.1 + t * 0.34, b = pos.length / 3; pos.push(s * (x - w), 0, z, s * x, 0, z, s * (x + w), 0, z); col.push(1, 1, 1, 0, 1, 1, 1, a * 0.75, 1, 1, 1, 0); if (i) idx.push(b - 3, b - 2, b, b - 2, b + 1, b, b - 2, b - 1, b + 1, b - 1, b + 2, b + 1); }
  // The churn under the stern.
  for (let i = 0; i <= n; i++) { const t = i / n, z = -1.6 - t * 5.5, w = 0.42 + t * 0.4, a = (1 - t) ** 1.8 * 0.7, b = pos.length / 3; pos.push(-w, 0, z, 0, 0, z, w, 0, z); col.push(1, 1, 1, 0, 1, 1, 1, a, 1, 1, 1, 0); if (i) idx.push(b - 3, b - 2, b, b - 2, b + 1, b, b - 2, b - 1, b + 1, b - 1, b + 2, b + 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('color', new Float32BufferAttribute(col, 4)); g.setIndex(idx);
  const m = new Mesh(g, new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide })); m.renderOrder = 2; m.frustumCulled = true;
  return m;
}

export class Scenery {
  private still = new Group(); private launch = new Group(); private foam = wake(); private t = 0;
  constructor(private world: WorldService, art: ArtService) {
    const make = (draw: (k: Kit) => void): Object3D => { const k = art.kit(look('oak', 'white', 'navy')); draw(k); return art.toObject(k.finish().parts); };
    // The near tub is its own piece, so the quay can be skipped when it is out of sight.
    this.still.add(make((k) => { hut(k, HUT.x, HUT.z); nets(k, NETS.x, NETS.z); band(k, BAND.x, BAND.z); TUBS.slice(1).forEach(([x, z], i) => tub(k, x, z, i + 1)); }), make((k) => tub(k, ...TUBS[0], 0)));
    // Only big plain shapes throw shadows worth having out here; the small stuff would triple the cost of drawing it.
    const casts = new Set(['wood', 'siding', 'shingle', 'paint'].map((x) => art.material(x as 'wood')));
    this.still.traverse((o) => { if (o instanceof Mesh && !casts.has(o.material as never)) o.castShadow = false; });
    this.still.userData.pick = { kind: 'jetty' };
    this.still.traverse((o) => { o.updateMatrix(); o.matrixAutoUpdate = false; });
    this.launch.add(make(boat)); this.launch.visible = this.foam.visible = false;
    // The wake lies flat on the water while the boat above it nods.
    this.foam.position.y = 0.035;
    world.add(this.still); world.add(this.launch); world.add(this.foam);
  }
  frame(dt: number, at: Launch | null): void {
    this.launch.visible = !!at;
    if (!at) { this.foam.visible = false; return; }
    this.t += dt;
    const pace = Math.min(1, at.speed / 4), g = this.launch;
    g.position.set(at.x, Math.sin(this.t * 1.7) * 0.012, at.z); g.rotation.set(-pace * 0.025 + Math.sin(this.t * 1.3) * 0.008, at.heading, Math.sin(this.t * 1.05) * 0.018, 'YXZ');
    (this.foam.material as MeshBasicMaterial).opacity = pace; this.foam.position.set(at.x, 0.035, at.z); this.foam.rotation.y = at.heading; this.foam.visible = pace > 0.03;
  }
  dispose(): void { for (const g of [this.still, this.launch, this.foam]) { this.world.remove(g); g.traverse((o) => { if (o instanceof Mesh) o.geometry.dispose(); }); } (this.foam.material as MeshBasicMaterial).dispose(); }
}
