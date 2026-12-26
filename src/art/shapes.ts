import { BufferAttribute, BufferGeometry, Vector3 } from 'three';

/**
 * Low-polygon building blocks. Each one spends triangles only where an edge catches the light,
 * and leans on smooth normals for the rest, so a rounded box costs 44 triangles rather than 300.
 */
type Vec = [number, number, number];

/** Collects loose triangles with their own normals. */
export class Tris {
  pos: number[] = []; nrm: number[] = []; uvs: number[] = [];
  /** Adds a triangle, turning it round if it faces away from its normals. */
  tri(a: Vec, b: Vec, c: Vec, na: Vec, nb = na, nc = na): void {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    if (x * x + y * y + z * z < 1e-18) return;
    const out = x * (na[0] + nb[0] + nc[0]) + y * (na[1] + nb[1] + nc[1]) + z * (na[2] + nb[2] + nc[2]);
    if (out >= 0) { this.pos.push(...a, ...b, ...c); this.nrm.push(...na, ...nb, ...nc); }
    else { this.pos.push(...a, ...c, ...b); this.nrm.push(...na, ...nc, ...nb); }
  }
  quad(a: Vec, b: Vec, c: Vec, d: Vec, na: Vec, nb = na, nc = na, nd = na): void { this.tri(a, b, c, na, nb, nc); this.tri(a, c, d, na, nc, nd); }
  build(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.nrm), 3));
    return g;
  }
}

/** Box with softened edges: flat faces, `seg` strips round each edge and a small patch on each corner. */
export function roundBox(size: Vec, r: number, seg: 1 | 2): BufferGeometry {
  const t = new Tris(), h = size.map((s) => s / 2 - r) as Vec;
  const at = (s: Vec, n: Vec): Vec => [s[0] * h[0] + n[0] * r, s[1] * h[1] + n[1] * r, s[2] * h[2] + n[2] * r];
  const arc = (i: number): [number, number] => { const a = (i / seg) * Math.PI / 2; return [Math.cos(a), Math.sin(a)]; };
  for (let a = 0; a < 3; a++) {
    const b = (a + 1) % 3, c = (a + 2) % 3, v = (x: number, y: number, z: number): Vec => { const o: Vec = [0, 0, 0]; o[a] = x; o[b] = y; o[c] = z; return o; };
    for (const s of [-1, 1]) { const n = v(s, 0, 0); t.quad(at(v(s, -1, -1), n), at(v(s, 1, -1), n), at(v(s, 1, 1), n), at(v(s, -1, 1), n), n); }
    // Edges running along axis a.
    for (const sb of [-1, 1]) for (const sc of [-1, 1]) for (let i = 0; i < seg; i++) {
      const [c0, s0] = arc(i), [c1, s1] = arc(i + 1), n0 = v(0, sb * c0, sc * s0), n1 = v(0, sb * c1, sc * s1);
      t.quad(at(v(-1, sb, sc), n0), at(v(1, sb, sc), n0), at(v(1, sb, sc), n1), at(v(-1, sb, sc), n1), n0, n0, n1, n1);
    }
  }
  const q = Math.SQRT1_2;
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
    const s: Vec = [x, y, z], X: Vec = [x, 0, 0], Y: Vec = [0, y, 0], Z: Vec = [0, 0, z];
    const put = (a: Vec, b: Vec, c: Vec) => t.tri(at(s, a), at(s, b), at(s, c), a, b, c);
    if (seg === 1) put(X, Y, Z);
    else { const xy: Vec = [x * q, y * q, 0], yz: Vec = [0, y * q, z * q], zx: Vec = [x * q, 0, z * q]; put(X, xy, zx); put(Y, xy, yz); put(Z, yz, zx); put(xy, yz, zx); }
  }
  return t.build();
}

