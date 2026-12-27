/** Folding, bending and rolling paper: small geometry for lanterns. Everything comes back as loose triangles with flat or smooth normals. */
import { BufferAttribute, BufferGeometry, Matrix4, Quaternion, Vector3 } from 'three';
import { clamp } from '@/core/util';
import type { Look } from '@/core/types';
import { lanternShapes, type LanternDef, type Pen, type Role } from './contracts';

export type V3 = [number, number, number];
const TAU = Math.PI * 2;
/** Loose triangles. Without normals of its own each face is flat, like a crease in paper. */
export function tris(points: V3[], normals?: V3[]): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(points.flat()), 3));
  if (normals) g.setAttribute('normal', new BufferAttribute(new Float32Array(normals.flat()), 3)); else g.computeVertexNormals();
  return g;
}
export const quad = (a: V3, b: V3, c: V3, d: V3): V3[] => [a, b, c, a, c, d];
/** The same thing the other way round, for the far side of something symmetrical. */
export const flip = (p: V3[], axis: 0 | 1 | 2): V3[] => { const out: V3[] = []; for (let i = 0; i < p.length; i += 3) for (const k of [0, 2, 1]) { const q = [...p[i + k]] as V3; q[axis] *= -1; out.push(q); } return out; };

/** Rings of `sides` corners joined up the side: a box, a tube or a ball. `profile` is [radius, height] from the bottom. */
export function loft(profile: [number, number][], sides: number, o: { smooth?: boolean; start?: number; squash?: number; close?: boolean } = {}): BufferGeometry {
  const at = (k: number, i: number): V3 => { const [r, y] = profile[k], a = (o.start ?? Math.PI / sides) + (i / sides) * TAU; return [Math.sin(a) * r, y, Math.cos(a) * r * (o.squash ?? 1)]; };
  const P: V3[] = [], N: V3[] = [];
  const normal = (k: number, i: number): V3 => {
    const [r0, y0] = profile[Math.max(0, k - 1)], [r1, y1] = profile[Math.min(profile.length - 1, k + 1)], a = (o.start ?? Math.PI / sides) + (i / sides) * TAU, up = r0 - r1, out = y1 - y0, l = Math.hypot(up, out) || 1;
    return [Math.sin(a) * out / l, up / l, Math.cos(a) * out / l];
  };
  for (let k = 0; k < profile.length - 1; k++) for (let i = 0; i < sides; i++) {
    const c: [number, number][] = [[k, i], [k, i + 1], [k + 1, i + 1], [k, i], [k + 1, i + 1], [k + 1, i]];
    for (let t = 0; t < 6; t += 3) {
      const tri = c.slice(t, t + 3), p = tri.map(([a, b]) => at(a, b));
      if (p.some((q, n) => q.every((v, m) => Math.abs(v - p[(n + 1) % 3][m]) < 1e-6))) continue;
      P.push(...p); if (o.smooth) N.push(...tri.map(([a, b]) => normal(a, b)));
    }
  }
  if (o.close) for (const [k, up] of [[0, -1], [profile.length - 1, 1]] as const) for (let i = 0; i < sides; i++) {
    const m: V3 = [0, profile[k][1], 0], a = at(k, i), b = at(k, i + 1);
    P.push(...(up > 0 ? [m, a, b] : [m, b, a]) as V3[]); if (o.smooth) N.push([0, up, 0], [0, up, 0], [0, up, 0]);
  }
  return tris(P, o.smooth ? N : undefined);
}
/** A square stick from one point to another. */
export function stick(a: V3, b: V3, w: number, h = w): BufferGeometry {
  const g = block([w, 1, h]), p = new Vector3(...a), d = new Vector3(...b).sub(p), len = d.length();
  g.applyMatrix4(new Matrix4().compose(p.addScaledVector(d, 0.5), new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.normalize()), new Vector3(1, len + w * 0.6, 1)));
  return g;
}
export function block([w, h, d]: V3, at: V3 = [0, 0, 0]): BufferGeometry {
  const x = w / 2, y = h / 2, z = d / 2, front: V3[] = quad([-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]), right: V3[] = quad([x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z]), top: V3[] = quad([-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]);
  return tris([...front, ...flip(front, 2), ...right, ...flip(right, 0), ...top, ...flip(top, 1)].map((p) => [p[0] + at[0], p[1] + at[1], p[2] + at[2]] as V3));
}
/** A thin hoop lying flat. */
export const hoop = (r: number, y: number, thick: number, sides = 20): BufferGeometry => loft([[r - thick, y], [r, y - thick], [r + thick, y], [r, y + thick], [r - thick, y]], sides, { smooth: false });
export const place = (g: BufferGeometry, at: V3, turn: V3 = [0, 0, 0], scale: V3 = [1, 1, 1]): BufferGeometry => g.applyMatrix4(new Matrix4().makeRotationX(turn[0]).premultiply(new Matrix4().makeRotationY(turn[1])).premultiply(new Matrix4().makeRotationZ(turn[2])).multiply(new Matrix4().makeScale(...scale)).setPosition(...at));
/** The little raft under each one: crossed laths in a frame. */
export function raft(p: Pen, w: number, d = w): void {
  const h = 0.026, y = h / 2 - 0.006, t = 0.026;
  for (const s of [-1, 1]) { p.add('frame', block([w, h, t], [0, y, (s * (d - t)) / 2])); p.add('frame', block([t, h, d - t * 2], [(s * (w - t)) / 2, y, 0])); }
  p.add('frame', block([w - t, h * 0.6, t * 0.8], [0, y, 0]));
}
export const raftRound = (p: Pen, r: number): void => { p.add('frame', loft([[r * 0.97, -0.006], [r, 0.008], [r * 0.97, 0.022]], 18, { smooth: true, close: true })); };

