import { aim, around, type Barber, bend, cap, comb, curls, fringe, fromFront, gather, hairline, hairStyles, strands, TAU, tidy, under } from '@/characters/geom/barber';
import { tint } from '@/characters/geom/buf';
import { bell, num, step, type V3 } from '@/characters/geom/vec';
import { hairs } from '@/data/defs';
import { look } from '@/data/palette';
import { rng } from '@/core/util';

/** The styles everybody starts with. The rest are filed by length and kind beside this. */
type Parts = [string, string, string];
/** Styles with nothing to tie have two parts to colour; the third name repeats so it is not offered. */
export const LOOSE: Parts = ['Hair', 'Tips', 'Tips'], TIED: Parts = ['Hair', 'Tips', 'Tie'];
export const vol = { id: 'volume', name: 'Volume', def: 0.5, low: 'Flat', high: 'Full' }, long = { id: 'length', name: 'Length', def: 0.5, low: 'Shorter', high: 'Longer' };
export const style = (id: string, name: string, c: string | [string, string], sliders: { id: string; name: string; def: number; low?: string; high?: string }[], grow: (b: Barber) => void, o: { kind?: 'hair' | 'beard'; parts?: Parts; covers?: boolean; bare?: boolean } = {}) => {
  hairs.add({ id, name, kind: o.kind ?? 'hair', parts: o.parts ?? (typeof c === 'string' ? LOOSE : TIED), look: typeof c === 'string' ? look(c) : look(c[0], c[0], c[1]), sliders, price: 0 }); hairStyles.add({ id, grow, covers: o.covers ?? true, bare: o.bare });
};
const up = (q: number, line: number) => num(line, 23.75, Math.sin(q * Math.PI * 0.5) ** 1.1);

style('hair-afro', 'Big curls', 'hairdark', [vol], (b) => {
  const v = b.s('volume'), size = 3.1, at = (q: number, a: number, k = 1): V3 => {
    const x = fromFront(a), line = x > 1 ? num(hairline(a), 6.2, 0.75) : hairline(a) - 0.3, full = num(2.4, 6.4, v), body = Math.sin(Math.PI * Math.min(0.5, q * 1.5 + 0.02)) ** 0.75;
    const p = b.skull(a, up(q, line), full * body * (x < 0.9 ? num(0.62, 1, Math.min(1, q * 2.4)) : 1) * (0.9 + 0.1 * Math.sin(q * 3)) * k), c = curls(p, size) - 0.5, o = k === 1 ? c * 1.7 * step(0, 0.1, q) : 0, l = Math.hypot(p[0], p[1] - 13, p[2] + 1);
    return [p[0] * (1 + o / l), p[1] + ((p[1] - 13) * o) / l, p[2] + ((p[2] + 1) * o) / l];
  };
  b.shell(around(56), 16, (q, a) => at(q, a), { curly: true, colour: (q, _a, p) => tint(tint(b.main, [0, 0, 0], 0.66 - 0.66 * curls(p, size)), b.tip, 0.35 * q) });
});

style('hair-curls-short', 'Short curls', 'hairgrey', [vol], (b) => {
  const v = b.s('volume'), size = 2.2, at = (q: number, a: number): V3 => {
    const x = fromFront(a), line = x > 1.05 && x < 2 ? num(hairline(a), 9.5, 0.6) : hairline(a) - 0.6 * bell(x, 1), full = num(1.0, 2.9, v), p = b.skull(a, up(q, line), 0.15 + full * Math.sin(Math.PI * Math.min(0.5, q * 2.2 + 0.03)) ** 0.8 * (1 + 0.25 * step(0.5, 1, q)));
    const o = (curls(p, size) - 0.45) * 1.15 * step(0, 0.08, q), l = Math.hypot(p[0], p[1] - 13, p[2] + 1); return [p[0] * (1 + o / l), p[1] + ((p[1] - 13) * o) / l, p[2] + ((p[2] + 1) * o) / l];
  };
  b.shell(around(44), 13, at, { curly: true, colour: (_q, _a, p) => tint(b.main, [0, 0, 0], 0.55 - 0.55 * curls(p, size)) });
});

