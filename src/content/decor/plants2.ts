import { BufferAttribute, BufferGeometry, Matrix4, Quaternion, SphereGeometry, Vector3 } from 'three';
import type { Kit, PartOptions } from '@/art/contracts';
import { blade, place } from '@/art/parts';
import { piece, sized, val } from '@/art/piece';
import { Tris } from '@/art/shapes';
import { rng } from '@/core/util';
import type { Use } from '@/data/defs';
import { look } from '@/data/palette';

// ---- Helpers shared with outdoor.ts ----
export type V = [number, number, number];
type Colour = PartOptions['colour'];
const UP = new Vector3(0, 1, 0), vec = (v: V) => new Vector3(...v), arr = (v: Vector3): V => [v.x, v.y, v.z];
const lerp3 = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** Turns +y to point along `dir`, standing at `at`. */
export const aim = (at: V, dir: V): Matrix4 => new Matrix4().compose(vec(at), new Quaternion().setFromUnitVectors(UP, vec(dir).normalize()), new Vector3(1, 1, 1));
const between = (a: V, b: V) => { const d = vec(b).sub(vec(a)); return { m: aim(lerp3(a, b, 0.5), arr(d)), l: d.length() }; };
/** Straight round bar from a to b. */
export function rod(k: Kit, a: V, b: V, r: number, o: PartOptions & { sides?: number }, r2 = r): void { const { m, l } = between(a, b); k.cylinder(r2, r, l, [0, 0, 0], { ...o, matrix: m }); }
/** Straight squared timber from a to b; `w` stays along x when the beam lies in the yz plane. */
export function beam(k: Kit, a: V, b: V, w: number, t: number, o: PartOptions): void { const { m, l } = between(a, b); k.box([w, l, t], [0, 0, 0], { ...o, matrix: m }); }

/** Bent bar or stem through exactly these points. Goes in as short lengths so its shade stays close to it. */
export function pipe(k: Kit, pts: V[], r: number | ((t: number) => number), o: PartOptions, sides = 5, closed = false): void {
  const p = pts.map(vec), n = p.length, at = (i: number) => (closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))]), last = closed ? n : n - 1;
  const side = new Vector3(), rings: { p: V[]; n: V[] }[] = [];
  for (let i = 0; i <= last; i++) {
    const dir = at(i + 1).clone().sub(at(i - 1)).normalize(), c = at(i), rad = typeof r === 'number' ? r : r(i / last);
    if (!i) side.set(Math.abs(dir.y) > 0.9 ? 1 : 0, Math.abs(dir.y) > 0.9 ? 0 : 1, 0);
    side.addScaledVector(dir, -side.dot(dir)).normalize();
    const other = dir.clone().cross(side), ring = { p: [] as V[], n: [] as V[] };
    for (let j = 0; j < sides; j++) { const a = (j / sides) * Math.PI * 2, d = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(other, Math.sin(a)); ring.n.push(arr(d)); ring.p.push(arr(d.multiplyScalar(rad).add(c))); }
    rings.push(ring);
  }
  if (closed) rings[last] = rings[0];
  for (let s = 0; s < last; s += 4) {
    const t = new Tris();
    for (let i = s; i < Math.min(last, s + 4); i++) for (let j = 0; j < sides; j++) { const a = rings[i], b = rings[i + 1], q = (j + 1) % sides; t.quad(a.p[j], a.p[q], b.p[q], b.p[j], a.n[j], a.n[q], b.n[q], b.n[j]); }
    if (!closed) for (const [i, e] of [[0, 1], [last, -1]]) if (i === s || (e < 0 && s + 4 >= last)) { const d = arr(at(i).clone().sub(at(i + e)).normalize()); for (let j = 1; j < sides - 1; j++) t.tri(rings[i].p[0], rings[i].p[j], rings[i].p[j + 1], d); }
    k.geometry(t.build(), o);
  }
}

/**
 * Cloth or sheet metal over a grid of points, seen from both sides. The front is the side that du x dv points to.
 * `size` is its real width and height, so a print keeps its scale however the cloth hangs.
 */
export function cloth(k: Kit, f: (u: number, v: number) => V, nu: number, nv: number, size: [number, number], o: PartOptions, x: { back?: Partial<PartOptions>; thick?: number; chunk?: number; uv?: (u: number, v: number) => [number, number] } = {}): void {
  const g = new BufferGeometry(), pos: number[] = [], uv: number[] = [], index: number[] = [], row = nv + 1;
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = i / nu, v = j / nv; pos.push(...f(u, v)); uv.push(...(x.uv?.(u, v) ?? [(u - 0.5) * size[0], v * size[1]])); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * row + j; index.push(a, a + row, a + row + 1, a, a + row + 1, a + 1); }
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(index); g.computeVertexNormals();
  const nrm = Array.from(g.attributes.normal.array), thick = x.thick ?? 0.004;
  // Cut into strips: the baked shade treats each part as a box, and one box round a deep curve would darken all it holds.
  const chunk = x.chunk ?? nu;
  for (let s = 0; s < nu; s += chunk) for (const back of [false, true]) {
    const P: number[] = [], N: number[] = [], U: number[] = [], list = index.slice(s * nv * 6, Math.min(nu, s + chunk) * nv * 6);
    for (let q = 0; q < list.length; q += 3) for (const w of back ? [0, 2, 1] : [0, 1, 2]) {
      const i = list[q + w];
      for (let c = 0; c < 3; c++) { P.push(pos[i * 3 + c] - (back ? nrm[i * 3 + c] * thick : 0)); N.push(back ? -nrm[i * 3 + c] : nrm[i * 3 + c]); }
      U.push(back ? -uv[i * 2] : uv[i * 2], uv[i * 2 + 1]);
    }
    const h = new BufferGeometry(); h.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); h.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3)); h.setAttribute('uv', new BufferAttribute(new Float32Array(U), 2));
    k.geometry(h, back ? { ...o, ...x.back } : o);
  }
}

/** Coopered tub or barrel: separate staves, each its own shade, and two or three hoops. Returns the radius inside the top. */
export function barrel(k: Kit, at: V, r: number, h: number, belly: number, stave: Colour, hoop: Colour, hoops: number[] = [0.16, 0.84], n = 14, steps = 4): number {
  const R = (t: number) => r * (1 - belly * (2 * t - 1) ** 2), rand = rng(9), put = matrixAt(at), step = (Math.PI * 2) / n;
  for (let i = 0; i < n; i++) {
    const t = new Tris(), p = (s: number, a: number, d = 1): V => [Math.sin(a) * R(s) * d, s * h, Math.cos(a) * R(s) * d], dir = (a: number): V => [Math.sin(a), 0, Math.cos(a)];
    const a0 = (i - 0.47) * step, a1 = (i + 0.47) * step, m = i * step;
    for (let j = 0; j < steps; j++) { const s = j / steps, e = (j + 1) / steps; t.quad(p(s, a0), p(s, m, 1.012), p(e, m, 1.012), p(e, a0), dir(a0 - 0.15), dir(m), dir(m), dir(a0 - 0.15)); t.quad(p(s, m, 1.012), p(s, a1), p(e, a1), p(e, m, 1.012), dir(m), dir(a1 + 0.15), dir(a1 + 0.15), dir(m)); }
    t.quad(p(1, a0), p(1, a1), p(1, a1, 0.88), p(1, a0, 0.88), [0, 1, 0]);
    k.geometry(t.build(), { surface: 'wood', colour: stave, shade: (rand() - 0.55) * 0.2, matrix: put });
  }
  k.lathe([[0.02, 0.004], [R(0) * 0.975, 0.004], [R(0.5) * 0.975, h * 0.5], [R(1) * 0.975, h - 0.004]], at, { surface: 'wood', colour: stave, shade: -0.6, sides: n });
  k.lathe([[R(1) * 0.88, h - 0.12], [R(1) * 0.88, h]].reverse() as [number, number][], at, { surface: 'wood', colour: stave, shade: -0.3, sides: n });
  for (const t of hoops) { const b = 0.028 / h; k.lathe([[R(t - b / 2) * 1.0, (t - b / 2) * h], [R(t - b / 2) * 1.02 + 0.003, (t - b / 2) * h], [R(t + b / 2) * 1.02 + 0.003, (t + b / 2) * h], [R(t + b / 2), (t + b / 2) * h]], at, { surface: 'metal', colour: hoop, sides: n * 2 }); }
  return R(1) * 0.88;
}
const matrixAt = (at: V) => new Matrix4().makeTranslation(...at);

