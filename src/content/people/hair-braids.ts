import { aim, around, type Barber, bend, cap, comb, gather, hairline, lane, strands, TAU, tidy, under } from '@/characters/geom/barber';
import { add, mad, num, step, type V3 } from '@/characters/geom/vec';
import { rng } from '@/core/util';
import { long, style } from './hair';

/** Braids, cornrows and locs. Thin braids are smooth ropes with the braiding in their surface; thick plaits are three real strands. */
const thick = { id: 'size', name: 'Braids', def: 0.4, low: 'Fine', high: 'Chunky' }, down = { id: 'length', name: 'Length', def: 0.55, low: 'Shorter', high: 'Longer' };
const FINE = { mat: 'plaited' as const, sides: 4, uv: [2, 66] as [number, number], ends: false };

/** Beads near the end of a braid: threaded on, so they are wider than it is. */
const beads = (b: Barber, p: V3, q: V3, r: number, n = 2): void => { for (let i = 0; i < n; i++) { const a = [0, 1].map((k) => [0, 1, 2].map((j) => num(p[j], q[j], (i + k * 0.86) / n)) as V3); b.rope(a, r, { sides: 6, seg: 1, flat: 1, colour: (t) => { const c = b.tie; return t > 0.5 ? [c[0] * 0.8, c[1] * 0.8, c[2] * 0.8] : c; }, gap: r * 0.4 }); } };

/** Ropes combed away from a parting and left to hang: box braids and locs share this. */
function hang(b: Barber, o: { n: number; seed: number; r: number; seg: number; end: (a: number) => number; rope: (pts: V3[], i: number) => void; full: number; open?: number; part?: number }): void {
  const r = rng(o.seed), open = o.open ?? 1.0;
  const at = comb(b, { part: o.part ?? 0, back: aim(Math.PI + (o.part ?? 0) * 0.5, 0.75), open: [open, open], drop: (a, s) => o.end(a) + (s.r - 0.5) * 1.6, out: (_a, t, y, s) => o.r * 0.75 + o.full * (0.4 + 0.6 * s.h) * step(0, 0.75, t) * (1 - 0.3 * step(2, -8, y)) });
  for (let i = 0; i < o.n; i++) { const s = { u: Math.min(0.999, Math.max(0.001, (i + 0.5 + (r() - 0.5) * 0.3) / o.n)), h: i % 2, r: r() }; o.rope([0, 0.12, 0.25, 0.38, 0.5, 0.64, 0.8, 1].map((t) => at(s, t)), i); }
}
/** The braids nobody counts, at the back of the neck: one sheet, so no scalp or shirt shows between the ones in front. */
function backing(b: Barber, n: number, mat: 'plaited' | 'curly', end: number, out: number): void {
  b.pelt(strands(n, 31, 2), [0, 0.2, 0.4, 0.6, 0.8, 1], (s, t) => { const a = num(1.75, TAU - 1.75, s.u), y = num(13, end + 1.5 + s.r * 1.6, t), p = b.on(aim(a, 0), out - 0.45 * (1 - s.h)); return [p[0] * (1 - 0.06 * t), y, p[2]]; }, { mat, colour: (t, s) => { const c = b.hue(0.2 + 0.8 * t, s, 0.6); return [c[0] * 0.75, c[1] * 0.75, c[2] * 0.75]; } });
}
style('hair-box-braids', 'Box braids', ['hairblack', 'sun'], [down, thick, { id: 'beads', name: 'Beads', def: 0.4, low: 'A few', high: 'Many' }], (b) => {
  const k = b.s('size'), n = Math.round(num(32, 22, k)), r = num(0.46, 0.66, k), L = b.s('length'), many = b.s('beads'), end = num(-3, -21, L);
  cap(b, { cols: 32, rows: 6, thick: () => 0.12, dark: () => 0.93 });
  backing(b, n > 27 ? 20 : 15, 'plaited', end, 0.35);
  const deck = (n: number, seed: number, full: number, up: number, open: number, every: number) => hang(b, { n, seed, r, seg: 10, full, open, end: () => end + up, rope: (pts, i) => {
    b.rope(pts, (t) => r * (t < 0.06 ? 0.75 : 1 - 0.22 * t), { ...FINE, uv: [2, 30 / r], seg: 11, ends: false }); const p = pts.at(-1)!, q: V3 = add(p, [0, -1.9, 0]);
    if (i % every === 0) beads(b, add(p, [0, 0.4, 0]), q, r * 1.35); else b.rope([p, add(p, [0, -0.8, 0])], (t) => r * (0.78 - t * 0.5), { sides: 4, seg: 1 });
  } });
  deck(n, 3, 0.75, 0, 0.98, many > 0.75 ? 1 : many > 0.45 ? 2 : many > 0.15 ? 4 : 99);
});

