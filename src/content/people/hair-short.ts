import { aim, type Barber, bend, cap, comb, fringe, fromFront, hairline, lane, strands, TAU } from '@/characters/geom/barber';
import { tint } from '@/characters/geom/buf';
import { bell, num, step, type V3 } from '@/characters/geom/vec';
import { style, vol } from './hair';

/** Short cuts, and heads with little or nothing on them. */
const fade = { id: 'fade', name: 'Sides', def: 0.5, low: 'Grown out', high: 'Shaved' };
/** Close sides under longer hair. */
const sides = (b: Barber, shaved: number): void => cap(b, { cols: 46, rows: 10, soft: 0.3, thick: (_a, y) => num(0.5, 0.06, shaved) * step(4, 11, y), dark: (a, y) => num(num(num(0.85, 0.22, shaved), num(1, 0.72, shaved), step(6, 17, y)), 1, step(1.0, 0.75, fromFront(a))) });

style('hair-pixie', 'Pixie', 'hairbrown', [vol, { id: 'fringe', name: 'Fringe', def: 0.5, low: 'Short', high: 'Long' }], (b) => {
  const v = b.s('volume'), f = b.s('fringe'), top = num(0.9, 2.3, v); cap(b, { cols: 34, rows: 7, thick: () => 0.25, dark: (_a, y) => num(0.8, 1, step(6, 12, y)) });
  // Feathered layers: a lower row round the nape and ears, then the crown over it.
  b.pelt(strands(22, 41), 5, (s, t) => { const a = num(1.02, TAU - 1.02, s.u), x = fromFront(a), y1 = num(num(8.6, 11.4, step(1.1, 1.6, x)), 3.6, step(1.75, 2.6, x)) + 1.2 * s.r + 0.9 * (1 - s.h), y = num(18.5, y1, t); return b.skull(a - 0.1 * t * Math.sign(Math.PI - a), y, 0.4 + 0.5 * Math.sin(Math.PI * (0.2 + t * 0.7)) - 0.2 * (1 - s.h)); }, { tuck: 0.2 });
  b.pelt(strands(24, 42), 8, comb(b, { part: -0.55, back: aim(Math.PI - 0.4, 1.05), open: [1.05, 0.98], jag: 0.24, to: (a) => { const x = fromFront(a); return num(13.4, 10.2, step(1.0, 2.6, x)); },
    out: (_a, t, _y, s) => 0.15 + (0.55 + top * Math.sin(Math.PI * (0.12 + t * 0.66))) * step(-0.05, 0.16, t) - 0.3 * (1 - s.h) * step(0, 0.3, t) }), { tuck: 0.35 });
  b.pelt(strands(8, 43), 9, (s, t) => { const k = t * (1 - 0.1 * s.r - 0.1 * (1 - s.h)), edge = step(0, 0.12, s.u) * step(1, 0.9, s.u), e = b.to(num(-0.34, 1.2, s.u), num(num(17.2, 14.6, f), num(14.6, 12.2, f), s.u)); return b.on(bend(aim(num(-0.62, -0.75, s.u), num(0.72, 1.2, s.u)), e, k), 0.35 + edge * (0.35 + top * 0.95 * Math.sin(Math.PI * (0.14 + k * 0.74))) - 0.24 * (1 - s.h)); }, { tuck: 0.4 });
}, { covers: false });

style('hair-undercut', 'Undercut', 'hairblond', [{ id: 'length', name: 'Length', def: 0.5, low: 'Shorter', high: 'Longer' }, vol, fade], (b) => {
  const v = b.s('volume'), l = b.s('length'), top = num(1.3, 3.1, v); sides(b, num(0.2, 1, b.s('fade')));
  // Everything on top goes over to one side, from a line above the other ear.
  b.pelt(strands(15, 51), [0, 0.06, 0.14, 0.25, 0.38, 0.52, 0.66, 0.8, 0.91, 1], (s, t) => {
    const z = s.u, from = bend(aim(-0.86, 0.36), aim(-2.5, 0.5), z, [-0.75, 0.62, -0.15]), k = t * (1 - 0.1 * s.r - 0.07 * (1 - s.h)), a = num(0.78, 2.45, z), low = num(num(13.8, 10.5, l), num(14, 9, l), z), edge = 0.35 + 0.65 * step(0, 0.14, z) * step(1, 0.85, z);
    return b.on(bend(from, b.to(a, low), k, [0.02, 1.35, num(0.75, -0.75, z)]), 0.12 + edge * (0.3 + top * Math.sin(Math.PI * (0.16 + k * 0.7)) ** 0.9) * step(-0.03, 0.13, t) - 0.32 * (1 - s.h) * step(0, 0.2, t));
  }, { tuck: 0.45 });
}, { covers: false });

