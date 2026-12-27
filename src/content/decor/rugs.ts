import type { Kit, PartOptions } from '@/art/contracts';
import { piece, sized, val } from '@/art/piece';
import { Tris } from '@/art/shapes';
import { look } from '@/data/palette';

type P = [number, number];
const H = 0.02, TAU = Math.PI * 2;
type Colour = PartOptions['colour'];
/** Loop of n points round the middle. */
const loop = (n: number, f: (a: number, i: number) => P): P[] => Array.from({ length: n }, (_, i) => f((i / n) * TAU, i));
const grow = (l: P[], by: number): P[] => l.map(([x, z]) => { const d = Math.hypot(x, z), q = Math.max(0.05, 1 + by / d); return [x * q, z * q]; });
/** Flat felt between two loops with matching points, or filled when there is no inner one. `edge` drops a soft side to the floor. */
function felt(k: Kit, outer: P[], inner: P[] | null, y: number, o: PartOptions, edge = false): void {
  const t = new Tris(), n = outer.length, up: [number, number, number] = [0, 1, 0], v = ([x, z]: P, h = y): [number, number, number] => [x, h, z], out = edge ? grow(outer, -0.007) : outer;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    if (inner) t.quad(v(out[i]), v(out[j]), v(inner[j]), v(inner[i]), up); else t.tri([0, y, 0], v(out[i]), v(out[j]), up);
    if (!edge) continue;
    const a = outer[(i + n - 1) % n], b = outer[(i + 2) % n], side = (p: P, q: P): [number, number, number] => { const x = p[1] - q[1], z = q[0] - p[0], l = Math.hypot(x, z), s = x * p[0] + z * p[1] < 0 ? -1 : 1; return [(x / l) * s, 0.25, (z / l) * s]; }, n0 = side(a, outer[j]), n1 = side(outer[i], b);
    t.quad(v(out[i]), v(out[j]), v(outer[j], y - 0.006), v(outer[i], y - 0.006), up, up, n1, n0); t.quad(v(outer[i], y - 0.006), v(outer[j], y - 0.006), v(outer[j], 0), v(outer[i], 0), n0, n1, n1, n0);
  }
  k.geometry(t.build(), o);
}
const cloth = (colour: Colour, shade = 0, print = false): PartOptions => ({ surface: 'fabric', colour, shade, print });
/** Knotted tassels in a row or round an edge. */
function tassel(k: Kit, at: P, dir: P, l: number, colour: Colour, shade: number): void {
  const t = new Tris(), s: P = [-dir[1], dir[0]], q = (a: number, b: number, y: number): [number, number, number] => [at[0] + dir[0] * a + s[0] * b, y, at[1] + dir[1] * a + s[1] * b], up: [number, number, number] = [0, 1, 0];
  t.quad(q(-0.004, -0.005, 0.013), q(-0.004, 0.005, 0.013), q(l * 0.35, 0.007, 0.012), q(l * 0.35, -0.007, 0.012), up); t.quad(q(l * 0.35, -0.007, 0.012), q(l * 0.35, 0.007, 0.012), q(l, 0.012, 0.004), q(l, -0.012, 0.004), up);
  k.geometry(t.build(), { surface: 'fabric', colour, shade });
}

const round = (s: Record<string, number>) => { const w = 1.1 + 1.7 * val(s, 'size'); return { w, d: w, h: H }; };
piece({
  id: 'rug-round', name: 'Round rug', category: 'rugs', mount: 'rug', price: 42,
  parts: ['Rug', 'Pattern', 'Border'], look: look('cream', 'coral', 'tide'), printable: true, printSlot: 1, ...sized(round),
  sliders: [{ id: 'size', name: 'Size', def: 0.5 }, { id: 'border', name: 'Border', def: 0.35, low: 'Thin', high: 'Wide' }, { id: 'fringe', name: 'Fringe', def: 0.4, low: 'None', high: 'Shaggy' }], tags: ['soft'],
}, (k) => {
  const R = round(k.look.shape).w / 2, f = k.s('fringe'), fl = f > 0.05 ? 0.03 + 0.05 * f : 0, r = R - fl, b = 0.03 + k.s('border') * r * 0.26, n = 64, ring = (q: number) => loop(n, (a) => [Math.sin(a) * q, Math.cos(a) * q]);
  felt(k, ring(r), ring(r - b), H, cloth(2), true);
  // A thin ring in the pattern colour sits between, so there is always a pattern even with a plain cloth.
  const line = 0.018 + 0.02 * r; felt(k, ring(r - b), ring(r - b - line), H, cloth(1)); felt(k, ring(r - b - line), ring(r - b - line * 2), H, cloth(0, 0, true)); felt(k, ring(r - b - line * 2), ring(r - b - line * 2.5), H, cloth(1)); felt(k, ring(r - b - line * 2.5), null, H, cloth(0, 0, true));
  if (fl) { const m = Math.round((TAU * r) / 0.035); for (let i = 0; i < m; i++) { const a = (i / m) * TAU; tassel(k, [Math.sin(a) * r, Math.cos(a) * r], [Math.sin(a), Math.cos(a)], fl, 2, i % 2 ? 0.08 : -0.04); } }
});

