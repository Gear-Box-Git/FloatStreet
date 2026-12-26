import { buckle, calf, cobble, hose, lace, sew } from '@/characters/geom/cobbler';
import { garments, sheet, type Ink } from '@/characters/geom/tailor';
import { num, step, sub } from '@/characters/geom/vec';
import { clothing } from '@/data/defs';
import { look } from '@/data/palette';

const sock = (def: number) => ({ id: 'sock', name: 'Socks', def, low: 'Hidden', high: 'Long' });
clothing.add(
  { id: 'shoes-laceups', name: 'Smart lace-ups', layer: 'shoes', parts: ['Leather', 'Soles', 'Laces'], look: look('walnut', 'soot', 'bark'), price: 46, tags: ['work', 'party'], sliders: [sock(0.45), { id: 'toe', name: 'Toe', def: 0.35, low: 'Round', high: 'Slim' }] },
  { id: 'shoes-heels', name: 'Low heels', layer: 'shoes', parts: ['Leather', 'Heels', 'Straps'], look: look('wine', 'ink', 'wine'), price: 44, tags: ['party', 'work'], sliders: [{ id: 'heel', name: 'Heel', def: 0.45, low: 'Flat', high: 'Higher' }, { id: 'open', name: 'Front', def: 0.6, low: 'Covered', high: 'Cut low' }] },
);
garments.add(
  { id: 'shoes-laceups', cut(t) {
    const slim = t.s('toe'), edge: Ink = { colour: 0, shade: -0.18 }, half = (v: number) => num(0.55, 0.42, step(0.75, 1, v));
    hose(t, t.s('sock'), 0.0, { colour: 'slate' });
    cobble(t, { sole: 0.009, rise: 0.014, toe: num(0.192, 0.208, slim), wide: num(1.04, 0.98, slim), box: num(0.04, 0.036, slim), mouth: { z: 0.036, front: 0.09, back: 0.072, side: 0.06, wide: 0.0355 }, welt: 0.004 }, (b) => {
      sew(t, b, [-1.2, 1.2], (q) => [0.02, num(0.4, 0.5, Math.sin(q * Math.PI))], 0.0024, edge, 10, 2); // toe cap
      sew(t, b, (v) => [-half(v), half(v)], [0.68, 0.99], 0.0008, { colour: 0, shade: -0.4 }, 4, 2);
      for (const s of [1, -1]) sew(t, b, (v) => [s * (half(v) - 0.12), s * (half(v) + 0.75)], [0.64, 0.985], 0.0034, edge, 4, 3);
      lace(t, b, 0.74, 0.95, 3, half, { colour: 2 }, true, 0.005, 0.0022);
    });
  } },
  { id: 'shoes-heels', cut(t) {
    const open = t.s('open'), h = num(0.008, 0.05, t.s('heel')), z = num(0.085, 0.132, open), strap: Ink = { colour: 2 };
    cobble(t, { bare: true, sole: 0.007, rise: h, toe: 0.206, wide: 0.99, box: 0.03, mouth: { z, front: num(0.066, 0.047, open), back: 0.064, side: 0.036, wide: 0.0365 }, welt: 0.0015 }, (b) => {
      // Ankle strap: held by a tab up the back of the heel.
      const cx = b.mid[0], { k } = t.m, foot = t.bare!.stand, y = t.m.ankle + 0.012 * k, round = calf(t, b.side, y), at = (a: number, lift: number, dy: number) => { const r = round(a) + 0.003 + lift; return foot([cx - b.s * 0.003 + b.s * Math.sin(a) * r, y + dy * k + 0.006 * k * Math.cos(a), -0.012 + Math.cos(a) * r]); };
      const A = Array.from({ length: 21 }, (_, i) => (i / 20) * Math.PI * 2); sheet(t, [[-0.002, -0.006], [0.0022, -0.005], [0.0022, 0.005], [-0.002, 0.006]].map(([l, d]) => A.map((a) => at(a, l, d))), b.w, { ...strap, surface: 'plastic' }, foot([cx, y, -0.012]));
      sew(t, b, [Math.PI - 0.22, Math.PI + 0.22], [0.5, 1], 0.0028, { ...strap }, 2, 2);
      buckle(t, at(Math.PI / 2 + 0.1, 0.003, 0), sub(at(Math.PI / 2 + 0.1, 0.01, 0), at(Math.PI / 2 + 0.1, 0, 0)), sub(at(1.8, 0, 0), at(1.5, 0, 0)), 0.006, b.w, { colour: 'sun' });
    });
  } },
);