/** Hair in lanes from the forehead back over the crown. `rise` is how high it stands along the way. */
function back(b: Barber, o: { n: number; seed: number; half: number; to: number; rise: (t: number, x: number) => number; jag?: number; lean?: number }): void {
  b.pelt(strands(o.n, o.seed, 3, -1, 1), [0, 0.05, 0.11, 0.18, 0.27, 0.38, 0.52, 0.68, 0.84, 1], (s, t) => {
    const a = s.u * o.half * 1.05, p = b.to(a, hairline(a) + 0.15), k = t * (1 - (o.jag ?? 0.12) * (0.5 * s.r + 0.6 * (1 - s.h))), q = lane(s.u * o.half * 0.9 + (o.lean ?? 0) * 0.3, o.to), side = step(1, 0.72, Math.abs(s.u));
    const lay = (o.lean ?? 0) * Math.sin(Math.PI * k) * 0.35; return b.on(bend(p, q, k, (() => { const m = lane(s.u * o.half + lay, (0.6 + o.to) / 2); return [m[0] * 1.45, m[1] * 1.45, m[2] * 1.45] as V3; })()), 0.08 + o.rise(k, s.u) * (0.25 + 0.75 * side) - 0.3 * (1 - s.h) * step(0, 0.15, t));
  }, { tuck: 0.3 });
}
style('hair-quiff', 'Quiff', 'hairdark', [{ id: 'height', name: 'Height', def: 0.5, low: 'Low', high: 'Tall' }, fade], (b) => {
  const h = num(1.8, 4.6, b.s('height')); sides(b, b.s('fade'));
  back(b, { n: 13, seed: 61, half: 0.86, to: 2.5, lean: 0.35, rise: (t) => num(0.5, 1.5, step(1.05, 0.5, t)) * step(-0.05, 0.1, t) + h * bell(t - 0.2, 0.34) ** 0.75 * step(-0.02, 0.12, t) });
}, { covers: false });
style('hair-slick', 'Combed back', 'hairblack', [vol, fade], (b) => {
  const v = num(0.7, 2.1, b.s('volume')); sides(b, b.s('fade') * 0.8);
  back(b, { n: 17, seed: 62, half: 0.98, to: 3.15, jag: 0.08, rise: (t) => 0.3 * step(1.1, 0.7, t) + v * step(-0.06, 0.16, t) * (1 - 0.75 * step(0.45, 1, t)) });
}, { covers: false });

