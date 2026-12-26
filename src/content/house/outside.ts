import { accessStyles, porches, railings, roofs, sidings, type StyleDef } from '@/data/defs';
import { look } from '@/data/palette';
import { addFinish, joint, PLAIN, smooth } from '@/world/house/finishes';
import { FEEL, tone, type V2, type V3 } from '@/world/house/mesher';
import { porchShapes, railShapes, roofShapes, sidingShapes, type PorchJob, type RoofShape } from '@/world/house/styles';

const frac = (t: number) => t - Math.floor(t), TRIM = `h:${PLAIN}`;
/** Shingles in staggered rows; `ragged` varies their widths and butts. */
const shakes = (rows: number, cols: number, ragged: number, vary: number) => (u: number, v: number, n: Parameters<NonNullable<Parameters<typeof addFinish>[0]['fn']>>[2]) => {
  const row = Math.floor(v * rows), uu = frac(u + (row % 2) * (0.5 / cols) + ragged * n.cell(row, 1)) * cols, col = Math.floor(uu), fu = uu - col, cut = ragged * 0.16 * n.cell(row, col, 7), fv = v * rows - row;
  const lip = smooth(cut, cut + 0.1, fv), m = Math.min(lip, joint(fu, 0.045)), shadow = 1 - smooth(0.82, 1, fv) * 0.28, g = n.fbm(v, u, 4, 60, 3, col);
  return { tint: (0.9 + vary * (n.cell(row, col, 2) - 0.5) + 0.1 * (g - 0.5)) * (0.62 + 0.38 * m) * shadow, height: m * (1 - fv * 0.55) + 0.08 * g, ink: (1 - m) * 0.5 };
};
addFinish(
  { id: 'side-board', tile: [3.2, 1.44], rough: 0.62, bump: 3.4, size: 512, fn: (u, v, n) => {
    const f = frac(v * 8), lip = smooth(0, 0.05, f), under = smooth(0.86, 0.985, f), g = n.fbm(u, v, 4, 90, 3);
    return { tint: (0.97 + 0.04 * (g - 0.5)) * (1 - 0.3 * under), height: lip * (1 - f * 0.65) * 0.9 + 0.04 * g, ink: 0.75 * smooth(0.93, 0.98, f) + 0.5 * (1 - lip) }; } },
  { id: 'side-batten', tile: [1.8, 1.8], rough: 0.64, bump: 4, size: 512, fn: (u, v, n) => {
    const f = frac(u * 6), d = Math.abs(f - 0.5), batten = 1 - smooth(0.085, 0.105, d), edge = smooth(0.09, 0.105, d) * (1 - smooth(0.12, 0.18, d)), g = n.fbm(v, u, 3, 80, 3);
    return { tint: (0.95 + 0.05 * (g - 0.5) + 0.05 * batten) * (1 - 0.22 * edge), height: batten * 0.7 + 0.05 * g, ink: edge * 0.5 }; } },
  { id: 'side-shake', tile: [1.8, 1.6], rough: 0.8, bump: 2.6, size: 512, fn: shakes(9, 11, 0.6, 0.2) },
  { id: 'roof-shingle', tile: [2.4, 1.8], rough: 0.86, bump: 2, size: 512, fn: shakes(9, 7, 0, 0.18) },
  { id: 'roof-shake', tile: [1.8, 1.8], rough: 0.88, bump: 2.8, size: 512, fn: shakes(8, 9, 0.6, 0.3) },
  { id: 'roof-metal', tile: [1.2, 1.2], rough: 0.36, metal: 0.45, bump: 5, size: 256, fn: (u) => { const d = Math.abs(frac(u * 3) - 0.5), seam = 1 - smooth(0.02, 0.055, d); return { tint: 0.97 - 0.12 * smooth(0.04, 0.06, d) * (1 - smooth(0.06, 0.12, d)), height: seam * 0.7 }; } },
);

