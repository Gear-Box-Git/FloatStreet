import { Matrix4, Vector3 } from 'three';
import type { ArtService } from '@/art/contracts';
import { WALL_T } from '@/build/contracts';
import type { Rect } from '@/build/layout';
import type { House } from '@/core/types';
import { look } from '@/data/palette';
import { cornersOf, coverRects, edgesOf, insetAt, rectMinus, type Edge } from './cells';
import { PLAIN } from './finishes';
import { FEEL, tone, type RGB, type V2, type V3 } from './mesher';
import { deckShapes, railShapes, type RoofJob } from './styles';
import { laid } from './walls';

const TRIM = `h:${PLAIN}`, T2 = WALL_T / 2;
const OUT: Record<Edge['side'], V2> = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };

/** Draw the roof over a storey, or over the part of it that sticks out from under a taller one. */
export function drawRoof(job: RoofJob, art: ArtService, house: House): void {
  if (job.cells.empty) return;
  if (job.shape.kind === 'flat') return terrace(job, house);
  if (job.beside && !job.beside.empty) return hip(job, 0.72);
  if (job.shape.kind === 'hip') hip(job, 2.5); else ridge(job, art);
}

/** Slopes from every open side. Works for any outline because the height is just the distance in from it. */
function hip(job: RoofJob, most: number): void {
  const { m, cells, beside, y, look: l } = job, key = `h:${job.shape.finish}`, roof = tone(l.c[0]), ink = tone(l.c[0], -0.35), trim = tone(l.c[1]);
  const inset = new Map<string, number>();
  const d = (x: number, z: number) => { const k = `${x},${z}`; let v = inset.get(k); if (v === undefined) inset.set(k, (v = insetAt(cells, x, z, beside))); return v; };
  let deepest = 0;
  for (const c of cells.list) deepest = Math.max(deepest, d(c.x + 0.5, c.z + 0.5));
  const slope = Math.min(0.4 + 0.6 * job.s('pitch'), most / Math.max(0.5, deepest)), run = Math.hypot(1, slope), lift = 0.04 + 0.1 * slope; // clears the trim that stands out from the wall
  const face = (a: V3, b: V3, c: V3) => {
    const nx = Math.abs((b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1])), nz = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
    m.poly(key, [a, b, c], [a, b, c].map((p): V2 => [nx > nz ? p[2] : p[0], ((p[1] - y) / slope) * run]), roof, ink);
  };
  const at = (x: number, z: number): V3 => [x, y + lift + d(x, z) * slope, z];
  for (const c of cells.list) {
    const ring = [[0, 0], [0, 0.5], [0, 1], [0.5, 1], [1, 1], [1, 0.5], [1, 0], [0.5, 0]], mid = at(c.x + 0.5, c.z + 0.5);
    ring.forEach(([x, z], i) => { const [u, v] = ring[(i + 1) % 8]; face(mid, at(c.x + x, c.z + z), at(c.x + u, c.z + v)); });
  }
  if (!beside && job.s('chimney') > 0.5) chimney(job, coverRects(cells)[0], (d) => d * slope);
  const reach = 0.2 + 0.3 * job.s('eaves'), drop = reach * slope, corners = cornersOf(cells), depth = 0.15;
  for (const e of edgesOf(cells, beside)) {
    const [ox, oz] = OUT[e.side], flat = ox === 0;
    const grow = (x: number, z: number) => { const c = corners.find((q) => q.x === x && q.z === z && (flat ? q.sz === oz : q.sx === ox)); return !c || beside?.has(c.sx < 0 ? x - 1 : x, c.sz > 0 ? z - 1 : z) ? 0 : c.kind === 'out' ? reach : -reach; };
    const a = grow(e.x0, e.z0), b = grow(e.x1, e.z1), low = y + lift - drop;
    const p0: V3 = [e.x0, y + lift, e.z0], p1: V3 = [e.x1, y + lift, e.z1];
    const q0: V3 = [e.x0 + (flat ? -a : ox * reach), low, e.z0 + (flat ? oz * reach : -a)], q1: V3 = [e.x1 + (flat ? b : ox * reach), low, e.z1 + (flat ? oz * reach : b)];
    const down = (p: V3, by: number): V3 => [p[0], p[1] - by, p[2]], turned = flat ? oz > 0 : ox < 0;
    const sheet = (pts: V3[], k: string, col: RGB) => { const list = turned ? pts : [...pts].reverse(); m.poly(k, list, list.map((p): V2 => [flat ? p[0] : p[2], ((p[1] - y) / slope) * run]), col, k === key ? ink : FEEL.paint); };
    sheet([q0, q1, p1, p0], key, roof);
    sheet([down(q0, depth), down(q1, depth), q1, q0], TRIM, trim);
    sheet([down(p0, drop + depth), down(p1, drop + depth), down(q1, depth), down(q0, depth)], TRIM, trim);
  }
}

