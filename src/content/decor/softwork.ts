import { BufferGeometry, CatmullRomCurve3, Float32BufferAttribute, ShapeUtils, TubeGeometry, Vector2, Vector3 } from 'three';
import type { Kit, PartOptions } from '@/art/contracts';
import { place } from '@/art/parts';
import { roundBox, Tris } from '@/art/shapes';
import type { Use } from '@/data/defs';

/** Shapes shared by the second set of furniture: curved boards, buttoned cloth, woven baskets and hanging drapes. */
export type Vec = [number, number, number];
export type Pt = [number, number];
type Colour = PartOptions['colour'];
const TAU = Math.PI * 2;

export const seat = (id: string, x: number, z: number, y: number, extra: Partial<Use> = {}): Use =>
  ({ id, label: 'Sit down', anim: 'sit-relax', spot: { x, z, y }, face: 0, gives: { rest: 14 }, minutes: 60, fromChair: false, ...extra });

/** Polygon whose corners are rounded by their own radius: [x, y, r]. */
export function poly(corners: [number, number, number?][], n = 4): Pt[] {
  return corners.flatMap(([x, y, r = 0], i) => {
    if (r < 1e-4) return [[x, y] as Pt];
    const a = corners[(i + corners.length - 1) % corners.length], b = corners[(i + 1) % corners.length];
    const cut = (q: [number, number, number?]): Pt => { const l = Math.hypot(q[0] - x, q[1] - y), t = Math.min(r, l * 0.499) / l; return [x + (q[0] - x) * t, y + (q[1] - y) * t]; };
    const p = cut(a), q = cut(b);
    return Array.from({ length: n + 1 }, (_, k): Pt => { const t = k / n, u = 1 - t; return [u * u * p[0] + 2 * u * t * x + t * t * q[0], u * u * p[1] + 2 * u * t * y + t * t * q[1]]; });
  });
}

function mesh(pos: number[], index: number[]): BufferGeometry {
  const g = new BufferGeometry(); let vol = 0;
  const p = (i: number, k: number) => pos[i * 3 + k];
  for (let i = 0; i < index.length; i += 3) { const [a, b, c] = [index[i], index[i + 1], index[i + 2]]; vol += p(a, 0) * (p(b, 1) * p(c, 2) - p(b, 2) * p(c, 1)) + p(a, 1) * (p(b, 2) * p(c, 0) - p(b, 0) * p(c, 2)) + p(a, 2) * (p(b, 0) * p(c, 1) - p(b, 1) * p(c, 0)); }
  if (vol < 0) for (let i = 0; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]];
  g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals();
  return g;
}

/** Skin over a stack of closed rings, all with the same number of points. The ends are fanned shut. */
export function loft(rings: Vec[][], caps = true): BufferGeometry {
  const n = rings[0].length, pos = rings.flat(2), index: number[] = [];
  for (let r = 1; r < rings.length; r++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = (r - 1) * n, b = r * n; index.push(a + i, a + j, b + j, a + i, b + j, b + i); }
  if (caps) for (const [r, flip] of [[0, true], [rings.length - 1, false]] as const) {
    const c = pos.length / 3, mid = [0, 1, 2].map((k) => rings[r].reduce((s, p) => s + p[k], 0) / n); pos.push(...mid);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = r * n; if (flip) index.push(c, a + j, a + i); else index.push(c, a + i, a + j); }
  }
  return mesh(pos, index);
}
/** Loft whose rings are the same closed curve scaled as it rises: [height, scale x, scale z, shift x, shift z]. */
export const rise = (sides: number, r: (a: number, t: number) => number, steps: number[][], caps = true): BufferGeometry =>
  loft(steps.map(([y, sx, sz, ox = 0, oz = 0], s) => Array.from({ length: sides }, (_, i): Vec => { const a = (i / sides) * TAU, q = r(a, s / (steps.length - 1)); return [Math.sin(a) * q * sx + ox, y, Math.cos(a) * q * sz + oz]; })), caps);