style('hair-mullet', 'Mullet', 'hairbrown', [{ id: 'length', name: 'Length', def: 0.5, low: 'Shorter', high: 'Longer' }, vol], (b) => {
  const v = b.s('volume'), end = num(1.5, -7, b.s('length')), top = num(0.9, 2.2, v), crown = aim(0, 1.36); cap(b, { cols: 30, rows: 6, thick: () => 0.3 });
  b.pelt(strands(15, 71), 9, (s, t) => { const a = num(1.75, TAU - 1.75, s.u), y = t < 0.4 ? 0 : num(11, end + 2.4 * s.r + 1.2 * (1 - s.h) + 1.5 * step(2.4, 1.8, fromFront(a)), (t - 0.4) / 0.6), flick = 1.5 * step(0.75, 1, t); if (t < 0.4) return b.skull(a, num(17, 11, t / 0.4), 0.7 - 0.2 * (1 - s.h)); const p = b.skull(a, 11, 0.8 + 0.7 * v * Math.sin(Math.PI * t) + flick - 0.3 * (1 - s.h)); return [p[0] * num(1, 0.86, step(0.4, 1, t)), y, p[2] + 0.8 * Math.sin(Math.PI * step(0.4, 1, t))]; }, { tuck: 0.3 });
  b.pelt(strands(23, 72), [0, 0.1, 0.22, 0.36, 0.5, 0.64, 0.78, 0.9, 1], comb(b, { part: 0, front: crown, back: aim(Math.PI, 1.45), open: [0.86, 0.86], jag: 0.3, to: (a) => { const x = fromFront(a); return num(num(10.4, 12.2, step(1.0, 1.5, x)), 8.4, step(1.7, 2.5, x)); },
    out: (_a, t, _y, s) => 0.5 + top * Math.sin(Math.PI * (0.18 + t * 0.6)) + 0.45 * step(0.8, 1, t) - 0.34 * (1 - s.h) * step(0, 0.3, t) }), { tuck: 0.35, close: true });
  fringe(b, { from: crown, arc: [-0.92, 0.92], end: (a) => 15.2 - 1.1 * a * a, out: (t) => 0.6 + top * 0.95 * Math.sin(Math.PI * (0.18 + t * 0.62)), n: 9, seed: 73, jag: 0.16, lean: 0.1 });
}, { covers: false });

style('hair-thinning', 'Thin on top', 'hairgrey', [{ id: 'length', name: 'Length', def: 0.4, low: 'Neat', high: 'Wispy' }], (b) => {
  const l = b.s('length'), line = (a: number) => num(16.6, 15.2, step(1.2, 2.6, fromFront(a)));
  // A soft band from temple to temple round the back, open on top.
  b.pelt(strands(24, 81), [0, 0.12, 0.3, 0.55, 0.8, 1], (s, t) => { const a = num(1.0, TAU - 1.0, s.u), x = fromFront(a), y = num(line(a) + 1.6 * s.r, num(Math.max(hairline(a), 9.6), 4.3 - 1.2 * l, step(1.8, 2.6, x)) + 0.9 * (1 - s.h), t), end = step(1.0, 1.14, x); return b.skull(a, y, 0.06 + (0.45 + 0.8 * l) * end * Math.sin(Math.PI * Math.min(0.5, t * 0.8 + 0.02)) * (1 - (0.75 - 0.5 * l) * step(0.6, 1, t)) - 0.16 * (1 - s.h) * step(0, 0.2, t) * end + l * 0.5 * step(0.75, 1, t) * step(1.8, 2.4, x)); }, { tuck: 0.2, colour: (t, s) => tint(b.skin, b.hue(0.15 + t * 0.8, s, 0.35), step(-0.08, 0.3, t) * num(0.4, 1, step(1.0, 1.12, fromFront(num(1.0, TAU - 1.0, s.u))))) });
  // And a few strands carefully combed back over the crown.
  for (let i = 0; i < 11; i++) { const x = num(-0.6, 0.6, i / 10), z = 0.95 + 0.3 * ((i * 0.37) % 1) + 0.25 * x * x; b.lock([0, 0.3, 0.65, 1].map((t) => b.on(bend(lane(x, z), lane(x * 1.05 + 0.08 * Math.sin(i * 2), 2.5), t), 0.04 + (0.06 + l * 0.6) * Math.sin(Math.PI * t))), 0.7, { thick: 0.05, seg: 8, blunt: 0.1, root: 0.2 }); }
}, { covers: false, bare: true });

style('hair-bald', 'Bald', 'hairdark', [{ id: 'shadow', name: 'Shadow', def: 0, low: 'Smooth', high: 'Shaved' }], (b) => {
  // Only the shadow of hair, if there is any: the head itself does the rest. Colour still sets the brows.
  const k = b.s('shadow'); if (k > 0.03) cap(b, { cols: 44, rows: 9, soft: 0.05, thick: () => 0.01, dark: (_a, y) => 0.5 * k * step(5, 13, y) });
}, { covers: false, bare: true, parts: ['Brows', 'Brows', 'Brows'] });