/** A profile swept along each wing. Wings simply run into each other, which gives proper valleys. */
function ridge(job: RoofJob, art: ArtService): void {
  const { m, y, shape, look: l } = job, key = `h:${shape.finish}`, roof = tone(l.c[0]), trim = tone(l.c[1]), dark = tone(l.c[0], -0.35);
  for (const r of coverRects(job.cells)) {
    const turn = job.s('turn') > 0.5, along = r.w > r.d + 0.5 !== turn ? 'x' : 'z', half = (along === 'x' ? r.d : r.w) / 2;
    const mid = along === 'x' ? r.z + half : r.x + half, a0 = along === 'x' ? r.x : r.z, a1 = a0 + (along === 'x' ? r.w : r.d);
    const at = (s: number, h: number, a: number): V3 => (along === 'x' ? [a, y + h, mid - s] : [mid + s, y + h, a]);
    const right = shape.profile!(half + T2, job.s('pitch')), eave = 0.16 + 0.24 * job.s('eaves'), rake = 0.14 + 0.24 * job.s('eaves');
    const p = right.at(-2)!, q = right.at(-1)!, len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const steep = shape.smooth ? [0.35, -0.6] : [(q[0] - p[0]) / len, (q[1] - p[1]) / len];
    const tip: V2 = [q[0] + steep[0] * eave, q[1] + steep[1] * eave];
    const line: V2[] = [...[...right, tip].reverse().map(([s, h]): V2 => [-s, h + 0.05]), ...(right[0][0] === 0 ? [...right.slice(1), tip] : [...right, tip]).map(([s, h]): V2 => [s, h + 0.05])];
    const e0 = a0 - T2 - rake, e1 = a1 + T2 + rake, thick = 0.1, deep = 0.17;
    const slopeOf = (i: number): V2 => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], n = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / n, (b[0] - a[0]) / n]; };
    const nrm = (i: number): V3 => { const [s, h] = slopeOf(i); return along === 'x' ? [0, h, -s] : [s, h, 0]; };
    let run = 0;
    for (let i = 0; i < line.length - 1; i++) {
      const [s0, h0] = line[i], [s1, h1] = line[i + 1], step = Math.hypot(s1 - s0, h1 - h0);
      const v = s1 <= 1e-6 ? [run, run + step] : [-run, -run - step];
      m.poly(key, [at(s0, h0, e1), at(s1, h1, e1), at(s1, h1, e0), at(s0, h0, e0)], [[e1, v[0]], [e1, v[1]], [e0, v[1]], [e0, v[0]]], roof, dark, shape.smooth ? [nrm(i), nrm(i + 1), nrm(i + 1), nrm(i)] : undefined);
      m.quad(TRIM, at(s0, h0 - thick, e0), at(s1, h1 - thick, e0), at(s1, h1 - thick, e1), at(s0, h0 - thick, e1), tone(l.c[1], -0.08), FEEL.paint);
      // Barge boards along the ends.
      const board = shape.ends === 'roof' ? roof : trim, d = shape.ends === 'roof' ? 0.13 : deep;
      for (const [e, w] of [[e1, 1], [e0, -1]]) {
        const f = e + w * 0.025, g = e - w * 0.03, up = 0.012;
        const quads: V3[][] = [[at(s0, h0 - d, f), at(s1, h1 - d, f), at(s1, h1 + up, f), at(s0, h0 + up, f)], [at(s0, h0 + up, f), at(s1, h1 + up, f), at(s1, h1 + up, g), at(s0, h0 + up, g)], [at(s1, h1 - d, g), at(s0, h0 - d, g), at(s0, h0, g), at(s1, h1, g)], [at(s1, h1 - d, f), at(s0, h0 - d, f), at(s0, h0 - d, g), at(s1, h1 - d, g)]];
        for (const k of quads) { if (w < 0) k.reverse(); m.quad(TRIM, k[0], k[1], k[2], k[3], board, FEEL.paint); }
      }
      run += step;
    }
    // Gutters.
    for (const i of [0, line.length - 1]) { const [s, h] = line[i]; m.beam(TRIM, at(s, h - 0.05, e0), at(s, h - 0.05, e1), 0.05, 0.13, shape.ends === 'roof' ? roof : trim, FEEL.paint); }
    const wall = line.filter(([s]) => Math.abs(s) <= half + T2 + 1e-6), top = Math.max(...line.map((k) => k[1]));
    for (const [a, w] of [[a1 + T2, 1], [a0 - T2, -1]]) {
      const pts = [[-half - T2, 0] as V2, [half + T2, 0] as V2, ...[...wall].reverse().map(([s, h]): V2 => [s, h - thick / 2])];
      const ring = pts.map(([s, h]) => at(s, h, a)), uv = pts.map(([s, h]): V2 => [s, h]);
      if (w < 0) { ring.reverse(); uv.reverse(); }
      if (shape.ends === 'roof') m.poly(TRIM, ring, uv, tone(l.c[0], -0.12), FEEL.paint); else m.poly(`h:${job.siding.finish}`, ring, uv, job.siding.colour, job.siding.trim);
      if (shape.ends !== 'roof' && top > 1.25) {
        const size = Math.min(1, top / 2.1), turnY = along === 'x' ? (w > 0 ? Math.PI / 2 : -Math.PI / 2) : w > 0 ? 0 : Math.PI;
        const mat = new Matrix4().makeRotationY(turnY).scale(new Vector3(size, size, 1));
        const c = at(0, top * 0.42 - 0.4 * size, a - w * T2); mat.setPosition(c[0], c[1], c[2]);
        for (const part of art.drawOpening('win-round', look(l.c[1], 'ink', l.c[1]), WALL_T, 0).parts) m.part(part, mat, { trim: true, glow: 0.6 });
      }
    }
  }
  if (job.s('chimney') > 0.5) chimney(job, coverRects(job.cells)[0], () => shape.profile!(Math.min(coverRects(job.cells)[0].w, coverRects(job.cells)[0].d) / 2, job.s('pitch'))[0][1] * 0.75);
}

