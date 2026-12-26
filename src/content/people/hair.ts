import { around, type Barber, curls, hairline, hairStyles } from '@/characters/geom/barber';
import { tint } from '@/characters/geom/buf';
import { bell, lumps, num, step, type V3 } from '@/characters/geom/vec';
import { hairs } from '@/data/defs';
import { look } from '@/data/palette';
import { rng } from '@/core/util';

const TAU = Math.PI * 2, parts: [string, string, string] = ['Hair', 'Tips', 'Tie'];
const vol = { id: 'volume', name: 'Volume', def: 0.5, low: 'Flat', high: 'Full' }, long = { id: 'length', name: 'Length', def: 0.5, low: 'Shorter', high: 'Longer' };
const style = (id: string, name: string, c: string, sliders: { id: string; name: string; def: number; low?: string; high?: string }[], grow: (b: Barber) => void, kind: 'hair' | 'beard' = 'hair', covers = true) => {
  hairs.add({ id, name, kind, parts, look: look(c), sliders, price: 0 }); hairStyles.add({ id, grow, covers });
};
/** Angle measured from the front, 0 to π either way. */
const fromFront = (a: number) => Math.abs(((a + Math.PI) % TAU) - Math.PI);
const up = (q: number, line: number) => num(line, 23.75, Math.sin(q * Math.PI * 0.5) ** 1.1);

style('hair-afro', 'Big curls', 'hairdark', [vol], (b) => {
  const v = b.s('volume'), r = rng(5), size = 2.5, at = (q: number, a: number, k = 1): V3 => {
    const x = fromFront(a), line = x > 1 ? num(hairline(a), 6.2, 0.75) : hairline(a) - 0.3, full = num(2.4, 6.4, v), body = Math.sin(Math.PI * Math.min(0.5, q * 1.5 + 0.02)) ** 0.75;
    const p = b.skull(a, up(q, line), full * body * (x < 0.9 ? num(0.62, 1, Math.min(1, q * 2.4)) : 1) * (0.9 + 0.1 * Math.sin(q * 3)) * k), c = curls(p, size) - 0.45, o = k === 1 ? c * 1.05 * step(0, 0.1, q) : 0, l = Math.hypot(p[0], p[1] - 13, p[2] + 1);
    return [p[0] * (1 + o / l), p[1] + ((p[1] - 13) * o) / l, p[2] + ((p[2] + 1) * o) / l];
  };
  b.shell(around(58), 19, (q, a) => at(q, a), { curly: true, colour: (q, _a, p) => tint(tint(b.main, [0, 0, 0], 0.72 - 0.72 * step(0.1, 0.75, curls(p, size))), b.tip, 0.35 * q) });
  for (let i = 0; i < 76; i++) { const a = r() * TAU, q = 0.06 + r() ** 1.2 * 0.85, p = at(q, a), d: V3 = [p[0], p[1] - 12, p[2] + 1]; b.coil([p[0] * 0.95, p[1] - d[1] * 0.04, p[2] * 0.95], [d[0] + (r() - 0.5) * 9, d[1] + (r() - 0.65) * 10, d[2] + (r() - 0.5) * 9], 1.3 + r() * 0.8, 0.5 + r() * 0.25, 0.24, 1.15); }
});

style('hair-curls-short', 'Short curls', 'hairgrey', [vol], (b) => {
  const v = b.s('volume'), r = rng(9), size = 1.9, at = (q: number, a: number): V3 => {
    const x = fromFront(a), line = x > 1.05 && x < 2 ? num(hairline(a), 9.5, 0.6) : hairline(a) - 0.6 * bell(x, 1), full = num(1.0, 2.9, v), p = b.skull(a, up(q, line), 0.15 + full * Math.sin(Math.PI * Math.min(0.5, q * 2.2 + 0.03)) ** 0.8 * (1 + 0.25 * step(0.5, 1, q)));
    const o = (curls(p, size) - 0.4) * 0.95 * step(0, 0.08, q), l = Math.hypot(p[0], p[1] - 13, p[2] + 1); return [p[0] * (1 + o / l), p[1] + ((p[1] - 13) * o) / l, p[2] + ((p[2] + 1) * o) / l];
  };
  b.shell(around(54), 17, at, { curly: true, colour: (_q, _a, p) => tint(b.main, [0, 0, 0], 0.62 - 0.62 * step(0.1, 0.75, curls(p, size))) });
  for (let i = 0; i < 90; i++) { const a = r() * TAU, q = 0.03 + r() * 0.92, p = at(q, a), d: V3 = [p[0], p[1] - 12, p[2] + 1]; b.coil([p[0] * 0.97, p[1], p[2] * 0.97], [d[0] * 0.5 + (r() - 0.5) * 12, d[1] * 0.4 - 3 + (r() - 0.5) * 9, d[2] * 0.5 + (r() - 0.5) * 12], 1.0 + r() * 0.5, 0.48 + r() * 0.2, 0.25, 1.1); }
});