/** Leaf outline from a few half-widths, base to tip. */
export const shape = (w: number, ...p: number[]) => (t: number): number => { const x = t * (p.length - 1), i = Math.min(p.length - 2, Math.floor(x)); return w * (p[i] + (p[i + 1] - p[i]) * (x - i)); };
export const HEART = [0.4, 1, 0.62, 0.02], LANCE = [0.12, 0.8, 1, 0.55, 0.02], OVAL = [0.2, 0.9, 1, 0.05];

export interface Spot { p: V; n: V; low: number }
/** Many small pointed leaves, each creased down the middle, lit partly as one round mass so they read as lush rather than as scraps. */
export function leaves(k: Kit, spots: Spot[], l: number, w: number, o: { seed: number; colour: Colour; shade?: number; droop?: number; deep?: number; plain?: boolean; surface?: 'leaf' }): void {
  const rand = rng(o.seed), sets = Array.from({ length: 7 }, () => new Tris()), n = new Vector3(), d = new Vector3(), s = new Vector3(), up = new Vector3(), deep = o.deep ?? 0.38;
  for (const q of spots) {
    n.set(...q.n).normalize(); const L = l * (0.75 + rand() * 0.5), W = w * (0.8 + rand() * 0.4);
    d.set(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(2.2); d.addScaledVector(n, 0.35 - d.dot(n) * 0.7); d.y -= (o.droop ?? 0.4) * 0.8; d.normalize();
    s.copy(d).cross(n); if (s.lengthSq() < 0.01) s.set(1, 0, 0); s.normalize(); up.copy(s).cross(d).normalize();
    const at = (a: number, b: number, c: number): V => [q.p[0] + d.x * a * L + s.x * b * W + up.x * c * L, q.p[1] + d.y * a * L + s.y * b * W + up.y * c * L, q.p[2] + d.z * a * L + s.z * b * W + up.z * c * L];
    const lit = (side: number): V => arr(up.clone().multiplyScalar(0.55).addScaledVector(s, side * 0.4).addScaledVector(n, 0.55).normalize());
    const base = at(0, 0, 0), tip = at(1, 0, -0.12), a = at(0.45, 1, 0.1), b = at(0.45, -1, 0.1), mid = at(0.5, 0, 0.02);
    const t = sets[Math.max(0, Math.min(6, Math.round((1 - q.low) * 4.4 + rand() * 1.8)))];
    if (o.plain) { t.tri(base, a, tip, lit(-1)); t.tri(base, tip, b, lit(1)); }
    else { t.tri(base, a, mid, lit(-1)); t.tri(a, tip, mid, lit(-1)); t.tri(base, mid, b, lit(1)); t.tri(mid, tip, b, lit(1)); }
  }
  sets.forEach((t, i) => { if (t.pos.length) k.geometry(t.build(), { surface: 'leaf', colour: o.colour, shade: (o.shade ?? 0.06) - deep * (1 - i / 6) + (i === 6 ? 0.07 : 0) }); });
}
/** Points spread evenly over an ellipsoid from its crown down to `to` (-1 is the whole of it). */
export function dome(at: V, size: V, n: number, to = -0.8, seed = 1): Spot[] {
  const rand = rng(seed), out: Spot[] = [];
  for (let i = 0; i < n; i++) {
    const y = 1 - (1 - to) * ((i + 0.5) / n), ring = Math.sqrt(1 - y * y), a = i * 2.39996 + rand() * 0.5, j = 0.78 + rand() * 0.2, d: V = [Math.cos(a) * ring, y, Math.sin(a) * ring];
    out.push({ p: [at[0] + d[0] * size[0] * j, at[1] + y * size[1] * j, at[2] + d[2] * size[2] * j], n: [d[0] / size[0], (y + 0.25) / size[1], d[2] / size[2]].map((v) => v * size[0]) as V, low: (1 - y) / (1 - to) });
  }
  return out;
}
/** Dark heart of a clump, so no daylight shows through it. */
export const core = (k: Kit, at: V, size: V, colour: Colour, shade = -0.45, f = 0.78): void => void k.geometry(new SphereGeometry(1, 9, 5), { surface: 'leaf', colour, shade, matrix: place(at, [0, 0, 0], 'YXZ', [size[0] * f, size[1] * f, size[2] * f]) });

/** Open flower facing `dir`: rings of petals round a button. */
export function bloom(k: Kit, at: V, dir: V, r: number, o: { colour: Colour; petals?: number; rings?: number; cup?: number; fat?: number; eye?: Colour; eyeSize?: number; shade?: number; turn?: number }): void {
  const m = aim(at, dir), P = o.petals ?? 8, rings = o.rings ?? 1, eye = o.eyeSize ?? 0.28;
  for (let q = 0; q < rings; q++) {
    // Inner rings stand up and are shorter, as in a rose.
    const t = new Tris(), f = 1 - q * (0.55 / rings), cup = (o.cup ?? 0.25) + q * 0.55, half = (Math.PI / P) * (o.fat ?? 0.95);
    for (let i = 0; i < P; i++) {
      const a = ((i + q * 0.5) / P) * Math.PI * 2 + (o.turn ?? 0), R = r * f, pt = (rad: number, off: number): V => { const e = Math.min(1.5, cup * (0.35 + rad * 0.8)); return [Math.sin(a + off) * rad * R * Math.cos(e), rad * R * Math.sin(e) + 0.02 * r * q, Math.cos(a + off) * rad * R * Math.cos(e)]; };
      const lean = -Math.min(0.9, cup * 0.8), n: V = [Math.sin(a) * lean, 1, Math.cos(a) * lean], b = pt(0.12, 0), l = pt(0.62, -half), h = pt(0.62, half), e0 = pt(0.97, -half * 0.45), e1 = pt(0.97, half * 0.45);
      t.tri(b, l, h, n); t.quad(l, h, e1, e0, n);
    }
    k.geometry(t.build(), { surface: 'leaf', colour: o.colour, shade: (o.shade ?? 0) - q * 0.09, matrix: m });
  }
  if (eye) k.lathe([[eye * r, 0], [eye * r * 0.8, eye * r * 0.5], [0, eye * r * 0.72]], [0, 0.01 * r, 0], { surface: 'fabric', colour: o.eye ?? 'sun', sides: r < 0.05 ? 5 : 7, matrix: m });
}

/** Fern frond: a stem that arches over, with paired leaflets that shorten towards the tip. */
export function frond(k: Kit, at: V, L: number, turn: number, lean: number, curl: number, pairs: number, wide: number, colour: Colour, shade: number): void {
  const t = new Tris(), sh = (s: number) => Math.sin(Math.PI * Math.min(1, 0.16 + 0.84 * s) ** 0.85) ** 0.8;
  let y = 0, z = 0;
  for (let i = 0; i < pairs; i++) {
    const s = (i + 1) / pairs, a = curl * s, y0 = y, z0 = z, st = L / pairs; y += Math.cos(a) * st; z += Math.sin(a) * st;
    const n: V = [0, Math.sin(a) + 0.15, -Math.cos(a)], q = L * 0.006;
    t.quad([-q, y0, z0], [q, y0, z0], [q, y, z], [-q, y, z], n);
    if (i < 1) continue;
    const r = wide * sh(s), up = (d: number, x: number, drop: number): V => [x, y0 + Math.cos(a) * d + Math.sin(a) * -drop, z0 + Math.sin(a) * d + Math.cos(a) * drop];
    for (const e of [-1, 1]) t.quad(up(0, 0, 0), up(-st * 0.22, e * r * 0.5, r * 0.02), up(st * 0.8, e * r, r * 0.24), up(st * 1.02, e * r * 0.42, r * 0.02), [e * 0.35, n[1], n[2]]);
  }
  k.geometry(t.build(), { surface: 'leaf', colour, shade, matrix: place(at, [lean, turn, 0]) });
}
/** Folded or flat leaf along any direction, its upper face turned to the sky. */
const leafAt = (k: Kit, at: V, l: number, w: number[], half: number, turn: number, lean: number, colour: Colour, shade: number, curl = 0.7, cup = -0.18): void => blade(k, at, l, { width: shape(half, ...w), curl, cup, steps: w.length - 1 }, turn, lean, colour, shade);
/** A stem with heart leaves along it, each turned to a side in turn. `lit` lightens the young end. */
function vine(k: Kit, pts: V[], gap: number, l: number, seed: number, r: number, leaf: (at: V, l: number, turn: number, t: number) => void, colour: Colour): void {
  const rand = rng(seed); pipe(k, pts, r, { surface: 'leaf', colour, shade: -0.25 }, 3);
  let run = gap * 0.3, side = 1;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    for (; run < d; run += gap * (0.85 + rand() * 0.3)) { const p = lerp3(a, b, run / d), t = (i - 1 + run / d) / (pts.length - 1), out = Math.atan2(p[0], p[2]); side = -side; leaf(p, l * (0.78 + rand() * 0.4) * (1 - 0.3 * t), out + side * (0.7 + rand() * 0.6), t); }
    run -= d;
  }
}
const soilOf = (k: Kit, r: number, y: number, x = 0, z = 0): void => void k.cylinder(r, r, 0.012, [x, y, z], { surface: 'rubber', colour: '#3b2a20', round: 0, sides: 14 });
const water = (z: number, extra: Partial<Use> = {}): Use => ({ id: 'water', label: 'Water it', anim: 'garden', spot: { x: 0, z }, face: Math.PI, gives: { purpose: 9 }, minutes: 12, ...extra });

