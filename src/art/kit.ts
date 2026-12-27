import { BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, Euler, ExtrudeGeometry, Matrix4, Path, Quaternion, Shape, SphereGeometry, TubeGeometry, Vector2, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Anchor, Drawn, Kit, PartOptions, Surface } from './contracts';
import type { Look } from '@/core/types';
import { hexOf } from '@/data/palette';
import { occlude, type Block, type Ground, type Shade } from './occlusion';
import { FIT } from './prints';
import { pillow, roundBox, spin } from './shapes';

type Vec = [number, number, number];
interface Piece { key: string; surface: Surface; print: string | null; geometry: BufferGeometry; block: Block }
/** Enough sides for a circle this big to look round from across a room. */
const sidesFor = (r: number) => (r < 0.012 ? 6 : r < 0.03 ? 8 : r < 0.07 ? 12 : r < 0.2 ? 18 : 24);

export class DrawKit implements Kit {
  private pieces: Piece[] = [];
  private anchors: Anchor[] = [];
  readonly look: Look;
  constructor(look: Look, private defaults: Record<string, number> = {}) { this.look = { ...look, shape: { ...defaults, ...look.shape } }; }

  s(id: string): number { return this.look.shape[id] ?? this.defaults[id] ?? 0.5; }

  box(size: Vec, at: Vec, o: PartOptions): Kit {
    const thin = Math.min(...size), r = Math.min(o.round ?? Math.min(0.012, thin * 0.3), thin / 2.01);
    return this.put(r > 0.002 ? roundBox(size, r, r > 0.03 ? 2 : 1) : new BoxGeometry(...size), at, o);
  }
  cushion(size: Vec, at: Vec, puff: number, o: PartOptions): Kit {
    const thin = Math.min(...size);
    return this.put(pillow(size, Math.min(o.round ?? thin * 0.4, thin / 2.01), puff), at, o);
  }
  cylinder(rt: number, rb: number, h: number, at: Vec, o: PartOptions & { sides?: number; open?: boolean }): Kit {
    const sides = o.sides ?? sidesFor(Math.max(rt, rb));
    if (o.open) return this.put(new CylinderGeometry(rt, rb, h, sides, 1, true), at, o);
    const b = Math.min(o.round ?? 0.006, h / 3, Math.min(rt, rb) / 2);
    // A bevel narrower than this never shows, so small pegs go without.
    if (Math.max(rt, rb) < 0.03 && o.round === undefined || b < 0.002) return this.put(spin([[0, -h / 2], [rb, -h / 2], [rt, h / 2], [0, h / 2]], sides), at, o);
    return this.put(spin([[0, -h / 2], [rb - b, -h / 2], [rb, -h / 2 + b], [rt, h / 2 - b], [rt - b, h / 2], [0, h / 2]], sides), at, o);
  }
  sphere(r: number, at: Vec, o: PartOptions & { squash?: Vec }): Kit {
    const n = r < 0.025 ? 6 : r < 0.06 ? 10 : r < 0.15 ? 14 : 20;
    const g = new SphereGeometry(r, n, Math.max(4, Math.round(n * 0.6))); if (o.squash) g.scale(...o.squash);
    return this.put(g, at, o);
  }
  lathe(profile: [number, number][], at: Vec, o: PartOptions & { sides?: number }): Kit { return this.put(spin(profile, o.sides ?? sidesFor(Math.max(...profile.map((p) => p[0])))), at, o); }
  tube(points: Vec[], r: number, o: PartOptions & { sides?: number }): Kit {
    const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, 'centripetal');
    return this.put(new TubeGeometry(curve, points.length === 2 ? 1 : (points.length - 1) * 4, r, o.sides ?? (r < 0.012 ? 5 : r < 0.03 ? 7 : 10)), [0, 0, 0], o);
  }
  extrude(outline: [number, number][], depth: number, at: Vec, o: PartOptions & { holes?: [number, number][][] }): Kit {
    const shape = new Shape(outline.map(([x, y]) => new Vector2(x, y)));
    for (const h of o.holes ?? []) shape.holes.push(new Path(h.map(([x, y]) => new Vector2(x, y))));
    const b = o.round ?? 0;
    const g = new ExtrudeGeometry(shape, { depth: depth - b * 2, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 1, curveSegments: 12 });
    g.translate(0, 0, -(depth - b * 2) / 2);
    return this.put(g, at, o);
  }
  geometry(g: BufferGeometry, o: PartOptions): Kit { return this.put(g, [0, 0, 0], o, true); }
  anchor(name: string, at: Vec, data: Record<string, number | string> = {}): Kit { this.anchors.push({ name, at, data }); return this; }

  private put(raw: BufferGeometry, at: Vec, o: PartOptions, keepUv = false): Kit {
    const g = raw.index ? raw.toNonIndexed() : raw.clone();
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!keepUv || !g.attributes.uv) metreUv(g, !!o.print);
    const m = new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...(o.rot ?? [0, 0, 0]))), new Vector3(1, 1, 1));
    if (o.matrix) m.premultiply(o.matrix);
    if (o.surface === 'wood') {
      // Shift the grain so two boards of the same size do not match.
      const uv = g.attributes.uv, k = this.pieces.length;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + ((k * 0.377) % 1) * 1.4, uv.getY(i) + ((k * 0.619) % 1) * 0.5);
    }
    g.computeBoundingBox();
    const box = g.boundingBox!.clone();
    g.applyMatrix4(m);
    if (m.determinant() < 0) flip(g);
    const slot = o.colour;
    paint(g, 'color', typeof slot === 'number' ? this.look.c[slot] : slot, o.shade ?? 0);
    // UVs marked `fit` already say where one whole drawing goes, however large the print usually is.
    const print = o.print && this.look.print ? this.look.print + (raw.userData.fit ? FIT : '') : null;
    if (print) paint(g, 'ink', this.look.c[(this.defaults.printSlot ?? 1) as 0 | 1 | 2], 0);
    this.pieces.push({ key: `${o.surface}|${print ?? ''}`, surface: o.surface, print, geometry: g, block: { box, inverse: m.clone().invert() } });
    return this;
  }

  /**
   * Darken corners and undersides before merging. The house passes nothing, since its own
   * surfaces are large and flat; furniture passes what it stands on. Give it an earlier result for the same shape to skip the sums.
   */
  occlude(ground: Ground, known?: Shade): Shade { return occlude(this.pieces, ground, known); }

  finish(): { parts: Drawn[]; anchors: Anchor[] } {
    const groups = new Map<string, Piece[]>();
    for (const p of this.pieces) { const list = groups.get(p.key); if (list) list.push(p); else groups.set(p.key, [p]); }
    const parts = [...groups.values()].map((list) => ({ surface: list[0].surface, print: list[0].print, geometry: list.length === 1 ? list[0].geometry : mergeGeometries(list.map((p) => p.geometry)) }));
    return { parts, anchors: this.anchors };
  }
}

