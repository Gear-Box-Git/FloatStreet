import { Box3, BufferAttribute, BufferGeometry, Color, Frustum, Group, Matrix4, Mesh, Sphere, Vector3, type Ray } from 'three';
import type { ArtService, Drawn, Surface } from '@/art/contracts';
import { hexOf } from '@/data/palette';
import { PANE, PLAIN } from './finishes';
import { cutY, HALO, IndoorMaterials, outdoorMaterial, SHADE, STAND_IN } from './materials';
import { layerFor, mergedMaterial } from './merged';
import { EYE_ONLY, MIRROR_ONLY, SHADOW_ONLY } from '../layers';

export type V3 = [number, number, number];
export type V2 = [number, number];
export type RGB = [number, number, number];
/** What a finger finds on a house. */
export interface Pick { kind: 'item' | 'floor' | 'wall' | 'opening' | 'deck' | 'exterior' | 'access' | 'flag'; id: string; room?: string }

/** Feel of plain trim, packed as (metal, roughness, unused). */
export const FEEL = { paint: [0, 0.6, 0], wood: [0, 0.58, 0], steel: [0.6, 0.4, 0], brass: [1, 0.24, 0], rubber: [0, 0.8, 0], gloss: [0, 0.3, 0] } satisfies Record<string, RGB>;
const FEEL_OF: Partial<Record<Surface, RGB>> = { wood: FEEL.wood, metal: [0.75, 0.36, 0], chrome: [1, 0.16, 0], plastic: [0, 0.38, 0], ceramic: [0, 0.18, 0], rubber: FEEL.rubber };

/**
 * Art surfaces with no texture of their own (or one too faint to see), as (metal, roughness). They all
 * draw with the plain trim, which saves half the draws of a furnished room. Same numbers as art/materials.
 */
const FLAT: Partial<Record<Surface, RGB>> = { paint: [0, 0.68, 0], metal: [0.35, 0.36, 0], chrome: [0.95, 0.16, 0], ceramic: [0, 0.14, 0], plastic: [0, 0.36, 0], rubber: [0, 0.85, 0], screen: [0, 0.12, 0], paper: [0, 0.9, 0] };
/** Only when a whole house is one mesh: leaves lose their faint mottling and glass its see-through. */
const FLAT_FAR: Partial<Record<Surface, RGB>> = { ...FLAT, leaf: [0, 0.42, 0], glass: [0, 0.06, 0], water: [0, 0.05, 0], skin: [0, 0.58, 0], hair: [0, 0.55, 0] };

const tones = new Map<string, RGB>();
/** Palette id to linear colour, lightened or darkened by `shade` (-1..1). */
export function tone(id: string, shade = 0): RGB {
  const key = `${id}|${shade}`;
  let t = tones.get(key);
  if (!t) {
    const c = new Color(hexOf(id));
    if (shade > 0) c.lerp(new Color(1, 1, 1), shade); else c.multiplyScalar(1 + shade);
    tones.set(key, (t = [c.r, c.g, c.b]));
    if (tones.size > 2000) tones.clear();
  }
  return t;
}

/** Numbers that grow without copying one at a time. */
class Grow {
  data = new Float32Array(1024); n = 0;
  room(k: number): number {
    const at = this.n; this.n += k;
    if (this.n > this.data.length) { const next = new Float32Array(Math.max(this.n, this.data.length * 2)); next.set(this.data); this.data = next; }
    return at;
  }
  push(...v: number[]): void { const at = this.room(v.length); this.data.set(v, at); }
}
/** The key of the one mesh that a merged piece is drawn as. */
export const MERGED = 'merged';
interface Range { pick: Pick; from: number; to: number; min: V3; max: V3; small: boolean; saved?: Uint32Array }
class Buf {
  pos = new Grow(); nor = new Grow(); uv = new Grow(); col = new Grow(); ink = new Grow(); cut = new Grow(); box = new Grow(); soft = new Grow(); layer = new Grow();
  index: number[] = []; ranges: Range[] = [];
  /** Only when merged: a rank per triangle, and the corners it has when drawn from afar. */
  rank: number[] = []; coarse: number[] = []; bulk: number[] = [];
  get count(): number { return this.pos.n / 3; }
}