/** Close shell from the hairline up, thin at the edge. */
function cap(b: Barber, thick: (q: number, a: number) => number, lift = 0, cols = 44, rows = 11, edge = 0): void {
  b.shell(around(cols), rows, (q, a) => { const p = b.skull(a, up(q, hairline(a) + lift), 0.06 + thick(q, a) * step(-0.05, 0.22, q)); return p; }, { colour: (q, a) => tint(tint(b.skin, b.root, edge || 0.75), tint(b.root, b.main, 0.45 + 0.35 * lumps(a * 9, q * 3, 1)), step(0, 0.12, q)) });
}
style('hair-crop', 'Crop', 'hairbrown', [vol, { id: 'sweep', name: 'Fringe', def: 0.5, low: 'Forward', high: 'Swept back' }], (b) => {
  const v = b.s('volume'), sw = b.s('sweep'), r = rng(3), top = num(0.7, 2.6, v), side = (a: number) => 0.32 + 0.12 * v + 0.2 * step(2, 3, fromFront(a));
  const thick = (q: number, a: number) => num(side(a), top, step(0.28, 0.72, q + 0.18 * bell(fromFront(a), 1.1)));
  cap(b, thick);
  // Top: rows of locks combed from a side parting.
  for (let i = 0; i < 46; i++) {
    const row = Math.floor(i / 9), u = (i % 9) / 8 + (r() - 0.5) * 0.08, z = num(8.2, -7.5, row / 4.4) + (r() - 0.5) * 0.8, x = num(-5.2, 5.4, u), len = num(4.6, 6.2, r()), fwd = num(0.8, -0.75, sw) * (row < 2 ? 1 : 0.2) - 0.35 * (row > 1 ? 1 : 0);
    const dome = (px: number, pz: number, o: number): V3 => { const a = Math.atan2(px, pz + 1), h = Math.min(1, Math.hypot(px / 7.3, (pz + 1) / 9.8)), y = num(24, 15, h ** 2.6), p = b.skull(a, y, o); return p; };
    const pts: V3[] = []; for (let k = 0; k <= 4; k++) { const t = k / 4, px = x - (t - 0.3) * len * 0.62 * (x > 2.6 ? -0.55 : 1), pz = z + (t - 0.3) * len * fwd + (row === 0 ? sw * -0.3 : 0); pts.push(dome(px, pz, top * (0.55 + 0.5 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.2))) + (row === 0 ? 0.55 * sw * Math.sin(Math.PI * t) + 0.25 : 0.2) + r() * 0.25)); }
    b.lock(pts, 2.0 + r() * 0.7, { thick: 0.42, seg: 5 });
  }
  for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1, a = num(1.0, 3.05, (i >> 1) / 12) * s, y = num(17.5, 14, r()), l = Math.min(4.2, y - hairline(a) + 0.4); if (l < 1) continue; b.lock([0, 0.5, 1].map((t) => b.skull(a + s * t * 0.16, y - l * t, side(a) + 0.18 - t * 0.12)), 2.0, { thick: 0.22, seg: 3 }); }
}, 'hair', false);

style('hair-buzz', 'Buzz cut', 'hairblack', [{ id: 'length', name: 'Length', def: 0.3, low: 'Shaved', high: 'Grown out' }], (b) => { const l = b.s('length'); cap(b, (q) => num(0.05, 0.75, l) * (0.7 + 0.5 * q), 0, 48, 12, 0.5); }, 'hair', false);

