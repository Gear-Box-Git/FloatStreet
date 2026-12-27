import { aim, around, type Barber, cap, curls, fromFront, gather, hairline, half, TAU, tidy } from '@/characters/geom/barber';
import { tint } from '@/characters/geom/buf';
import { bell, num, step, type V3 } from '@/characters/geom/vec';
import { rng } from '@/core/util';
import { long, style, vol } from './hair';

/** Coils and curls left to be themselves. Big curls and short curls are with the first styles. */
const puffy = { id: 'puff', name: 'Puff', def: 0.5, low: 'Small', high: 'Big' };
/** Smoothed up from the hairline, still with its own texture. */
const smooth = (t: number) => 0.3 + 0.5 * Math.sin(Math.PI * (0.08 + t * 0.6));
const edges = (b: Barber, parted = false): void => cap(b, { cols: 40, rows: 7, mat: 'curl', /* Sunk out of sight along a parting, so it is a clean line of scalp. */ thick: (a) => 0.12 - (parted ? 0.7 * step(0.5, 0.25, Math.min(fromFront(a), Math.PI - fromFront(a))) : 0), dark: (a, y) => num(0.25, 0.92, step(tidy(a) - 1.4, tidy(a) + 0.4, y)) });

style('hair-high-puff', 'High puff', ['hairblack', 'sun'], [puffy], (b) => {
  const R = num(5.4, 8.6, b.s('puff')), d = aim(Math.PI, 1.12), c = b.on(d, 0.3 + R * 0.62); edges(b);
  gather(b, (u) => { const a = Math.PI + u * TAU; return b.to(a, tidy(a) + 0.15); }, d, { n: 26, seed: 8, thick: smooth, mat: 'curly', stop: 2.7, per: 2, deep: 0.16 });
  b.puff(c, [R * 1.08, R * 0.86, R], 2.7, 34, 19, 1.55); b.band(b.on(d, 0.8), d, 2.9, 0.65);
});
style('hair-two-puffs', 'Two puffs', ['hairdark', 'coral'], [puffy], (b) => {
  const R = num(3.6, 6.0, b.s('puff')); edges(b, true);
  for (const s of [1, -1]) {
    const d = aim(s * 1.72, 0.8); gather(b, half(b, s), d, { n: 16, seed: 9 + s, thick: smooth, mat: 'curly', stop: 1.7, per: 2, deep: 0.16 });
    b.puff(b.on(d, 0.6 + R * 0.78), [R, R * 0.96, R], 2.3, 22, 13, 1.45); b.band(b.on(d, 0.75), d, 1.85, 0.5);
  }
});

/** Sides clipped close, darker towards the top. */
const faded = (b: Barber, from: number, to: number, thick = 0.5): void => cap(b, { cols: 48, rows: 11, mat: 'curl', soft: 0.1, thick: (_a, y) => thick * step(from, to + 1, y), dark: (_a, y) => num(0.12, 1, step(from, to, y)) });
style('hair-flat-top', 'Flat top', 'hairblack', [{ id: 'height', name: 'Height', def: 0.4, low: 'Low', high: 'Tall' }, { id: 'fade', name: 'Fade', def: 0.5, low: 'Low', high: 'High' }], (b) => {
  const top = num(25, 28.4, b.s('height')), f = b.s('fade'), lo = num(5, 13, f), hi = num(12, 20.5, f); faded(b, lo, hi, 0.5);
  // Up the sides like the head, then on up like a hedge, with a soft corner and a level top.
  const base = (a: number) => num(16.6, 18.2, bell(fromFront(a), 1.2)), wall = (a: number): V3 => b.skull(a, base(a) + 0.4, 0.6);
  b.shell(around(44), 14, (q, a) => {
    const w = wall(a), x = fromFront(a), slope = 0.95 + 0.008 * (top - 25); let p: V3;
    if (q < 0.22) p = b.skull(a, num(base(a) - 2.4, base(a) + 0.4, q / 0.22), num(0.06, 0.6, step(0, 0.24, q)));
    else if (q < 0.6) { const t = (q - 0.22) / 0.38, k = num(1, slope, t); p = [w[0] * k, num(w[1], top - 1.5, t), (w[2] + 1) * k - 1 - 0.5 * t * bell(x, 1.6)]; }
    else { const t = (q - 0.6) / 0.4, k = slope * (t < 0.2 ? 1 - 4 * t * t : num(0.84, 0.02, (t - 0.2) / 0.8)); p = [w[0] * k, top - 1.5 - 0.5 * Math.max(0, -Math.cos(a)) * (1 - t) + 1.3 * Math.sin(Math.min(1, t / 0.3) * Math.PI * 0.5) + 0.35 * t, (w[2] + 1) * k - 1 - 0.5 * bell(x, 1.6) * k]; }
    const o = (curls(p, 1.3) - 0.5) * 0.35 * step(0.05, 0.25, q); return [p[0] * (1 + o / 9), p[1] + (q > 0.6 ? o * 0.6 : 0), p[2] + (o * p[2]) / 9];
  }, { curly: true, colour: (q, a, p) => tint(tint(b.skin, tint(b.main, b.tip, step(0.55, 0.7, q)), num(0.12, 1, step(lo, hi, p[1] + 2.4 * step(1.1, 0.7, fromFront(a)) + 30 * step(1.0, 0.75, fromFront(a))))), [0, 0, 0], 0.38 - 0.38 * curls(p, 1.3)) });
});
style('hair-fade-curls', 'Fade and curls', 'hairdark', [vol, { id: 'fade', name: 'Fade', def: 0.5, low: 'Low', high: 'High' }], (b) => {
  const v = b.s('volume'), f = b.s('fade'), lo = num(5, 11.5, f), hi = num(11, 16.5, f), size = 2.05; faded(b, lo, hi, 0.45);
  const r = rng(4), line = (a: number) => num(num(15.4, 17, f), 18.0, bell(fromFront(a), 1.3));
  b.shell(around(44), 13, (q, a) => {
    const y = num(line(a), 23.75, Math.sin(q * Math.PI * 0.5) ** 1.1), over = bell(fromFront(a), 1.3), p = b.skull(a, y - over * 1.2 * step(0.3, 0, q) * v, 0.2 + num(1.1, 2.9, v) * num(step(-0.02, 0.5, q), step(-0.04, 0.24, q), over) * (1 + 0.3 * over)), o = (curls(p, size) - 0.45) * 1.5 * step(0, 0.1, q), l = Math.hypot(p[0], p[1] - 13, p[2] + 1);
    return [p[0] * (1 + o / l), p[1] + ((p[1] - 13) * o) / l, p[2] + ((p[2] + 1) * o) / l];
  }, { curly: true, colour: (q, _a, p) => tint(tint(b.main, b.tip, step(0.1, 0.6, q)), [0, 0, 0], 0.62 - 0.62 * curls(p, size)) });
  // A few curls have a mind of their own and drop forward.
  for (let i = 0; i < 9; i++) { const a = num(-0.75, 0.75, (i + 0.5) / 9) + (r() - 0.5) * 0.1, y = 19.2 - Math.abs(a) - r() * 0.6; ringlet(b, b.skull(a, y, 1.2 + v), b.skull(a + (r() - 0.5) * 0.2, y - 2 - r() * 1.4, 0.7 + v * 0.5), 0.62, 1.2, 7, i); }
});

