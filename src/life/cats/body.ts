/**
 * The cat itself: a soft solid described by a few rounded shapes that melt into one another, turned
 * into a skin once and shared by every cat. Coats only bring their own colours (see fur.ts).
 * Metres, facing +z, standing square with its feet at y = 0.
 */
export type V = [number, number, number];
/** Bones and where they turn, in the standing cat. Every bone starts unturned. */
export const BONES = [
  'hips', 's1', 's2', 's3', 'chest', 'neck', 'head', 'earL', 'earR', 'eyeL', 'eyeR', 'pupilL', 'pupilR', 'lidL', 'lidR', 'underL', 'underR',
  't0', 't1', 't2', 't3', 't4', 't5', 't6',
  'armL', 'foreL', 'wristL', 'pawL', 'armR', 'foreR', 'wristR', 'pawR', 'thighL', 'shinL', 'hockL', 'footL', 'thighR', 'shinR', 'hockR', 'footR',
] as const;
export type Bone = (typeof BONES)[number];
export const B = Object.fromEntries(BONES.map((b, i) => [b, i])) as Record<Bone, number>;

export const TAIL = 7, TAIL_STEP = 0.047;
export const EYE = { r: 0.0275, x: 0.0385, y: 0.35, z: 0.2785, out: 0.36, tilt: -0.06 };
/** Half-angle of a wide pupil. */
export const PUPIL = 0.74;
const eye = (s: number): V => [s * EYE.x, EYE.y, EYE.z];
const LEG = 0.049, HIND = 0.053;
const at: Partial<Record<Bone, V>> = {
  hips: [0, 0.213, -0.118], s1: [0, 0.217, -0.068], s2: [0, 0.217, -0.012], s3: [0, 0.217, 0.044], chest: [0, 0.217, 0.096], neck: [0, 0.25, 0.146], head: [0, 0.3, 0.186],
  earL: [0.052, 0.408, 0.2], earR: [-0.052, 0.408, 0.2],
};
for (const [q, s] of [['L', 1], ['R', -1]] as const) {
  for (const b of ['eye', 'pupil', 'lid', 'under']) at[`${b}${q}` as Bone] = eye(s);
  Object.assign(at, {
    [`arm${q}`]: [s * LEG, 0.196, 0.108], [`fore${q}`]: [s * LEG, 0.111, 0.088], [`wrist${q}`]: [s * LEG, 0.034, 0.1], [`paw${q}`]: [s * LEG, 0.018, 0.106],
    [`thigh${q}`]: [s * HIND, 0.196, -0.128], [`shin${q}`]: [s * HIND, 0.118, -0.098], [`hock${q}`]: [s * HIND, 0.064, -0.166], [`foot${q}`]: [s * HIND, 0.018, -0.148],
  });
}
for (let i = 0; i < TAIL; i++) at[`t${i}` as Bone] = [0, 0.238 - (i ? 0.004 : 0), -0.176 - i * TAIL_STEP];
export const AT = at as Record<Bone, V>;
export const PARENT: Record<Bone, Bone | null> = Object.fromEntries(BONES.map((b) => [b, null])) as Record<Bone, Bone | null>;
const chain = (...l: Bone[]) => l.slice(1).forEach((b, i) => { PARENT[b] = l[i]; });
chain('hips', 's1', 's2', 's3', 'chest', 'neck', 'head'); chain('hips', 't0', 't1', 't2', 't3', 't4', 't5', 't6');
for (const q of ['L', 'R'] as const) {
  chain('chest', `arm${q}`, `fore${q}`, `wrist${q}`, `paw${q}`); chain('hips', `thigh${q}`, `shin${q}`, `hock${q}`, `foot${q}`);
  for (const b of ['ear', 'eye', 'lid', 'under'] as const) PARENT[`${b}${q}`] = 'head';
  PARENT[`pupil${q}`] = `eye${q}`;
}

