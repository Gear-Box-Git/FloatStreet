import { BufferAttribute, BufferGeometry, Color, CylinderGeometry, Euler, ExtrudeGeometry, LatheGeometry, Matrix4, Path, Quaternion, Shape, SphereGeometry, CatmullRomCurve3, TubeGeometry, Vector2, Vector3, BoxGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Anchor, Drawn, Kit, PartOptions, Surface } from './contracts';
import type { Look } from '@/core/types';
import { hexOf } from '@/data/palette';

type Vec = [number, number, number];
interface Piece { key: string; surface: Surface; print: string | null; geometry: BufferGeometry }

export class DrawKit implements Kit {
  private pieces: Piece[] = [];
  private anchors: Anchor[] = [];
  constructor(readonly look: Look, private defaults: Record<string, number> = {}) {}

  s(id: string): number { return this.look.shape[id] ?? this.defaults[id] ?? 0.5; }

  box(size: Vec, at: Vec, o: PartOptions): Kit {
    const r = Math.min(o.round ?? 0.012, Math.min(...size) / 2.01);
    return this.put(r > 0.002 ? roundedBox(size, r, r > 0.03 ? 4 : 2) : new BoxGeometry(...size), at, o);
  }
  cushion(size: Vec, at: Vec, puff: number, o: PartOptions): Kit {
    return this.put(roundedBox(size, Math.min(o.round ?? Math.min(...size) * 0.4, Math.min(...size) / 2.01), 5, puff), at, o);
  }
  cylinder(rt: number, rb: number, h: number, at: Vec, o: PartOptions & { sides?: number; open?: boolean }): Kit {
    const sides = o.sides ?? 24;
    if (o.open || Math.min(rt, rb) < 0.012) return this.put(new CylinderGeometry(rt, rb, h, sides, 1, o.open), at, o);
    const b = Math.min(o.round ?? 0.006, h / 3, Math.min(rt, rb) / 2);
    return this.put(spin([[0, -h / 2], [rb - b, -h / 2], [rb, -h / 2 + b], [rt, h / 2 - b], [rt - b, h / 2], [0, h / 2]], sides), at, o);
  }
  sphere(r: number, at: Vec, o: PartOptions & { squash?: Vec }): Kit {
    const g = new SphereGeometry(r, 20, 14); if (o.squash) g.scale(...o.squash);
    return this.put(g, at, o);
  }
  lathe(profile: [number, number][], at: Vec, o: PartOptions & { sides?: number }): Kit { return this.put(spin(profile, o.sides ?? 28), at, o); }
  tube(points: Vec[], r: number, o: PartOptions & { sides?: number }): Kit {
    const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, 'centripetal');
    return this.put(new TubeGeometry(curve, points.length === 2 ? 1 : points.length * 5, r, o.sides ?? 10), [0, 0, 0], o);
  }
  extrude(outline: [number, number][], depth: number, at: Vec, o: PartOptions & { holes?: [number, number][][] }): Kit {
    const shape = new Shape(outline.map(([x, y]) => new Vector2(x, y)));
    for (const h of o.holes ?? []) shape.holes.push(new Path(h.map(([x, y]) => new Vector2(x, y))));
    const b = o.round ?? 0;
    const g = new ExtrudeGeometry(shape, { depth: depth - b * 2, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 12 });
    g.translate(0, 0, -(depth - b * 2) / 2);
    return this.put(g, at, o);
  }
  geometry(g: BufferGeometry, o: PartOptions): Kit { return this.put(g, [0, 0, 0], o, true); }
  anchor(name: string, at: Vec, data: Record<string, number | string> = {}): Kit { this.anchors.push({ name, at, data }); return this; }

  private put(raw: BufferGeometry, at: Vec, o: PartOptions, keepUv = false): Kit {
    const g = raw.index ? raw.toNonIndexed() : raw.clone();
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!keepUv || !g.attributes.uv) metreUv(g);
    const m = new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...(o.rot ?? [0, 0, 0]))), new Vector3(1, 1, 1));
    if (o.matrix) m.premultiply(o.matrix);
    g.applyMatrix4(m);
    if (m.determinant() < 0) flip(g);
    const slot = o.colour;
    paint(g, 'color', typeof slot === 'number' ? this.look.c[slot] : slot, o.shade ?? 0);
    const print = o.print ? this.look.print : null;
    if (print) paint(g, 'ink', this.look.c[(this.defaults.printSlot ?? 1) as 0 | 1 | 2], 0);
    this.pieces.push({ key: `${o.surface}|${print ?? ''}`, surface: o.surface, print, geometry: g });
    return this;
  }

  finish(): { parts: Drawn[]; anchors: Anchor[] } {
    const groups = new Map<string, Piece[]>();
    for (const p of this.pieces) groups.set(p.key, [...(groups.get(p.key) ?? []), p]);
    const parts = [...groups.values()].map((list) => ({ surface: list[0].surface, print: list[0].print, geometry: list.length === 1 ? list[0].geometry : mergeGeometries(list.map((p) => p.geometry)) }));
    return { parts, anchors: this.anchors };
  }
}