// ---- Pieces ----
const hang = (s: Record<string, number>) => { const w = 0.52 + 0.3 * val(s, 'full'); return { w, d: w, h: 2.6 }; };
/** Hangs from the ceiling, but its origin is the floor below, like the hanging lamp. */
piece({
  id: 'plant-hanging', name: 'Hanging hearts', category: 'plants', mount: 'ceiling', price: 28,
  parts: ['Leaves', 'Pot', 'Cords'], look: look('#5fa83f', 'cream', 'sand'), ...sized(hang),
  sliders: [{ id: 'drop', name: 'Drop', def: 0.5, low: 'High', high: 'Low' }, { id: 'trail', name: 'Trails', def: 0.55, low: 'Trimmed', high: 'Rambling' }, { id: 'full', name: 'Fullness', def: 0.5, low: 'Sparse', high: 'Lush' }], tags: ['plant'],
}, (k) => {
  const { w } = hang(k.look.shape), y = 1.86 - 0.3 * k.s('drop'), r = 0.135, top = y + 0.15, n = 8 + Math.round(k.s('full') * 3), rand = rng(4), long = 0.24 + 0.6 * k.s('trail'), cord = { surface: 'fabric', colour: 2, sides: 4 } as const, knot = y + 0.56;
  k.lathe([[0, 0], [0.05, 0], [0.105, 0.035], [r, 0.1], [r * 0.98, 0.15], [r * 0.88, 0.15], [r * 0.86, 0.125]], [0, y, 0], { surface: 'ceramic', colour: 1, sides: 20 });
  soilOf(k, r * 0.88, y + 0.125);
  for (let i = 0; i < 4; i++) {
    const a = (i + 0.5) * Math.PI / 2, s = Math.sin(a), c = Math.cos(a), q = 0.012;
    pipe(k, [[s * q, y - 0.012, c * q], [s * 0.1, y + 0.02, c * 0.1], [s * (r + 0.006), y + 0.1, c * (r + 0.006)], [s * (r + 0.003), top, c * (r + 0.003)], [s * 0.01, knot, c * 0.01]], 0.0055, cord, 4);
    k.sphere(0.013, [s * (r + 0.007), y + 0.1, c * (r + 0.007)], cord);
  }
  k.sphere(0.02, [0, y - 0.015, 0], cord); k.sphere(0.02, [0, knot, 0], cord); pipe(k, [[0, y - 0.02, 0], [0.008, y - 0.13, 0.004]], (t) => 0.007 + t * 0.012, cord, 5);
  rod(k, [0, knot, 0], [0, 2.58, 0], 0.006, cord); k.cylinder(0.03, 0.035, 0.022, [0, 2.589, 0], { surface: 'metal', colour: 2, sides: 12 });
  const heart = (shade: number) => (at: V, l: number, turn: number, t: number) => leafAt(k, at, l, HEART, l * 0.46, turn, 1.5 + t * 0.4 + rand() * 0.4, 0, shade + t * 0.16 + (rand() - 0.5) * 0.14, 0.6);
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996, s = Math.sin(a), c = Math.cos(a), R = (w / 2 - 0.07) * (0.84 + 0.16 * ((i * 0.618) % 1)), L = long * (0.55 + 0.45 * ((i * 0.382 + 0.3) % 1)), low = Math.max(0.35, top - L), bend = (rand() - 0.5) * 0.5;
    vine(k, [[s * 0.05, top - 0.02, c * 0.05], [s * r * 0.95, top + 0.035, c * r * 0.95], [s * R * 0.92, top - 0.05, c * R * 0.92], [Math.sin(a + bend * 0.4) * R, top - (top - low) * 0.55, Math.cos(a + bend * 0.4) * R], [Math.sin(a + bend) * R * 0.95, low, Math.cos(a + bend) * R * 0.95]], 0.071, 0.094 + 0.012 * k.s('full'), i + 3, 0.0032, heart(-0.12), 0);
  }
  for (let i = 0; i < 16; i++) leafAt(k, [Math.sin(i * 2.4) * 0.05, top - 0.02, Math.cos(i * 2.4) * 0.05], 0.12 + rand() * 0.05, HEART, 0.052, i * 2.4, 0.25 + (i / 16) * 0.75, 0, -0.1 + (rand() - 0.4) * 0.2, 0.9);
});