style('hair-crop', 'Crop', 'hairbrown', [vol, { id: 'sweep', name: 'Fringe', def: 0.5, low: 'Forward', high: 'Swept back' }], (b) => {
  const v = b.s('volume'), sw = b.s('sweep'), top = num(0.9, 2.5, v), side = num(0.35, 0.6, v);
  cap(b, { thick: (a, y) => side * step(5, 12, y + 4 * step(1.7, 1.2, fromFront(a))), dark: (_a, y) => num(0.8, 1, step(6, 12, y)) });
  // One sheet falls away from a side parting all the way round: long across the top, short at the back.
  const place = comb(b, { part: -0.5, back: aim(Math.PI - 0.5, 1.02), open: [0.92 - 0.1 * sw, 0.98], jag: 0.16, to: (a) => { const x = fromFront(a); return num(num(15.2, 14.6, sw), 11.5, step(1.0, 2.3, x)); },
    out: (a, t, _y, s) => { const front = bell(fromFront(a - 0.35), 1.5); return 0.12 + (num(side, top, 0.35 + 0.65 * bell(fromFront(a - 0.4), 2.2)) * Math.sin(Math.PI * (0.06 + t * 0.8)) ** 0.7 + front * sw * 0.9 * Math.sin(Math.PI * Math.min(1, t * 1.3))) * step(-0.03, 0.12, t) - 0.26 * (1 - s.h) * step(0, 0.2, t) * step(1.08, 0.8, t); } });
  b.pelt(strands(24, 5), 8, place, { tuck: 0.25, fade: 0.5 });
  // The front few strands: combed forward over the forehead, or lifted back.
  b.pelt(strands(7, 9, 3, 0, 1), 7, (s, t) => { const x = num(-0.46, 0.86, s.u), end = num(num(16.4, 16.9, s.u), 19.4, sw), k = t * (1 - 0.12 * s.r - 0.08 * (1 - s.h)), edge = step(0, 0.12, s.u) * step(1, 0.88, s.u); return b.on(bend(aim(num(-0.7, 0.2, s.u), 1.12), b.to(x + 0.2 * k, end), k), 0.3 + edge * (top * 0.95 * Math.sin(Math.PI * (0.25 + k * 0.62)) + 0.25 + sw * 0.7 * bell(k - 0.75, 0.6)) - 0.24 * (1 - s.h)); }, { tuck: 0.4 });
}, { covers: false });

style('hair-buzz', 'Buzz cut', 'hairblack', [{ id: 'length', name: 'Length', def: 0.3, low: 'Shaved', high: 'Grown out' }], (b) => { const l = b.s('length'); cap(b, { thick: () => num(0.03, 0.75, l), dark: (_a, y) => num(0.55, 1, step(-0.1, 0.5, l)) * num(0.85, 1, step(8, 16, y)), cols: 48, rows: 12, soft: 0.45 }); }, { covers: false });