/** An outline moved inwards by `by`. It has to run anticlockwise. */
export function shrink(out: Pt[], by: number): Pt[] {
  const n = out.length;
  return out.map((p, i): Pt => { const a = out[(i + n - 1) % n], b = out[(i + 1) % n], d1 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, d2 = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1, x = (p[1] - a[1]) / d1 + (b[1] - p[1]) / d2, y = -(p[0] - a[0]) / d1 - (b[0] - p[0]) / d2, l = Math.hypot(x, y) || 1; return [p[0] - (x / l) * by, p[1] - (y / l) * by]; });
}
/** A board or pad cut to an outline in xy, with softly rolled edges. Give the outline rounded corners. */
export function slab(outline: Pt[], depth: number, r = 0.02, seg = 2): BufferGeometry {
  const n = outline.length, area = ShapeUtils.area(outline.map((p) => new Vector2(...p))), out = area > 0 ? outline : [...outline].reverse();
  const ring = (inset: number, z: number) => shrink(out, inset).map(([x, y]): Vec => [x, y, z]), h = depth / 2, rings: Vec[][] = [];
  for (const s of [-1, 1]) for (let k = 0; k <= seg; k++) { const a = ((s < 0 ? k : seg - k) / seg) * Math.PI / 2; rings.push(ring(r * (1 - Math.sin(a)), s * (h - r * (1 - Math.cos(a))))); }
  const pos = rings.flat(2), index: number[] = [];
  for (let q = 1; q < rings.length; q++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = (q - 1) * n, b = q * n; index.push(a + i, a + j, b + j, a + i, b + j, b + i); }
  const cap = ShapeUtils.triangulateShape(rings[0].map((p) => new Vector2(p[0], p[1])), []), last = (rings.length - 1) * n;
  for (const [a, b, c] of cap) index.push(a, c, b, last + a, last + b, last + c);
  return mesh(pos, index);
}
/** The same board standing across the x axis, so its outline reads as [z, y]. */
export const sideOn = (at: Vec, rot: Vec = [0, 0, 0]) => place(at, [rot[0], rot[1] - Math.PI / 2, rot[2]], 'YXZ');

/**
 * Deep-buttoned cloth facing +z, w by h, centred on the origin. Folds run from button to button.
 * `warp` bends the finished panel. Returns where the buttons go.
 */
export function buttoned(k: Kit, w: number, h: number, step: number, deep: number, o: PartOptions, button: Colour, warp: (x: number, y: number, z: number) => Vec = (x, y, z) => [x, y, z]): void {
  const nx = 2 * Math.max(1, Math.round(w / step)), ny = Math.max(2, Math.round((h / step) * 2)), n = nx * ny > 45 ? 2 : 3, W = nx * n, H = ny * n, pos: number[] = [], index: number[] = [];
  for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) {
    const u = i / n, v = j / n, z = deep * Math.abs(Math.sin(((u + v) / 2) * Math.PI) * Math.sin(((u - v) / 2) * Math.PI)) ** 0.55;
    pos.push(...warp((i / W - 0.5) * w, (j / H - 0.5) * h, z));
  }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const a = j * (W + 1) + i, b = a + 1, c = b + W + 1, d = a + W + 1;
    if ((Math.floor(i / n) + Math.floor(j / n)) % 2) index.push(a, b, d, b, c, d); else index.push(a, b, c, a, c, d);
  }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals(); k.geometry(g, o);
  for (let j = 1; j < ny; j++) for (let i = 1; i < nx; i++) if (!((i + j) % 2)) { const p = warp((i / nx - 0.5) * w, (j / ny - 0.5) * h, 0.001); k.lathe([[0.015, 0], [0.013, 0.007], [0, 0.011]], p, { surface: 'fabric', colour: button, sides: 6, rot: [Math.PI / 2, 0, 0], matrix: o.matrix }); }
}

/** Woven sides: one strand lies over the next, so squares of two tones alternate. `at` is the centre of the base. */
export function weave(k: Kit, plan: (a: number) => number, h: number, flare: number, at: Vec, colour: Colour, sides = 30, rows = 9, squash = 1): void {
  const ring = Array.from({ length: rows + 1 }, (_, j) => Array.from({ length: sides + 1 }, (_, i): Vec => { const a = ((i - 0.5) / sides) * TAU, r = plan(a) * (1 + flare * (j / rows - 1)); return [Math.sin(a) * r, (j / rows) * h, Math.cos(a) * r * squash]; }));
  for (const tone of [0, 1]) {
    const t = new Tris();
    for (let j = 0; j < rows; j++) for (let i = 0; i < sides; i++) {
      if ((i + j) % 2 !== tone) continue;
      const a = ring[j][i], b = ring[j][i + 1], c = ring[j + 1][i + 1], d = ring[j + 1][i], out = (p: Vec, tip: number): Vec => { const l = Math.hypot(p[0], p[2] / squash) || 1; return [p[0] / l, tip, p[2] / squash / l]; };
      // Tilted normals round each strand off without spending triangles on it.
      t.quad(a, b, c, d, out(a, -0.35), out(b, -0.35), out(c, 0.45), out(d, 0.45));
    }
    k.geometry(t.build(), { surface: 'fabric', colour, shade: tone ? -0.2 : 0.04, matrix: place(at) });
  }
}
/** A front panel whose print carries on from its neighbours, so a picture can run right across a row of drawers. */
export const panel = (k: Kit, size: Vec, at: Vec, o: PartOptions): void => void k.geometry(roundBox(size, o.round ?? 0.005, 1).translate(...at), { print: true, ...o });
/** Rounded square of half-width `hw` as a polar curve, for baskets and pouffes. */
export const squircle = (hw: number, power = 5) => (a: number): number => hw / (Math.abs(Math.sin(a)) ** power + Math.abs(Math.cos(a)) ** power) ** (1 / power);