const spill = (s: Record<string, number>) => { const w = 0.36 + 0.26 * val(s, 'trail'); return { w, d: w, h: 0.27 + 0.13 * val(s, 'height') }; };
piece({
  id: 'plant-trailing', name: 'Marbled ivy', category: 'plants', mount: 'surface', price: 14,
  parts: ['Leaves', 'Leaf edges', 'Pot'], look: look('#4d8f4a', '#dfe6b4', 'lagoon'), ...sized(spill),
  sliders: [{ id: 'height', name: 'Height', def: 0.4 }, { id: 'trail', name: 'Trails', def: 0.5, low: 'Tidy', high: 'Wandering' }], tags: ['plant'],
}, (k) => {
  const { w, h } = spill(k.look.shape), rand = rng(14), ph = 0.115 + 0.04 * k.s('height'), r = 0.068;
  k.lathe([[0, 0], [r * 0.78, 0], [r * 0.94, ph * 0.3], [r, ph * 0.72], [r * 0.9, ph], [r * 0.78, ph], [r * 0.76, ph - 0.015]], [0, 0, 0], { surface: 'ceramic', colour: 2, sides: 16 }); soilOf(k, r * 0.78, ph - 0.014);
  // The pale edge is a slightly larger leaf just underneath.
  const leaf2 = (at: V, l: number, turn: number, lean: number, curl: number) => { const sh = (rand() - 0.6) * 0.22; leafAt(k, at, l, HEART, l * 0.48, turn, lean, 1, sh * 0.6, curl); leafAt(k, [at[0], at[1] + 0.0032, at[2]], l * 0.84, HEART, l * 0.33, turn, lean, 0, sh, curl); };
  const n = 6;
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996 + 0.5, bend = (i % 2 ? 1 : -1) * 0.5, R = w / 2 - 0.03, p = (q: number, y: number, t: number): V => [Math.sin(a + bend * t) * q, y, Math.cos(a + bend * t) * q];
    vine(k, [p(r * 0.4, ph - 0.01, 0), p(r * 0.95, ph + 0.018, 0), p(r * 1.35, ph * 0.55, 0.1), p(r * 1.6, 0.024, 0.3), p(Math.max(r * 1.7, R), 0.016, 1)], 0.053, 0.072, i + 40, 0.0028, (at, l, turn, t) => leaf2([at[0], Math.max(at[1], 0.02), at[2]], l, turn, t > 0.7 ? 1.25 : 1.45, t > 0.7 ? 0.35 : 0.5), 0);
  }
  for (let i = 0; i < 13; i++) { const t = i / 12, l = 0.072 + rand() * 0.014, y = h - l * 0.75 - t * (h - ph - 0.055), q = 0.012 + t * 0.03, a = i * 2.39996; rod(k, [0, ph - 0.02, 0], [Math.sin(a) * q, y, Math.cos(a) * q], 0.0024, { surface: 'leaf', colour: 0, shade: -0.2, sides: 3 }); leaf2([Math.sin(a) * q, y, Math.cos(a) * q], l, a, 0.5 + t * 0.7, 0.8); }
});

/** Ribbed cactus body: a stack of rings pinched in between the ribs, with tufts of spines along each rib. */
function ribbed(k: Kit, at: V, r: number, h: number, ribs: number, rows: number, tall: number, dir: V = [0, 1, 0], shade = 0): void {
  const t = new Tris(), m = ribs * 2, R = (s: number) => r * (tall ? Math.min(1, 0.8 + s) * Math.sqrt(Math.max(0, 1 - Math.max(0, (s - tall) / (1 - tall)) ** 2)) : Math.sqrt(Math.max(0, 1 - (s * 1.72 - 0.72) ** 2)));
  const p = (i: number, s: number): V => { const a = (i / m) * Math.PI * 2, q = R(s) * (i % 2 ? 0.8 : 1); return [Math.sin(a) * q, s * h, Math.cos(a) * q]; };
  const ss = Array.from({ length: rows + 1 }, (_, j) => (tall ? (j / rows) ** 0.75 : 0.5 - 0.5 * Math.cos((j / rows) * Math.PI)));
  for (let j = 0; j < rows; j++) for (let i = 0; i < m; i++) {
    const n = (q: number, s: number): V => { const a = ((q + (i % 2 ? 0.62 : -0.62) * 0.9) / m) * Math.PI * 2, e = tall ? Math.max(0, (s - tall) / (1 - tall)) : s * 1.72 - 0.72; return [Math.sin(a), e * 1.1, Math.cos(a)]; };
    t.quad(p(i, ss[j]), p(i + 1, ss[j]), p(i + 1, ss[j + 1]), p(i, ss[j + 1]), n(i, ss[j]), n(i, ss[j]), n(i, ss[j + 1]), n(i, ss[j + 1]));
  }
  k.geometry(t.build(), { surface: 'leaf', colour: 0, shade, matrix: aim(at, dir) });
  const sp = new Tris();
  for (let j = 1; j < rows; j++) for (let i = 0; i < ribs; i++) { const a = (i / ribs) * Math.PI * 2, s = (ss[j] + ss[j + 1]) / 2, q = R(s), y = s * h, z = r * 0.1, d: V = [Math.sin(a), 0, Math.cos(a)]; sp.tri([d[0] * q * 0.96, y + z, d[2] * q * 0.96], [d[0] * q * 0.96, y - z, d[2] * q * 0.96], [d[0] * (q + z * 2.4), y + z * 0.3, d[2] * (q + z * 2.4)], [d[2], 0.4, -d[0]]); }
  k.geometry(sp.build(), { surface: 'leaf', colour: 'cream', matrix: aim(at, dir) });
}
const three = (s: Record<string, number>) => ({ w: 0.44, d: 0.15, h: 0.225 + 0.13 * val(s, 'height') });
piece({
  id: 'cactus-trio', name: 'Three cacti', category: 'plants', mount: 'surface', price: 16,
  parts: ['Cacti', 'Flowers', 'Pots'], look: look('#5b9a62', 'rose', 'brick'), ...sized(three),
  sliders: [{ id: 'height', name: 'Growth', def: 0.5 }, { id: 'arms', name: 'Arms', def: 0.5, low: 'None', high: 'Waving' }, { id: 'flowers', name: 'Flowers', def: 0.5, low: 'One', high: 'A good year' }], tags: ['plant'],
}, (k) => {
  const { h } = three(k.look.shape), g = k.s('height'), f = 1 + Math.round(k.s('flowers') * 4), arms = Math.round(k.s('arms') * 3), bl = (at: V, dir: V, r = 0.022) => bloom(k, at, dir, r, { colour: 1, petals: 7, rings: 1, cup: 0.7, eye: 'lemon', eyeSize: 0.3 });
  const potty = (x: number, r: number, ph: number) => { k.lathe([[r * 0.74, 0], [r * 0.9, ph * 0.7], [r, ph * 0.7], [r, ph], [r * 0.84, ph - 0.003]], [x, 0, 0], { surface: 'ceramic', colour: 2, sides: 14 }); k.cylinder(r * 0.84, r * 0.84, 0.008, [x, ph - 0.011, 0], { surface: 'rubber', colour: 'sand', shade: -0.1, round: 0, sides: 12 }); return ph - 0.012; };
  // Tall one with arms.
  const s0 = potty(-0.148, 0.062, 0.085), H = h - s0 - 0.012;
  ribbed(k, [-0.148, s0, 0], 0.033, H, 8, 5, 0.72);
  for (let i = 0; i < arms; i++) { const e = i % 2 ? 1 : -1, y = s0 + H * (0.34 + i * 0.13), x = -0.148, o = { surface: 'leaf', colour: 0, shade: -0.04 } as const, u = 0.045 + 0.02 * g, z = i === 2 ? 0.045 : 0.006; const ex = i === 2 ? 0.012 : e * 0.052; pipe(k, [[x, y, 0], [x + ex * 0.8, y + 0.002, z * 0.8], [x + ex, y + 0.016, z], [x + ex, y + u * 0.8, z], [x + ex, y + u, z]], (t) => (t > 0.9 ? 0.006 : 0.0145), o, 7); }
  bl([-0.148, h - 0.014, 0], [0.15, 1, 0.25], 0.026);
  // Round one, twice as cheerful.
  const r1 = 0.048 + 0.012 * g, s1 = potty(-0.002, 0.064, 0.066); ribbed(k, [-0.002, s1 - 0.008, 0], r1, r1 * 1.75, 11, 5, 0, [0, 1, 0], 0.08);
  for (let i = 0; i < Math.min(3, f - 1); i++) { const a = i * 2.1 + 0.5; bl([-0.002 + Math.sin(a) * r1 * 0.45, s1 + r1 * 1.58, Math.cos(a) * r1 * 0.45], [Math.sin(a) * 0.6, 1, Math.cos(a) * 0.6]); }
  // Prickly pear.
  const s2 = potty(0.148, 0.062, 0.078), pad = (x: number, y: number, r: number, lean: number, turn: number, shade: number) => k.sphere(r, [0, r * 1.15, 0], { surface: 'leaf', colour: 0, shade, squash: [0.92, 1.25, 0.3], matrix: place([x, y, 0], [0, turn, lean]) }), q = 0.034 + 0.01 * g;
  pad(0.148, s2 - 0.008, q, 0, 0.35, 0.02); pad(0.13, s2 + q * 1.95, q * 0.84, 0.5, 0.2, 0.1); pad(0.166, s2 + q * 2.0, q * 0.76, -0.45, 0.6, -0.04); if (g > 0.35) pad(0.108, s2 + q * 3.3, q * 0.6, 0.1, 0.3, 0.16);
  if (f > 3) bl([0.148 + q * 0.98, s2 + q * 3.5, 0.006], [0.35, 1, 0.2], 0.018); if (f > 4) bl([0.128, s2 + q * 3.75, 0.01], [0.1, 1, 0.3], 0.018);
});