/** Columns that open cleanly at the temples so a fringe and side curtains can end at different heights. */
function curtain(b: Barber, split: number, fringe: number | null, low: (x: number) => number, out: (x: number, y: number) => number, wave: (a: number, y: number) => number): (a: number, y: number, o?: number) => V3 {
  const place = (a: number, y: number, o = 0): V3 => b.fall(a, y, out(fromFront(a), y) + o + wave(a, y));
  const front = fringe === null ? [] : around(12, -split, split); const cols = around(34, split, TAU - split);
  b.shell(cols, 14, (q, a) => place(a, num(low(fromFront(a)), 23.75, q < 0.55 ? (q / 0.55) * 0.52 : 0.52 + 0.48 * Math.sin(((q - 0.55) / 0.45) * Math.PI * 0.5))), { colour: (q) => tint(tint(b.main, [0, 0, 0], 0.28), b.main, step(0.0, 0.6, q)) });
  b.shell(cols, 5, (q, a) => { const p = place(a, num(low(fromFront(a)) + 0.4, 12, q), -0.9); return p; }, { flip: true, colour: () => b.root });
  if (fringe !== null) b.shell(front, 9, (q, a) => place(a, num(fringe + 0.5 * a * a, 23.75, Math.sin(q * Math.PI * 0.5)), 0.12 * (1 - q)), { colour: (q) => tint(tint(b.main, [0, 0, 0], 0.2), b.main, step(0, 0.5, q)) });
  return place;
}
style('hair-bob', 'Bob', 'hairblack', [long, vol], (b) => {
  const l = b.s('length'), v = b.s('volume'), end = num(5.2, -1.2, l), split = 0.86, r = rng(4), place = curtain(b, split, 14.7, (x) => end + 0.7 * step(1.6, 3, x), (x, y) => num(1.0, 2.2, v) * (0.75 + 0.35 * bell(y - 9, 9)) - 0.7 * step(end + 3.4, end, y) + 0.1 * x, () => 0);
  for (let i = 0; i < 30; i++) { const a = num(split + 0.03, TAU - split - 0.03, (i + r() * 0.5) / 30), top = num(19, 22.5, r()), e = end - 0.1 - r() * 0.35 + 0.7 * step(1.6, 3, fromFront(a)); b.lock([0, 0.25, 0.5, 0.75, 1].map((t) => place(a + (r() - 0.5) * 0.03, num(top, e, t), 0.12 + 0.12 * Math.sin(Math.PI * t))), 2.9, { thick: 0.34, seg: 7, blunt: 0.6 }); }
  for (let i = 0; i < 13; i++) { const a = num(-split, split, i / 12), e = 14.5 + 0.5 * a * a - r() * 0.3; b.lock([0, 0.35, 0.7, 1].map((t) => place(a * (0.7 + 0.3 * t), num(22.6, e, t ** 0.8), 0.3 + 0.1 * Math.sin(Math.PI * t))), 2.0, { thick: 0.3, seg: 5, blunt: 0.55 }); }
});
style('hair-long-wave', 'Long waves', 'hairbrown', [long, vol], (b) => {
  const l = b.s('length'), v = b.s('volume'), end = num(-1, -13, l), split = 0.5, r = rng(8), wave = (a: number, y: number) => 0.55 * step(14, 4, y) * Math.sin(y * 0.85 + Math.sin(a * 3) * 1.4), low = (x: number) => end - 1.5 * bell(x - Math.PI, 1.6) + 0.8;
  const place = curtain(b, split, null, low, (x, y) => num(0.9, 2.3, v) * (0.8 + 0.3 * bell(y - 6, 10)) * (x < 1 ? 0.75 : 1), wave);
  // Side parting: the front sections sweep down past the brow on each side.
  for (const s of [1, -1]) for (let i = 0; i < 6; i++) { const a0 = s * (0.05 + i * 0.05) + 0.16, a1 = s * num(0.86, 1.25, i / 5); b.lock([0, 0.2, 0.42, 0.65, 0.85, 1].map((t) => { const a = num(a0, a1, Math.sin(Math.min(1, t * 1.7) * Math.PI * 0.5) ** 1.2), y = num(23.4, end + 1.5 + i, t ** 0.92); return place(a, y, 0.45 - i * 0.03); }), 3.0, { thick: 0.45, seg: 11, blunt: 0.25 }); }
  b.shell(around(10, -split - 0.05, split + 0.05), 6, (q, a) => b.skull(a, num(18.7, 23.75, Math.sin(q * Math.PI * 0.5)), 0.1 + 0.9 * step(0, 0.35, q)));
  for (let i = 0; i < 36; i++) { const a = num(1.0, TAU - 1.0, (i + r() * 0.6) / 36), e = low(fromFront(a)) - 0.6 - r() * 1.6; b.lock([0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => place(a + 0.05 * Math.sin(t * 9 + i), num(num(17, 22, r() * 0.3 + 0.5), e, t), 0.15 + 0.2 * Math.sin(Math.PI * t))), 3.2, { thick: 0.45, seg: 9, blunt: 0.2 }); }
});
/** Hair combed back flat to a knot, with a soft side fringe. */
function combed(b: Barber, knot: V3, fringe: number): void {
  const r = rng(6); cap(b, (q, a) => 0.5 + 0.45 * q + 0.15 * bell(fromFront(a), 1), 0, 44, 11);
  for (let i = 0; i < 40; i++) {
    const a = num(-2.75, 2.75, (i + r() * 0.4) / 40), y0 = hairline(a) + 0.25, from = b.skull(a, y0, 0.35), ka = Math.atan2(knot[0], knot[2] + 1), da = a > 0 ? Math.PI : -Math.PI; void ka;
    b.lock([0, 0.25, 0.5, 0.75, 1].map((t) => { if (t === 0) return from; if (t === 1) return knot; const y = num(y0, knot[1], t) + Math.sin(Math.PI * t) * (y0 > 14 ? 24 - Math.max(y0, knot[1]) : 1.2) * 0.86; return b.skull(num(a, da, t * t * (3 - 2 * t) * 0.92), Math.min(23.6, y), 0.75 + 0.35 * Math.sin(Math.PI * t)); }), 2.5, { thick: 0.35, seg: 7, blunt: 0.5 });
  }
  if (fringe) for (let i = 0; i < 9; i++) { const t0 = i / 8; b.lock([0, 0.3, 0.6, 0.85, 1].map((t) => b.skull(num(-0.42 + t0 * 0.2, num(0.35, 1.18, t0), t), num(21.8, num(15.2, 11.2, t0 ** 2), t ** 1.25), 1.15 + 0.45 * Math.sin(Math.PI * t) - t * 0.5)), 2.0, { thick: 0.35, seg: 6, blunt: 0.12 }); }
}
style('hair-tied', 'Tied up', 'hairblack', [{ id: 'bun', name: 'Bun', def: 0.5, low: 'Small', high: 'Big' }], (b) => {
  const k: V3 = [0, 18.6, -10.8], R = num(2.2, 4.2, b.s('bun')); combed(b, k, 1); const o: V3 = [0, k[1] + 0.5, k[2] - R * 0.7];
  for (let i = 0; i < 11; i++) { const g = (i / 11) * TAU, tilt = 0.9; b.lock(Array.from({ length: 7 }, (_, j) => { const t = j / 6, a = t * 2.6 - 1.3, x = Math.sin(a) * R, y = Math.cos(a) * R * 0.95; const px = x * Math.cos(g) - y * Math.sin(g) * tilt, py = x * Math.sin(g) + y * Math.cos(g) * tilt; return [o[0] + px * 0.95, o[1] + py * 0.95, o[2] - Math.sqrt(Math.max(0, R * R - (px * px + py * py) * 0.96)) * 0.72] as V3; }), R * 0.95, { thick: 0.7, seg: 8, blunt: 0.5, centre: o }); }
  b.shell(around(14), 6, (q, a) => { const e = q * Math.PI; return [o[0] + Math.sin(e) * Math.sin(a) * R * 0.92, o[1] + Math.sin(e) * Math.cos(a) * R * 0.92, o[2] - Math.cos(e) * R * 0.72]; }, { colour: () => b.root, flip: true });
});
style('hair-ponytail', 'Ponytail', 'hairdark', [long], (b) => {
  const k: V3 = [0, 18.8, -10.6], l = num(9, 24, b.s('length')), r = rng(2); combed(b, k, 1);
  for (let i = 0; i < 16; i++) { const g = (i / 16) * TAU, c = Math.cos(g), s = Math.sin(g), len = l * (0.8 + 0.2 * r()); b.lock([0, 0.15, 0.35, 0.6, 0.8, 1].map((t) => { const w = 2.3 * Math.sin(Math.PI * Math.min(0.96, t * 0.8 + 0.12)) ** 0.8, y = k[1] + 1.6 * Math.sin(Math.min(1, t * 4) * Math.PI) * (1 - t) - len * t ** 1.15; return [c * w + 0.4 * Math.sin(t * 5), y + (t < 0.2 ? s * w * 0.6 : 0), k[2] - 1.1 - 2.8 * Math.sin(Math.min(1, t * 1.4) * Math.PI * 0.62) - s * w * 0.8] as V3; }), 2.3, { thick: 0.55, seg: 8, blunt: 0.12, centre: [0, k[1] - 5, k[2] - 3] }); }
  const n = 12, tie = b.shell(around(n), 5, (q, a) => { const e = q * TAU, R = 1.35 + 0.45 * Math.cos(e); return [Math.sin(a) * R, k[1] + Math.cos(a) * R, k[2] - 0.9 + 0.5 * Math.sin(e)]; }, { colour: () => [0.6, 0.12, 0.14] }); void tie;
});