style('hair-bob', 'Bob', 'hairblack', [long, vol], (b) => {
  const l = b.s('length'), v = b.s('volume'), end = num(5.2, -1.2, l), full = num(0.9, 2.1, v), crown = aim(0, 1.4), low = (a: number) => end + 0.8 * step(1.6, 3, fromFront(a));
  cap(b, { cols: 26, rows: 5, thick: () => 0.2 });
  const place = comb(b, { part: 0, front: crown, back: aim(Math.PI, 1.5), open: [0.84, 0.84], jag: 0.05, drop: low,
    out: (a, t, y, s) => 0.35 + full * Math.sin(Math.PI * Math.min(0.5, 0.16 + t * 0.4)) * (0.82 + 0.25 * bell(y - 8, 8)) - 0.95 * step(end + 4, end - 0.2, y) ** 1.6 - 0.26 * (1 - s.h) * step(0.1, 0.5, t) - 0.55 * step(1.0, 0.84, fromFront(a)) * step(0.2, 0.9, t) });
  b.pelt(strands(23, 4), [0, 0.08, 0.18, 0.3, 0.42, 0.52, 0.64, 0.76, 0.87, 0.95, 1], place, { tuck: 0.7, close: true });
  fringe(b, { from: crown, arc: [-0.98, 0.98], end: (a) => 14.5 + 0.5 * a * a - 1.4 * step(0.72, 0.98, Math.abs(a)), out: (t) => 0.5 + full * 0.95 * Math.sin(Math.PI * (0.15 + t * 0.62)), n: 12, seed: 14, jag: 0.03 });
});
style('hair-long-wave', 'Long waves', 'hairbrown', [long, vol], (b) => {
  const l = b.s('length'), v = b.s('volume'), end = num(-1, -13, l), full = num(0.8, 2.1, v), low = (a: number) => end + 2.2 * step(1.9, 0.8, fromFront(a)) - 1.2 * bell(fromFront(a) - Math.PI, 1.2);
  cap(b, { cols: 26, rows: 5, thick: () => 0.2 });
  const place = comb(b, { part: -0.24, back: aim(Math.PI - 0.3, 1.1), open: [1.0, 1.0], jag: 0.12, drop: low,
    // Waves start at the cheek and roll out of step from one side to the other.
    wave: (a, y) => { const k = step(13, 3, y) * num(0.7, 1.15, v), f = Math.sin(y * 0.6 + 1.1 * Math.sin(a * 2.2) + a) * k; return [Math.sin(a) * f + 0.35 * Math.cos(a) * f, 0, Math.cos(a) * f * 0.8]; },
    out: (a, t, y, s) => 0.15 + (full * (0.75 + 0.35 * bell(y - 5, 9)) * (1 - 0.35 * step(-2, -12, y)) + 0.6) * step(-0.05, 0.4, t) - 0.34 * (1 - s.h) * step(0.05, 0.4, t) - 0.5 * step(1.18, 1.0, fromFront(a)) * step(0.25, 0.6, t) });
  b.pelt(strands(23, 8), [0, 0.05, 0.13, 0.24, 0.36, 0.48, 0.56, 0.64, 0.72, 0.8, 0.87, 0.94, 1], place, { tuck: 0.6, fade: 0.35 });
});

/** Hair combed back to a knot, with a soft side fringe if there is one. */
function combed(b: Barber, knot: V3, side: boolean): void {
  under(b);
  gather(b, (u) => b.to(Math.PI + u * TAU, tidy(Math.PI + u * TAU) + 0.15), knot, { n: 25, seed: 6, thick: (t) => 0.42 + 0.75 * Math.sin(Math.PI * (0.1 + t * 0.72)) });
  if (side) b.pelt(strands(6, 12), 8, (s, t) => { const k = t * (1 - 0.14 * s.r - 0.1 * (1 - s.h)), a = num(num(-0.5, -0.2, s.u), num(1.0, 1.5, s.u), k), y = num(num(19.4, 21.8, s.u), num(13.4, 13.9, s.u), k ** 1.5), edge = step(0, 0.2, s.u) * step(1.02, 0.86, s.u); return b.skull(a, y, 0.35 + (0.95 + 0.55 * Math.sin(Math.PI * k)) * edge * step(1.15, 0.6, k) - 0.2 * (1 - s.h)); }, { tuck: 0.3 });
}
style('hair-tied', 'Tied up', ['hairblack', 'coral'], [{ id: 'bun', name: 'Bun', def: 0.5, low: 'Small', high: 'Big' }], (b) => {
  const R = num(2.3, 4.2, b.s('bun')), d = aim(Math.PI, 0.52), k = b.on(d, 0.8); combed(b, d, true);
  b.bun(b.on(d, 0.9 + R * 0.72), d, R); b.band(k, d, 1.25 + R * 0.12, 0.42);
});
/** A tail: thick ropes of hair side by side, narrowing to the ends. */
export function tail(b: Barber, pts: V3[], r: number, o: { seed?: number; n?: number; seg?: number; ends?: number } = {}): void {
  const n = o.n ?? 7, rnd = rng(o.seed ?? 3);
  b.rope(pts, (t) => r * (t < 0.2 ? num(0.5, 1, step(0, 0.2, t)) : num(1, 0.3, ((t - 0.2) / 0.8) ** 2)), { sides: n * 2, seg: o.seg ?? 10, flat: 0.85, bump: (t, g) => (g % 2 ? -0.17 : 0.03) * step(0, 0.2, t), colour: (t, s) => b.hue(0.15 + t * 0.85, { u: s.u, h: s.h < 0 ? 0 : 1, r: 0.35 + 0.3 * Math.abs(Math.sin(s.u * 21)) }, 0.5) });
  const [p, q] = [pts.at(-2)!, pts.at(-1)!], ln = o.ends ?? 4;
  for (let i = 0; i < ln; i++) { const a = (i / ln) * TAU + rnd(), k = r * 0.42; b.lock([0, 0.5, 1].map((t) => [num(p[0], q[0], 0.35 + t * 0.8) + Math.sin(a) * k * (1 - t * 0.6), num(p[1], q[1], 0.35 + t * (0.75 + 0.35 * rnd())), num(p[2], q[2], 0.35 + t * 0.8) + Math.cos(a) * k * (1 - t * 0.6)] as V3), r * 1.0, { thick: 0.35, seg: 4, blunt: 0.1, centre: [q[0], q[1], q[2]] }); }
}
style('hair-ponytail', 'Ponytail', ['hairdark', 'coral'], [long], (b) => {
  const l = num(9, 24, b.s('length')), d = aim(Math.PI, 0.55), k = b.on(d, 0.9); combed(b, d, true);
  tail(b, [k, [0.2, k[1] + 0.9, k[2] - 2.2], [0.4, k[1] - 1.6, k[2] - 4.0], [0.1, k[1] - l * 0.45, k[2] - 4.0], [-0.4, k[1] - l * 0.75, k[2] - 3.1], [0.1, k[1] - l, k[2] - 3.0]], 2.5, { seg: 12 });
  b.band(b.on(d, 1.25), d, 1.3, 0.5);
});

