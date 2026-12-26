import { garments, type Ink, type Panel, type Tailor } from '@/characters/geom/tailor';
import { num, step } from '@/characters/geom/vec';
import { clothing } from '@/data/defs';
import { look } from '@/data/palette';
import { collar, yq } from './tops';

const last = <T>(a: T[]): T => a[a.length - 1];
clothing.add(
  { id: 'coat-reefer', name: 'Reefer jacket', layer: 'coat', parts: ['Wool', 'Print', 'Buttons'], look: look('navy', 'navy', 'sun'), printable: true, price: 70, warmth: 3, tags: ['cold', 'everyday'],
    sliders: [{ id: 'length', name: 'Length', def: 0.45, low: 'Short', high: 'Long' }, { id: 'open', name: 'Opening', def: 0.45, low: 'Buttoned up', high: 'Low' }] },
  { id: 'coat-blazer', name: 'Blazer', layer: 'coat', parts: ['Cloth', 'Print', 'Buttons'], look: look('brick', 'brick', 'bark'), printable: true, price: 60, warmth: 1, tags: ['work', 'party', 'everyday'],
    sliders: [{ id: 'length', name: 'Length', def: 0.4, low: 'Short', high: 'Long' }, { id: 'open', name: 'Opening', def: 0.6, low: 'High', high: 'Low' }] },
);
/** Two rows of buttons, a V at the front and lapels that follow it. */
function jacket(t: Tailor, o: { ease: number; hem: number; vee: number; lapel: number; drape: number; pockets: boolean; taut: number }): Panel {
  const ink: Ink = { colour: 0, print: true }, { g, k } = t.m, side = 5.2;
  const neck = (c: number) => { const a = Math.abs(c); return a >= side ? num(1.065, 1.09, step(side, 14, a)) : num(o.vee, 1.065, a / side); };
  const p = t.trunk({ hem: o.hem, neck, ease: o.ease, flare: 0.014, taut: o.taut, drape: o.drape, folds: 0.003, ink });
  t.hem(p.buf, p.rows[0], p.rows[1], { colour: 0 }, 0.006); const y0 = p.buf.verts[p.rows[0][0]].p[1], yv = p.buf.verts[last(p.rows)[0]].p[1], top = yq(t, 1.0);
  // Front edge: one side laps over the other.
  const edge = Array.from({ length: 11 }, (_, i) => { const y = num(y0 + 0.001, yv - 0.004, i / 10), x = 0.045 * g; return [x - 0.012 * g, x].map((q) => [q, y] as [number, number]); });
  t.patch(p, edge, 0.004, { colour: 0, shade: -0.05 });
  // Lapels: long triangles from the V to the collar, notched near the top.
  for (const s of [-1, 1]) {
    const rows = Array.from({ length: 10 }, (_, i) => {
      const q = i / 9, y = num(yv - 0.004, top - 0.012 * k, q), inn = num(0.0, 0.064, q ** 0.95) * g, wide = o.lapel * g * (q < 0.8 ? Math.sin((q / 0.8) * Math.PI * 0.5) ** 0.8 : num(1, 0.55, (q - 0.8) / 0.2));
      return [0, 0.34, 0.67, 1].map((u) => [s * (inn - 0.003 + (wide + 0.003) * u), y + u * wide * 0.35] as [number, number]);
    });
    t.patch(p, rows, 0.0075, { colour: 0, print: true, shade: 0.03 }, false, 0.006, 6);
    for (let i = 0; i < 3; i++) t.button(p, s * (0.055 - (i === 2 ? -0.006 : 0)) * g, num(y0 + 0.08 * k, yv - 0.018, i / 2), 0.0095, 0.0045, { colour: 2, surface: 'plastic' });
    if (o.pockets) t.patch(p, [0, 1, 2].map((r) => [0, 1, 2, 3, 4].map((c) => [s * num(0.062, 0.135, c / 4) * g, y0 + (0.055 + r * 0.018) * k] as [number, number])), 0.006, { colour: 0, shade: -0.04 });
    const a = t.sleeve(s > 0 ? 0 : 1, p, 1.0, { ease: o.ease - 0.001, end: 0.002, loose: (q) => 0.008 * Math.sin(Math.PI * Math.min(1, q * 0.9)) ** 0.6, folds: 0.003, ink }), e = a.length - 1;
    t.hem(p.buf, a[e], a[e - 1], { colour: 0 }, 0.007, 0.025, s > 0); t.band(p.buf, a[e], a[e - 1], 0.05, 0.0014, { colour: 0, shade: -0.05 }, s > 0);
  }
  collar(t, p, 0.03, 0.052, { colour: 0, print: true, shade: 0.02 }, 5);
  return p;
}
garments.add(
  { id: 'coat-reefer', cut(t) { jacket(t, { ease: 0.013, hem: num(0.12, -0.14, t.s('length')), vee: num(0.95, 0.6, t.s('open')), lapel: 0.06, drape: 0.85, pockets: true, taut: 1 }); } },
  { id: 'coat-blazer', cut(t) { jacket(t, { ease: 0.008, hem: num(0.12, -0.12, t.s('length')), vee: num(0.9, 0.56, t.s('open')), lapel: 0.05, drape: 0.42, pockets: true, taut: 0.8 }); } },
);
