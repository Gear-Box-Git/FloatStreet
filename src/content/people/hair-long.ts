import { aim, cap, comb, fromFront, gather, half, strands, TAU, tidy, under } from '@/characters/geom/barber';
import { bell, num, step, type V3 } from '@/characters/geom/vec';
import { long, style, tail, vol } from './hair';

/** Long hair, loose or put up. */
const bun = { id: 'bun', name: 'Bun', def: 0.5, low: 'Small', high: 'Big' };

style('hair-straight-long', 'Long and straight', 'hairblack', [long, vol], (b) => {
  const l = b.s('length'), v = b.s('volume'), end = num(-3, -19, l), full = num(0.5, 1.5, v); cap(b, { cols: 26, rows: 5, thick: () => 0.05 });
  b.pelt(strands(24, 91), [0, 0.01, 0.06, 0.13, 0.21, 0.3, 0.39, 0.49, 0.58, 0.68, 0.79, 0.9, 1], comb(b, { part: 0, back: aim(Math.PI, 1.0), open: [1.0, 1.0], jag: 0.04, drop: (a) => end + 0.6 * step(1.9, 0.9, fromFront(a)) + num(2, 5.5, l) * step(1.36, 1.0, fromFront(a)),
    out: (a, t, y, s) => 0.12 + (0.75 + full * (0.8 + 0.2 * bell(y - 7, 9)) * (1 - 0.45 * step(4, -10, y))) * step(-0.03, 0.08, t) - 0.24 * (1 - s.h) * step(0.03, 0.3, t) - 0.45 * step(1.16, 1.0, fromFront(a)) * step(0.25, 0.6, t) }), { tuck: 0.5, fade: 0.35 });
});

style('hair-half-up', 'Half up', ['hairred', 'teal'], [long, vol], (b) => {
  const l = b.s('length'), v = b.s('volume'), end = num(1, -12, l), full = num(0.7, 1.8, v), knot = aim(Math.PI, 0.5), split = 0.42; under(b, 0.2);
  // The lower half hangs from behind the ears; the upper half is drawn back over it.
  b.pelt(strands(20, 95), [0, 0.12, 0.24, 0.36, 0.48, 0.58, 0.68, 0.78, 0.89, 1], comb(b, { part: 0, front: aim(0, 1.45), back: aim(Math.PI, 1.3), open: [1.32, 1.32], jag: 0.16, drop: (a) => end + 1.6 * step(2.0, 1.3, fromFront(a)) - bell(fromFront(a) - Math.PI, 1.1),
    wave: (a, y) => { const f = Math.sin(y * 0.55 + Math.sin(a * 3)) * step(12, 2, y) * 0.95; return [Math.sin(a) * f, 0, Math.cos(a) * f]; },
    out: (a, t, y, s) => 0.3 + full * (0.75 + 0.45 * bell(y - 5, 8)) * step(0.1, 0.9, t) - 0.28 * (1 - s.h) - 0.5 * step(1.5, 1.32, fromFront(a)) }), { tuck: 0.6 });
  gather(b, (u) => { const a = Math.PI + u * TAU, x = fromFront(a), y = num(tidy(a) + 0.15, num(13.9, 13.2, step(1.6, 2.4, x)), step(1.3, 1.75, x)); return b.to(a, y); }, knot, { n: 24, seed: 96, thick: (t, s) => 0.55 + (0.6 + full * 0.55) * Math.sin(Math.PI * (0.12 + t * 0.7)) + 0.25 * step(0.25, 0.6, Math.abs(s.u - 0.5)) * (1 - t) * split });
  const k = b.on(knot, 1.5); tail(b, [k, [0, k[1] + 0.3, k[2] - 1.5], [0.2, k[1] - 2.5, k[2] - 2.6], [0, k[1] - 7, k[2] - 2.4], [0, Math.max(k[1] - 15, end + 5), k[2] - 1.6]], 2.1, { seg: 9, seed: 5 }); b.band(b.on(knot, 1.6), knot, 1.15, 0.45);
});

style('hair-low-bun', 'Low bun', ['hairdark', 'sun'], [bun, vol], (b) => {
  const R = num(2.6, 4.4, b.s('bun')), v = num(0.35, 1.3, b.s('volume')), d = aim(Math.PI, -0.3); under(b);
  // Two smooth wings from a middle parting, over the tops of the ears and in to the nape.
  for (const s of [1, -1]) gather(b, half(b, s), d, { n: 16, seed: 97 + s, thick: (t) => 0.4 + v * Math.sin(Math.PI * (0.12 + t * 0.7)), by: [s * 1.15, 0.72, -0.42], ts: [0, 0.02, 0.08, 0.18, 0.3, 0.43, 0.57, 0.72, 0.86, 1], fade: 0.5, stop: R * 0.6 });
  b.bun(b.on(d, 0.5 + R * 0.72), [0, -0.12, -1], R, { arms: 2, wind: 4 }); b.band(b.on(d, 0.9), [0, -0.12, -1], R * 0.72, 0.42);
});

style('hair-space-buns', 'Space buns', ['hairblack', 'rose'], [bun], (b) => {
  const R = num(2.6, 4.3, b.s('bun')); under(b);
  for (const s of [1, -1]) {
    const d = aim(s * 1.75, 0.92); gather(b, half(b, s), d, { n: 16, seed: 98 + s, thick: (t) => 0.4 + 0.6 * Math.sin(Math.PI * (0.1 + t * 0.7)) }); b.bun(b.on(d, 0.7 + R * 0.72), d, R, { wind: 3.8 }); b.band(b.on(d, 0.95), d, 1.1 + R * 0.18, 0.42);
    // A loose strand in front of each ear.
    b.lock([0, 0.25, 0.5, 0.75, 1].map((t) => { const y = num(14.8, 5.2, t), p = b.skull(s * num(1.12, 1.2, t), Math.max(9, y), 0.35 + 0.7 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.05))); return [p[0], y, p[2]] as V3; }), 1.5, { thick: 0.45, seg: 9, blunt: 0.05 });
  }
});