const colour = new Color(), WHITE = new Color(1, 1, 1);
export function shaded(id: string, shade: number): Color {
  colour.set(hexOf(id));
  if (shade > 0) { const lum = 0.2126 * colour.r + 0.7152 * colour.g + 0.0722 * colour.b; colour.multiplyScalar(1 + shade * 1.5).lerp(WHITE, shade * Math.sqrt(lum)); } // Dark cloth gets brighter, not chalky.
  else if (shade < 0) colour.multiplyScalar(1 + shade);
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

/**
 * Project UVs in metres from the face's main direction, with u along the longest side so wood grain runs the right way.
 * Prints are `upright` instead: pictures stand up on walls and read from the front on seats. */
function metreUv(g: BufferGeometry, upright: boolean): void {
  g.computeBoundingBox();
  const size = g.boundingBox!.getSize(new Vector3()), p = g.attributes.position, uv = new Float32Array(p.count * 2);
  const len = [size.x, size.y, size.z], a = new Vector3(), b = new Vector3(), c = new Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a);
    b.cross(c);
    const n = [Math.abs(b.x), Math.abs(b.y), Math.abs(b.z)], axis = n[1] >= n[0] && n[1] >= n[2] ? 1 : n[0] >= n[2] ? 0 : 2;
    let [u, v] = axis === 0 ? [2, 1] : axis === 1 ? [0, 2] : [0, 1];
    if (!upright && len[v] > len[u] * 1.2) [u, v] = [v, u];
    const su = upright && (axis === 0 ? b.x > 0 : axis === 2 && b.z < 0) ? -1 : 1, sv = upright && axis === 1 ? -1 : 1;
    for (let k = 0; k < 3; k++) { uv[(i + k) * 2] = su * p.getComponent(i + k, u); uv[(i + k) * 2 + 1] = sv * p.getComponent(i + k, v); }
  }
  g.setAttribute('uv', new BufferAttribute(uv, 2));
}