/** Corner lists shared between the triangles of a drawn part, worked out once per part. Cuts memory to about a third. */
interface Lean { pos: Float32Array; nor: Float32Array; uv: Float32Array; col: Float32Array; ink: Float32Array | null; index: Uint32Array; /** For the loose piece each corner belongs to: its bottom, and how far it reaches from the middle. */ foot: Float32Array; wide: Float32Array; /** For merged things: what to draw from how far off. */ ranks: Ranks | null }
const leans = new WeakMap<BufferGeometry, Lean>();
function lean(g: BufferGeometry): Lean {
  let hit = leans.get(g);
  if (hit) return hit;
  const src = [g.attributes.position, g.attributes.normal, g.attributes.uv, g.attributes.color, g.attributes.ink].filter(Boolean) as BufferAttribute[];
  const total = src[0].count, index = new Uint32Array(total), first: number[] = [];
  let bits = 1; while (bits < total * 2) bits <<= 1;
  const table = new Int32Array(bits).fill(-1);
  const q = (v: number) => Math.round(v * 2048) | 0;
  const same = (a: number, b: number) => src.every((s) => { const k = s.itemSize, d = s.array; for (let i = 0; i < k; i++) if (Math.abs(d[a * k + i] - d[b * k + i]) > 2e-4) return false; return true; });
  for (let i = 0; i < total; i++) {
    let h = 2166136261;
    for (const s of src) { const k = s.itemSize, d = s.array; for (let j = 0; j < k; j++) h = Math.imul(h ^ q(d[i * k + j]), 16777619); }
    let slot = (h ^ (h >>> 13)) & (bits - 1);
    while (table[slot] >= 0 && !same(first[table[slot]], i)) slot = (slot + 1) & (bits - 1);
    if (table[slot] < 0) { table[slot] = first.length; first.push(i); }
    index[i] = table[slot];
  }
  const take = (a?: BufferAttribute) => { if (!a) return null; const k = a.itemSize, out = new Float32Array(first.length * k); first.forEach((f, i) => { for (let j = 0; j < k; j++) out[i * k + j] = a.array[f * k + j]; }); return out; };
  const pos = take(src[0])!;
  hit = { pos, nor: take(g.attributes.normal as BufferAttribute)!, uv: take(g.attributes.uv as BufferAttribute)!, col: take(g.attributes.color as BufferAttribute)!, ink: take(g.attributes.ink as BufferAttribute | undefined), index, ...feet(pos, index), ranks: null };
  leans.set(g, hit);
  return hit;
}

/**
 * For every corner, the bottom of the loose piece it belongs to. When a wall sinks below that, the
 * piece should go rather than lie squashed across a doorway.
 */