const colour = new Color();
export function shaded(id: string, shade: number): Color {
  colour.set(hexOf(id));
  if (shade > 0) colour.lerp(new Color(1, 1, 1), shade); else if (shade < 0) colour.multiplyScalar(1 + shade);
  return colour;
}
function paint(g: BufferGeometry, name: string, id: string, shade: number): void {
  const c = shaded(id, shade), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute(name, new BufferAttribute(a, 3));
}
function flip(g: BufferGeometry): void {
  for (const at of Object.values(g.attributes) as BufferAttribute[]) {
    const s = at.itemSize, a = at.array;
    for (let i = 0; i < at.count; i += 3) for (let k = 0; k < s; k++) { const t = a[(i + 1) * s + k]; a[(i + 1) * s + k] = a[(i + 2) * s + k]; a[(i + 2) * s + k] = t; }
  }
}

/** Project UVs in metres from the face's main direction, with u along the longest side so wood grain runs the right way. */
function metreUv(g: BufferGeometry): void {
  g.computeBoundingBox();
  const size = g.boundingBox!.getSize(new Vector3()), p = g.attributes.position, uv = new Float32Array(p.count * 2);
  const len = [size.x, size.y, size.z], a = new Vector3(), b = new Vector3(), c = new Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a);
    b.cross(c);
    const n = [Math.abs(b.x), Math.abs(b.y), Math.abs(b.z)], axis = n[1] >= n[0] && n[1] >= n[2] ? 1 : n[0] >= n[2] ? 0 : 2;
    let [u, v] = axis === 0 ? [2, 1] : axis === 1 ? [0, 2] : [0, 1];
    if (len[v] > len[u] * 1.2) [u, v] = [v, u];
    for (let k = 0; k < 3; k++) { uv[(i + k) * 2] = p.getComponent(i + k, u); uv[(i + k) * 2 + 1] = p.getComponent(i + k, v); }
  }
  g.setAttribute('uv', new BufferAttribute(uv, 2));
}

function spin(profile: [number, number][], sides: number): BufferGeometry {
  // Duplicate sharp corners so rims stay crisp while curves stay smooth.
  const pts: Vector2[] = [];
  profile.forEach(([r, y], i) => {
    pts.push(new Vector2(Math.max(0, r), y));
    const a = profile[i - 1], b = profile[i + 1];
    if (a && b) {
      const u = new Vector2(r - a[0], y - a[1]).normalize(), w = new Vector2(b[0] - r, b[1] - y).normalize();
      if (u.dot(w) < 0.5) pts.push(new Vector2(Math.max(0, r) + w.x * 1e-4, y + w.y * 1e-4));
    }
  });
  return new LatheGeometry(pts, sides);
}

/** Box with rounded edges and an optional pillow swell. */
function roundedBox(size: Vec, r: number, seg: number, puff = 0): BufferGeometry {
  const n = puff > 0 ? 8 : seg * 2 + 1;
  const g = new BoxGeometry(1, 1, 1, n, n, n), p = g.attributes.position, nr = g.attributes.normal;
  const half = size.map((s) => s / 2), inner = half.map((h) => h - r);
  // Push the grid lines into the corners so flat faces stay cheap and flat.
  const place = (t: number, i: number) => {
    const k = Math.round((t + 0.5) * n);
    if (puff > 0) { const e = Math.min(3, k, n - k); const s = Math.sign(t) || 1; if (k <= 3 || k >= n - 3) return s * (half[i] - r + r * (1 - e / 3)); return (t / (0.5 - 3 / n)) * inner[i]; }
    return k <= seg ? -half[i] + (r * k) / seg : half[i] - (r * (n - k)) / seg;
  };
  const v = new Vector3(), q = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.set(place(p.getX(i), 0), place(p.getY(i), 1), place(p.getZ(i), 2));
    q.set(Math.max(-inner[0], Math.min(inner[0], v.x)), Math.max(-inner[1], Math.min(inner[1], v.y)), Math.max(-inner[2], Math.min(inner[2], v.z)));
    const d = v.clone().sub(q);
    if (d.lengthSq() > 1e-12) { d.normalize(); nr.setXYZ(i, d.x, d.y, d.z); v.copy(q).addScaledVector(d, r); }
    if (puff > 0) {
      const f = (a: number, h: number) => Math.max(0, 1 - (a / h) ** 2);
      const m = Math.min(...size) * 0.22 * puff;
      v.x += Math.sign(v.x) * (Math.abs(v.x) / half[0]) ** 3 * m * f(v.y, half[1]) * f(v.z, half[2]);
      v.y += Math.sign(v.y) * (Math.abs(v.y) / half[1]) ** 3 * m * f(v.x, half[0]) * f(v.z, half[2]);
      v.z += Math.sign(v.z) * (Math.abs(v.z) / half[2]) ** 3 * m * f(v.x, half[0]) * f(v.y, half[1]);
    }
    p.setXYZ(i, v.x, v.y, v.z);
  }
  if (puff > 0) smoothNormals(g);
  return g;
}
function smoothNormals(g: BufferGeometry): void {
  g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, sums = new Map<string, Vector3>();
  const key = (i: number) => `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i), s = sums.get(k) ?? new Vector3(); s.add(new Vector3().fromBufferAttribute(n, i)); sums.set(k, s); }
  for (let i = 0; i < p.count; i++) { const s = sums.get(key(i))!.clone().normalize(); n.setXYZ(i, s.x, s.y, s.z); }
}