/** Rows braided flat to the head, front to back. Returns where each one leaves the scalp. */
function cornrows(b: Barber, n: number, r: number, knot: (i: number, x: number) => V3): V3[] {
  cap(b, { cols: 40, rows: 8, thick: () => 0.03, dark: (_a, y) => num(0.3, 0.42, step(5, 14, y)), soft: 0.2 });
  const wide = 1.02, ends: V3[] = [];
  for (let i = 0; i < n; i++) {
    const x = n === 1 ? 0 : (i / (n - 1)) * 2 - 1, a = x * 1.06, from = b.to(a, hairline(a) + 0.1), to = knot(i, x), by = lane(x * wide, 1.95);
    // Each row lies in its own lane over the crown, then turns in towards the back.
    const dir = (t: number): V3 => bend(from, to, t, [by[0] * 1.5, by[1] * 1.5, by[2] * 1.5]), pts = [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1].map((t) => b.on(dir(t), r * 0.32));
    b.rope(pts, (t) => r * num(0.55, 1, step(0, 0.12, t)), { ...FINE, seg: 13, flat: 0.8, uv: [2, 62] }); ends.push(to);
  }
  // Short rows behind the ears, or the sides look bare.
  for (const s of [1, -1]) for (const [a, y, k] of [[1.78, 14.6, 0.4], [2.15, 8.2, 0.2]] as const) b.rope([0, 0.33, 0.66, 1].map((t) => b.on(bend(b.to(a * s, y), knot(s > 0 ? n - 1 : 0, s * (1 - k * 0.4)), t), r * 0.32)), (t) => r * num(0.55, 1, step(0, 0.2, t)), { ...FINE, seg: 7, flat: 0.8, uv: [2, 62] });
  return ends;
}
style('hair-cornrows', 'Cornrows', ['hairblack', 'mint'], [down, thick], (b) => {
  const k = b.s('size'), n = k < 0.34 ? 11 : k < 0.67 ? 9 : 7, r = num(0.62, 0.95, k), l = num(3, 17, b.s('length')), ends = cornrows(b, n, r, (_i, x) => aim(Math.PI - x * 0.72, -0.62));
  ends.forEach((d, i) => { const p = b.on(d, r * 0.3), out = b.on(d, r + 0.5), e = out[1] - l + 0.5 * Math.abs(i - (n - 1) / 2) + (i % 2) * 0.9; const pts: V3[] = [p, [out[0], out[1] - 0.9, out[2] - 0.3], [out[0] * 1.02, num(out[1], e, 0.5), out[2] - 0.8], [out[0] * 1.04, e, out[2] - 0.6]]; b.rope(pts, (t) => r * (0.95 - 0.25 * t), { ...FINE, uv: [2, 50], seg: 8, ends: true }); beads(b, [out[0] * 1.04, e + 0.6, out[2] - 0.6], [out[0] * 1.04, e - 0.7, out[2] - 0.6], r * 1.05, 1); });
});
style('hair-cornrow-bun', 'Cornrows and bun', ['hairblack', 'sun'], [{ id: 'bun', name: 'Bun', def: 0.4, low: 'Small', high: 'Big' }, thick], (b) => {
  const k = b.s('size'), n = k < 0.34 ? 11 : k < 0.67 ? 9 : 7, r = num(0.62, 0.95, k), R = num(2.4, 3.9, b.s('bun')), d = aim(Math.PI, -0.08); cornrows(b, n, r, (_i, x) => aim(Math.PI - x * 0.2, -0.08 + 0.12 * (1 - x * x)));
  // The bun is one long braid wound round itself.
  const c = b.on(d, 0.9), pts = around(22).map((_, i) => { const t = i / 22, a = t * TAU * 2.1, q = R * (0.72 - 0.62 * t); return [c[0] + Math.sin(a) * q, c[1] + Math.cos(a) * q, c[2] - 0.2 - t * R * 0.62] as V3; });
  b.rope(pts, R * 0.36, { mat: 'plaited', sides: 6, seg: 30, uv: [2, 38], out: () => [0, 0, -1], ends: true }); b.band(b.on(d, 0.75), d, R * 0.86, 0.4);
});