/* ---------- Shapes ---------- */
/** A tapered capsule, or an egg when `egg` is set. `group` 0 is the trunk; others melt into it but not into each other. */
interface Shape { a: V; b: V; ra: number; rb: number; egg?: V; group: number; bone: number; soft: number; part: Part; melt: number }
/** Which part of the cat a bit of skin belongs to, for the coat patterns. */
export type Part = 'trunk' | 'head' | 'muzzle' | 'arm' | 'leg' | 'paw' | 'tail' | 'earOut' | 'earIn' | 'eye' | 'pupil' | 'glint' | 'lid' | 'nose' | 'mouth' | 'whisker';
const shapes: Shape[] = [];
const cap = (a: V, b: V, ra: number, rb: number, group: number, bone: Bone, part: Part, soft = 0.012, melt = 0.02) => shapes.push({ a, b, ra, rb, group, bone: B[bone], soft, part, melt });
const egg = (c: V, r: V, group: number, bone: Bone, part: Part, soft = 0.012, melt = 0.02) => shapes.push({ a: c, b: c, ra: 0, rb: 0, egg: r, group, bone: B[bone], soft, part, melt });
const P = AT, up = (p: V, y: number, z = 0): V => [p[0], p[1] + y, p[2] + z];
cap(up(P.hips, -0.002, -0.008), P.s1, 0.074, 0.073, 0, 'hips', 'trunk', 0.024, 0.03);
cap(P.s1, up(P.s2, -0.004), 0.073, 0.074, 0, 's1', 'trunk', 0.024, 0.03);
cap(up(P.s2, -0.004), up(P.s3, -0.003), 0.074, 0.073, 0, 's2', 'trunk', 0.024, 0.03);
cap(up(P.s3, -0.003), P.chest, 0.073, 0.072, 0, 's3', 'trunk', 0.024, 0.03);
cap(P.chest, up(P.neck, -0.006), 0.072, 0.061, 0, 'chest', 'trunk', 0.02, 0.03);
cap(P.neck, P.head, 0.053, 0.055, 0, 'neck', 'trunk', 0.016, 0.03);
egg([0, 0.346, 0.216], [0.096, 0.084, 0.087], 0, 'head', 'head', 0.01, 0.018);
for (const s of [1, -1]) {
  egg([s * 0.044, 0.324, 0.252], [0.044, 0.038, 0.04], 0, 'head', 'head', 0.01, 0.022);
  egg([s * 0.0155, 0.3205, 0.2985], [0.0215, 0.0165, 0.019], 0, 'head', 'muzzle', 0.01, 0.009);
}
egg([0, 0.305, 0.289], [0.0175, 0.013, 0.017], 0, 'head', 'muzzle', 0.01, 0.01);
for (const [i, s] of [1, -1].entries()) {
  const q = s > 0 ? 'L' : 'R', arm = P[`arm${q}`], fore = P[`fore${q}`], wrist = P[`wrist${q}`], thigh = P[`thigh${q}`], shin = P[`shin${q}`], hock = P[`hock${q}`], foot = P[`foot${q}`], g = 1 + i, h = 3 + i;
  cap(up(arm, -0.004, -0.002), fore, 0.035, 0.026, g, `arm${q}`, 'arm', 0.012, 0.024);
  cap(fore, wrist, 0.025, 0.021, g, `fore${q}`, 'arm', 0.009, 0.01);
  egg([wrist[0], 0.021, wrist[2] + 0.011], [0.0255, 0.021, 0.031], g, `paw${q}`, 'paw', 0.008, 0.01);
  egg([thigh[0] - s * 0.004, 0.17, -0.122], [0.036, 0.062, 0.057], h, `thigh${q}`, 'leg', 0.013, 0.024);
  cap(up(shin, 0.012, -0.002), shin, 0.036, 0.029, h, `thigh${q}`, 'leg', 0.011, 0.016);
  cap(shin, hock, 0.027, 0.0185, h, `shin${q}`, 'leg', 0.009, 0.012);
  cap(hock, foot, 0.018, 0.0185, h, `hock${q}`, 'leg', 0.008, 0.008);
  egg([foot[0], 0.0205, foot[2] + 0.012], [0.0255, 0.0205, 0.0315], h, `foot${q}`, 'paw', 0.008, 0.01);
}
for (let i = 0; i < TAIL; i++) {
  const a = P[`t${i}` as Bone], r = (k: number) => 0.0195 + 0.0045 * Math.sin(Math.min(1, k / TAIL + 0.1) * Math.PI);
  cap(i ? a : [0, 0.226, -0.15], [0, 0.234, a[2] - TAIL_STEP], i ? r(i) : 0.026, r(i + 1), 5, `t${i}` as Bone, 'tail', 0.011, i ? 0.004 : 0.014);
}