function chimney(job: RoofJob, r: Rect, height: (inset: number) => number): void {
  const { m, y } = job, along = r.w > r.d + 0.5 ? 'x' : 'z', x = r.x + r.w * 0.72, z = r.z + (along === 'x' ? r.d * 0.32 : r.d * 0.3);
  const h = height(along === 'x' ? r.d * 0.32 : Math.min(r.w * 0.28, r.d * 0.3)) + 0.75;
  m.box('h:brick', [x - 0.24, y, z - 0.24], [x + 0.24, y + h, z + 0.24], tone(job.look.c[2]), tone('chalk'), 'd');
  m.box(TRIM, [x - 0.29, y + h, z - 0.29], [x + 0.29, y + h + 0.08, z + 0.29], tone(job.look.c[2], -0.2), FEEL.paint);
  m.bar([x, y + h + 0.05, z], [x, y + h + 0.26, z], 0.1, 0.08, 10, tone(job.look.c[2], -0.35), FEEL.rubber);
}

/** A deck on top, with a parapet, the house's own railing and a pergola. */
function terrace(job: RoofJob, house: House): void {
  const { m, cells, beside, y, look: l } = job, trim = tone(l.c[1]), deck = deckShapes.get(house.exterior.deck), rail = railShapes.get(house.exterior.railing === 'rail-none' ? 'rail-cable' : house.exterior.railing); // nobody wants an open edge up here
  const done: Rect[] = [];
  for (const r of coverRects(cells)) { for (const p of rectMinus(r, done)) laid(m, `h:${deck.finish}`, p, y + 0.09, l, true); done.push(r); }
  const corners = cornersOf(cells);
  for (const e of edgesOf(cells, beside)) {
    const [ox, oz] = OUT[e.side], flat = ox === 0;
    const grow = (x: number, z: number) => { const c = corners.find((q) => q.x === x && q.z === z && (flat ? q.sz === oz : q.sx === ox)); return !c ? 0 : c.kind === 'out' ? 1 : -1; };
    const a = grow(e.x0, e.z0), b = grow(e.x1, e.z1), o = 0.17, i = 0.1;
    const box = (inn: number, out: number, y0: number, y1: number) => {
      const along0 = (flat ? e.x0 : e.z0) - a * (a > 0 ? out : inn), along1 = (flat ? e.x1 : e.z1) + b * (b > 0 ? out : inn), line = flat ? e.z0 : e.x0, s = flat ? oz : ox;
      const n = [line - s * inn, line + s * out].sort((p, q) => p - q);
      if (flat) m.box(TRIM, [along0, y0, n[0]], [along1, y1, n[1]], trim, FEEL.paint); else m.box(TRIM, [n[0], y0, along0], [n[1], y1, along1], trim, FEEL.paint);
    };
    box(i, o, y - 0.06, y + 0.13); box(0, o - 0.05, y - 0.2, y - 0.06);
    const s = 0.02, p = (x: number, z: number, g: number): V3 => (flat ? [x + (g > 0 ? s : g < 0 ? -s : 0) * (x === e.x0 ? 1 : -1), y + 0.13, z - oz * s] : [x - ox * s, y + 0.13, z + (g > 0 ? s : g < 0 ? -s : 0) * (z === e.z0 ? 1 : -1)]);
    rail.draw(m, house.exterior.railingLook, p(e.x0, e.z0, a), p(e.x1, e.z1, b));
  }
  if (job.s('pergola') > 0.5 && !beside?.list.length) pergola(job, coverRects(cells)[0]);
}
function pergola({ m, y, look: l }: RoofJob, r: Rect): void {
  if (r.w < 3 || r.d < 3) return;
  const w = Math.min(2.4, r.w - 1.2), d = Math.min(2, r.d - 1.2), x0 = r.x + (r.w - w) / 2, z0 = r.z + 0.5, h = y + 2.25, post = tone(l.c[2], -0.55), beam = tone(l.c[2]);
  for (const x of [x0, x0 + w]) { for (const z of [z0, z0 + d]) m.beam(TRIM, [x, y + 0.09, z], [x, h, z], 0.07, 0.07, post); m.beam(TRIM, [x, h, z0 - 0.15], [x, h, z0 + d + 0.15], 0.08, 0.1, beam); }
  for (const z of [z0, z0 + d]) m.beam(TRIM, [x0 - 0.15, h - 0.02, z], [x0 + w + 0.15, h - 0.02, z], 0.07, 0.1, beam);
  for (let i = 1; i < 5; i++) { const z = z0 + (d * i) / 5; m.beam(TRIM, [x0 - 0.12, h + 0.07, z], [x0 + w + 0.12, h + 0.07, z], 0.045, 0.07, beam); }
}