style('beard-full', 'Full beard', 'hairwhite', [long], (b) => {
  const l = b.s('length'), size = 1.25, drop = num(0.3, 4.6, l), jaw = b.beardBones;
  const top = (a: number) => { const x = Math.abs(a); return x < 0.24 ? 3.55 : x < 0.46 ? num(3.55, 6.4, step(0.24, 0.42, x)) : num(6.4, 10.2, step(0.5, 1.35, x)); };
  const at = (q: number, a: number): V3 => {
    const x = Math.abs(a), t = top(a), low = num(-0.2, 5.0, step(0.5, 1.5, x)), y = num(t, low, Math.min(1, q * 1.35)), under = Math.max(0, q - 0.74) / 0.26, full = num(0.7, 1.7, l) * Math.sin(Math.PI * Math.min(0.5, q * 1.6 + 0.04)) * (1 - 0.45 * step(0.7, 1.45, x));
    const p = b.skull(a, Math.max(0.4, y), full), mz = x < 0.7 ? 0.35 : 0;
    const g: V3 = [p[0] * (1 - under * 0.45), Math.min(p[1], y) - drop * step(0.25, 0.85, q) * (1 - step(0.3, 1.3, x)) - under * 0.6, p[2] + mz - under * 3.4 + 0.4 * (1 - under) * bell(x, 0.6)];
    const o = (curls(g, size) - 0.4) * 0.5 * step(0, 0.12, q); return [g[0] * (1 + o / 9), g[1], g[2] + o * 0.8];
  };
  b.shell(around(32, 1.42, -1.42), 11, at, { curly: true, w: jaw, flip: false, colour: (q, _a, p) => tint(tint(b.skin, b.main, step(-0.05, 0.1, q)), [0, 0, 0], 0.45 - 0.45 * curls(p, size)) });
  // Moustache: two sweeps from under the nose.
  for (const s of [1, -1]) for (let i = 0; i < 4; i++) b.lock([0, 0.3, 0.65, 1].map((t) => { const x = s * num(0.12, 2.9 - i * 0.25, t), y = 6.35 - i * 0.28 - t * t * (1.7 - i * 0.2), f = b.head.face(x, y); return [f[0], f[1], f[2] + 0.42 - t * 0.1 + i * 0.03] as V3; }), 0.95, { thick: 0.4, seg: 5, curly: true, blunt: 0.2, centre: [0, 5, 4], w: jaw });
}, { kind: 'beard', covers: false });