const siding = (id: string, name: string, price: number, l: ReturnType<typeof look>, finish: string) => { sidings.add({ id, name, price, look: l, parts: ['Siding', 'Trim', 'Trim'] }); sidingShapes.add({ id, finish }); };
siding('siding-board', 'Lapped boards', 60, look('white', 'white', 'white'), 'side-board');
siding('siding-batten', 'Board and batten', 70, look('sage', 'white', 'white'), 'side-batten');
siding('siding-shake', 'Cedar shingles', 80, look('sand', 'white', 'white'), 'side-shake');

/* ---------- Roofs ---------- */
const PITCH = { id: 'pitch', name: 'Steepness', def: 0.55, low: 'Low', high: 'Steep' }, EAVES = { id: 'eaves', name: 'Overhang', def: 0.5, low: 'Tight', high: 'Deep' };
const TURN = { id: 'turn', name: 'Direction', def: 0, low: 'As it falls', high: 'Turned' }, CHIMNEY = { id: 'chimney', name: 'Chimney', def: 0, low: 'None', high: 'One' };
const roof = (d: Omit<StyleDef, 'parts'> & Partial<StyleDef>, shape: Omit<RoofShape, 'id'>) => { roofs.add({ parts: ['Roof', 'Edges', 'Chimney'], sliders: [PITCH, EAVES, TURN, CHIMNEY], ...d }); roofShapes.add({ id: d.id, ...shape }); };
/** Wide wings get a gentler slope, so a big house does not grow a mountain. */
const rise = (half: number, pitch: number) => Math.min(half * (0.45 + 0.55 * pitch), 2.5);
roof({ id: 'roof-gable', name: 'Gable', price: 120, look: look('ink', 'white', 'brick') }, { kind: 'ridge', finish: 'roof-shingle', ends: 'siding', profile: (h, p) => [[0, rise(h, p)], [h, 0]] });
roof({ id: 'roof-hip', name: 'Hipped', price: 130, look: look('bark', 'white', 'brick', null, { chimney: 1 }), sliders: [PITCH, EAVES, { ...CHIMNEY, def: 1 }] }, { kind: 'hip', finish: 'roof-shingle' });
roof({ id: 'roof-curve', name: 'Curved metal', price: 160, look: look('slate', 'white', 'brick') }, { kind: 'ridge', finish: 'roof-metal', ends: 'roof', smooth: true, profile: (h, p) => {
  const top = Math.min(h * (0.4 + 0.45 * p), 1.9);
  return Array.from({ length: 13 }, (_, i): V2 => { const a = (i / 12) * Math.PI * 0.5; return [h * Math.sin(a), top * Math.cos(a) ** 0.86]; });
} });
roof({ id: 'roof-terrace', name: 'Roof terrace', price: 180, look: look('oak', 'white', 'oak'), parts: ['Boards', 'Edges', 'Pergola'], sliders: [{ id: 'pergola', name: 'Pergola', def: 1, low: 'None', high: 'One' }] }, { kind: 'flat', finish: 'deck' });
roof({ id: 'roof-barn', name: 'Boathouse', price: 150, look: look('walnut', 'white', 'brick') }, { kind: 'ridge', finish: 'roof-shake', ends: 'siding', profile: (h, p) => { const top = Math.min(h * (0.75 + 0.35 * p), 2.7); return [[0, top], [h * 0.58, top * 0.68], [h, 0]]; } });

