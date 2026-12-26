import { garments, type Ink } from '@/characters/geom/tailor';
import { bell, num, step } from '@/characters/geom/vec';
import { clothing } from '@/data/defs';
import { look } from '@/data/palette';
import { yq } from './tops';

const last = <T>(a: T[]): T => a[a.length - 1];
clothing.add(
  { id: 'dress-tiered', name: 'Tiered dress', layer: 'dress', hides: ['top', 'legs'], parts: ['Cloth', 'Print', 'Belt'], look: look('sun', 'amber', 'walnut', 'ditsy'), printable: true, price: 65, tags: ['party', 'everyday'],
    sliders: [{ id: 'length', name: 'Length', def: 0.63, low: 'Short', high: 'Long' }, { id: 'ruffle', name: 'Ruffles', def: 0.5, low: 'Smooth', high: 'Full' }] },
  { id: 'dress-slip', name: 'Slip dress', layer: 'dress', hides: ['top', 'legs'], parts: ['Cloth', 'Print', 'Straps'], look: look('red', 'wine', 'red'), printable: true, price: 48, tags: ['party', 'everyday'],
    sliders: [{ id: 'length', name: 'Length', def: 0.6, low: 'Short', high: 'Long' }, { id: 'flare', name: 'Flare', def: 0.2, low: 'Straight', high: 'Swishy' }] },
);
garments.add(
  { id: 'dress-tiered', cut(t) {
    const ink: Ink = { colour: 0, print: true }, { k } = t.m, ruf = t.s('ruffle'), waist = yq(t, 0.43), end = num(t.m.knee + 0.17 * k, t.m.ankle + 0.03 * k, t.s('length'));
    // Halter: the cloth runs up the front to a neckband and stops under the arms and across the back.
    const neck = (c: number) => { const a = Math.abs(c), front = num(1.075, 0.79, step(2.1, 7.2, a)); return Math.max(front, num(0.74, 0.8, step(18, 9, a)) * (a > 7 ? 1 : 0), a > 16.6 ? 0.76 : 0); };
    const p = t.trunk({ hem: 0.42, neck, ease: 0.0065, taut: 0.35, drape: 0.1, folds: 0.001, ink, rows: 9 });
    t.hem(p.buf, last(p.rows), p.rows[p.rows.length - 3], { colour: 0 }, 0.004, 0.012, true);
    neckband(t, 0.036 * k, { ...ink });
    const n = 3, drop = (waist - end) / (n + 0.35), first = t.skirt(waist + 0.012, waist - drop * 1.5, { ease: 0.008, flare: 0.035, ruffle: 0.004 + ruf * 0.012, waves: 8, ink, rows: 9 });
    t.hem(p.buf, last(first), first[first.length - 2], { colour: 0 }, 0.004, 0.02);
    for (let i = 1; i < n; i++) {
      const top = waist - drop * (0.45 + i) + 0.0, y1 = waist - drop * (1.42 + i * 1.0) + (i === n - 1 ? drop * 0.07 : 0), r = t.skirt(top, y1, { ease: 0.006 - i * 0.001, start: 0.004, flare: 0.03 + ruf * 0.018, ruffle: 0.006 + ruf * 0.016, waves: 8 + i * 2, puff: 0.006, ink, rows: 6 });
      t.hem(p.buf, last(r), r[r.length - 2], { colour: 0 }, 0.004, 0.02);
    }
    // Belt
    const b = t.skirt(waist + 0.018, waist - 0.012, { ease: 0.012, flare: 0, ink: { colour: 2 }, rows: 2 }); void b;
    t.disc({ p: [0, waist + 0.003, Math.max(...p.rows[1].map((i) => p.buf.verts[i].p[2])) + 0.009], n: [0, 0, 1], w: t.torso(t.row(0.43), 0).w }, 0.013, 0.004, { colour: 2, shade: 0.25, surface: 'plastic' });
  } },
  { id: 'dress-slip', cut(t) {
    const ink: Ink = { colour: 0, print: true }, { k, g } = t.m, fl = t.s('flare'), waist = yq(t, 0.36), end = num(t.m.crotch - 0.12 * k, t.m.ankle + 0.05 * k, t.s('length'));
    // Scooped neck with shoulder straps cut in one with the body.
    const neck = (c: number) => { const a = Math.abs(c), strap = bell(a - 6.4, 2.6) > 0.3 ? 1.0 : 0; void strap; return a <= 4.4 ? num(0.8, 1.0, step(0.6, 4.4, a) ** 1.4) : a <= 6 ? num(1.0, 0.92, step(4.4, 6, a)) : a < 12.6 ? num(0.92, 0.79, step(6, 7.4, a)) : a < 14 ? 1.0 : num(1.0, 0.84, step(14, 18, a)); };
    const p = t.trunk({ hem: 0.34, neck, ease: 0.006, taut: 0.35, drape: 0.12, folds: 0.0012, ink, rows: 10 });
    t.hem(p.buf, last(p.rows), p.rows[p.rows.length - 4], { colour: 0 }, 0.003, 0.01, true);
    for (const s of [1, -1]) { // over the shoulder
      const f = t.torso(t.row(0.99), s * 5), m = t.torso(t.row(1.035), s * 8), b = t.torso(t.row(0.99), s * 13), up = (q: typeof f, h: number) => [q.p[0] + q.n[0] * h, q.p[1] + q.n[1] * h, q.p[2] + q.n[2] * h] as [number, number, number];
      t.cord([up(f, 0.004), up(m, 0.006), up(b, 0.004)], 0.012 * g, (q) => (q[2] > 0.02 ? f.w : q[2] < -0.06 ? b.w : m.w), { colour: 2 }, 8, 12, 0.3);
    }
    const r = t.skirt(waist, end, { ease: 0.008, flare: 0.006 + fl * 0.13, ruffle: 0.002 + fl * 0.018, waves: 7, ink, rows: 13 }); t.hem(p.buf, last(r), r[r.length - 2], { colour: 0 }, 0.004, 0.02);
  } },
);
function neckband(t: import('@/characters/geom/tailor').Tailor, h: number, ink: Ink): void {
  const lo = Array.from({ length: 37 }, (_, c) => t.torso(t.row(1.1), c)), at = (y: number, o: number) => lo.map((s) => [s.p[0] * (1 + o / 0.05), s.p[1] + y + (s.p[2] > 0 ? 0.004 : -0.004), (s.p[2] + 0.02) * (1 + o / 0.05) - 0.02 + y * 0.12] as [number, number, number]);
  t.grid([at(-0.012, 0.006), at(-0.008, 0.0095), at(h * 0.5, 0.0055), at(h, 0.0065), at(h, 0.003), at(h * 0.6, 0.002)], (p) => { let b = lo[0], d = 9; for (const s of lo) { const e = Math.hypot(s.p[0] - p[0], s.p[2] - p[2]); if (e < d) { d = e; b = s; } } return b.w; }, ink);
}