function shapeDist(s: Shape, x: number, y: number, z: number): number {
  if (s.egg) {
    const [rx, ry, rz] = s.egg, px = x - s.a[0], py = y - s.a[1], pz = z - s.a[2];
    const k0 = Math.hypot(px / rx, py / ry, pz / rz), k1 = Math.hypot(px / (rx * rx), py / (ry * ry), pz / (rz * rz));
    return k1 < 1e-6 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1;
  }
  const [ax, ay, az] = s.a, dx = s.b[0] - ax, dy = s.b[1] - ay, dz = s.b[2] - az, l = dx * dx + dy * dy + dz * dz;
  const t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / l)) : 0;
  return Math.hypot(x - ax - dx * t, y - ay - dy * t, z - az - dz * t) - s.ra - (s.rb - s.ra) * t;
}
const melt = (a: number, b: number, k: number): number => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const limbs = new Float64Array(6);
function solid(x: number, y: number, z: number): number {
  let trunk = 1;
  limbs.fill(1);
  for (const s of shapes) {
    const d = shapeDist(s, x, y, z);
    if (!s.group) trunk = trunk === 1 ? d : melt(trunk, d, s.melt); else limbs[s.group] = limbs[s.group] === 1 ? d : melt(limbs[s.group], d, s.melt);
  }
  let out = trunk;
  for (let g = 1; g < 6; g++) out = Math.min(out, melt(trunk, limbs[g], 0.022));
  return out;
}

/* ---------- Skin ---------- */
export interface Skin { position: Float32Array; normal: Float32Array; bone: Uint8Array; weight: Float32Array; part: Part[]; index: number[] }
class Sheet {
  position: number[] = []; normal: number[] = []; bone: number[] = []; weight: number[] = []; part: Part[] = []; index: number[] = [];
  point(p: V, n: V, bones: [number, number][], part: Part): number {
    const l = Math.hypot(...n) || 1, sum = bones.reduce((q, b) => q + b[1], 0);
    this.position.push(...p); this.normal.push(n[0] / l, n[1] / l, n[2] / l);
    for (let i = 0; i < 4; i++) { this.bone.push(bones[i]?.[0] ?? 0); this.weight.push((bones[i]?.[1] ?? 0) / sum); }
    this.part.push(part);
    return this.part.length - 1;
  }
  tri(a: number, b: number, c: number): void { this.index.push(a, b, c); }
  done(): Skin { return { position: new Float32Array(this.position), normal: new Float32Array(this.normal), bone: new Uint8Array(this.bone), weight: new Float32Array(this.weight), part: this.part, index: this.index }; }
}