const crate = (s: Record<string, number>) => ({ w: 0.15 + 0.145 * (2 + Math.round(val(s, 'pots') * 2)) - 0.09, d: 0.2, h: 0.26 + 0.12 * val(s, 'height') });
piece({
  id: 'herb-pots', name: 'Kitchen herbs', category: 'plants', mount: 'surface', price: 15,
  parts: ['Herbs', 'Pots', 'Tray'], look: look('#58a043', 'white', 'oak'), ...sized(crate),
  sliders: [{ id: 'height', name: 'Growth', def: 0.45, low: 'Just snipped', high: 'Bushy' }, { id: 'pots', name: 'Pots', def: 0.5, low: 'Two', high: 'Four' }],
  uses: [{ id: 'snip', label: 'Snip some herbs', anim: 'work-hands', spot: { x: 0, z: 0.55 }, face: Math.PI, gives: { purpose: 7 }, minutes: 8 }], tags: ['plant', 'kitchen'],
}, (k) => {
  const { w, d, h } = crate(k.look.shape), n = 2 + Math.round(k.s('pots') * 2), wood = { surface: 'wood', colour: 2, round: 0 } as const, rand = rng(8);
  k.box([w, 0.012, d - 0.03], [0, 0.006, 0], wood); for (const s of [-1, 1]) k.box([w, 0.05, 0.01], [0, 0.034, s * (d / 2 - 0.02)], wood).box([0.012, 0.075, d - 0.03], [s * (w / 2 - 0.006), 0.0375, 0], wood);
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.145, r = 0.06, ph = 0.108; k.lathe([[r * 0.72, 0], [r * 0.92, ph * 0.72], [r, ph * 0.74], [r, ph], [r * 0.85, ph], [r * 0.83, ph - 0.014]], [x, 0.012, 0], { surface: 'ceramic', colour: 1, sides: 14 }); soilOf(k, r * 0.86, ph, x);
    const y = ph + 0.006, up = h - y;
    if (i === 0) { const c: V = [x, y + up * 0.42, 0], s: V = [0.062, up * 0.5, 0.062]; core(k, c, s, 0, -0.4, 0.7); leaves(k, dome(c, s, 80, -0.75, 5), 0.044, 0.021, { seed: 2, colour: 0, shade: 0.14, droop: 0.2, deep: 0.45 }); }
    else if (i === 1) for (let j = 0; j < 26; j++) { const a = j * 2.4, q = Math.sqrt(j / 26) * 0.036, l = up * (0.7 + rand() * 0.27); blade(k, [x + Math.sin(a) * q, y - 0.004, Math.cos(a) * q], l, { width: (t) => 0.0034 * (1 - t ** 3) + 0.0004, curl: 0.1 + rand() * 0.3, cup: 0, steps: 3, across: 1 }, a, q * 3.6, 0, -0.2 + rand() * 0.22); if (j % 5 === 0) k.sphere(0.011, [x + Math.sin(a) * (q + 0.012), y + up * 0.9, Math.cos(a) * (q + 0.012)], { surface: 'leaf', colour: 'lilac', shade: rand() * 0.1 }); }
    else if (i === 2) for (let j = 0; j < 10; j++) { const a = j * 2.4, q = Math.sqrt(j / 10) * 0.04, l = up * (0.95 - q * 5 * (0.5 + rand())), b: V = [x + Math.sin(a) * q, y - 0.004, Math.cos(a) * q], e: V = [x + Math.sin(a) * q * 1.5, y + l, Math.cos(a) * q * 1.5]; rod(k, b, e, 0.002, { surface: 'wood', colour: 'bark', sides: 3 }); leaves(k, Array.from({ length: 17 }, (_, m) => { const t = 0.12 + 0.88 * m / 16, c = m * 2.4; return { p: lerp3(b, e, t), n: [Math.sin(c), 0.9, Math.cos(c)] as V, low: 1 - t }; }), 0.03, 0.006, { seed: j, colour: '#7f9f86', droop: -0.7, plain: true, shade: 0.02 }); }
    else { const c: V = [x, y + up * 0.36, 0], s: V = [0.07, up * 0.5, 0.068]; core(k, c, s, '#6d5a78', -0.4, 0.7); leaves(k, dome(c, s, 58, -0.6, 7), 0.052, 0.014, { seed: 6, colour: '#8f7f9b', shade: 0.05, droop: 0.1 }); }
  }
});

const bunch = (s: Record<string, number>) => { const w = 0.24 + 0.16 * val(s, 'bunch'); return { w, d: w, h: 0.36 + 0.2 * val(s, 'height') }; };
piece({
  id: 'vase-flowers', name: 'Vase of flowers', category: 'plants', mount: 'surface', price: 12,
  parts: ['Big blooms', 'Small blooms', 'Vase'], look: look('coral', 'white', 'lagoon'), ...sized(bunch),
  sliders: [{ id: 'bunch', name: 'Bunch', def: 0.5, low: 'A posy', high: 'An armful' }, { id: 'height', name: 'Height', def: 0.45 }, { id: 'belly', name: 'Vase', def: 0.5, low: 'Slim', high: 'Round' }],
  uses: [{ id: 'arrange', label: 'Arrange the flowers', anim: 'work-hands', spot: { x: 0, z: 0.55 }, face: Math.PI, gives: { purpose: 8 }, minutes: 12 }], tags: ['plant'],
}, (k) => {
  const { w, h } = bunch(k.look.shape), b = k.s('belly'), vh = 0.15 + 0.07 * k.s('height'), neck = 0.03 + 0.008 * b, fat = 0.036 + 0.05 * b, rand = rng(12), R = w / 2, big = 4 + Math.round(k.s('bunch') * 4), small = 5 + Math.round(k.s('bunch') * 6);
  k.lathe([[0, 0], [fat * 0.62, 0], [fat * 0.9, vh * 0.16], [fat, vh * 0.38], [fat * 0.8, vh * 0.66], [neck, vh * 0.84], [neck * 1.02, vh * 0.92], [neck * 1.3, vh], [neck * 1.1, vh], [neck * 0.85, vh * 0.9]], [0, 0, 0], { surface: 'ceramic', colour: 2, sides: 18 });
  k.lathe([[fat * 0.985, vh * 0.3], [fat + 0.0015, vh * 0.33], [fat + 0.0012, vh * 0.42], [fat * 0.97, vh * 0.46]], [0, 0, 0], { surface: 'ceramic', colour: 2, shade: 0.4, sides: 18 });
  const stem = (e: V) => rod(k, [e[0] * 0.08, vh * 0.8, e[2] * 0.08], e, 0.0028, { surface: 'leaf', colour: '#5c8f45', shade: -0.15, sides: 3 });
  const spot = (i: number, n: number, out: number): V => { const t = (i + 0.4) / n, a = i * 2.39996 + 0.6, q = Math.sqrt(t) * (R - 0.042) * out; return [Math.sin(a) * q, h - 0.03 - (q / R) ** 2 * (h - vh) * 0.72, Math.cos(a) * q]; };
  for (let i = 0; i < big; i++) { const p = spot(i, big, 0.82), d: V = [p[0] * 7, 0.75, p[2] * 7 + 0.35]; stem(p); bloom(k, p, d, 0.041 + 0.014 * k.s('bunch') + rand() * 0.006, { colour: 0, petals: 8, rings: 3, cup: 0.3, fat: 1.25, eyeSize: 0.16, eye: 'sun', shade: 0.05 - rand() * 0.12, turn: i }); }
  for (let i = 0; i < small; i++) { const p = spot(i + 0.5, small, 1.06), q = 0.72 + rand() * 0.4; p[1] = Math.min(h - 0.015, p[1] + (i % 3 - 1) * 0.022); p[0] = p[0] * 0.98 + 0.012; stem(p); bloom(k, p, [p[0] * 7, 0.8, p[2] * 7 + 0.3], 0.028 * q + 0.007, { colour: 1, petals: 8, cup: 0.15, eye: 'sun', eyeSize: 0.34 }); }
  for (let i = 0; i < 17; i++) { const a = i * 2.39996 + 1.4, l = Math.min((h - vh) * (0.6 + rand() * 0.32), R * 0.84 / Math.sin(0.55 + (i / 17) * 0.8)); leafAt(k, [Math.sin(a) * neck * 0.6, vh * 0.93, Math.cos(a) * neck * 0.6], l, LANCE, i % 3 ? 0.02 : 0.03, a, 0.2 + (i / 17) * 0.8, i % 3 ? '#5c9a4b' : '#86a98d', -0.18 + rand() * 0.2, 0.8); }
});