style('beard-full', 'Full beard', 'hairwhite', [long], (b) => {
  const l = b.s('length'), size = 1.25, r = rng(12), drop = num(0.3, 4.6, l), jaw = b.beardBones;
  const top = (a: number) => { const x = Math.abs(a); return x < 0.24 ? 3.55 : x < 0.46 ? num(3.55, 6.4, step(0.24, 0.42, x)) : num(6.4, 10.2, step(0.5, 1.35, x)); };
  const at = (q: number, a: number): V3 => {
    const x = Math.abs(a), t = top(a), low = num(-0.2, 5.0, step(0.5, 1.5, x)), y = num(t, low, Math.min(1, q * 1.35)), under = Math.max(0, q - 0.74) / 0.26, full = num(0.7, 1.7, l) * Math.sin(Math.PI * Math.min(0.5, q * 1.6 + 0.04)) * (1 - 0.45 * step(0.7, 1.45, x));
    const p = b.skull(a, Math.max(0.4, y), full), f = b.head.face, mz = x < 0.7 ? 0.35 : 0; void f;
    const g: V3 = [p[0] * (1 - under * 0.45), Math.min(p[1], y) - drop * step(0.25, 0.85, q) * (1 - step(0.3, 1.3, x)) - under * 0.6, p[2] + mz - under * 3.4 + 0.4 * (1 - under) * bell(x, 0.6)];
    const o = (curls(g, size) - 0.4) * 0.5 * step(0, 0.12, q); return [g[0] * (1 + o / 9), g[1], g[2] + o * 0.8];
  };
  b.shell(around(38, 1.42, -1.42), 14, at, { curly: true, w: jaw, flip: false, colour: (q, _a, p) => tint(tint(b.skin, b.main, step(-0.05, 0.1, q)), [0, 0, 0], 0.5 - 0.5 * step(0.05, 0.6, curls(p, size))) });
  for (let i = 0; i < 46; i++) { const a = num(-1.25, 1.25, r()), p = at(0.12 + r() * 0.72, a); b.coil([p[0], p[1], p[2] - 0.15], [p[0] * 0.5 + (r() - 0.5) * 3, -4, 3 + (r() - 0.5) * 3], 1.1, 0.34, 0.2, 1.1, jaw); }
  // Moustache: two sweeps from under the nose.
  for (const s of [1, -1]) for (let i = 0; i < 4; i++) b.lock([0, 0.3, 0.65, 1].map((t) => { const x = s * num(0.12, 2.9 - i * 0.25, t), y = 6.35 - i * 0.28 - t * t * (1.7 - i * 0.2), f = b.head.face(x, y); return [f[0], f[1], f[2] + 0.42 - t * 0.1 + i * 0.03] as V3; }), 0.95, { thick: 0.4, seg: 5, curly: true, blunt: 0.2, centre: [0, 5, 4], w: jaw });
}, 'beard', false);