/* ---------- Porches ---------- */
const porch = (d: Omit<StyleDef, 'parts'>, draw: (j: PorchJob) => void) => { porches.add({ parts: ['Roof', 'Posts', 'Edges'], ...d }); porchShapes.add({ id: d.id, draw }); };
/** Post positions about every 1.5 m, shuffled clear of the way in. */
function posts(j: PorchJob, from: number, to: number): number[] {
  const n = Math.max(1, Math.round((to - from) / 1.5)), out: number[] = [];
  for (let i = 0; i <= n; i++) {
    let u = from + ((to - from) * i) / n;
    const block = j.clear.find(([a, b]) => u > a && u < b);
    if (block) u = u - block[0] < block[1] - u ? block[0] : block[1];
    if (u >= from - 0.01 && u <= to + 0.01 && !out.some((o) => Math.abs(o - u) < 0.45) && !j.clear.some(([a, b]) => u > a + 0.01 && u < b - 0.01)) out.push(u);
  }
  return out;
}
const post = (j: PorchJob, u: number, top: number, out: number, w = 0.095) => {
  const c = tone(j.look.c[1]), b = j.at(u, 0, out);
  j.m.beam(TRIM, b, j.at(u, top, out), w, w, c, FEEL.paint);
  j.m.beam(TRIM, b, j.at(u, 0.1, out), w + 0.045, w + 0.045, c, FEEL.paint); j.m.beam(TRIM, j.at(u, top - 0.08, out), j.at(u, top, out), w + 0.045, w + 0.045, c, FEEL.paint);
  j.m.footShade(b[0], 0.006, b[2], w + 0.05, w + 0.05, 0, 0.1, 0.45);
};
/** Sheet with its upper side showing, corners given clockwise from the wall as seen from the front. */
const sheet = (j: PorchJob, pts: V3[], key: string, uv: V2[], c: V3, ink?: V3) => {
  // `at` mirrors on some walls, so pick the winding that looks up.
  const [a, b, d] = pts, up = (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]);
  j.m.poly(key, up > 0 ? pts : [...pts].reverse(), up > 0 ? uv : [...uv].reverse(), c, ink);
};
porch({ id: 'porch-none', name: 'No porch', price: 0, look: look('ink', 'white', 'white') }, () => {});
porch({ id: 'porch-lean', name: 'Lean-to porch', price: 90, look: look('ink', 'white', 'white') }, (j) => {
  const depth = Math.min(1.35, j.room), top = j.top, low = top - 0.32, over = 0.16, u0 = -over, u1 = j.length + over, t = 0.05, out = depth + 0.14, slope = Math.hypot(out, 0.36), white = tone(j.look.c[2]), under = tone(j.look.c[2], -0.1);
  if (depth < 0.6) return;
  const y1 = top - 0.36;
  sheet(j, [j.at(u0, top, 0), j.at(u0, y1, out), j.at(u1, y1, out), j.at(u1, top, 0)], 'h:roof-shingle', [[u0, slope], [u0, 0], [u1, 0], [u1, slope]], tone(j.look.c[0]), tone(j.look.c[0], -0.35));
  j.m.beam(TRIM, j.at(u0, y1 - t, out - 0.02), j.at(u1, y1 - t, out - 0.02), 0.045, 0.1, tone(j.look.c[0], -0.15), FEEL.paint);
  for (const u of [u0 + 0.02, u1 - 0.02]) j.m.beam(TRIM, j.at(u, top - t, 0), j.at(u, y1 - t, out), 0.045, 0.1, tone(j.look.c[0], -0.15), FEEL.paint);
  const flip: V3[] = [j.at(u0, top - t * 1.5, 0), j.at(u1, top - t * 1.5, 0), j.at(u1, y1 - t * 1.5, out), j.at(u0, y1 - t * 1.5, out)], [a, b, d] = flip;
  if ((b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]) > 0) flip.reverse();
  j.m.quad(TRIM, flip[0], flip[1], flip[2], flip[3], under, FEEL.paint);
  j.m.beam(TRIM, j.at(0, low - 0.13, depth), j.at(j.length, low - 0.13, depth), 0.09, 0.12, white, FEEL.paint);
  for (const u of posts(j, 0.06, j.length - 0.06)) post(j, u, low - 0.1, depth);
});
porch({ id: 'porch-gable', name: 'Gabled porch', price: 110, look: look('ink', 'white', 'white') }, (j) => {
  const depth = Math.min(1.25, j.room), half = 0.95, eave = j.top - 0.42, peak = eave + 0.52, out = depth + 0.18, side = half + 0.17, tipY = eave - (0.17 * 0.52) / half, run = Math.hypot(side, peak - tipY), white = tone(j.look.c[2]), roofC = tone(j.look.c[0]);
  if (depth < 0.6) return;
  for (const s of [-1, 1]) {
    const e = j.door + s * side;
    sheet(j, [j.at(j.door, peak, 0), j.at(e, tipY, 0), j.at(e, tipY, out), j.at(j.door, peak, out)], 'h:roof-shingle', [[0, run], [0, 0], [out, 0], [out, run]], roofC, tone(j.look.c[0], -0.35));
    j.m.beam(TRIM, j.at(j.door, peak - 0.06, out), j.at(e, tipY - 0.06, out), 0.04, 0.14, white, FEEL.paint);
    j.m.beam(TRIM, j.at(e, tipY - 0.05, 0), j.at(e, tipY - 0.05, out), 0.05, 0.1, white, FEEL.paint);
    j.m.beam(TRIM, j.at(j.door + s * half, eave - 0.07, 0), j.at(j.door + s * half, eave - 0.07, depth), 0.09, 0.14, white, FEEL.paint);
    if (!j.clear.slice(1).some(([a, b]) => j.door + s * half > a && j.door + s * half < b)) post(j, j.door + s * half, eave - 0.1, depth, 0.11);
  }
  j.m.beam(TRIM, j.at(j.door - half, eave - 0.07, depth), j.at(j.door + half, eave - 0.07, depth), 0.08, 0.14, white, FEEL.paint);
  // Boarded gable, front and back faces.
  const tri: V3[] = [j.at(j.door - half, eave, depth), j.at(j.door + half, eave, depth), j.at(j.door, peak - 0.05, depth)], uv: V2[] = [[0, 0], [half * 2, 0], [half, 0.5]];
  j.m.poly('h:side-board', tri, uv, white, tone(j.look.c[2], -0.4)); j.m.poly('h:side-board', [...tri].reverse(), [...uv].reverse(), white, tone(j.look.c[2], -0.4));
});
porch({ id: 'porch-pergola', name: 'Pergola porch', price: 80, look: look('oak', 'white', 'oak') }, (j) => {
  const depth = Math.min(1.5, j.room), y = j.top - 0.3, beam = tone(j.look.c[0]);
  if (depth < 0.6) return;
  j.m.beam(TRIM, j.at(-0.12, y, depth), j.at(j.length + 0.12, y, depth), 0.07, 0.13, beam); j.m.beam(TRIM, j.at(-0.02, y, 0.03), j.at(j.length + 0.02, y, 0.03), 0.06, 0.13, beam);
  const n = Math.round(j.length / 0.42);
  for (let i = 0; i <= n; i++) { const u = 0.03 + ((j.length - 0.06) * i) / n; j.m.beam(TRIM, j.at(u, y + 0.11, 0.02), j.at(u, y + 0.11, depth + 0.2), 0.045, 0.1, beam); }
  for (const u of posts(j, 0.06, j.length - 0.06)) post(j, u, y - 0.06, depth);
});