const ferny = (s: Record<string, number>) => { const w = 0.78 + 0.36 * val(s, 'spread'); return { w, d: w, h: 0.92 + 0.45 * val(s, 'height') }; };
piece({
  id: 'fern-stand', name: 'Fern on a stand', category: 'plants', mount: 'floor', price: 38,
  parts: ['Fern', 'Pot', 'Stand'], look: look('#4fa04c', 'chalk', 'oak'), ...sized(ferny),
  sliders: [{ id: 'height', name: 'Stand', def: 0.4, low: 'Low', high: 'Tall' }, { id: 'spread', name: 'Spread', def: 0.5 }, { id: 'fronds', name: 'Fronds', def: 0.5, low: 'Neat', high: 'Jungle' }],
  uses: [water(0.68)], tags: ['plant'],
}, (k) => {
  const { w, h } = ferny(k.look.shape), sh = h - 0.6, r = 0.165, base = sh - 0.13, wood = { surface: 'wood', colour: 2 } as const, rand = rng(31);
  // Four turned legs that hug the pot, joined by a cross under it.
  for (let i = 0; i < 4; i++) { const a = (i + 0.5) * Math.PI / 2, s = Math.sin(a), c = Math.cos(a), q = r + 0.022; rod(k, [s * (q + 0.02), 0, c * (q + 0.02)], [s * q, sh + 0.045, c * q], 0.0135, { ...wood, sides: 9 }, 0.0165); k.sphere(0.0165, [s * q, sh + 0.045, c * q], wood); }
  for (const a of [1, -1]) k.box([r * 2 + 0.03, 0.03, 0.022], [0, base - 0.016, 0], { ...wood, rot: [0, a * Math.PI / 4, 0] });
  k.lathe([[0, 0], [r * 0.8, 0], [r * 0.86, 0.012], [r, 0.2], [r, 0.215], [r * 0.9, 0.215], [r * 0.88, 0.19]], [0, base, 0], { surface: 'ceramic', colour: 1, sides: 24 }); soilOf(k, r * 0.9, base + 0.19);
  const n = 19 + Math.round(k.s('fronds') * 11), y = base + 0.18;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.3) / n, lean = 0.08 + t * 0.78, curl = 0.95 + t * 1.35, m = 10;
    let out = 0, up = 0, top = 0; for (let j = 0; j < m; j++) { const a = lean + curl * (j + 0.5) / m; out += Math.sin(a) / m; up += Math.cos(a) / m; top = Math.max(top, up); }
    const L = Math.min((h - y) / top, (w / 2 - 0.02) / out) * (i < 4 ? 1 : 0.88 + rand() * 0.12);
    frond(k, [Math.sin(i * 2.4) * 0.03, y, Math.cos(i * 2.4) * 0.03], L, i * 2.39996 + rand() * 0.2, lean, curl, 14, L * 0.2, 0, (t < 0.3 ? 0.1 : 0) - t * 0.16 + (rand() - 0.5) * 0.16);
  }
});

const climb = (s: Record<string, number>) => ({ w: 0.62 + 0.6 * val(s, 'width'), d: 0.22, h: 1.3 + 0.7 * val(s, 'height') });
piece({
  id: 'climber-trellis', name: 'Climbing rose', category: 'plants', mount: 'wall', price: 44,
  parts: ['Leaves', 'Flowers', 'Trellis'], look: look('#4a8f45', 'rose', 'white'), ...sized(climb),
  sliders: [{ id: 'width', name: 'Width', def: 0.4 }, { id: 'height', name: 'Height', def: 0.5 }, { id: 'growth', name: 'Growth', def: 0.8, low: 'New in', high: 'All over' }],
  uses: [water(0.62, { label: 'Tie in the stems', gives: { purpose: 11 }, minutes: 20 })], tags: ['plant', 'outdoor'],
}, (k) => {
  const { w, h } = climb(k.look.shape), g = k.s('growth'), wood = { surface: 'paint', colour: 2, round: 0 } as const, th = 0.2, n = 5, foot = w * 0.62, rand = rng(44), xw = (y: number) => (foot + (w - foot) * Math.min(1, y / h)) / 2 - 0.012;
  // A slim trough carries the roots, so it can hang on any wall.
  k.box([foot + 0.06, 0.012, 0.17], [0, 0.03, 0.095], wood); for (const s of [-1, 1]) k.box([foot + 0.06, th - 0.02, 0.014], [0, th / 2 + 0.01, 0.095 + s * 0.082], wood).box([0.014, th - 0.02, 0.15], [s * (foot / 2 + 0.023), th / 2 + 0.01, 0.095], wood).box([0.05, 0.03, 0.17], [s * foot * 0.34, 0.015, 0.095], { ...wood, shade: -0.1 });
  k.box([foot + 0.03, 0.01, 0.15], [0, th - 0.025, 0.095], { surface: 'rubber', colour: '#3b2a20', round: 0 });
  for (let i = 0; i < n; i++) { const t = (i / (n - 1)) * 2 - 1; beam(k, [t * xw(0.06), 0.06, 0.03], [t * xw(h), h - Math.abs(t) * 0.05, 0.03], 0.024, 0.014, wood); }
  const bars = Math.round((h - 0.35) / 0.25); for (let i = 0; i < bars; i++) { const y = 0.36 + i * (h - 0.48) / (bars - 1); k.box([xw(y) * 2 + 0.05, 0.022, 0.012], [0, y, 0.044], wood); }
  const top = 0.42 + (h - 0.46) * (0.3 + 0.7 * g), spots: Spot[] = [], blooms: V[] = [];
  for (let i = 0; i < 4; i++) {
    const s0 = (i - 1.5) / 2.2, pts: V[] = [], m = 8, H = top * (i % 2 ? 0.92 : 0.99);
    for (let j = 0; j <= m; j++) { const y = th - 0.03 + (H - th) * (j / m); pts.push([xw(y) * (s0 * (0.5 + 0.8 * j / m) + Math.sin(j * 1.15 + i * 1.9) * 0.24), y, 0.058 + 0.012 * Math.sin(j * 2 + i)]); }
    pipe(k, pts, (t) => 0.0085 - t * 0.005, { surface: 'wood', colour: '#6b5a34' }, 4);
  }
  // Leaves fill the climbed part from a scatter that never clumps, thinner towards the top.
  const count = Math.min(390, Math.round((130 + 230 * g) * (0.62 + 0.38 * (w * h) / 1.6)));
  for (let i = 0; i < count; i++) { const v = ((i * 0.7548776) % 1) ** (1.25 - 0.3 * g), u = ((i * 0.5698403) % 1) * 2 - 1, y = 0.2 + (top - 0.26) * v, z = 0.075 + rand() * 0.07 * (1 - 0.4 * u * u); spots.push({ p: [u * (xw(y) - 0.015) * (1 - 0.06 * v * v), y, z], n: [u * 0.5, 0.55, 1], low: Math.max(0, 1 - (z - 0.075) / 0.055) * 0.8 }); }
  const nb = 4 + Math.round(g * 12); for (let i = 0; i < nb; i++) { const y = 0.26 + (top - 0.34) * ((i + 0.5) / nb); blooms.push([(((i * 0.618034 + 0.25) % 1) * 2 - 1) * (xw(y) - 0.05), y, 0.15]); }
  leaves(k, spots, 0.092, 0.032, { seed: 3, colour: 0, shade: 0.1, droop: 0.5, deep: 0.45 });
  blooms.forEach((p, i) => bloom(k, p, [p[0] * 0.6, 0.35, 1], 0.036 + (i % 3) * 0.006, { colour: 1, petals: 6, rings: 2, cup: 0.35, fat: 1.15, eye: 'lemon', eyeSize: 0.16, shade: (i % 4) * 0.05, turn: i }));
});

