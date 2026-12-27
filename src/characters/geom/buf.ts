import { BufferAttribute, BufferGeometry, Color, Float32BufferAttribute, Sphere, Vector3 } from 'three';
import { hexOf } from '@/data/palette';
import type { V3 } from './vec';

/** Bone index → share. */
export type W = [number, number][];
export type RGB = V3;
const scratch = new Color();
/** Palette id or hex to linear colour, `shade` -1..1 darkens or lightens. */
export function rgb(id: string, shade = 0): RGB {
  scratch.set(hexOf(id));
  const c: RGB = [scratch.r, scratch.g, scratch.b];
  return shade >= 0 ? [c[0] + (1 - c[0]) * shade, c[1] + (1 - c[1]) * shade, c[2] + (1 - c[2]) * shade] : [c[0] * (1 + shade), c[1] * (1 + shade), c[2] * (1 + shade)];
}
export const tint = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Skin colour. Pale tones are deepened a touch, or bright light washes the warmth out of them. */
export function skinRgb(id: string): RGB { const c = rgb(id), k = 1 + 0.42 * (c[0] * 0.3 + c[1] * 0.6 + c[2] * 0.1); return [c[0] ** k, c[1] ** (k * 1.08), c[2] ** (k * 1.14)]; }

/** Keep the four strongest bones and make them add up to one. */
export function tidy(w: W): W {
  const m = new Map<number, number>();
  for (const [b, s] of w) if (s > 0.004) m.set(b, (m.get(b) ?? 0) + s);
  const top = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((s, x) => s + x[1], 0) || 1;
  return top.map(([b, s]) => [b, s / sum]);
}
export const blendW = (a: W, b: W, t: number): W => (t <= 0 ? a : t >= 1 ? b : tidy([...a.map(([i, s]) => [i, s * (1 - t)] as [number, number]), ...b.map(([i, s]) => [i, s * t] as [number, number])]));

export interface Vert { p: V3; uv: [number, number]; c: RGB; w: W; ink?: RGB; /** Corners in different groups keep their own shading. */ g?: number; /** Deep inside another layer. Faces with nothing but these are never seen. */ out?: boolean; /** Body of a garment, which trimmings lie on. */ base?: boolean }

/** A growing skinned mesh. Corners at the same place in the same group share a normal, so seams do not show. */
export class Buf {
  readonly verts: Vert[] = [];
  readonly tris: number[] = [];
  /** Shape changes for the face: vertex → how far it moves. */
  readonly morphs = new Map<string, Map<number, V3>>();
  /** Which editable part each triangle belongs to, for tapping: see `tag`. */
  readonly tags: number[] = [];
  tag = 0;