/** Surface nets: one point per crossed cell, slid on to the surface, so even a coarse skin is smooth. */
function flesh(out: Sheet, h: number): void {
  const x0 = -0.0045 - Math.ceil(0.115 / h) * h, y0 = -0.012, z0 = -0.545, nx = Math.ceil(-x0 * 2 / h) + 1, ny = Math.ceil(0.46 / h) + 1, nz = Math.ceil(0.885 / h) + 1;
  const f = new Float32Array(nx * ny * nz), id = (i: number, j: number, k: number) => i + nx * (j + ny * k), made = new Int32Array(f.length).fill(-1);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) f[id(i, j, k)] = solid(x0 + i * h, y0 + j * h, z0 + k * h);
  const grad = (p: V): V => { const e = 0.0015; return [solid(p[0] + e, p[1], p[2]) - solid(p[0] - e, p[1], p[2]), solid(p[0], p[1] + e, p[2]) - solid(p[0], p[1] - e, p[2]), solid(p[0], p[1], p[2] + e) - solid(p[0], p[1], p[2] - e)]; };
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let n = 0; const p: V = [0, 0, 0];
    for (let e = 0; e < 12; e++) {
      const [a, b] = EDGES[e], fa = f[id(i + (a & 1), j + (a >> 1 & 1), k + (a >> 2))], fb = f[id(i + (b & 1), j + (b >> 1 & 1), k + (b >> 2))];
      if (fa < 0 === fb < 0) continue;
      const t = fa / (fa - fb); n++;
      for (let q = 0; q < 3; q++) { const u = a >> q & 1, v = b >> q & 1; p[q] += u + (v - u) * t; }
    }
    if (!n) continue;
    const w: V = [x0 + (i + p[0] / n) * h, y0 + (j + p[1] / n) * h, z0 + (k + p[2] / n) * h];
    let g = grad(w);
    for (let it = 0; it < 3; it++) { const l = Math.hypot(...g) || 1, d = Math.max(-h * 0.5, Math.min(h * 0.5, solid(...w))); for (let q = 0; q < 3; q++) w[q] -= g[q] / l * d; g = grad(w); }
    made[id(i, j, k)] = out.point(w, g, ...bonesAt(w));
  }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    // Cut each square along its shorter side, which follows the limbs.
    const far = (m: number, n: number) => Math.hypot(...[0, 1, 2].map((q) => out.position[m * 3 + q] - out.position[n * 3 + q])), l = far(a, c) <= far(b, d) ? [a, b, c, a, c, d] : [b, c, d, b, d, a];
    for (let t = 0; t < 6; t += 3) if (flip) out.tri(l[t], l[t + 2], l[t + 1]); else out.tri(l[t], l[t + 1], l[t + 2]);
  };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = f[id(i, j, k)] < 0, m = (a: number, b: number, c: number) => made[id(i - a, j - b, k - c)];
    if (o !== f[id(i + 1, j, k)] < 0) quad(m(0, 1, 1), m(0, 0, 1), m(0, 0, 0), m(0, 1, 0), !o);
    if (o !== f[id(i, j + 1, k)] < 0) quad(m(1, 0, 1), m(1, 0, 0), m(0, 0, 0), m(0, 0, 1), !o);
    if (o !== f[id(i, j, k + 1)] < 0) quad(m(1, 1, 0), m(0, 1, 0), m(0, 0, 0), m(1, 0, 0), !o);
  }
}
const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];

/** Near shapes share a bit of skin by how close each is, so joints bend like joints. */
function bonesAt(p: V): [[number, number][], Part] {
  const d = shapes.map((s) => shapeDist(s, ...p)), least = Math.min(...d), first = shapes[d.indexOf(least)], sum = new Map<number, number>();
  // One leg never drags the other.
  shapes.forEach((s, i) => { if (s.group && first.group && s.group !== first.group) return; const w = Math.exp(-(d[i] - least) / ((s.soft + first.soft) / 2)); if (w > 0.02) sum.set(s.bone, (sum.get(s.bone) ?? 0) + w); });
  return [[...sum].sort((a, b) => b[1] - a[1]).slice(0, 4), first.part];
}

/* ---------- Face ---------- */
const rx = (v: V, a: number): V => { const c = Math.cos(a), s = Math.sin(a); return [v[0], c * v[1] - s * v[2], s * v[1] + c * v[2]]; };
const ry = (v: V, a: number): V => { const c = Math.cos(a), s = Math.sin(a); return [c * v[0] + s * v[2], v[1], -s * v[0] + c * v[2]]; };
const rz = (v: V, a: number): V => { const c = Math.cos(a), s = Math.sin(a); return [c * v[0] - s * v[1], s * v[0] + c * v[1], v[2]]; };
const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