const citrus = (s: Record<string, number>) => { const w = 0.82 + 0.42 * val(s, 'crown'); return { w, d: w, h: 1.4 + 0.7 * val(s, 'height') }; };
piece({
  id: 'lemon-tree', name: 'Lemon tree', category: 'plants', mount: 'floor', price: 68,
  parts: ['Leaves', 'Lemons', 'Pot'], look: look('#3f8a4c', 'sun', '#c8764f'), ...sized(citrus),
  sliders: [{ id: 'height', name: 'Height', def: 0.45 }, { id: 'crown', name: 'Crown', def: 0.5, low: 'Neat', high: 'Spreading' }, { id: 'fruit', name: 'Lemons', def: 0.55, low: 'The first one', high: 'A glut' }],
  uses: [water(0.72), { id: 'pick', label: 'Pick a lemon', anim: 'work-hands', spot: { x: 0.2, z: 0.74 }, face: Math.PI, gives: { purpose: 10, rest: 2 }, minutes: 8 }], tags: ['plant', 'outdoor'],
}, (k) => {
  const { w, h } = citrus(k.look.shape), R = w / 2 - 0.035, rand = rng(6), ch = 0.36 + 0.1 * k.s('crown'), cy = h - ch, soil = 0.3, bark = { surface: 'wood', colour: '#8a6a48' } as const, fruit = 1 + Math.round(k.s('fruit') * 11);
  k.lathe([[0, 0], [0.15, 0], [0.165, 0.01], [0.21, 0.26], [0.235, 0.265], [0.24, 0.3], [0.232, 0.335], [0.2, 0.335], [0.195, 0.3]], [0, 0, 0], { surface: 'ceramic', colour: 2, sides: 22 }); soilOf(k, 0.2, soil);
  k.lathe([[0.183, 0.12], [0.192, 0.125], [0.197, 0.155], [0.19, 0.16]], [0, 0, 0], { surface: 'ceramic', colour: 2, shade: 0.18, sides: 22 });
  const fork: V = [0.02, cy - ch * 0.75, 0.01]; pipe(k, [[0, soil - 0.02, 0], [-0.018, soil + (fork[1] - soil) * 0.4, 0.012], [0.02, soil + (fork[1] - soil) * 0.75, -0.005], fork], (t) => 0.027 - 0.008 * t, bark, 7);
  // Six clumps round a middle one: an open, knobbly crown, not a ball.
  const clumps: [V, V][] = [[[0, cy + ch * 0.38, 0], [R * 0.6, ch * 0.6, R * 0.6]]];
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.3, q = R * 0.5; clumps.push([[Math.sin(a) * q, cy + (i % 2 ? -0.24 : 0.02) * ch, Math.cos(a) * q], [R * 0.43, ch * (0.5 + 0.06 * (i % 3)), R * 0.46]]); }
  clumps.forEach(([c, s], i) => { if (i) pipe(k, [fork, lerp3(fork, [c[0], c[1] - s[1] * 0.4, c[2]], 0.6), c], (t) => 0.014 - 0.008 * t, bark, 4); core(k, c, s, 0, -0.36, 0.64); });
  const spots = clumps.flatMap(([c, s], i) => dome(c, s, i ? 52 : 74, i ? -0.75 : -0.2, i + 2).filter(({ p }) => clumps.every(([o, z]) => o === c || ((p[0] - o[0]) / z[0]) ** 2 + ((p[1] - o[1]) / z[1]) ** 2 + ((p[2] - o[2]) / z[2]) ** 2 > 0.55)).map((q) => ({ ...q, low: Math.min(1, Math.max(0, (cy + ch - q.p[1]) / (ch * 1.75))) })));
  leaves(k, spots, 0.105 + 0.03 * k.s('crown'), 0.034, { seed: 8, colour: 0, shade: 0.12, droop: 0.45, deep: 0.42 });
  const ripe = spots.filter((q) => q.low > 0.35 && q.low < 0.85 && Math.hypot(q.p[0], q.p[2]) > R * 0.62).sort((a, b) => Math.atan2(a.p[0], a.p[2]) - Math.atan2(b.p[0], b.p[2]));
  for (let i = 0; i < fruit; i++) {
    // Hang them from the outside of the leaves, round the shoulders, where they catch the sun.
    const { p, n } = ripe[Math.floor(((i * 0.618034 + 0.56) % 1) * ripe.length)], l = Math.hypot(...n) || 1, at: V = [p[0] + (n[0] / l) * 0.055, p[1] - 0.035, p[2] + (n[2] / l) * 0.055];
    k.lathe([[0, -0.052], [0.013, -0.045], [0.034, -0.026], [0.04, 0], [0.031, 0.027], [0, 0.044]], [0, 0, 0], { surface: 'plastic', colour: 1, shade: rand() * 0.12 - 0.02, sides: 7, matrix: place(at, [(rand() - 0.5) * 0.5, 0, (rand() - 0.5) * 0.5]) });
  }
});