const locSize = { id: 'size', name: 'Locs', def: 0.45, low: 'Slim', high: 'Thick' };
const LOC = { mat: 'curly' as const, sides: 5, uv: [0.05, 1] as [number, number] };
style('hair-locs-long', 'Long locs', ['hairdark', 'sun'], [down, locSize], (b) => {
  const k = b.s('size'), n = Math.round(num(28, 20, k)), r = num(0.64, 0.9, k), end = num(-3, -19, b.s('length')), h = rng(5);
  cap(b, { cols: 30, rows: 6, thick: () => 0.35, mat: 'curl' });
  backing(b, 12, 'curly', end, 0.3);
  hang(b, { n, seed: 12, r, seg: 9, full: 1.0, part: -0.16, open: 0.98, end: (a) => end + 1.2 * step(1.8, 0.9, Math.abs(a > Math.PI ? TAU - a : a)), rope: (pts, i) => {
    const w = h() * 6; b.rope(pts.map((p, j) => (j > 3 ? [p[0] + Math.sin(w + j) * 0.35, p[1], p[2] + Math.cos(w * 1.7 + j) * 0.35] : p) as V3), (t) => r * (0.72 + 0.28 * step(0, 0.3, t) - 0.18 * step(0.75, 1, t)) * (1 + 0.09 * Math.sin(t * 19 + w)), { ...LOC, seg: 11 });
    if (i % 5 === 1) { const p = pts[6], q = pts[7], a = [0.1, 0.28].map((t) => [0, 1, 2].map((c) => num(p[c], q[c], t)) as V3); b.rope(a, r * 1.22, { sides: 6, seg: 1, colour: () => b.tie, gap: r * 0.2 }); }
  } });
});
style('hair-locs-short', 'Short locs', 'hairblack', [{ id: 'length', name: 'Length', def: 0.45, low: 'Shorter', high: 'Longer' }, locSize], (b) => {
  const k = b.s('size'), r = num(0.58, 0.8, k), l = num(3, 7.5, b.s('length')), h = rng(9), rings = [[1.35, 4], [1.0, 10], [0.62, 13], [0.26, 12]].map(([el, n]) => [el, Math.round(n * num(1.15, 0.9, k))]);
  cap(b, { cols: 32, rows: 7, thick: () => 0.3, mat: 'curl', dark: (_a, y) => num(0.75, 1, step(6, 13, y)) });
  rings.forEach(([el, n], j) => { for (let i = 0; i < n; i++) {
    const a = ((i + 0.5 * (j % 2) + (h() - 0.5) * 0.35) / n) * TAU, x = Math.abs(a > Math.PI ? TAU - a : a), d = aim(a, el + (h() - 0.5) * 0.12), y = b.on(d)[1]; if (y < hairline(a) - 0.2) continue;
    // They stand up from the root, then flop outwards under their own weight.
    const len = l * (0.85 + h() * 0.3) * (x < 0.9 && j > 1 ? 0.72 : 1), p = b.on(d, 0), q = b.on(aim(a, el - 0.05), 1.3 + len * 0.16), m = b.on(aim(a + (h() - 0.5) * 0.2, el - 0.045 * len), 1.5 + len * 0.13), e = b.on(aim(a + (h() - 0.5) * 0.3, el - 0.1 * len), 1.1 + len * 0.06), w = h() * 6;
    b.rope([p, q, m, e], (t) => r * (0.85 + 0.15 * step(0, 0.3, t) - 0.12 * t) * (1 + 0.08 * Math.sin(t * 11 + w)), { ...LOC, seg: 6 });
  } });
});