/** Pillow: a rounded block on a coarse shared grid, swollen in the middle of each face. */
export function pillow(size: Vec, r: number, puff: number): BufferGeometry {
  const half = size.map((s) => s / 2) as Vec, inner = half.map((v) => v - r) as Vec;
  const lines = [0, 1, 2].map((i) => {
    const l = [-half[i]]; if (r >= 0.07) l.push(-half[i] + r * 0.586);
    l.push(-inner[i]);
    const flat = inner[i] * 2, n = flat > 0.5 ? 4 : flat > 0.09 ? 2 : 1;
    for (let k = 1; k < n; k++) l.push(-inner[i] + (flat * k) / n);
    return [...l, ...(flat < 0.004 ? l.slice(0, -1) : l.slice(0, l.length - (n - 1))).reverse().map((v) => -v)];
  });
  const pos: number[] = [], index: number[] = [], ids = new Map<number, number>();
  const swell = Math.min(...size) * 0.22 * puff, f = (a: number, h: number) => Math.max(0, 1 - (a / h) ** 2);
  const vert = (g: Vec): number => {
    const key = g[0] + g[1] * 64 + g[2] * 4096, seen = ids.get(key);
    if (seen !== undefined) return seen;
    const p = g.map((k, i) => lines[i][k]) as Vec, q = p.map((v, i) => Math.max(-inner[i], Math.min(inner[i], v))) as Vec;
    const d = new Vector3(p[0] - q[0], p[1] - q[1], p[2] - q[2]).setLength(r), o: Vec = [q[0] + d.x, q[1] + d.y, q[2] + d.z];
    if (swell) { const e = [...o]; for (let i = 0; i < 3; i++) { const b = (i + 1) % 3, c = (i + 2) % 3; o[i] += Math.sign(e[i]) * Math.abs(e[i] / half[i]) ** 3 * swell * f(e[b], half[b]) * f(e[c], half[c]); } }
    pos.push(...o); ids.set(key, ids.size); return ids.size - 1;
  };
  for (let a = 0; a < 3; a++) {
    const b = (a + 1) % 3, c = (a + 2) % 3;
    for (const end of [0, lines[a].length - 1]) for (let i = 0; i < lines[b].length - 1; i++) for (let j = 0; j < lines[c].length - 1; j++) {
      const v = (x: number, y: number) => { const g: Vec = [0, 0, 0]; g[a] = end; g[b] = x; g[c] = y; return vert(g); };
      const p = v(i, j), q = v(i + 1, j), s = v(i + 1, j + 1), t = v(i, j + 1);
      if (end) index.push(p, q, s, p, s, t); else index.push(p, s, q, p, t, s);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(index); g.computeVertexNormals();
  return g;
}

/** Spin a profile round y. Bends sharper than 50 degrees stay crisp and everything else is smooth. */
export function spin(profile: [number, number][], sides: number): BufferGeometry {
  const p = profile.map(([r, y]): [number, number] => [Math.max(0, r), y]).filter((q, i, l) => !i || Math.hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1]) > 1e-5);
  // Profiles run upwards on the outside, so the outward normal of a step (dr, dy) is (dy, -dr).
  const seg = p.slice(1).map((q, i): [number, number] => { const dr = q[0] - p[i][0], dy = q[1] - p[i][1], l = Math.hypot(dr, dy); return [dy / l, -dr / l]; });
  const blend = (i: number, j: number): [number, number] => {
    const a = seg[i], b = seg[j]; if (!b || a[0] * b[0] + a[1] * b[1] < 0.64) return a;
    const l = Math.hypot(a[0] + b[0], a[1] + b[1]); return [(a[0] + b[0]) / l, (a[1] + b[1]) / l];
  };
  const pos: number[] = [], nrm: number[] = [];
  const push = (q: [number, number], n: [number, number], a: number) => { const s = Math.sin(a), c = Math.cos(a); pos.push(q[0] * s, q[1], q[0] * c); nrm.push(n[0] * s, n[1], n[0] * c); };
  seg.forEach((_, i) => {
    const a = p[i], b = p[i + 1], na = blend(i, i - 1), nb = blend(i, i + 1);
    for (let k = 0; k < sides; k++) {
      const t0 = (k / sides) * Math.PI * 2, t1 = ((k + 1) / sides) * Math.PI * 2;
      if (a[0] > 1e-5) { push(a, na, t0); push(a, na, t1); push(b, nb, t1); }
      if (b[0] > 1e-5) { push(a, na, t0); push(b, nb, t1); push(b, nb, t0); }
    }
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nrm), 3));
  return g;
}

export interface LeafShape { /** Half-width at 0..1 along the leaf. */ width(t: number): number; /** How far the tip droops, in radians. */ curl: number; /** How much the sides fold up. */ cup: number; steps: number; across?: number }
/** A leaf growing along +y from the origin, its face towards +z. */
export function leaf(length: number, s: LeafShape): BufferGeometry {
  const pos: number[] = [], uv: number[] = [], index: number[] = [], n = s.across ?? 2;
  let y = 0, z = 0;
  for (let i = 0; i <= s.steps; i++) {
    const t = i / s.steps, w = s.width(t), a = s.curl * t;
    if (i) { y += Math.cos(a) * length / s.steps; z += Math.sin(a) * length / s.steps; }
    for (let j = 0; j <= n; j++) {
      const u = (j / n) * 2 - 1, up = Math.abs(u) * w * s.cup;
      pos.push(u * w, y - Math.sin(a) * up, z + Math.cos(a) * up); uv.push(u * w, t * length);
    }
    if (i) for (let j = 0; j < n; j++) { const p = (i - 1) * (n + 1) + j, q = p + n + 1; index.push(p, p + 1, q + 1, p, q + 1, q); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(index); g.computeVertexNormals();
  return g;
}

/** Hanging cloth in soft pleats, top edge at y = 0, falling to -h, centred on x with folds towards +z. UVs follow the cloth. */
export function drape(w: number, h: number, folds: number, deep: number, flare = 0): BufferGeometry {
  const per = 4, cols = folds * per, rows = 3, pos: number[] = [], uv: number[] = [], index: number[] = [];
  let run = 0, px = 0, pz = 0;
  for (let i = 0; i <= cols; i++) {
    const x = (i / cols - 0.5) * w, z = deep * (0.5 - 0.5 * Math.cos((i / per) * Math.PI * 2));
    if (i) run += Math.hypot(x - px, z - pz); px = x; pz = z;
    for (let j = 0; j <= rows; j++) { const t = j / rows; pos.push(x * (1 + flare * t), -t * h, z * (0.75 + 0.35 * t)); uv.push(run, -t * h); }
    if (i) for (let j = 0; j < rows; j++) { const a = (i - 1) * (rows + 1) + j, b = a + rows + 1; index.push(a, a + 1, b + 1, a, b + 1, b); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(index); g.computeVertexNormals();
  return g;
}