/* ---------- Railings ---------- */
type Rail = Parameters<typeof railShapes.add>[0]['draw'];
const along = (a: V3, b: V3, t: number, y = 0): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + y, a[2] + (b[2] - a[2]) * t];
const bays = (a: V3, b: V3, size: number) => Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / size));
const rail = (id: string, name: string, price: number, l: ReturnType<typeof look>, parts: [string, string, string], draw: Rail) => { railings.add({ id, name, price, look: l, parts }); railShapes.add({ id, draw }); };
rail('rail-none', 'No railing', 0, look('white', 'oak', 'pebble'), ['Posts', 'Top rail', 'Cables'], () => {});
rail('rail-cable', 'Cable railing', 40, look('white', 'oak', 'pebble'), ['Posts', 'Top rail', 'Cables'], (m, l, a, b) => {
  const n = bays(a, b, 1.35), white = tone(l.c[0]);
  for (let i = 0; i <= n; i++) { const p = along(a, b, i / n); m.beam(TRIM, p, along(a, b, i / n, 0.98), 0.06, 0.06, white, FEEL.paint); m.footShade(p[0], p[1] + 0.004, p[2], 0.07, 0.07, 0, 0.07, 0.4); }
  for (const y of [0.22, 0.47, 0.72]) m.bar(along(a, b, 0, y), along(a, b, 1, y), 0.011, 0.011, 5, tone(l.c[2]), FEEL.steel, false);
  const over = 0.05 / Math.max(0.1, Math.hypot(b[0] - a[0], b[2] - a[2]));
  m.beam(TRIM, along(a, b, -over, 1), along(a, b, 1 + over, 1), 0.1, 0.045, tone(l.c[1]));
});
rail('rail-picket', 'Picket railing', 36, look('white', 'white', 'white'), ['Posts', 'Top rail', 'Pickets'], (m, l, a, b) => {
  const n = bays(a, b, 1.6), len = Math.hypot(b[0] - a[0], b[2] - a[2]), k = Math.round(len / 0.16);
  for (let i = 0; i <= n; i++) { m.beam(TRIM, along(a, b, i / n), along(a, b, i / n, 1), 0.09, 0.09, tone(l.c[0]), FEEL.paint); const p = along(a, b, i / n, 1); m.spin(p, [[0.055, 0], [0.055, 0.02], [0.03, 0.035], [0.045, 0.07], [0.03, 0.105], [0, 0.115]], 8, tone(l.c[0]), FEEL.paint); }
  for (const y of [0.16, 0.88]) m.beam(TRIM, along(a, b, 0, y), along(a, b, 1, y), 0.05, 0.06, tone(l.c[1]), FEEL.paint);
  for (let i = 1; i < k; i++) m.beam(TRIM, along(a, b, i / k, 0.17), along(a, b, i / k, 0.87), 0.035, 0.02, tone(l.c[2]), FEEL.paint);
});
rail('rail-rope', 'Rope railing', 32, look('walnut', 'sun', 'cream'), ['Posts', 'Tops', 'Rope'], (m, l, a, b) => {
  const n = bays(a, b, 1.7), wood = tone(l.c[0]);
  for (let i = 0; i <= n; i++) { const p = along(a, b, i / n); m.spin(p, [[0.06, 0], [0.055, 0.95], [0.05, 0.98]], 10, wood, FEEL.wood); m.spin([p[0], p[1] + 0.95, p[2]], [[0.06, 0], [0.066, 0.02], [0.06, 0.06], [0.03, 0.085], [0, 0.09]], 10, tone(l.c[1]), FEEL.gloss); m.footShade(p[0], p[1] + 0.004, p[2], 0.1, 0.1, 0, 0.08, 0.45); }
  for (let i = 0; i < n; i++) for (const y of [0.85, 0.48]) for (let k = 0; k < 6; k++) { const s = (t: number) => along(a, b, (i + t) / n, y - 0.13 * 4 * t * (1 - t)); m.bar(s(k / 6), s((k + 1) / 6), 0.02, 0.02, 6, tone(l.c[2]), FEEL.rubber, false); }
});

accessStyles.add(
  { id: 'steps', name: 'Steps', price: 30, parts: ['Boards', 'Boards', 'Boards'], look: look('oak', 'oak', 'oak') },
  { id: 'ramp', name: 'Ramp', price: 60, parts: ['Boards', 'Handrail', 'Posts'], look: look('oak', 'oak', 'white') },
  { id: 'hoist', name: 'Hoist', price: 120, parts: ['Platform', 'Frame', 'Trim'], look: look('slate', 'chalk', 'sun') },
);