/** Half a head of hair, combed from the middle parting to a spot on its own side. */
const half = (b: Barber, side: number) => (u: number): V3 => {
  const w = u * 1.0; if (w < 0.42) { const t = w / 0.42, over = num(3.72, 0.56, t); return add(lane(0, over), [side * 0.012, 0, 0]); }
  const a = num(0.02, Math.PI - 0.02, (w - 0.42) / 0.58) * side; return b.to(a, tidy(a) + 0.15);
};
const soft = (t: number) => 0.4 + 0.65 * Math.sin(Math.PI * (0.1 + t * 0.72));
style('hair-plaits-two', 'Two plaits', ['hairred', 'teal'], [long, { id: 'size', name: 'Plaits', def: 0.4, low: 'Slim', high: 'Thick' }], (b) => {
  const l = num(8, 22, b.s('length')), r = num(1.15, 1.75, b.s('size')); under(b);
  for (const s of [1, -1]) {
    const d = aim(s * 2.05, -0.42), k = b.on(d, 0.9); gather(b, half(b, s), d, { n: 15, seed: 5 + s, thick: soft, fade: 0.55 });
    const x = s * 8.6, pts: V3[] = [k, [s * 8.3, k[1] - 1.8, k[2] - 0.2], [x, k[1] - 4, -2.6], [x, k[1] - 7, 0.4], [x * 0.98, k[1] - 7 - l * 0.45, 3], [x * 0.94, k[1] - 7 - l, 4]];
    b.plait(pts, (t) => r * (0.75 + 0.25 * step(0, 0.12, t) - 0.3 * t), { out: (p) => [p[0] * 0.5, 0, 5], sides: 5, fine: 6 });
    const e = pts.at(-1)!, R = r * 0.55; b.band(e, [0, 1, 0], R * 0.8, 0.32); b.rope([add(e, [0, 0.2, 0]), add(e, [0, -1.4, 0.1]), add(e, [0, -2.8, 0])], (t) => R * (0.8 + 0.5 * Math.sin(Math.PI * Math.min(1, t * 1.3)) - 0.6 * t), { sides: 10, seg: 5, bump: (_t, g) => (g % 2 ? -0.18 : 0), gap: 0.2 });
  }
});
style('hair-plait-side', 'Side plait', ['hairblond', 'plum'], [long, { id: 'size', name: 'Plait', def: 0.5, low: 'Slim', high: 'Thick' }], (b) => {
  const l = num(6, 18, b.s('length')), r = num(1.6, 2.4, b.s('size')), d = aim(1.95, -0.5), k = b.on(d, 1.2); under(b);
  gather(b, (u) => { const a = 1.95 + u * TAU; return b.to(a, tidy(a) + 0.15); }, d, { n: 25, seed: 16, thick: (t) => 0.5 + 0.95 * Math.sin(Math.PI * (0.08 + t * 0.7)), by: [0.1, 0.75, -1.15], ts: [0, 0.05, 0.12, 0.22, 0.34, 0.47, 0.6, 0.73, 0.87, 1], fade: 0.5 });
  const pts: V3[] = [k, [8.4, k[1] - 1.6, k[2] + 0.6], [8.6, k[1] - 4, -0.2], [8.2, k[1] - 7, 3], [7.4, k[1] - 7 - l * 0.5, 5], [6.4, k[1] - 7 - l, 6]];
  b.plait(pts, (t) => r * (0.7 + 0.3 * step(0, 0.15, t) - 0.35 * t), { out: (p) => [p[0] * 0.45, 0, 5], sides: 6 });
  const e = pts.at(-1)!, R = r * 0.5; b.band(e, [0.1, 1, 0], R * 0.85, 0.36); b.rope([add(e, [0, 0.2, 0]), add(e, [-0.1, -1.6, 0.1]), add(e, [-0.3, -3.4, 0])], (t) => R * (0.8 + 0.5 * Math.sin(Math.PI * Math.min(1, t * 1.3)) - 0.65 * t), { sides: 12, seg: 5, bump: (_t, g) => (g % 2 ? -0.18 : 0), gap: 0.2 });
});
style('hair-crown-braid', 'Crown braid', ['hairbrown', 'sun'], [{ id: 'size', name: 'Braid', def: 0.45, low: 'Slim', high: 'Thick' }], (b) => {
  const r = num(1.25, 1.9, b.s('size')), level = (a: number) => num(0.62, 0.12, step(0.3, 2.6, Math.abs(a > Math.PI ? TAU - a : a))); under(b, 0.3);
  // Combed out from a middle parting to the braid, and up to it from the hairline.
  b.pelt(strands(24, 21), 6, comb(b, { part: 0, front: lane(0, 0.75), back: aim(Math.PI, 0.9), open: [0.02, 0.02], to: (a) => 13 + 11 * Math.sin(level(a)), out: (_a, t, _y, s) => 0.35 + 0.5 * Math.sin(Math.PI * t) - 0.2 * (1 - s.h) }), { fade: 0.5 });
  b.pelt(strands(24, 22), [0, 0.12, 0.3, 0.6, 1], (s, t) => { const a = s.u * TAU, p = b.to(a, tidy(a) + 0.15); return b.on(bend(p, aim(a, level(a)), t), 0.05 + (0.7 - 0.2 * (1 - s.h)) * step(0, 0.3, t)); }, { fade: 0.6 });
  const N = 28, pts = Array.from({ length: N + 1 }, (_, i) => { const t = i / N, a = Math.PI + (t - 0.5) * TAU * 1.04 + Math.PI, lap = t > 0.97 ? 1 : 0; return b.on(aim(a, level(((a % TAU) + TAU) % TAU) - lap * 0.12), r * 0.62 - lap * 0.5); });
  b.plait(pts, r, { sides: 5, fine: 6 });
  // Three small flowers, tucked in at one side.
  for (const [a, s] of [[0.62, 1], [0.86, 0.8], [1.12, 0.65]] as const) { const d = aim(a, level(a) + 0.04), c = b.on(d, r * 1.45), up: V3 = [0, 1, 0], x: V3 = [Math.cos(a), 0, -Math.sin(a)]; for (let i = 0; i < 5; i++) { const g = (i / 5) * TAU, q = mad(mad(c, x, Math.cos(g) * 0.55 * s), up, Math.sin(g) * 0.55 * s); b.rope([q, mad(q, d, 0.12)], 0.42 * s, { sides: 5, seg: 1, colour: () => b.tie, out: () => up }); } b.rope([c, mad(c, d, 0.3)], 0.3 * s, { sides: 5, seg: 1, colour: () => [0.75, 0.5, 0.12], out: () => up }); }
});