/* ---------- Sliders ---------- */
export const slide = (l: Look, id: string): number => l.shape[id] ?? lanternShapes.all()[0]?.sliders?.find((s) => s.id === id)?.def ?? 0.5;
/** Width, height, turn in radians per metre, and how amber the light is. The shader does the same sums. */
export const measure = (l: Look): { w: number; h: number; twist: number; glow: number } => ({ w: 0.72 + 0.56 * slide(l, 'width'), h: 0.7 + 0.6 * slide(l, 'height'), twist: slide(l, 'twist') * 3.2, glow: slide(l, 'glow') });
export const SLIDERS = [
  { id: 'height', name: 'Height', def: 0.5, low: 'Low', high: 'Tall' }, { id: 'width', name: 'Width', def: 0.5, low: 'Slim', high: 'Round' },
  { id: 'twist', name: 'Twist', def: 0, low: 'Straight', high: 'Twirled' }, { id: 'glow', name: 'Glow', def: 0.5, low: 'Moonlit', high: 'Amber' },
];

/* ---------- Drawing one ---------- */
export interface Sheet { role: Role; geometry: BufferGeometry }
/** Runs a shape's drawing and works out where the print lies, in metres. */
export function fold(def: LanternDef): Sheet[] {
  const out: Sheet[] = [], pen: Pen = { add(role, g, wrap) { g.setAttribute('uv', new BufferAttribute(uvOf(g, !!wrap), 2)); out.push({ role, geometry: g }); return pen; } };
  def.draw(pen);
  return out;
}
function uvOf(g: BufferGeometry, wrap: boolean): Float32Array {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  g.computeBoundingSphere();
  let r = 0; for (let i = 0; i < p.count; i++) r = Math.max(r, Math.hypot(p.getX(i), p.getZ(i)));
  for (let i = 0; i < p.count; i += 3) {
    const nx = n.getX(i) + n.getX(i + 1) + n.getX(i + 2), ny = n.getY(i) + n.getY(i + 1) + n.getY(i + 2), nz = n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2), flat = Math.abs(ny) > Math.max(Math.abs(nx), Math.abs(nz)), side = Math.abs(nx) > Math.abs(nz);
    const mid = Math.atan2(p.getX(i) + p.getX(i + 1) + p.getX(i + 2), p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2));
    for (let k = i; k < i + 3; k++) {
      const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
      // Keep each triangle on one side of the seam at the back.
      if (wrap) { const a = Math.atan2(x, z); uv[k * 2] = (a - Math.round((a - mid) / TAU) * TAU) * r; uv[k * 2 + 1] = y; }
      else { uv[k * 2] = flat ? x : side ? (nx > 0 ? -z : z) : nz < 0 ? -x : x; uv[k * 2 + 1] = flat ? -z : y; }
    }
  }
  return uv;
}
/** Bends finished geometry to the sliders, for a lantern drawn with the ordinary kit. */
export function bend(g: BufferGeometry, l: Look): BufferGeometry {
  const { w, h, twist } = measure(l), p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * w, y = p.getY(i) * h, z = p.getZ(i) * w, a = twist * y, c = Math.cos(a), s = Math.sin(a), nx = n.getX(i) / w, nz = n.getZ(i) / w, ny = n.getY(i) / h, len = Math.hypot(nx, ny, nz) || 1;
    p.setXYZ(i, c * x + s * z, y, -s * x + c * z); n.setXYZ(i, (c * nx + s * nz) / len, ny / len, (-s * nx + c * nz) / len);
  }
  return g;
}
export const stretch = (v: number, lo: number, hi: number): number => lo + (hi - lo) * clamp(v);
