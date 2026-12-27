import { around, leaf, line, onHead, rim } from '@/characters/geom/milliner';
import { bead, garments, sheet, type Ink } from '@/characters/geom/tailor';
import { mad, norm, num, sub, type V3 } from '@/characters/geom/vec';
import { clothing } from '@/data/defs';
import { look } from '@/data/palette';

const slider = (id: string, name: string, def: number, low: string, high: string) => ({ id, name, def, low, high });
clothing.add(
  { id: 'hat-flowers', name: 'Flower crown', layer: 'hat', parts: ['Petals', 'Buds', 'Leaves'], look: look('white', 'rose', 'fern'), price: 16, tags: ['party', 'swim'], sliders: [slider('size', 'Flowers', 0.5, 'Daisies', 'Big blooms'), slider('full', 'Fullness', 0.8, 'A few', 'All round')] },
  { id: 'hat-crown', name: 'Paper crown', layer: 'hat', parts: ['Paper', 'Trim', 'Spots'], look: look('sun', 'red', 'white'), price: 6, tags: ['party'], sliders: [slider('points', 'Points', 0.45, 'Few', 'Many'), slider('height', 'Height', 0.45, 'Low', 'Tall')] },
);
garments.add(
  { id: 'hat-flowers', hair: { front: 18, back: 15, out: 1.1, open: true }, cut(t) {
    const y = line(17.4, 13.8), k = t.head.scale, sz = num(1.15, 2.3, t.s('size')), n = Math.round(num(5, 11, t.s('full'))), O = 1.75, bud: Ink = { colour: 1 }, green: Ink = { colour: 2 };
    // Two twisted stems make the ring; flowers are pushed in between.
    for (const d of [0, Math.PI]) t.cord(around(40).map((a) => rim(t, a, y(a), O + 0.22 * Math.sin(a * 13 + d), 0.22 * Math.cos(a * 13 + d))), 0.2 * k, onHead, { ...green, shade: -0.2 }, 3, 36);
    const frame = (a: number, out: number, up: number) => { const o = rim(t, a, y(a), O + out, up), q = rim(t, a, y(a), O + out + 1, up), f = norm(sub(q, o)), face = norm([f[0], 0.35, f[2]]), side = norm([f[2], 0, -f[0]]), top = norm([-face[0] * face[1], face[0] ** 2 + face[2] ** 2, -face[2] * face[1]]); return { o, face, side, top }; };
    const at = (f: ReturnType<typeof frame>, x: number, v: number, z: number): V3 => mad(mad(mad(f.o, f.side, x * k), f.top, v * k), f.face, z * k), each = (Math.PI * 2 * 0.92) / 11;
    const spot = (i: number) => (i % 2 ? 1 : -1) * Math.ceil(i / 2) * each;
    for (let i = 0; i < n; i++) {
      const a = spot(i), big = i % 3 === 0 ? 1.12 : i % 3 === 1 ? 0.86 : 0.98, f = frame(a, 0.35, 0.1 + 0.25 * Math.sin(i * 2.3)), petals = 6, r = sz * big, turn = i * 0.7;
      // Each petal is a cupped tongue; together they are one frilled disc with deep notches.
      const N = petals * 3, disc = [[0.12, 0.35], [0.55, 0.42], [0.86, 0.62], [1, 0.5]].filter((_, j) => j !== 1 || t.fine > 0.75).map(([q, z]) => around(N).map((b, j) => { const edge = 1 - 0.42 * (j % 3 ? 0.1 : 1) * q ** 2 * 1.2, h = (z - 0.35) * (r * 0.75) + 0.3 - (j % 3 === 0 ? 0.16 * q : 0); return at(f, Math.sin(b + turn) * r * q * edge, Math.cos(b + turn) * r * q * edge, h); }));
      sheet(t, disc, onHead, i % 3 === 1 ? { colour: 0, shade: -0.07 } : { colour: 0 }, () => f.face, false, (row) => (row === 0 ? -0.16 : 0));
      bead(t, at(f, 0, 0, 0.36), r * 0.3 * k, onHead(), { ...bud, shade: -0.02 }, 7, 3, [1, 1, 1]);
    }
    for (let i = 0; i < 11; i++) { // leaves and small buds fill the gaps
      const a = spot(i) + each * 0.5 * (i % 2 ? 1 : -1), f = frame(a, 0.1, 0), s = i % 2 ? 1 : -1; for (const d of [1, -1]) { const l = 2.0 + 0.3 * Math.sin(i), pts = (t.fine > 0.75 ? [0, 0.4, 0.75, 1] : [0, 0.5, 1]).map((q) => [-1, 0, 1].map((v) => { const w = 0.62 * Math.sin(Math.PI * (0.08 + q * 0.92)), x = s * (0.2 + l * q * 0.75), yy = d * l * q * 0.8; return at(f, x + v * w * 0.7, yy - v * w * 0.7 * s * d, 0.25 + 0.4 * Math.sin(q * 2.6) - (v ? 0 : 0.14)); })); leaf(t, pts, f.face, green, 0.001); }
      if (i % 2 === 0 || i >= n) bead(t, at(f, 0, 0.5, 0.45), 0.52 * k, onHead(), bud, 7, 4);
    }
  } },
  { id: 'hat-crown', hair: { front: 18.6, back: 16.6, out: 0.9, open: true }, cut(t) {
    const y = line(18.0, 16.2), k = t.head.scale, n = Math.round(num(6, 14, t.s('points'))), h = num(3.6, 7.5, t.s('height')), paper: Ink = { colour: 0 }, S = 4, N = n * S;
    const zig = (i: number) => 1 - Math.abs((i % S) / (S / 2) - 1), P = (i: number, q: number, o = 0): V3 => { const a = (i / N) * Math.PI * 2 + Math.PI / n, tall = 1.7 + (h - 1.7) * (0.35 + 0.65 * zig(i)); return rim(t, a, y(a), 1.75 + 0.25 * q + o + 0.03 * Math.sin(i * 2), tall * q); };
    const I = Array.from({ length: N + 1 }, (_, i) => i), Q = [0, 0.35, 0.7, 1], mid = t.head.place([0, 14, -0.8]); sheet(t, Q.map((q) => I.map((i) => P(i, q))), onHead, paper, mid); sheet(t, Q.map((q) => I.map((i) => P(i, q, -0.1))), onHead, { ...paper, shade: -0.22 }, mid, true);
    sheet(t, [I.map((i) => P(i, 1)), I.map((i) => P(i, 1, -0.1))], onHead, { ...paper, shade: 0.15 }, () => [0, 1, 0]);
    // A printed band along the bottom, a line that follows the points, and a stuck-on spot under each.
    sheet(t, [[-0.06, -0.04], [-0.04, 0.12], [1.15, 0.12], [1.18, -0.04]].map(([v, o]) => I.map((i) => { const a = (i / N) * Math.PI * 2 + Math.PI / n; return rim(t, a, y(a), 1.8 + 0.05 * v + o + 0.03 * Math.sin(i * 2), v); })), onHead, { colour: 1 }, mid); t.cord(I.map((i) => P(i, 0.86, 0.06)), 0.11 * k, onHead, { colour: 1 }, 3, N);
    for (let j = 0; j < n; j++) { const i = j * S + S / 2, c = P(i, 0.52, 0.07), o = P(i, 0.52, 1.07), f = norm(sub(o, c)); t.disc({ p: c, n: f, w: onHead() }, Math.min(0.62, (30 / n) * 0.2) * k, 0.06 * k, { colour: 2 }); const tip = P(i, 1, -0.05); bead(t, tip, 0.34 * k, onHead(), { colour: 2 }, 6, 4); }
  } },
);