const mini = (s: Record<string, number>) => ({ w: 0.36 + 0.16 * val(s, 'spread'), d: 0.24, h: 0.28 + 0.12 * val(s, 'height') });
piece({
  id: 'bonsai', name: 'Bonsai pine', category: 'plants', mount: 'surface', price: 32,
  parts: ['Needles', 'Trunk', 'Tray'], look: look('#4c8a50', '#8a5f3f', 'harbour'), ...sized(mini),
  sliders: [{ id: 'height', name: 'Height', def: 0.5 }, { id: 'spread', name: 'Spread', def: 0.4, low: 'Compact', high: 'Reaching' }, { id: 'lean', name: 'Trunk', def: 0.55, low: 'Upright', high: 'Windswept' }],
  uses: [{ id: 'trim', label: 'Trim one leaf', anim: 'work-hands', spot: { x: 0, z: 0.55 }, face: Math.PI, gives: { purpose: 10, rest: 4 }, minutes: 25 }], tags: ['plant'],
}, (k) => {
  const { w, h } = mini(k.look.shape), L = k.s('lean'), glaze = { surface: 'ceramic', colour: 2 } as const, y0 = 0.052, tw = 0.29;
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.box([0.045, 0.014, 0.03], [x * 0.1, 0.007, z * 0.062], { ...glaze, round: 0 });
  k.box([tw - 0.03, 0.04, 0.165], [0, 0.032, 0], { ...glaze, round: 0.012 }).box([tw, 0.014, 0.19], [0, 0.05, 0], { ...glaze, round: 0.006, shade: 0.06 });
  k.box([tw - 0.026, 0.006, 0.164], [0, 0.056, 0], { surface: 'rubber', colour: '#4a3626', round: 0 });
  k.geometry(new SphereGeometry(1, 12, 5), { surface: 'leaf', colour: '#7fa04a', matrix: place([-0.02 - 0.03 * L, y0, 0], [0, 0, 0], 'YXZ', [0.09, 0.024, 0.066]) });
  k.sphere(0.022, [0.095, y0 + 0.012, 0.03], { surface: 'ceramic', colour: 'slate', squash: [1.2, 0.8, 0.9] }).sphere(0.014, [0.115, y0 + 0.009, 0.0], { surface: 'ceramic', colour: 'pebble', squash: [1.1, 0.8, 1] });
  const H = h - y0 - 0.045, X = w / 2 - 0.085, bx = -0.03 - 0.05 * L, at = (t: number): V => [bx + (0.03 * Math.sin(t * 6.5)) * (1 - t * 0.4) + L * X * 1.05 * t ** 1.4, y0 + 0.012 + H * t * (1 - 0.12 * L), 0.014 * Math.sin(t * 5 + 1)];
  pipe(k, Array.from({ length: 10 }, (_, i) => at(i / 9)), (t) => 0.021 * (1 - t) ** 0.8 + 0.006 + (t < 0.05 ? 0.01 : 0), { surface: 'wood', colour: 1 }, 8);
  for (let i = 0; i < 4; i++) { const a = i * 1.7; pipe(k, [[bx, y0 + 0.035, 0], [bx + Math.sin(a) * 0.026, y0 + 0.02, Math.cos(a) * 0.024], [bx + Math.sin(a) * 0.048, y0 + 0.01, Math.cos(a) * 0.044]], (t) => 0.009 - 0.006 * t, { surface: 'wood', colour: 1 }, 4); }
  // Flat cloud-shaped pads, the lowest reaching furthest out.
  const pads: [number, number, number, number][] = [[0.42, -1, 0.02, 0.98], [0.6, 1, -0.03, 0.92], [0.76, -0.62, 0.035, 0.72], [1, 0, 0, 0.92]];
  pads.forEach(([t, dx, dz, s], i) => {
    const q = at(t), c: V = i === 3 ? [q[0], h - 0.034, q[2]] : [Math.max(-X, Math.min(X, dx * X * (1 - 0.35 * (t - 0.4)) + q[0] * 0.15)), q[1] + 0.022, q[2] + dz], z: V = [0.082 * s, 0.034 * s, 0.07 * s];
    if (i < 3) pipe(k, [at(t - 0.06), lerp3(at(t - 0.06), c, 0.55), [c[0], c[1] - 0.012, c[2]]], (u) => 0.0085 - 0.005 * u, { surface: 'wood', colour: 1 }, 5);
    core(k, c, z, 0, -0.4, 0.86); leaves(k, dome(c, z, 88, -0.35, i + 1), 0.026, 0.0068, { seed: i + 1, colour: 0, shade: 0.12, droop: -0.6, plain: true, deep: 0.36 });
  });
});

const tub = (s: Record<string, number>) => { const w = 0.62 + 0.2 * val(s, 'heads'); return { w, d: w, h: 1.25 + 0.6 * val(s, 'height') }; };
piece({
  id: 'sunflower-tub', name: 'Tub of sunflowers', category: 'plants', mount: 'floor', price: 40,
  parts: ['Petals', 'Leaves', 'Tub'], look: look('sun', '#5b9a3f', 'oak'), ...sized(tub),
  sliders: [{ id: 'height', name: 'Height', def: 0.45, low: 'Waist high', high: 'Showing off' }, { id: 'heads', name: 'Flowers', def: 0.5, low: 'Three', high: 'A crowd' }, { id: 'size', name: 'Heads', def: 0.5, low: 'Small', high: 'Dinner plate' }],
  uses: [water(0.58)], tags: ['plant', 'outdoor'],
}, (k) => {
  const { w, h } = tub(k.look.shape), n = 3 + Math.round(k.s('heads') * 3), hr = 0.105 + 0.05 * k.s('size'), rand = rng(19), ri = barrel(k, [0, 0, 0], 0.25, 0.32, 0.1, 2, 'slate', [0.2, 0.82], 14, 3); soilOf(k, ri, 0.285);
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996 + 0.35, q = (w / 2 - hr * 0.8) * (i ? 0.72 + 0.28 * ((i * 0.618) % 1) : 0.2), H = (h - hr * 1.02) * (i ? 1 - 0.36 * (((i * 0.382) % 1) * 0.8 + (i / n) * 0.35) : 1), e: V = [Math.sin(a) * q, H, Math.cos(a) * q * 0.86 - 0.02], b: V = [Math.sin(a) * 0.09, 0.27, Math.cos(a) * 0.09];
    // They all look the same way, more or less, which is the point of a sunflower.
    const dir: V = [0.15 + Math.sin(a) * 0.25, 0.3 + rand() * 0.15, 1], m = aim(e, dir), pts: V[] = [b, lerp3(b, [e[0], e[1], e[2]], 0.4), [e[0], H * 0.86, e[2] - 0.03], [e[0], H - 0.005, e[2] - 0.018]]; pts[1][0] += (rand() - 0.5) * 0.03;
    pipe(k, pts, (t) => 0.0125 - t * 0.003, { surface: 'leaf', colour: 1, shade: -0.08 }, 6);
    bloom(k, e, dir, hr, { colour: 0, petals: 15, cup: 0.12, fat: 1.05, eyeSize: 0, shade: -0.2 }); bloom(k, lerp3(e, [e[0] + dir[0], e[1] + dir[1], e[2] + dir[2]], 0.006), dir, hr * 0.93, { colour: 0, petals: 15, cup: 0.24, fat: 0.95, eyeSize: 0, shade: -0.06, turn: 0.21 });
    k.lathe([[0, -0.016], [hr * 0.4, -0.012], [hr * 0.47, 0.006], [hr * 0.44, 0.02], [hr * 0.24, 0.026]], [0, 0, 0], { surface: 'fabric', colour: '#5a3517', sides: 16, matrix: m }); k.lathe([[hr * 0.25, 0.0255], [0, 0.021]], [0, 0, 0], { surface: 'fabric', colour: '#8a6a2a', sides: 12, matrix: m });
    for (let j = 0; j < 5; j++) { const t = 0.16 + j * 0.155, y = 0.27 + (H - 0.27) * t, p = t < 0.4 ? lerp3(pts[0], pts[1], t / 0.4) : lerp3(pts[1], pts[2], (t - 0.4) / 0.5), l = (0.2 - j * 0.02) * (0.85 + rand() * 0.25), o = Math.min(l, Math.max(0.11, (w / 2 + 0.03 - Math.hypot(p[0], p[2])) * 1.25)); leafAt(k, [p[0], y, p[2]], o, [0.35, 0.95, 0.85, 0.45, 0.02], o * 0.4, a + j * 2.2, 0.85 + rand() * 0.35, 1, -0.16 + j * 0.035 + (rand() - 0.5) * 0.12, 0.9); }
  }
});
