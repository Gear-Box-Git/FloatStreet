import { around, type Barber, curls, strands } from '@/characters/geom/barber';
import { tint } from '@/characters/geom/buf';
import { add, bell, num, step, type V3 } from '@/characters/geom/vec';
import { long, style } from './hair';

/** Beards and moustaches. They move with the jaw, so people can talk through them. */
const O = { kind: 'beard' as const, covers: false, parts: ['Beard', 'Tips', 'Tips'] as [string, string, string] }, GROWN = { id: 'length', name: 'Length', def: 0.4, low: 'Trimmed', high: 'Grown' };

style('beard-full', 'Full beard', 'hairwhite', [long], (b) => {
  const l = b.s('length'), size = 1.25, drop = num(0.3, 4.6, l), jaw = b.beardBones;
  const top = (a: number) => { const x = Math.abs(a); return x < 0.24 ? 3.55 : x < 0.46 ? num(3.55, 6.4, step(0.24, 0.42, x)) : num(6.4, 10.2, step(0.5, 1.35, x)); };
  const at = (q: number, a: number): V3 => {
    const x = Math.abs(a), t = top(a), low = num(-0.2, 6.6, step(0.5, 1.45, x)), y = num(t, low, Math.min(1, q * 1.35)), under = (Math.max(0, q - 0.74) / 0.26) * (1 - 0.85 * step(0.8, 1.4, x)), full = num(0.7, 1.7, l) * Math.sin(Math.PI * Math.min(0.5, q * 1.6 + 0.04)) * (1 - 0.45 * step(0.7, 1.45, x));
    const p = b.skull(a, Math.max(0.4, y), full), mz = x < 0.7 ? 0.35 : 0;
    const g: V3 = [p[0] * (1 - under * 0.45), Math.min(p[1], y) - drop * step(0.25, 0.85, q) * (1 - step(0.3, 1.3, x)) - under * 0.6, p[2] + mz - under * 3.4 + 0.4 * (1 - under) * bell(x, 0.6)];
    const o = (curls(g, size) - 0.4) * 0.5 * step(0, 0.12, q); return [g[0] * (1 + o / 9), g[1], g[2] + o * 0.8];
  };
  b.shell(around(32, 1.42, -1.42), 11, at, { curly: true, w: jaw, flip: false, colour: (q, _a, p) => tint(tint(b.skin, tint(b.main, b.tip, step(0.35, 0.8, q)), step(-0.05, 0.1, q)), [0, 0, 0], 0.45 - 0.45 * curls(p, size)) });
  // Moustache: two sweeps from under the nose.
  for (const s of [1, -1]) for (let i = 0; i < 4; i++) b.lock([0, 0.3, 0.65, 1].map((t) => { const x = s * num(0.12, 2.9 - i * 0.25, t), y = 6.35 - i * 0.28 - t * t * (1.7 - i * 0.2), f = b.head.face(x, y); return [f[0], f[1], f[2] + 0.42 - t * 0.1 + i * 0.03] as V3; }), 0.95, { thick: 0.4, seg: 5, curly: true, blunt: 0.2, centre: [0, 5, 4], w: jaw });
}, O);