/** Part of a ball, in rings from the pole outwards. `turn` places the pole, which starts at +z. */
function dome(out: Sheet, c: V, r: number, rings: number[], sides: number, bone: Bone, part: Part, turn: (v: V) => V, squash: V = [1, 1, 1]): void {
  const b: [number, number][] = [[B[bone], 1]], tip = turn([0, 0, r * squash[2]]), ids: number[][] = [[out.point(add(c, tip), turn([0, 0, 1]), b, part)]];
  for (const a of rings) ids.push(Array.from({ length: sides }, (_, i) => { const q = i / sides * Math.PI * 2, n: V = [Math.sin(a) * Math.cos(q), Math.sin(a) * Math.sin(q), Math.cos(a)]; return out.point(add(c, turn([n[0] * r * squash[0], n[1] * r * squash[1], n[2] * r * squash[2]])), turn(n), b, part); }));
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    out.tri(ids[0][0], ids[1][i], ids[1][j]);
    for (let k = 1; k < rings.length; k++) { out.tri(ids[k][i], ids[k + 1][i], ids[k + 1][j]); out.tri(ids[k][i], ids[k + 1][j], ids[k][j]); }
  }
}
function ear(out: Sheet, s: number, fine: boolean): void {
  const n = fine ? 6 : 3, m = fine ? 5 : 3, base: V = [s * 0.056, 0.388, 0.206], bone = s > 0 ? 'earL' : 'earR', place = (v: V): V => add(base, ry(rz(rx(v, -0.1), -s * 0.4), s * 0.3));
  const sheets = [false, true].map((inner) => {
    const rows: number[][] = [];
    for (let j = 0; j <= m; j++) rows.push(Array.from({ length: n + 1 }, (_, i) => {
      const u = i / n * 2 - 1, v = j / m, wide = 0.046 * Math.sqrt(1 - v ** 1.35) * (1 - 0.42 * v) * (inner ? 0.7 : 1) + 0.0012, back = -0.03 * (1 - u * u) * (1 - v * 0.75) + (inner ? 0.0075 * (1 - v * 0.6) : 0), y = v * (inner ? 0.083 : 0.094) - 0.018;
      const nrm: V = inner ? [-u * 0.6, 0.1, 0.8] : [u * 1.05, 0.25, -0.9 + 0.75 * u * u];
      return out.point(place([u * wide, y, back - 0.012 * v * v]), add(place(nrm), base, -1), [[B[bone], 1], [B.head, j ? 0 : 0.8]], inner ? 'earIn' : 'earOut');
    }));
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
      const [a, b, c, d] = [rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]];
      if (inner) { out.tri(a, b, c); out.tri(a, c, d); } else { out.tri(a, c, b); out.tri(a, d, c); }
    }
    return rows;
  });
  // A furry rim joins back and front, with points of its own so the pink stops at the edge.
  const edge = (rows: number[][]) => [...rows.map((r) => r[0]), ...rows.map((r) => r[n]).reverse()], [back, front] = sheets.map(edge);
  const own = (i: number, z: number) => { const o = i * 3, p = out.position; return out.point([p[o], p[o + 1], p[o + 2]], [s * 0.2, 0.3, z], [[B[bone], 1]], 'earOut'); }, a = back.map((i) => own(i, 0.5)), b = front.map((i) => own(i, 1));
  for (let i = 0; i < a.length - 1; i++) { out.tri(a[i], b[i + 1], a[i + 1]); out.tri(a[i], b[i], b[i + 1]); }
}
/** A thin hair or line through points, as a ribbon seen from both sides. */
function strand(out: Sheet, pts: V[], w: number, bone: Bone, part: Part, tip = 0.15): void {
  const ids = pts.map((p, i) => { const q = pts[Math.min(pts.length - 1, i + 1)], o = pts[Math.max(0, i - 1)], d: V = [q[0] - o[0], q[1] - o[1], q[2] - o[2]], l = Math.hypot(...d), k = w * (1 - (1 - tip) * i / (pts.length - 1)) / l, side: V = [-d[1] * k, d[0] * k, 0]; return [out.point(add(p, side), [0, 0.3, 1], [[B[bone], 1]], part), out.point(add(p, side, -1), [0, 0.3, 1], [[B[bone], 1]], part)]; });
  for (let i = 0; i < ids.length - 1; i++) { const [a, b] = ids[i], [c, d] = ids[i + 1]; out.tri(a, b, d); out.tri(a, d, c); out.tri(a, d, b); out.tri(a, c, d); }
}
function face(out: Sheet, fine: boolean): void {
  for (const s of [1, -1]) {
    const q = s > 0 ? 'L' : 'R', c = P[`eye${q}`], turn = (v: V) => ry(rx(v, EYE.tilt), s * EYE.out), n = fine ? 16 : 9;
    ear(out, s, fine);
    dome(out, c, EYE.r, fine ? [0.7, 1.05, 1.3] : [0.8, 1.3], n, `eye${q}`, 'eye', turn);
    dome(out, c, EYE.r + 0.0013, fine ? [0.38, PUPIL] : [PUPIL], n, `pupil${q}`, 'pupil', (v) => v);
    dome(out, add(c, turn(rx(ry([0, 0, EYE.r + 0.002], -0.3), -0.36))), 0.0052, [Math.PI / 2], fine ? 8 : 5, `eye${q}`, 'glint', (v) => turn(rx(ry([v[0], v[1], v[2] * 0.12], -0.3), -0.36)));
    if (fine) {
      // Half shells that roll over the eye. Open, they are tucked away inside the head.
      const half = (up: boolean) => (v: V): V => turn(rx(v, up ? -Math.PI / 2 : Math.PI / 2));
      dome(out, c, EYE.r + 0.0032, [0.6, 1.15, 1.56], 12, `lid${q}`, 'lid', half(true));
      dome(out, c, EYE.r + 0.0028, [0.8, 1.56], 12, `under${q}`, 'lid', half(false));
      for (const [i, y] of [0.008, -0.001, -0.009].entries()) strand(out, [0, 0.4, 0.75, 1].map((t): V => [s * (0.026 + t * 0.082), 0.3215 + y * (1 + t * 2.6) - t * t * 0.012, 0.311 - t * t * 0.046 + i * 0.001]), 0.0007, 'head', 'whisker');
      strand(out, [[0, 0.3255, 0.3172], [s * 0.001, 0.3155, 0.3155], [s * 0.0065, 0.3105, 0.3135], [s * 0.014, 0.3105, 0.3105], [s * 0.0195, 0.3145, 0.307]], 0.00125, 'head', 'mouth', 0.6);
    }
  }
  // A nose like a small rounded heart: wide on top, narrow below.
  const c: V = [0, 0.331, 0.313], rings = fine ? [0.5, 1, 1.5] : [1.4];
  dome(out, c, 0.0105, rings, fine ? 12 : 6, 'head', 'nose', (v) => rx([v[0] * (1 + v[1] * 34) * 1.02, v[1] * 0.68, v[2] * 0.62], -0.22));
}