const run = (s: Record<string, number>) => ({ w: 0.6 + 0.4 * val(s, 'width'), d: 1.5 + 2.3 * val(s, 'length'), h: H });
piece({
  id: 'rug-runner', name: 'Hall runner', category: 'rugs', mount: 'rug', price: 36,
  parts: ['Rug', 'Stripes', 'Tassels'], look: look('tide', 'cream', 'marigold'), printable: true, printSlot: 1, ...sized(run),
  sliders: [{ id: 'length', name: 'Length', def: 0.4 }, { id: 'width', name: 'Width', def: 0.4 }, { id: 'stripes', name: 'End stripes', def: 0.5, low: 'One', high: 'Lots' }], tags: ['soft'],
}, (k) => {
  const { w, d } = run(k.look.shape), fl = 0.075, L = d - fl * 2, n = 1 + Math.round(k.s('stripes') * 5), f = { surface: 'fabric', round: 0.004 } as const, m = Math.round(w / 0.038), widths = [0.07, 0.022, 0.045, 0.022, 0.07, 0.022];
  let z = L / 2;
  const band = (deep: number, colour: 0 | 1 | 2, print = false) => { for (const s of [-1, 1]) k.box([w, H, deep], [0, H / 2, s * (z - deep / 2)], { ...f, round: 0, colour, print }); z -= deep; };
  band(0.03, 2); band(0.035, 0);
  for (let i = 0; i < n; i++) { band(widths[i], i % 2 ? 2 : 1); band(0.03, 0); }
  k.box([w, H, z * 2], [0, H / 2, 0], { ...f, round: 0, colour: 0, print: true });
  for (const s of [-1, 1]) { k.box([0.012, 0.004, L - 0.06], [s * (w / 2 - 0.03), H, 0], { ...f, round: 0, colour: 1 }); for (let i = 0; i < m; i++) tassel(k, [(i - (m - 1) / 2) * (w - 0.024) / (m - 1), s * L / 2], [0, s], fl, 2, i % 2 ? 0.08 : -0.05); }
});

const oval = (s: Record<string, number>) => { const w = 1.2 + 1.5 * val(s, 'size'); return { w, d: w * (1 - 0.45 * val(s, 'oval')), h: 0.024 }; };
/** Coiled plait: each ring is a row of slanted strands, light and dark in turn. */
piece({
  id: 'rug-braided', name: 'Plaited rug', category: 'rugs', mount: 'rug', price: 48,
  parts: ['First plait', 'Second plait', 'Third plait'], look: look('harbour', 'cream', 'coral'), ...sized(oval),
  sliders: [{ id: 'size', name: 'Size', def: 0.5 }, { id: 'oval', name: 'Shape', def: 0.7, low: 'Round', high: 'Long oval' }, { id: 'plait', name: 'Plait', def: 0.5, low: 'Fine', high: 'Chunky' }], tags: ['soft'],
}, (k) => {
  const { w, d } = oval(k.look.shape), rings = Math.round(11 - 4 * k.s('plait')), half = (w - d) / 2, b = d / 2 / (rings - 0.4);
  // Rings are ovals with straight sides, which is how a sewn coil really grows.
  const at = (s: number, r: number): { p: P; n: P } => { const L = half * 4 + TAU * r; let q = (((s % 1) + 1) % 1) * L; if (q < half * 2) return { p: [-half + q, r], n: [0, 1] }; q -= half * 2; if (q < Math.PI * r) { const a = q / r; return { p: [half + Math.sin(a) * r, Math.cos(a) * r], n: [Math.sin(a), Math.cos(a)] }; } q -= Math.PI * r; if (q < half * 2) return { p: [half - q, -r], n: [0, -1] }; const a = (q - half * 2) / r + Math.PI; return { p: [-half + Math.sin(a) * r, Math.cos(a) * r], n: [Math.sin(a), Math.cos(a)] }; };
  const COLOURS = [0, 0, 1, 0, 2, 2, 1] as const;
  let total = 0; for (let i = 0; i < rings; i++) total += half * 4 + TAU * (i + 0.5) * b;
  for (let i = 0; i < rings; i++) {
    const r1 = d / 2 - i * b, r0 = Math.max(0.001, r1 - b), mid = (r0 + r1) / 2, L = half * 4 + TAU * mid, n = Math.max(6, Math.round((400 * L) / total / 2) * 2), sets = [new Tris(), new Tris()], slant = 0.55 / n;
    for (let j = 0; j < n; j++) {
      const v = (s: number, r: number, y: number): [number, number, number] => { const q = at(s, r).p; return [q[0], y, q[1]]; }, nn = (s: number, e: number): [number, number, number] => { const q = at(s, mid).n; return [q[0] * e, 0.8, q[1] * e]; }, s0 = j / n, s1 = (j + 1) / n, t = sets[j % 2], y = 0.024;
      t.quad(v(s0 - slant, r0, 0.013), v(s1 - slant, r0, 0.013), v(s1, mid, y), v(s0, mid, y), nn(s0, -0.75), nn(s1, -0.75), [0, 1, 0], [0, 1, 0]); t.quad(v(s0, mid, y), v(s1, mid, y), v(s1 - slant, r1, i ? 0.013 : 0.002), v(s0 - slant, r1, i ? 0.013 : 0.002), [0, 1, 0], [0, 1, 0], nn(s1, 0.75), nn(s0, 0.75));
    }
    sets.forEach((t, j) => k.geometry(t.build(), cloth(COLOURS[(i + 7) % 7], j ? 0.1 : -0.14)));
  }
});