/** Top of a beard by angle: under the lip in the middle, round the mouth, then up to the ear. */
const edge = (a: number): number => { const x = Math.abs(a); return x < 0.2 ? 3.5 : x < 0.42 ? num(3.5, 5.6, step(0.2, 0.38, x)) : num(5.6, 10.4, step(0.5, 1.35, x)); };
/** Bottom of it: the jaw line, a little under the chin. */
const base = (a: number): number => num(-0.2, 6.6, step(0.5, 1.42, Math.abs(a)));
/** Close beard: a sheet on the skin of the face itself, so it follows any jaw. */
function close(b: Barber, o: { arc: number; thick: number; dark: number; top?: (a: number) => number; low?: (a: number) => number; curl?: boolean; drop?: number; cols?: number }): void {
  const top = o.top ?? edge, low = o.low ?? base, on = (a: number, y: number, out: number): V3 => { const p = b.skull(a, Math.max(0.3, y), out), f = b.head.face(p[0], Math.max(0.6, y)), k = step(1.0, 0.7, Math.abs(a)); return [p[0], Math.min(y, p[1]), num(p[2], Math.max(f[2] + out, p[2]), k)]; };
  b.shell(around(o.cols ?? 34, o.arc, -o.arc), 9, (q, a) => {
    const x = Math.abs(a) / o.arc, t = Math.min(1, q * 1.3), y = num(top(a), low(a), t), under = Math.max(0, q - 0.77) / 0.23, e = Math.min(step(-0.02, 0.2, q), step(1.02, 0.86, x)), g = on(a, y, 0.05 + o.thick * e), c = o.curl ? (curls(g, 1.15) - 0.45) * 0.34 * e : 0;
    return [g[0] * (1 - under * 0.22 + c * 0.05), g[1] - (o.drop ?? 0) * step(0.3, 0.9, q) * step(0.9, 0.2, x) + under * 0.55, g[2] - under * num(2.6, 0.6, step(0.8, 1.4, Math.abs(a))) + c];
  }, { curly: true, w: b.beardBones, colour: (q, a, p) => tint(tint(b.skin, tint(b.main, b.tip, step(0.35, 0.8, q)), o.dark * step(-0.06, 0.16, q) * step(1.0, 0.8, Math.abs(a) / o.arc) * step(1.04, 0.86, q)), [0, 0, 0], o.curl ? 0.4 - 0.4 * curls(p, 1.15) : 0) });
}
/** Moustache: two combed halves from under the nose. `turn` lifts the ends. */
function moustache(b: Barber, o: { wide: number; drop: number; turn: number; full: number }): void {
  for (const s of [1, -1]) b.pelt(strands(4, 7, 3), [0, 0.12, 0.3, 0.5, 0.7, 0.86, 1], (v, t) => {
    const k = t * (1 - 0.06 * (1 - v.h)), x = o.wide * k - 0.07, y = num(6.45, 5.45 - 0.35 * o.full, v.u) - o.drop * k ** 1.6 + (num(0.0, 0.35, v.u)) * k + o.turn * step(0.55, 1, k) ** 1.5, f = b.head.face(s * x, Math.min(y, 6.5)), body = Math.sin(Math.PI * (0.12 + v.u * 0.76)) * (1 - 0.75 * step(0.45, 1, k)); return [s * x, num(y, 6.0 - o.drop * k ** 1.6 + o.turn * step(0.55, 1, k) ** 1.5, step(0.6, 1, k) * 0.75), f[2] + 0.1 + (0.42 + 0.6 * o.full) * body * (1 - 0.3 * step(0.12, 0, t)) - 0.08 * (1 - v.h) + o.turn * 0.15 * step(0.7, 1, k)] as V3;
  }, { w: (p) => b.beardBones([p[0], Math.max(p[1], 6.2), p[2]]), shade: 0.35, gap: 0 });
}
style('beard-stubble', 'Stubble', 'hairdark', [{ id: 'length', name: 'Length', def: 0.4, low: 'Morning', high: 'Third day' }], (b) => {
  const k = num(0.28, 0.62, b.s('length'));
  close(b, { arc: 1.42, thick: 0.02, dark: k, cols: 40 }); b.shell(around(14, 0.36, -0.36), 3, (q, a) => { const x = a * 7.6, f = b.head.face(x, num(6.75 - 0.5 * Math.abs(a), 5.75 - Math.abs(x) * 0.16, q)); return [f[0], f[1], f[2] + 0.06]; }, { curly: true, w: b.beardBones, colour: (q, a) => tint(b.skin, b.main, k * 0.85 * step(-0.1, 0.4, q) * step(0.36, 0.2, Math.abs(a))) });
}, O);
style('beard-short', 'Short beard', 'hairbrown', [GROWN], (b) => {
  const l = b.s('length'); close(b, { arc: 1.42, thick: num(0.3, 1.05, l), dark: 1, curl: true, drop: num(0, 1.1, l), cols: 40 }); moustache(b, { wide: 2.75, drop: 1.35, turn: 0, full: num(0.2, 0.7, l) });
}, O);
style('beard-moustache', 'Moustache', 'hairbrown', [{ id: 'full', name: 'Fullness', def: 0.6, low: 'Neat', high: 'Bushy' }, { id: 'turn', name: 'Ends', def: 0.35, low: 'Down', high: 'Curled up' }], (b) => { const t = b.s('turn'), f = b.s('full'); moustache(b, { wide: num(2.6, 3.5, Math.max(f * 0.6, t)), drop: num(1.5, 0.55, t), turn: num(0, 1.7, step(0.3, 1, t)), full: num(0.25, 1.3, f) }); }, O);
style('beard-goatee', 'Goatee', 'hairblack', [GROWN], (b) => {
  const l = b.s('length'), arc = 0.44;
  close(b, { arc, thick: num(0.35, 0.8, l), dark: 1, curl: true, drop: num(0.1, 2.6, l), cols: 22, top: (a) => { const x = Math.abs(a); return x < 0.16 ? 3.5 : num(3.5, 5.7, step(0.16, 0.34, x)); }, low: () => -0.1 }); moustache(b, { wide: 2.7, drop: 1.5, turn: 0, full: num(0.15, 0.5, l) });
}, O);
style('beard-plaited', 'Plaited beard', ['hairred', 'sun'], [long], (b) => {
  const l = num(3.5, 13, b.s('length')); close(b, { arc: 1.42, thick: 0.95, dark: 1, curl: true, drop: 1.3, cols: 40 }); moustache(b, { wide: 3.3, drop: 2.2, turn: 0, full: 1 });
  const f = b.head.face(0, 1.2)[2], w = b.beardBones, y0 = 0.2, pts: V3[] = [[0, y0 + 0.6, f - 0.7], [0, y0 - 1.4, f - 0.3], [0, y0 - 1.5 - l * 0.5, f - 0.5], [0, y0 - 1.5 - l, f - 0.9]], out = (): V3 => [0, 0, 1];
  b.plait(pts, (t) => 1.75 - 0.75 * t, { out, w, sides: 6, gap: 0.3 }); const e = pts[3], q = b.clear(e, 1.2); b.band(q, [0, 1, 0], 0.72, 0.4, b.tie, 12, 1, w); b.rope([q, add(q, [0, -1, 0.1]), add(q, [0, -2.1, 0])], (t) => 0.5 + 0.45 * Math.sin(Math.PI * Math.min(1, t * 1.2)) - 0.45 * t, { sides: 10, seg: 5, w, out, bump: (_t, g) => (g % 2 ? -0.18 : 0) });
}, { ...O, parts: ['Beard', 'Tips', 'Ring'] as [string, string, string] });