  v(p: V3, c: RGB, w: W, uv: [number, number] = [0, 0], ink?: RGB, g = 0): number { return this.verts.push({ p, c, w, uv, ink, g }) - 1; }
  tri(a: number, b: number, c: number): void { if (!this.same(a, b) && !this.same(b, c) && !this.same(a, c)) { this.tris.push(a, b, c); this.tags.push(this.tag); } }
  private same(a: number, b: number): boolean { const p = this.verts[a].p, q = this.verts[b].p; return a === b || (Math.abs(p[0] - q[0]) < 1e-6 && Math.abs(p[1] - q[1]) < 1e-6 && Math.abs(p[2] - q[2]) < 1e-6); }
  quad(a: number, b: number, c: number, d: number, flip = false): void {
    if (flip) { this.tri(a, c, b); this.tri(a, d, c); } else { this.tri(a, b, c); this.tri(a, c, d); }
  }
  /** Rows of vertices joined into a sheet. Counter-clockwise when rows go up and columns go right as seen from outside. */
  sheet(rows: number[][], flip = false, keep?: (r: number, c: number) => boolean): void {
    for (let r = 0; r + 1 < rows.length; r++) for (let c = 0; c + 1 < rows[r].length; c++) if (!keep || keep(r, c)) this.quad(rows[r][c], rows[r][c + 1], rows[r + 1][c + 1], rows[r + 1][c], flip);
  }
  morph(name: string, i: number, d: V3): void {
    if (Math.abs(d[0]) + Math.abs(d[1]) + Math.abs(d[2]) < 2e-5) return;
    let m = this.morphs.get(name); if (!m) this.morphs.set(name, (m = new Map())); m.set(i, d);
  }
  append(o: Buf): void {
    const n = this.verts.length;
    this.verts.push(...o.verts); for (const t of o.tris) this.tris.push(t + n); this.tags.push(...o.tags);
    for (const [k, m] of o.morphs) for (const [i, d] of m) this.morph(k, i + n, d);
  }
  /** Group by rest position, so corners that start together stay smooth when the face moves. */
  private groups(): Int32Array {
    const n = this.verts.length, key = new Map<string, number>(), id = new Int32Array(n);
    for (let i = 0; i < n; i++) {
      const v = this.verts[i], k = `${Math.round(v.p[0] * 2e4)},${Math.round(v.p[1] * 2e4)},${Math.round(v.p[2] * 2e4)},${v.g ?? 0}`;
      const j = key.get(k); if (j === undefined) { key.set(k, i); id[i] = i; } else id[i] = j;
    }
    return id;
  }
  private normals(id: Int32Array, at: (i: number) => V3 = (i) => this.verts[i].p): Float32Array {
    const n = this.verts.length, acc = new Float64Array(n * 3);
    for (let t = 0; t < this.tris.length; t += 3) {
      const a = at(this.tris[t]), b = at(this.tris[t + 1]), c = at(this.tris[t + 2]);
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      for (let k = 0; k < 3; k++) { const j = id[this.tris[t + k]] * 3; acc[j] += x; acc[j + 1] += y; acc[j + 2] += z; }
    }
    const out = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const j = id[i] * 3, l = Math.hypot(acc[j], acc[j + 1], acc[j + 2]) || 1; out[i * 3] = acc[j] / l; out[i * 3 + 1] = acc[j + 1] / l; out[i * 3 + 2] = acc[j + 2] / l; }
    return out;
  }

  /** Leaves out faces nobody can see. */
  drop(): void { let n = 0; const T = this.tris, V = this.verts; for (let t = 0; t < T.length; t += 3) { if (V[T[t]].out && V[T[t + 1]].out && V[T[t + 2]].out) continue; T[n * 3] = T[t]; T[n * 3 + 1] = T[t + 1]; T[n * 3 + 2] = T[t + 2]; this.tags[n++] = this.tags[t / 3]; } T.length = n * 3; this.tags.length = n; }

  geometry(morphNames: string[] = []): BufferGeometry {
    const used = new Int32Array(this.verts.length).fill(-1), list: number[] = [];
    for (const t of this.tris) if (used[t] < 0) used[t] = list.push(t) - 1;
    const n = list.length, id = this.groups(), all = this.normals(id), g = new BufferGeometry();
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    const ink = this.verts.some((v) => v.ink) ? new Float32Array(n * 3) : null;
    list.forEach((s, i) => {
      const v = this.verts[s];
      pos.set(v.p, i * 3); nor.set(all.subarray(s * 3, s * 3 + 3), i * 3); uv.set(v.uv, i * 2); col.set(v.c, i * 3); ink?.set(v.ink ?? v.c, i * 3);
      tidy(v.w).forEach(([b, share], k) => { si[i * 4 + k] = b; sw[i * 4 + k] = share; });
    });
    g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('normal', new BufferAttribute(nor, 3)); g.setAttribute('uv', new BufferAttribute(uv, 2)); g.setAttribute('color', new BufferAttribute(col, 3));
    if (ink) g.setAttribute('ink', new BufferAttribute(ink, 3));
    g.setAttribute('skinIndex', new BufferAttribute(si, 4)); g.setAttribute('skinWeight', new BufferAttribute(sw, 4));
    g.setIndex(this.tris.map((t) => used[t]));
    if (morphNames.length && this.morphs.size) {
      g.morphTargetsRelative = true;
      g.morphAttributes.position = []; g.morphAttributes.normal = [];
      for (const name of morphNames) {
        const m = this.morphs.get(name), dp = new Float32Array(n * 3), dn = new Float32Array(n * 3);
        if (m) {
          const moved = this.normals(id, (i) => { const p = this.verts[i].p, d = m.get(i); return d ? [p[0] + d[0], p[1] + d[1], p[2] + d[2]] : p; });
          list.forEach((s, i) => { const d = m.get(s); if (d) dp.set(d, i * 3); for (let k = 0; k < 3; k++) dn[i * 3 + k] = moved[s * 3 + k] - all[s * 3 + k]; });
        }
        const a = new Float32BufferAttribute(dp, 3), b = new Float32BufferAttribute(dn, 3); a.name = b.name = name;
        g.morphAttributes.position.push(a); g.morphAttributes.normal.push(b);
      }
    }
    // Fixed bounds: working them out from bones every frame is slow, and people do not stray far from their root.
    g.boundingSphere = new Sphere(new Vector3(0, 0.9, 0), 1.6);
    g.userData.tags = Uint8Array.from(this.tags); g.userData.base = Uint8Array.from(list, (s) => +!!this.verts[s].base);
    return g;
  }
}