/** One corkscrew: a rope wound round the line it hangs on. */
export function ringlet(b: Barber, p: V3, q: V3, r: number, turns: number, seg: number, seed: number, bow = 0): void {
  const pts = Array.from({ length: seg + 1 }, (_, i) => { const t = i / seg, a = seed * 2.4 + t * turns * TAU, w = r * 0.62 * step(0, 0.2, t); return [num(p[0], q[0], t) * (1 + (bow * Math.sin(Math.PI * t)) / 9) + Math.sin(a) * w, num(p[1], q[1], t), num(p[2], q[2], t) * (1 + (bow * Math.sin(Math.PI * t)) / 9) + Math.cos(a) * w] as V3; });
  b.rope(pts, (t) => r * (0.55 + 0.45 * step(0, 0.25, t)) * (1 - 0.45 * step(0.7, 1, t)), { mat: 'curly', sides: 4, ends: 'tip', seg, uv: [0.05, 1], gap: r * 0.7, colour: (t, s) => tint(b.hue(0.15 + t * 0.85, { u: 0, h: 1, r: s.r }), [0, 0, 0], 0.32 * (0.5 + 0.5 * Math.cos(s.u * TAU + t * turns * TAU + seed))) });
}
style('hair-curls-shoulder', 'Shoulder curls', 'hairbrown', [long, vol], (b) => {
  const l = b.s('length'), v = b.s('volume'), end = num(4, -5, l), size = 2.7, r = rng(17);
  const low = (a: number) => end + 1.5 + 1.2 * step(1.9, 0.9, fromFront(a));
  cap(b, { cols: 26, rows: 5, mat: 'curl', thick: () => 0.3 });
  const at = (q: number, a: number): V3 => {
    const x = fromFront(a), face = step(0.62, 1.0, x), line = num(hairline(a) + 0.2, low(a), step(0.72, 0.95, x)), y = q < 0.55 ? num(line, 13.5 + 4 * (1 - face), q / 0.55) : num(13.5 + 4 * (1 - face), 23.75, Math.sin(((q - 0.55) / 0.45) * Math.PI * 0.5));
    const full = num(1.5, 4.2, v) * (0.55 + 0.45 * step(20, 11, y)) * (1 - 0.25 * step(6, -4, y)) * num(0.6, 1, step(0.7, 1.3, x)) * step(-0.05, 0.12, q), p = b.clear(b.fall(a, y, 0.2 + full), 0.8), o = (curls(p, size) - 0.45) * 1.6 * step(0, 0.1, q), h = Math.hypot(p[0], p[2] + 1);
    return [p[0] + (p[0] / h) * o, p[1] + (p[1] > 14 ? ((p[1] - 13) / 12) * o : 0), p[2] + ((p[2] + 1) / h) * o];
  };
  b.shell(around(42), 16, at, { curly: true, colour: (q, _a, p) => tint(tint(b.main, b.tip, 0.7 * step(0.5, 0, q)), [0, 0, 0], 0.6 - 0.6 * curls(p, size)) });
  for (let i = 0; i < 19; i++) { const a = num(0.86, TAU - 0.86, (i + 0.3 + r() * 0.4) / 19), p = b.fall(a, num(9, 13, r()), 1.0 + v * 2.6), y = low(a) - 0.8 - r() * 1.6; ringlet(b, p, [p[0] * 1.02, y, p[2] * 1.02], 0.95, (p[1] - y) / 5, 9, i, 0.3); }
  // Four more break up the edge over the forehead.
  for (const [i, a] of [-0.62, -0.36, 0.42, 0.68].entries()) ringlet(b, b.skull(a, 18.8, 1.4 + v), b.skull(a * 1.25, 14.6 - i % 2, 0.9 + 0.4 * v), 0.72, 1.3, 7, i + 3);
});