function feet(pos: Float32Array, index: Uint32Array): { foot: Float32Array; wide: Float32Array } {
  const n = pos.length / 3, up = new Int32Array(n).map((_, i) => i), seen = new Map<string, number>();
  const root = (i: number): number => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; };
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(pos[i * 3] * 1000)},${Math.round(pos[i * 3 + 1] * 1000)},${Math.round(pos[i * 3 + 2] * 1000)}`, j = seen.get(k);
    if (j === undefined) seen.set(k, i); else up[root(i)] = root(j);
  }
  for (let i = 0; i < index.length; i += 3) { up[root(index[i])] = root(index[i + 1]); up[root(index[i + 1])] = root(index[i + 2]); }
  const low = new Float32Array(n).fill(Infinity), wide = new Float32Array(n);
  for (let i = 0; i < n; i++) { const r = root(i); low[r] = Math.min(low[r], pos[i * 3 + 1]); wide[r] = Math.max(wide[r], Math.abs(pos[i * 3])); }
  return { foot: low.map((_, i) => low[root(i)]), wide: wide.map((_, i) => wide[root(i)]) };
}

export interface PartOpts {
  /** Turn art surfaces into plain trim and glass into window panes. Used for doors and windows. */
  trim?: boolean;
  /** Vanish height for the whole part; otherwise each loose piece has its own. */
  foot?: number;
  /** Half width of a door leaf. Pieces inside it go early, since a door cut off at the knee looks broken. */
  leaf?: number;
  /** Brightness of this window after dark, 0..1. */
  glow?: number;
}

/**
 * Collects triangles for one piece of a house and turns them into one mesh per surface. It also
 * remembers which triangles belong to what, for picking and for hiding a thing while it is dragged.
 */
export class Mesher {
  private bufs = new Map<string, Buf>();
  private meshes = new Map<string, Mesh>();
  private open: { pick: Pick; small: boolean; from: Map<string, number> } | null = null;
  readonly group = new Group();
  /** (group, floor height, vanish height, rides) for what is drawn next. See materials.ts. */
  cut: [number, number, number, number] = [0, 0, -1, 0];
  private layer = 0;
  /** `merged` draws everything as one mesh, for things seen from outside. */
  constructor(private art: ArtService, private indoor: IndoorMaterials | null, private cuttable = false, private merged = false, /** Long merged things are cut into lengths of this many metres, so those out of sight cost nothing. */ private cell = 0) {}

  private buf(key: string): Buf {
    // Prints have a texture each, so they stay apart.
    if (this.merged && key !== SHADE && (key.startsWith('h:') || key.endsWith('|'))) { this.layer = layerFor(key, this.art); key = MERGED; }
    let b = this.bufs.get(key); if (!b) this.bufs.set(key, (b = new Buf())); return b;
  }

  /** Everything drawn until the next call belongs to `p`. `small` things can be hit by a near miss. */
  pick(p: Pick | null, small = false): this {
    if (this.open) {
      const { pick, small: s, from } = this.open;
      for (const [key, b] of this.bufs) {
        const a = from.get(key) ?? 0;
        if (b.index.length === a) continue;
        const min: V3 = [Infinity, Infinity, Infinity], max: V3 = [-Infinity, -Infinity, -Infinity];
        for (let i = a; i < b.index.length; i++) for (let k = 0; k < 3; k++) { const v = b.pos.data[b.index[i] * 3 + k]; if (v < min[k]) min[k] = v; if (v > max[k]) max[k] = v; }
        b.ranges.push({ pick, from: a, to: b.index.length, min, max, small: s });
      }
    }
    this.open = p ? { pick: p, small, from: new Map([...this.bufs].map(([k, b]) => [k, b.index.length])) } : null;
    return this;
  }

  /** Gives ranks to the triangles laid by hand since the last drawn part. */
  private plain(b: Buf): void { for (let i = b.rank.length * 3; i < b.index.length; i += 3) b.bulk.push(1), b.rank.push(isThin(b.pos.data, b.index[i] * 3, b.index[i + 1] * 3, b.index[i + 2] * 3) ? 2 : 0), b.coarse.push(b.index[i], b.index[i + 1], b.index[i + 2]); }

  private corner(b: Buf, p: V3, n: V3, uv: V2, col: RGB, ink: RGB): number {
    const i = b.count;
    b.pos.push(...p); b.nor.push(...n); b.uv.push(...uv); b.col.push(...col); b.ink.push(...ink);
    if (this.cuttable) b.cut.push(...this.cut);
    if (this.merged) b.layer.push(this.layer);
    return i;
  }
  /** Flat polygon fan, anticlockwise seen from its front. */
  poly(key: string, pts: V3[], uvs: V2[], col: RGB, ink: RGB = FEEL.paint, normals?: V3[]): this {
    const n = normalOf(pts);
    if (!n) return this;
    const b = this.buf(key), ids = pts.map((p, i) => this.corner(b, p, normals?.[i] ?? n, uvs[i], col, ink));
    for (let i = 2; i < ids.length; i++) b.index.push(ids[0], ids[i - 1], ids[i]);
    return this;
  }
  /** Four corners with UVs in metres worked out from which way the face looks. */
  quad(key: string, a: V3, b: V3, c: V3, d: V3, col: RGB, ink?: RGB): this {
    const pts = [a, b, c, d], n = normalOf(pts);
    if (!n) return this;
    const [ax, ay, az] = n.map(Math.abs);
    return this.poly(key, pts, pts.map((p): V2 => (ay > ax && ay > az ? [p[0], p[2]] : ax > az ? [p[2], p[1]] : [p[0], p[1]])), col, ink);
  }
  /** Box between two corners. `skip` leaves out faces nobody sees, for example 'd' for the bottom (l r d u b f). */
  box(key: string, p: V3, q: V3, col: RGB, ink?: RGB, skip = ''): this {
    const [x0, y0, z0] = p, [x1, y1, z1] = q;
    if (!skip.includes('f')) this.quad(key, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col, ink);
    if (!skip.includes('b')) this.quad(key, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col, ink);
    if (!skip.includes('r')) this.quad(key, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col, ink);
    if (!skip.includes('l')) this.quad(key, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col, ink);
    if (!skip.includes('u')) this.quad(key, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], col, ink);
    if (!skip.includes('d')) this.quad(key, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col, ink);
    return this;
  }
  /** Timber from a to b, `w` wide and `h` deep. UVs run along it. */
  beam(key: string, a: V3, b: V3, w: number, h: number, col: RGB, ink: RGB = FEEL.wood): this {
    const from = new Vector3(...a), dir = new Vector3(...b).sub(from), len = dir.length();
    if (len < 1e-4) return this;
    dir.divideScalar(len);
    const side = Math.abs(dir.y) > 0.99 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0).cross(dir).normalize(), up = dir.clone().cross(side);
    const at = (s: number, t: number, l: number): V3 => from.clone().addScaledVector(side, (s * w) / 2).addScaledVector(up, (t * h) / 2).addScaledVector(dir, l).toArray() as V3;
    const face = (s0: number, t0: number, s1: number, t1: number, width: number, v: number) =>
      this.poly(key, [at(s0, t0, 0), at(s1, t1, 0), at(s1, t1, len), at(s0, t0, len)], [[0, v], [0, v + width], [len, v + width], [len, v]], col, ink);
    face(-1, 1, -1, -1, h, 0); face(1, -1, 1, 1, h, 0.3); face(1, 1, -1, 1, w, 0.6); face(-1, -1, 1, -1, w, 0.9);
    this.poly(key, [at(-1, -1, len), at(1, -1, len), at(1, 1, len), at(-1, 1, len)], [[0, 0], [w, 0], [w, h], [0, h]], col, ink);
    this.poly(key, [at(1, -1, 0), at(-1, -1, 0), at(-1, 1, 0), at(1, 1, 0)], [[0, 0], [w, 0], [w, h], [0, h]], col, ink);
    return this;
  }
  /** Round bar from a to b. */
  bar(a: V3, b: V3, r0: number, r1: number, sides: number, col: RGB, ink: RGB = FEEL.steel, caps = true): this {
    const from = new Vector3(...a), dir = new Vector3(...b).sub(from), len = dir.length(); dir.divideScalar(len || 1);
    const s = (Math.abs(dir.y) > 0.99 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0).cross(dir)).normalize(), t = dir.clone().cross(s);
    const buf = this.buf(`h:${PLAIN}`), base = buf.count;
    const out = (i: number) => { const k = (i / sides) * Math.PI * 2; return s.clone().multiplyScalar(Math.cos(k)).addScaledVector(t, Math.sin(k)); };
    for (let i = 0; i <= sides; i++) {
      const o = out(i), n = o.toArray() as V3;
      this.corner(buf, from.clone().addScaledVector(o, r0).toArray() as V3, n, [0, 0], col, ink);
      this.corner(buf, from.clone().addScaledVector(dir, len).addScaledVector(o, r1).toArray() as V3, n, [0, 0], col, ink);
    }
    for (let i = 0; i < sides; i++) { const k = base + i * 2; buf.index.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    if (caps) {
      const ring = Array.from({ length: sides }, (_, i) => from.clone().addScaledVector(dir, len).addScaledVector(out(i), r1).toArray() as V3), foot = Array.from({ length: sides }, (_, i) => from.clone().addScaledVector(out(-i), r0).toArray() as V3);
      this.poly(`h:${PLAIN}`, ring, ring.map((): V2 => [0, 0]), col, ink); this.poly(`h:${PLAIN}`, foot, foot.map((): V2 => [0, 0]), col, ink);
    }
    return this;
  }
  /** Spin [radius, height] points around an upright line. */
  spin(at: V3, profile: V2[], sides: number, col: RGB, ink: RGB, key = `h:${PLAIN}`): this {
    const buf = this.buf(key), base = buf.count, m = profile.length;
    profile.forEach(([r, y], j) => {
      const a = profile[Math.max(0, j - 1)], b = profile[Math.min(m - 1, j + 1)], nr = b[1] - a[1], ny = a[0] - b[0], l = Math.hypot(nr, ny) || 1;
      for (let i = 0; i <= sides; i++) { const k = (i / sides) * Math.PI * 2, c = Math.cos(k), s = Math.sin(k); this.corner(buf, [at[0] + c * r, at[1] + y, at[2] + s * r], [(c * nr) / l, ny / l, (s * nr) / l], [0, 0], col, ink); }
    });
    for (let j = 0; j < m - 1; j++) for (let i = 0; i < sides; i++) { const p = base + j * (sides + 1) + i, q = p + sides + 1; buf.index.push(p, q, p + 1, p + 1, q, q + 1); }
    return this;
  }

  /** A little round lamp that lights up after dark. */
  glow(at: V3, r: number): this {
    const ring = [[0, -r], [r * 0.7, -r * 0.7], [r, 0], [r * 0.7, r * 0.7], [0, r]] as V2[];
    return this.spin(at, ring, 10, tone('#fff1d0'), FEEL.paint, 'a:glow|');
  }

  /** Add something the art area drew. */
  part(p: Drawn, m: Matrix4, o: PartOpts = {}): this {
    const g = lean(p.geometry), pane = o.trim && p.surface === 'glass', flat = !o.trim && !p.print ? (this.merged ? FLAT_FAR : FLAT)[p.surface] : undefined;
    const key = pane ? `h:${PANE}` : flat || o.trim && p.surface !== 'glow' ? `h:${PLAIN}` : `a:${p.surface}|${p.print ?? ''}`;
    const b = this.buf(key), base = b.count, n = g.pos.length / 3, e = m.elements;
    const pos = b.pos.room(n * 3), nor = b.nor.room(n * 3), uv = b.uv.room(n * 2), col = b.col.room(n * 3), ink = b.ink.room(n * 3);
    b.uv.data.set(g.uv, uv); b.col.data.set(g.col, col); if (g.ink) b.ink.data.set(g.ink, ink);
    if (this.merged) { const at = b.layer.room(n); b.layer.data.fill(this.layer, at, at + n); }
    const feel = flat ?? FEEL_OF[p.surface] ?? FEEL.paint, cut = this.cuttable ? b.cut.room(n * 4) : 0;
    for (let i = 0; i < n; i++) {
      const x = g.pos[i * 3], y = g.pos[i * 3 + 1], z = g.pos[i * 3 + 2], a = g.nor[i * 3], c = g.nor[i * 3 + 1], d = g.nor[i * 3 + 2];
      for (let k = 0; k < 3; k++) {
        b.pos.data[pos + i * 3 + k] = e[k] * x + e[4 + k] * y + e[8 + k] * z + e[12 + k];
        b.nor.data[nor + i * 3 + k] = e[k] * a + e[4 + k] * c + e[8 + k] * d;
      }
      if (pane) { b.ink.data[ink + i * 3] = d > 0 ? 1 : 0; b.ink.data[ink + i * 3 + 1] = o.glow ?? 0.5; b.uv.data[uv + i * 2] = x; b.uv.data[uv + i * 2 + 1] = Math.min(1, Math.max(0, y)); }
      else if (o.trim || flat) b.ink.data.set(feel, ink + i * 3);
      if (this.cuttable) { b.cut.data[cut + i * 4] = this.cut[0]; b.cut.data[cut + i * 4 + 1] = this.cut[1]; b.cut.data[cut + i * 4 + 2] = o.foot ?? (o.leaf && g.wide[i] < o.leaf ? 1.15 : g.foot[i] + e[13] - this.cut[1]); }
    }
    if (this.merged) { this.plain(b); const far = (g.ranks ??= ranks(g.pos, g.index, p.surface === 'leaf' && !this.cell)); for (const k of far.rank) b.rank.push(k); for (const k of far.bulk) b.bulk.push(k); for (const i of far.coarse) b.coarse.push(base + i); }
    for (const i of g.index) b.index.push(base + i);
    return this;
  }

  /**
   * Soft shade on a flat patch. `centre` and `half` give the solid box in the patch's own (u, v) metres,
   * and the four corners are listed with their (u, v).
   */
  shade(corners: { p: V3; uv: V2 }[], centre: V2, half: V2, soft: number, strength: number): this {
    const b = this.buf(SHADE), base = b.count;
    for (const { p, uv } of corners) {
      b.pos.push(...p); b.box.push(uv[0] - centre[0], uv[1] - centre[1], half[0], half[1]); b.soft.push(soft, strength);
      if (this.cuttable) b.cut.push(...this.cut);
    }
    for (let i = 2; i < corners.length; i++) b.index.push(base, base + i - 1, base + i);
    return this;
  }
  /** Contact shadow on the floor under a turned box. */
  footShade(x: number, y: number, z: number, w: number, d: number, rot: number, soft: number, strength: number): this {
    const c = Math.cos(rot), s = Math.sin(rot), hw = w / 2 + soft, hd = d / 2 + soft;
    const at = (u: number, v: number) => ({ p: [x + u * c + v * s, y, z - u * s + v * c] as V3, uv: [u, v] as V2 });
    return this.shade([at(-hw, hd), at(hw, hd), at(hw, -hd), at(-hw, -hd)], [0, 0], [w / 2, d / 2], soft, strength);
  }

  /** Bloom round a lamp, `size` metres across the middle of it. Only shows after dark. */
  halo(at: V3, size: number, strength: number, col: RGB, foot = -1): this {
    return this.glowing([[-1, -1], [1, -1], [1, 1], [-1, 1]].map((q) => ({ p: at, q: q as V2 })), size, strength, col, 0, foot);
  }
  /** Light lying on whatever is behind or under a lamp. `right` and `up` span half of it. */
  pool(at: V3, right: V3, up: V3, strength: number, col: RGB, foot = -1): this {
    return this.glowing([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ p: [0, 1, 2].map((k) => at[k] + right[k] * a + up[k] * b) as V3, q: [a, b] as V2 })), 1, strength, col, 1, foot);
  }
  private glowing(corners: { p: V3; q: V2 }[], size: number, strength: number, col: RGB, flat: 0 | 1, foot: number): this {
    const b = this.buf(HALO), base = b.count;
    for (const { p, q } of corners) { b.pos.push(...p); b.box.push(q[0], q[1], size, strength); b.soft.push(flat, 0); b.col.push(...col); if (this.cuttable) b.cut.push(this.cut[0], this.cut[1], foot, 0); }
    b.index.push(base, base + 1, base + 2, base, base + 2, base + 3);
    return this;
  }

  /** `standIn` says what the plain copy is for; without one, the meshes do everything themselves. */
  finish(standIn?: 'shadow' | 'shadow and mirror'): Group {
    this.pick(null);
    // A merged house already has a plain view of itself for those.
    if (this.merged) standIn = undefined;
    if (standIn) this.standIns(standIn !== 'shadow');
    for (const [key, b] of this.bufs) {
      if (!b.index.length) continue;
      const g = new BufferGeometry(), set = (name: string, a: Grow, k: number) => { if (a.n) g.setAttribute(name, new BufferAttribute(a.data.slice(0, a.n), k)); };
      set('position', b.pos, 3); set('cut', b.cut, 4);
      if (key === SHADE || key === HALO) { set('box', b.box, 4); set('soft', b.soft, 2); if (key === HALO) set('color', b.col, 3); } else {
        set('normal', b.nor, 3); set('uv', b.uv, 2); set('color', b.col, 3);
        if (key.startsWith('h:') || key === MERGED || !key.endsWith('|')) set('ink', b.ink, 3);
        if (this.merged) set('layer', b.layer, 1);
      }
      const list = key === MERGED ? room(b, b.index.length) : b.count > 65535 ? new Uint32Array(b.index) : new Uint16Array(b.index);
      g.setIndex(new BufferAttribute(list, 1));
      g.computeBoundingSphere();
      if (key === MERGED && this.cell) { this.plain(b); for (const m of lengths(g, b, this.cell)) this.group.add(m); continue; }
      const mesh = new Mesh(g, key === MERGED ? mergedMaterial() : this.indoor ? this.indoor.get(key, this.cuttable) : outdoorMaterial(key, this.art));
      const clear = key === SHADE || key === HALO || key === `h:${PANE}` || /^a:(glass|glow|water)/.test(key);
      mesh.castShadow = !clear && !standIn; if (standIn) mesh.layers.set(EYE_ONLY);
      mesh.receiveShadow = key !== SHADE && key !== HALO; mesh.name = key;
      if (key === SHADE) mesh.renderOrder = 1;
      // Last, over glass as well. Its corners are worked out on the way to the screen, so never cull it by them.
      if (key === HALO) { mesh.renderOrder = 3; mesh.frustumCulled = false; }
      if (this.cuttable && this.indoor) mesh.customDepthMaterial = this.indoor.depth;
      // Fingers go through HouseView's own picker, which knows how far the walls are down.
      mesh.raycast = () => {};
      if (key === MERGED) { this.plain(b); thinOut(mesh, b); }
      this.meshes.set(key, mesh); this.group.add(mesh);
    }
    return this.group;
  }

  /**
   * One plain mesh holding everything solid, for shadows and reflections: a single draw call each
   * instead of one per surface. Panes and lamps cast no shadow, so they get a second one for the mirror.
   */
  private standIns(mirrored: boolean): void {
    for (const lit of mirrored ? [false, true] : [false]) {
      const from = [...this.bufs].filter(([key, b]) => b.index.length && key !== SHADE && key !== HALO && !/^a:(glass|water)/.test(key) && lit === isLit(key));
      const count = from.reduce((n, [, b]) => n + b.count, 0);
      if (!count) continue;
      const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), col = new Float32Array(count * 3), cut = this.cuttable ? new Float32Array(count * 4) : null, index: number[] = [];
      let at = 0;
      for (const [key, b] of from) {
        const n = b.count;
        pos.set(b.pos.data.subarray(0, n * 3), at * 3); nor.set(b.nor.data.subarray(0, n * 3), at * 3); col.set(b.col.data.subarray(0, n * 3), at * 3); cut?.set(b.cut.data.subarray(0, n * 4), at * 4);
        const copy: Copy = { lit, from: index.length, base: at };
        for (const i of b.index) index.push(at + i);
        this.copies.set(key, copy); at += n;
      }
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(pos, 3));
      if (mirrored) { g.setAttribute('normal', new BufferAttribute(nor, 3)); g.setAttribute('color', new BufferAttribute(col, 3)); }
      if (cut) g.setAttribute('cut', new BufferAttribute(cut, 4));
      g.setIndex(new BufferAttribute(count > 65535 ? new Uint32Array(index) : new Uint16Array(index), 1)); g.computeBoundingSphere();
      const key = lit ? `${STAND_IN} lit` : STAND_IN, mesh = new Mesh(g, this.indoor ? this.indoor.get(key, this.cuttable) : outdoorMaterial(key, this.art));
      mesh.name = key; mesh.castShadow = !lit; mesh.raycast = () => {};
      mesh.layers.set(lit ? MIRROR_ONLY : SHADOW_ONLY); if (mirrored) mesh.layers.enable(MIRROR_ONLY);
      if (this.cuttable && this.indoor) mesh.customDepthMaterial = this.indoor.depth;
      this.meshes.set(key, mesh); this.group.add(mesh);
    }
  }
  private copies = new Map<string, Copy>();

  /** Hide or show every triangle belonging to a thing. */
  hide(id: string, hidden: boolean): void {
    for (const [key, b] of this.bufs) {
      const mesh = this.meshes.get(key);
      if (!mesh) continue;
      const index = mesh.geometry.index!, copy = this.copies.get(key), plain = copy && this.meshes.get(copy.lit ? `${STAND_IN} lit` : STAND_IN)!.geometry.index!;
      for (const r of b.ranges) {
        if (r.pick.id !== id || r.pick.kind !== 'item' || hidden === !!r.saved) continue;
        if (key === MERGED) { r.saved = hidden ? new Uint32Array() : undefined; continue; }
        if (hidden) { r.saved = Uint32Array.from(index.array.slice(r.from, r.to)); index.array.fill(0, r.from, r.to); } else { index.array.set(r.saved!, r.from); r.saved = undefined; }
        index.needsUpdate = true;
        if (!copy || !plain) continue;
        for (let i = r.from; i < r.to; i++) plain.array[copy.from + i] = hidden ? 0 : copy.base + b.index[i];
        plain.needsUpdate = true;
      }
      if (key === MERGED) order(mesh.geometry, b);
    }
  }

  /** Nearest thing under a ray given in house space. */
  hit(ray: Ray, cuts: number[] | null, best: { distance: number; pick: Pick | null; soft: { distance: number; pick: Pick } | null }): void {
    const a = new Vector3(), b = new Vector3(), c = new Vector3(), p = new Vector3();
    for (const [key, buf] of this.bufs) {
      if (key === SHADE || key === HALO) continue;
      const both = key.startsWith('a:leaf') || key === MERGED;
      for (const r of buf.ranges) {
        if (r.saved) continue;
        const near = slab(ray, r.min, r.max, r.small ? 0.05 : 0.001);
        if (near === null || near > best.distance) continue;
        if (r.small && (!best.soft || near < best.soft.distance)) best.soft = { distance: near, pick: r.pick };
        for (let i = r.from; i < r.to; i += 3) {
          let gone = false;
          for (const [k, v] of [a, b, c].entries()) {
            const j = buf.index[i + k]; v.fromArray(buf.pos.data, j * 3);
            if (cuts && this.cuttable) { const d = buf.cut.data, y = cutY(v.y, cuts, d[j * 4], d[j * 4 + 1], d[j * 4 + 2], d[j * 4 + 3]); if (y === null) gone = true; else v.y = y; }
          }
          if (gone || !ray.intersectTriangle(a, b, c, !both, p)) continue;
          const d = p.distanceTo(ray.origin);
          if (d < best.distance) { best.distance = d; best.pick = r.pick; }
        }
      }
    }
  }
  dispose(): void { for (const m of this.meshes.values()) m.geometry.dispose(); this.group.removeFromParent(); }
}

/** Where one surface's triangles went in a stand-in. */
interface Copy { lit: boolean; from: number; base: number }
const isLit = (key: string): boolean => key === `h:${PANE}` || key.startsWith('a:glow');
/** Bevels and slivers, which end up less than a pixel wide across the water. */
function isThin(p: ArrayLike<number>, u: number, v: number, w: number): boolean {
  const ax = p[v] - p[u], ay = p[v + 1] - p[u + 1], az = p[v + 2] - p[u + 2], bx = p[w] - p[u], by = p[w + 1] - p[u + 1], bz = p[w + 2] - p[u + 2];
  const long = Math.sqrt(Math.max(ax * ax + ay * ay + az * az, bx * bx + by * by + bz * bz, (bx - ax) ** 2 + (by - ay) ** 2 + (bz - az) ** 2));
  return long < 0.12 || Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx) / long < 0.02;
}
/**
 * Sorts the triangles of a drawn part by how far off they matter: 0 always, 1 across the harbour,
 * 2 only close by. It goes by loose piece, so a round frame made of slivers stays whole while a
 * knob goes, and a plant keeps enough leaves to stay a plant. Round things also get a coarser set
 * of corners for the farthest view, borrowed from the ones they have, and `bulk` marks the big
 * pieces that are enough for a shadow or a reflection in moving water.
 */
interface Ranks { rank: Uint8Array; coarse: Uint32Array; bulk: Uint8Array }
function ranks(pos: Float32Array, index: Uint32Array, leafy: boolean): Ranks {
  const n = pos.length / 3, up = new Int32Array(n).map((_, i) => i), seen = new Map<string, number>(), out = new Uint8Array(index.length / 3), coarse = Uint32Array.from(index), bulk = new Uint8Array(index.length / 3);
  const root = (i: number): number => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; };
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(pos[i * 3] * 500)},${Math.round(pos[i * 3 + 1] * 500)},${Math.round(pos[i * 3 + 2] * 500)}`, j = seen.get(k);
    if (j === undefined) seen.set(k, i); else up[root(i)] = root(j);
  }
  for (let i = 0; i < index.length; i += 3) { up[root(index[i])] = root(index[i + 1]); up[root(index[i + 1])] = root(index[i + 2]); }
  const pieces = new Map<number, { min: V3; max: V3; area: number; thin: number; tris: number[] }>();
  for (let i = 0; i < index.length; i += 3) {
    const r = root(index[i]), [u, v, w] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3];
    let p = pieces.get(r); if (!p) pieces.set(r, (p = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity], area: 0, thin: 0, tris: [] }));
    for (const c of [u, v, w]) for (let k = 0; k < 3; k++) { p.min[k] = Math.min(p.min[k], pos[c + k]); p.max[k] = Math.max(p.max[k], pos[c + k]); }
    const ax = pos[v] - pos[u], ay = pos[v + 1] - pos[u + 1], az = pos[v + 2] - pos[u + 2], bx = pos[w] - pos[u], by = pos[w + 1] - pos[u + 1], bz = pos[w + 2] - pos[u + 2];
    const area = Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx) / 2;
    p.area += area; p.tris.push(i / 3);
    if (isThin(pos, u, v, w)) { p.thin += area; out[i / 3] = 2; }
  }
  // The middle one of the three extents is how thick a thing looks from most sides.
  let all = 0, lost = 0;
  const sized = [...pieces.values()].map((p) => { const e = [0, 1, 2].map((k) => p.max[k] - p.min[k]).sort((a, b) => b - a), s = e[1], thick = Math.min(e[2], p.area / Math.hypot(...e) / 3), rank = s < 0.05 ? 2 : s < 0.15 ? 1 : 0; all += p.area; if (rank) lost += p.area; return { p, rank, thick, s }; });
  // A bush keeps about fifty leaves for the far view, evenly picked.
  const keep = leafy ? Math.max(1, Math.round(sized.length / 55)) : 1;
  let turn = 0, bushy = 0;
  for (const { p, rank, thick, s } of sized) {
    const at = keep > 1 ? (turn++ % keep ? Math.max(1, rank) : 0) : rank && lost > all * 0.5 && turn++ % 2 === 0 ? 0 : rank, whole = at === 0 && (rank > 0 || p.thin > p.area * 0.3);
    for (const t of p.tris) out[t] = whole ? 0 : Math.max(out[t], at);
    if (at === 0 && s > (leafy ? 0.12 : 0.3) && thick > 0.05 && (!leafy || bushy++ % 2 === 0)) for (const t of p.tris) bulk[t] = 1;
    if (!whole || p.tris.length < 16) continue;
    // Corners that lie close together become one. Triangles left without a middle are dropped later.
    const size = leafy ? Math.min(0.15, s * 0.5) : Math.min(0.15, thick * 0.75), first = new Map<number, number>();
    if (size < 0.012) continue;
    const near = (c: number) => { let k = 0; for (let i = 0; i < 3; i++) k = k * 4096 + Math.floor((pos[c * 3 + i] - p.min[i]) / size + 0.25); const hit = first.get(k); if (hit === undefined) first.set(k, c); return hit ?? c; };
    for (const t of p.tris) for (let i = 0; i < 3; i++) coarse[t * 3 + i] = near(index[t * 3 + i]);
  }
  return { rank: out, coarse, bulk };
}
/** Space for the triangles as they are and for the coarse ones. */
const room = (b: Buf, n: number) => (b.count > 65535 ? new Uint32Array(n * 2) : new Uint16Array(n * 2));
/** Past this many metres the smallest things go, and past the second only the coarse shape is left. The water's mirror and shadows only have the big pieces. */
const SMALL_TO = 17, SHAPE_FROM = 29;
const middle = new Vector3(), eyeAt = new Vector3(), sight = new Frustum(), through = new Matrix4(), around = new Box3();
/** Lays the triangles out as coarse ones first, big pieces leading, then all of them with the small ones last, so each view is one stretch of the list. Hidden things are left out. */
function order(g: BufferGeometry, b: Buf, only?: number[]): void {
  const out = g.index!.array, gone = b.ranges.filter((r) => r.saved), total = only?.length ?? b.rank.length;
  let n = 0;
  const add = (from: number[], rank: number, bulk?: number) => {
    for (let k = 0; k < total; k++) {
      const t = only ? only[k] : k, i = t * 3, [u, v, w] = [from[i], from[i + 1], from[i + 2]];
      if (b.rank[t] !== rank || bulk !== undefined && b.bulk[t] !== bulk || u === v || v === w || u === w || gone.some((r) => i >= r.from && i < r.to)) continue;
      out[n++] = u; out[n++] = v; out[n++] = w;
    }
    return n;
  };
  const bulk = add(b.coarse, 0, 1), shape = add(b.coarse, 0, 0); add(b.index, 0);
  const most = add(b.index, 1), all = add(b.index, 2);
  g.userData.views = [[0, bulk], [0, shape], [shape, most - shape], [shape, all - shape]];
  g.setDrawRange(shape, all - shape); g.index!.needsUpdate = true;
}
function thinOut(mesh: Mesh, b: Buf, only?: number[]): void {
  const g = mesh.geometry, show = (view: 0 | 1 | 2 | 3) => { [g.drawRange.start, g.drawRange.count] = g.userData.views[view]; };
  if (!g.boundingBox) g.computeBoundingBox();
  order(g, b, only);
  mesh.onBeforeRender = (_r, _s, camera) => {
    // Three only asks whether a ball around the house is in sight, and houses are far from round.
    if (!sight.setFromProjectionMatrix(through.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)).intersectsBox(around.copy(g.boundingBox!).applyMatrix4(mesh.matrixWorld))) { g.setDrawRange(g.drawRange.start, 0); return; }
    const mirrored = (eyeAt.setFromMatrixPosition(camera.matrixWorld), eyeAt.y < 0), d = middle.copy(g.boundingSphere!.center).applyMatrix4(mesh.matrixWorld).distanceTo(eyeAt) - g.boundingSphere!.radius * 0.6;
    show(mirrored ? 0 : d > SHAPE_FROM ? 1 : d > SMALL_TO ? 2 : 3);
  };
  mesh.onBeforeShadow = () => show(0);
}
/** The same corners shared by several meshes, each drawing what lies in its own stretch. */
function lengths(g: BufferGeometry, b: Buf, cell: number): Mesh[] {
  const cells = new Map<string, number[]>(), p = b.pos.data;
  for (let t = 0; t < b.rank.length; t++) {
    const mid = (k: number) => Math.floor((p[b.index[t * 3] * 3 + k] + p[b.index[t * 3 + 1] * 3 + k] + p[b.index[t * 3 + 2] * 3 + k]) / 3 / cell), key = `${mid(0)},${mid(2)}`;
    let c = cells.get(key); if (!c) cells.set(key, (c = [])); c.push(t);
  }
  return [...cells.values()].map((tris) => {
    const part = new BufferGeometry(), box = new Box3(), at = new Vector3();
    for (const [name, a] of Object.entries(g.attributes)) part.setAttribute(name, a);
    for (const t of tris) for (let i = 0; i < 3; i++) box.expandByPoint(at.fromArray(p, b.index[t * 3 + i] * 3));
    part.setIndex(new BufferAttribute(room(b, tris.length * 3), 1));
    part.boundingSphere = box.getBoundingSphere(new Sphere()); part.boundingBox = box;
    const mesh = new Mesh(part, mergedMaterial());
    mesh.castShadow = mesh.receiveShadow = true; mesh.name = MERGED; mesh.raycast = () => {};
    thinOut(mesh, b, tris);
    return mesh;
  });
}

function normalOf(p: V3[]): V3 | null {
  // Newell's method copes with thin and slightly bent polygons.
  let x = 0, y = 0, z = 0;
  for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; x += (a[1] - b[1]) * (a[2] + b[2]); y += (a[2] - b[2]) * (a[0] + b[0]); z += (a[0] - b[0]) * (a[1] + b[1]); }
  const l = Math.hypot(x, y, z);
  return l < 1e-9 ? null : [x / l, y / l, z / l];
}
function slab(ray: Ray, min: V3, max: V3, grow: number): number | null {
  let t0 = 0, t1 = Infinity;
  for (let k = 0; k < 3; k++) {
    const o = ray.origin.getComponent(k), d = ray.direction.getComponent(k);
    if (Math.abs(d) < 1e-9) { if (o < min[k] - grow || o > max[k] + grow) return null; continue; }
    const a = (min[k] - grow - o) / d, b = (max[k] + grow - o) / d;
    t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
  }
  return t0 <= t1 ? t0 : null;
}