const made = new Map<number, Skin>();
/** `level` 0 is the cat up close, 1 the one across the water. */
export function catSkin(level: 0 | 1): Skin {
  let s = made.get(level);
  if (!s) { const out = new Sheet(); flesh(out, level ? 0.028 : 0.0195); face(out, !level); s = out.done(); made.set(level, s); }
  return s;
}
/** A band round the neck, following the fur, with a small round tag. Two bones, so it sits still when the head turns. */
export function collarSkin(): Skin & { slot: number[] } {
  const out = new Sheet(), slot: number[] = [], sides = 22, mid: V = [0, 0.262, 0.157], tilt = 0.6, ring = [[-0.008, 0.0], [-0.006, 0.0042], [0.006, 0.0042], [0.008, 0]];
  const rows = Array.from({ length: sides }, (_, i) => {
    const a = i / sides * Math.PI * 2, dir = rx([Math.sin(a), 0, Math.cos(a)], tilt), axis = rx([0, 1, 0], tilt);
    let r = 0.02; while (r < 0.12 && solid(mid[0] + dir[0] * r, mid[1] + dir[1] * r, mid[2] + dir[2] * r) < 0) r += 0.001;
    return ring.map(([h, o]) => { slot.push(0); return out.point(add(add(mid, dir, r - 0.0005 + o), axis, h), add(dir, axis, h * 60), [[B.neck, 0.8], [B.chest, 0.2]], 'trunk'); });
  });
  rows.forEach((p, i) => { const q = rows[(i + 1) % sides]; for (let k = 0; k < 3; k++) { out.tri(p[k], q[k], q[k + 1]); out.tri(p[k], q[k + 1], p[k + 1]); } });
  const front = rows[0][1], c: V = [0, out.position[front * 3 + 1] - 0.014, out.position[front * 3 + 2] + 0.003];
  for (const flip of [0, Math.PI]) dome(out, c, 0.0105, [0.6, 1.2, Math.PI / 2], 12, 'neck', 'trunk', (v) => ry(rx([v[0], v[1], v[2] * 0.3], -0.25), flip));
  while (slot.length < out.part.length) slot.push(1);
  return { ...out.done(), slot };
}