/** Box basket with a rolled rim, for shelves. `at` is the centre of its floor; w along x, d along z. */
export function basket(k: Kit, w: number, d: number, h: number, at: Vec, colour: Colour): void {
  weave(k, squircle(w / 2 - 0.006, 7), h - 0.008, 0.07, at, colour, 26, 5, d / w);
  k.geometry(rise(16, squircle(w / 2, 7), [[0, 0.97, 0.97], [0.012, 1.01, 1.01], [0.02, 0.97, 0.97]].map(([y, a, b]) => [y, a, (b * d) / w])), { surface: 'fabric', colour, shade: -0.12, matrix: place([at[0], at[1] + h - 0.02, at[2]]) });
}

/**
 * Gathered cloth falling from y = 0, running along x and `half` long each way. It has two sides and closed ends.
 * `tie` 0..1 pulls it in at `waist` (0..1 of the way down).
 */
export function gathered(h: number, half: number, deep: number, folds: number, waist = 0.5, tie = 0): BufferGeometry {
  const n = folds * 4, thick = 0.005, tied = tie > 0.02, levels = tied ? [0, waist * 0.6, waist, waist + 0.1, 1] : [0, 1];
  const uv: number[] = [], g = loft(levels.map((t) => {
    const pull = tied ? 1 - tie * Math.exp(-(((t - waist) / 0.2) ** 2)) : 1, wide = half * pull * (0.94 + 0.06 * t), fold = deep * (0.7 + 0.3 * t) * (0.75 + 0.25 * pull);
    const line = (s: number) => Array.from({ length: n + 1 }, (_, i): Vec => { const u = (i / n) * 2 - 1; return [u * wide, -t * h, fold * Math.cos(u * Math.PI * folds) + s * thick]; });
    // The print follows the cloth round its folds.
    let run = 0; const ring = [...line(1), ...line(-1).reverse()], us = ring.map((p, i) => { if (i && i <= n) run += Math.hypot((half * 2) / n, p[2] - ring[i - 1][2]); return i <= n ? run : 0; });
    ring.forEach((p, i) => uv.push(us[i <= n ? i : 2 * n + 1 - i], p[1]));
    return ring;
  }), false);
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); return g;
}
/** Turned foot, wider at the shoulder. */
export const bun = (k: Kit, x: number, z: number, h: number, r: number, colour: Colour): void => void k.lathe([[0, 0], [r * 0.62, 0], [r, h * 0.36], [r * 0.62, h * 0.72], [r * 0.95, h]], [x, 0, z], { surface: 'wood', colour, sides: 8 });
/** Splayed peg leg. */
export const peg = (k: Kit, x: number, z: number, h: number, colour: Colour, splay = 0.05, r = 0.018): void => void k.geometry(loft([[0, r * 0.62, 1], [h, r, 0]].map(([y, q, o]) => Array.from({ length: 9 }, (_, i): Vec => { const a = (i / 9) * TAU; return [x + Math.sign(x) * splay * o + Math.sin(a) * q, y, z + Math.sign(z) * splay * 0.6 * o + Math.cos(a) * q]; }))), { surface: 'wood', colour });
/** Piping: a thin cord through points, with only as many joints as asked for. */
export const cord = (k: Kit, points: Vec[], r: number, joints: number, o: PartOptions, sides = 5): void => void k.geometry(new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, 'centripetal'), joints, r, sides), o);

/** One stitched panel of a round, stuffed thing, from the bottom (t = 0) to the top (t = 1). Neighbours meet in a crisp seam. */
export function gore(at: (a: number, t: number) => Vec, a0: number, a1: number, cols: number, rows: number): BufferGeometry {
  const pos: number[] = [], index: number[] = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) pos.push(...at(a0 + ((a1 - a0) * i) / cols, j / rows));
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = j * (cols + 1) + i, b = a + 1, c = b + cols + 1, d = a + cols + 1; index.push(a, b, c, a, c, d); }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals();
  return g;
}