/** The shapes a cut rug can take: outline by angle (0 faces the front), and the lines drawn on it. */
const SHAPES = 4, stop = (s: Record<string, number>) => Math.min(SHAPES - 1, Math.floor(val(s, 'shape') * (SHAPES - 0.001)));
const cut = (s: Record<string, number>) => { const w = 1.1 + 1.6 * val(s, 'size'); return { w, d: w * [1, 0.86, 0.66, 0.72][stop(s)], h: H }; };
piece({
  id: 'rug-shaped', name: 'Cut-out rug', category: 'rugs', mount: 'rug', price: 54,
  parts: ['Rug', 'Lines', 'Edge'], look: look('blush', 'white', 'salmon'), printable: true, printSlot: 1, ...sized(cut),
  sliders: [{ id: 'shape', name: 'Shape', def: 0.4, low: 'Flower, shell', high: 'Wave, cloud' }, { id: 'size', name: 'Size', def: 0.45 }, { id: 'edge', name: 'Edge', def: 0.5, low: 'Gentle', high: 'Deep' }], tags: ['soft'],
}, (k) => {
  const { w, d } = cut(k.look.shape), kind = stop(k.look.shape), e = k.s('edge'), n = 120, lobe = (x: number) => Math.abs(Math.sin(x)) ** 0.8, lines: { a: P; b: P; t: number }[] = [];
  let shape: P[];
  if (kind === 0) shape = loop(n, (a) => { const r = 1 - (0.12 + 0.24 * e) * (1 - lobe(a * 4)); return [Math.sin(a) * r, Math.cos(a) * r]; });
  else if (kind === 1) {
    // A scallop shell: a scalloped fan at the back, straight shoulders, and a small winged foot at the front.
    const fan: P[] = Array.from({ length: 101 }, (_, i) => { const t = i / 100, q = 1.94 - t * 3.88, r = 1 - (0.05 + 0.1 * e) * (1 - lobe(t * Math.PI * 7)); return [Math.sin(q) * r, -Math.cos(q) * r]; }), foot: P[] = [[-0.3, 0.74], [-0.42, 0.84], [-0.4, 0.98], [-0.2, 1.03], [0.2, 1.03], [0.4, 0.98], [0.42, 0.84], [0.3, 0.74]];
    shape = [...fan, ...foot];
  } else if (kind === 2) {
    // Straight ends and two long sides that roll like a swell.
    const waves = 3; shape = loop(n, (_, i) => { const s = (i / n) * 4, side = Math.floor(s), t = s - side, A = 0.05 + 0.1 * e, sw = (x: number) => A * Math.cos(x * Math.PI * waves); return side === 0 ? [t * 2 - 1, 1 - A + sw(t * 2 - 1)] : side === 1 ? [1, (1 - A) * (1 - 2 * t) + sw(1)] : side === 2 ? [1 - t * 2, -1 + A + sw(1 - t * 2)] : [-1, (1 - A) * (2 * t - 1) + sw(-1)]; });
  } else shape = loop(n, (a) => { const puffs = [[0, 0.12, 0.62], [0.52, 0.2, 0.46], [-0.52, 0.22, 0.44], [0.2, -0.3, 0.5], [-0.3, -0.2, 0.44], [0.28, 0.24, 0.42], [-0.26, 0.24, 0.42]], dx = Math.sin(a), dz = Math.cos(a); let r = 0; for (const [x, z, q0] of puffs) { const q = q0 + 0.12 * (1 - e), b = x * dx + z * dz, c = x * x + z * z - q * q, D = b * b - c; if (D > 0) r = Math.max(r, b + Math.sqrt(D)); } return [dx * r, dz * r]; });
  // Fit to the footprint exactly, whatever the lobes did.
  const [x0, x1, z0, z1] = [Math.min(...shape.map((p) => p[0])), Math.max(...shape.map((p) => p[0])), Math.min(...shape.map((p) => p[1])), Math.max(...shape.map((p) => p[1]))];
  shape = shape.map(([x, z]) => [((x - (x0 + x1) / 2) / (x1 - x0)) * w, ((z - (z0 + z1) / 2) / (z1 - z0)) * d]);
  const f = Math.min(w, d);
  // Bands follow the outline at an even width, so step in square to it.
  const mid = (by: number): P[] => shape.map(([x, z], i) => {
    // The swell's corners are too tight for that, so its bands are the same waves set closer in.
    if (kind === 2) { const b = Math.abs(by), side = Math.floor((i / n) * 4), hi = shape[n / 4][1], lo = shape[n / 2][1], c = (hi + lo) / 2; return [x * (1 - (2 * b) / w), side === 0 ? z - b : side === 2 ? z + b : c + (z - c) * (1 - (2 * b) / (hi - lo))]; }
    const m = shape.length, a = shape[(i + m - 1) % m], b = shape[(i + 1) % m], u = (p: P, q: P): P => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l]; }, n0 = u(a, [x, z]), n1 = u([x, z], b), c = Math.max(0.5, 1 + n0[0] * n1[0] + n0[1] * n1[1]); return [x + ((n0[0] + n1[0]) / c) * by, z + ((n0[1] + n1[1]) / c) * by];
  });
  const spin = Math.sign(shape.reduce((t, [x, z], i) => { const q = shape[(i + 1) % shape.length]; return t + x * q[1] - q[0] * z; }, 0)), a = -spin * f * 0.05, b = -spin * f * 0.064;
  felt(k, shape, mid(a), H, cloth(2), true); felt(k, mid(a), mid(b), H, cloth(1)); if (kind !== 2) felt(k, mid(b), null, H, cloth(0, 0, true));
  else { const m = mid(b), t = new Tris(), v = (i: number): [number, number, number] => [m[i][0], H, m[i][1]]; for (let i = 0; i < n / 4; i++) t.quad(v(i), v(i + 1), v(n * 0.75 - i - 1), v(n * 0.75 - i), [0, 1, 0]); k.geometry(t.build(), cloth(0, 0, true)); }
  const line = (pts: P[], t: number) => { for (let i = 1; i < pts.length; i++) lines.push({ a: pts[i - 1], b: pts[i], t }); }, tk = f * 0.013;
  if (kind === 0) { felt(k, loop(28, (q) => [Math.sin(q) * f * 0.13, Math.cos(q) * f * 0.13]), null, H + 0.003, cloth(1)); for (let i = 0; i < 8; i++) { const q = i * Math.PI / 4; line([0.17, 0.27, 0.33].map((r): P => [Math.sin(q) * f * r, Math.cos(q) * f * r]), tk); } }
  if (kind === 1) for (let i = 0; i < 6; i++) { const q = 1.94 - (3.88 * (i + 1)) / 7, at = (r: number): P => [Math.sin(q) * r * w * 0.42 + (i - 2.5) * -0.012 * w * (1 - r), d * (0.3 - (0.3 + 0.5 * Math.cos(q) * 0.8 - 0.02) * r)]; line([0, 0.33, 0.66, 1].map(at), tk); }
  if (kind === 2) for (const o of [-0.5, 0, 0.5]) line(Array.from({ length: 25 }, (_, i): P => { const x = (i / 24) * 2 - 1; return [x * w * 0.4, d * 0.5 * ((0.05 + 0.1 * e) * Math.cos(x * 0.8 * Math.PI * 3) + o)]; }), tk);
  if (kind === 3) for (const [x, z, r, t0, t1] of [[-0.2, 0.12, 0.17, -1.5, 1.0], [0.17, 0.16, 0.19, -1.1, 1.5], [0.02, -0.1, 0.16, -1.3, 1.3]]) line(Array.from({ length: 10 }, (_, i): P => { const q = t0 + ((t1 - t0) * i) / 9; return [x * w + Math.sin(q) * r * f, z * d - Math.cos(q) * r * f]; }), tk);
  const t = new Tris(), up: [number, number, number] = [0, 1, 0], y = H + 0.003;
  for (const { a: p, b: q, t: th } of lines) { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = (-(q[1] - p[1]) / l) * th, nz = ((q[0] - p[0]) / l) * th; t.quad([p[0] + nx, y, p[1] + nz], [p[0] - nx, y, p[1] - nz], [q[0] - nx, y, q[1] - nz], [q[0] + nx, y, q[1] + nz], up); }
  k.geometry(t.build(), cloth(1));
});
