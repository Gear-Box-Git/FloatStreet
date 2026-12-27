import { around, crown, dome, leaf, line, lining, onHead, rim, wrap } from '@/characters/geom/milliner';
import { bead, garments, sheet, type Ink } from '@/characters/geom/tailor';
import { bell, lumps, num, step, type V3 } from '@/characters/geom/vec';
import { clothing } from '@/data/defs';
import { look } from '@/data/palette';

const slider = (id: string, name: string, def: number, low: string, high: string) => ({ id, name, def, low, high });
clothing.add(
  { id: 'hat-beret', name: 'Beret', layer: 'hat', parts: ['Felt', 'Band', 'Stalk'], look: look('red', 'wine', 'wine'), price: 18, warmth: 1, tags: ['everyday', 'party', 'cold'], sliders: [slider('size', 'Size', 0.45, 'Neat', 'Floppy'), slider('tilt', 'Tilt', 0.75, 'Level', 'Rakish')] },
  { id: 'hat-bobble', name: 'Bobble hat', layer: 'hat', parts: ['Wool', 'Bands', 'Bobble'], look: look('red', 'cream', 'cream'), price: 18, warmth: 2, tags: ['cold'], sliders: [slider('bobble', 'Bobble', 0.5, 'Small', 'Enormous'), slider('height', 'Height', 0.4, 'Snug', 'Pointed')] },
  { id: 'hat-headscarf', name: 'Headscarf', layer: 'hat', parts: ['Cloth', 'Print', 'Edging'], look: look('coral', 'cream', 'cream', 'daisy'), printable: true, price: 14, tags: ['everyday', 'work', 'swim'], sliders: [slider('back', 'Tails', 0.5, 'Short', 'Long'), slider('front', 'Front', 0.5, 'Low', 'High')] },
  { id: 'hat-turban', name: 'Turban', layer: 'hat', parts: ['Cloth', 'Under wrap', 'Pin'], look: look('plum', 'sun', 'sun'), price: 24, tags: ['everyday', 'work', 'party'], sliders: [slider('full', 'Fullness', 0.5, 'Close', 'Full')] },
  { id: 'hat-headwrap', name: 'Headwrap', layer: 'hat', parts: ['Cloth', 'Print', 'Band'], look: look('sun', 'teal', 'teal', 'scallops'), printable: true, price: 22, tags: ['party', 'everyday'], sliders: [slider('knot', 'Knot', 0.5, 'Small', 'Grand')] },
);
garments.add(
  { id: 'hat-beret', hair: { front: 17.6, back: 14, out: 0.5 }, cut(t) {
    const sz = num(1.9, 4.4, t.s('size')), tilt = t.s('tilt'), y = line(17.4, 14.2), felt: Ink = { colour: 0 }, k = t.head.scale, mid = t.head.place([0, 14, -0.8]);
    // A pancake: out from the band, over a soft edge, flat across the top, and let down on one side.
    const lean = (a: number) => Math.cos(a - 2.1), prof: [number, number][] = [[0.9, 0.15], [1.0, 0.5], [1.12, 1.0], [1.16, 1.5]], A = around(36), pts = [...prof.map(([, u], i) => A.map((a) => { const w = sz * (1 + 0.55 * tilt * lean(a)) * [0.25, 0.7, 0.97, 1][i]; return rim(t, a, y(a), 0.9 + w, u * 1.4 - tilt * 1.5 * Math.max(0, lean(a)) * w / 3 + 0.12 * Math.sin(a * 5 + i)); })),
      ...[0.9, 0.66, 0.36, 0].map((s, i) => A.map((a) => { const w = sz * (1 + 0.55 * tilt * lean(a)), e = rim(t, a, y(a), 0.9 + w, 2.1 - tilt * 1.5 * Math.max(0, lean(a)) * w / 3), top = t.head.place([-1.2 * tilt, 24.9, -1.6]), c: V3 = [mid[0] + (e[0] - mid[0]) * s + (top[0] - mid[0]) * (1 - s), num(top[1], e[1] + 1.1 * k, s ** 2.2) + 0.12 * k * lumps(a * 2, i * 2, 1) * (i < 3 ? 1 : 0), mid[2] + (e[2] - mid[2]) * s + (top[2] - mid[2]) * (1 - s)], d = t.head.skull(a, num(23.7, 18.5, s), 0.0085), f = Math.hypot(c[0] - mid[0], c[2] - mid[2]), g = Math.hypot(d[0] - mid[0], d[2] - mid[2]); return i < 3 && f < g * 1.05 && c[1] < d[1] ? [c[0], Math.max(c[1], d[1] + 0.2 * k), c[2]] as V3 : c; }))];
    dome(t, pts, felt); wrap(t, y, [[-0.15, 0.45], [-0.1, 1.2], [0.85, 1.25], [0.95, 0.9]], { colour: 1 });
    const o = t.head.place([-1.2 * tilt, 24.8, -1.6]); t.cord([o, [o[0], o[1] + 0.6 * k, o[2]], [o[0] + 0.2 * k, o[1] + 1.1 * k, o[2]]], 0.2 * k, onHead, { colour: 2 }, 5, 4);
  } },
  { id: 'hat-bobble', hair: { front: 16.8, back: 10, out: 0.7 }, cut(t) {
    const y = line(17.0, 10), k = t.head.scale, h = num(0.2, 3.4, t.s('height')), rib = 40, C = rib * 2, out = (q: number, a: number) => 1.6 + 0.14 * Math.cos(a * rib) * (1 - q) + 0.2 * Math.sin(q * 3), Q = [0.12, 0.34, 0.46, 0.58, 0.78, 0.92, 1];
    const at = (q: number, a: number): V3 => { const p = q > 0.99 ? t.head.place([0, 23.9 + 1.2, -1.6]) : t.head.skull(a, num(y(a), 23.7, Math.sin(q * Math.PI * 0.5) ** 1.05), out(q, a) * k); return [p[0], p[1] + h * q ** 4 * k, p[2] - 0.5 * q ** 3 * h * k]; };
    // Knitted in two colours: a broad band runs round the middle.
    const few = around(C / 2), lite = Q.map((q) => few.map((a) => at(q, a)));
    sheet(t, lite.slice(0, 3), onHead, { colour: 0 }, t.head.place([0, 14, -0.8])); sheet(t, lite.slice(2, 4), onHead, { colour: 1 }, t.head.place([0, 14, -0.8])); sheet(t, lite.slice(3), onHead, { colour: 0 }, t.head.place([0, 14, -0.8]));
    t.cord(around(56).map((a, i) => at(0.52 + (i % 2 ? 0.035 : -0.035), a)), 0.14 * k, onHead, { colour: 0 }, 3, 56);
    // In a pile of clothes the ribs are left out: they take a column each side.
    const plain = t.fine < 0.75, knit = plain ? 32 : 64, bump = plain ? 0 : 0.12; wrap(t, y, (a) => { const r = bump * Math.cos(a * 32); return [[-0.6, 0.7], [-0.7, 1.5 + r], [0.6, 2.0 + r], [2.3, 2.0 + r], [2.8, 1.75 + r], [2.7, 1.2]]; }, { colour: 0, shade: -0.1 }, knit); wrap(t, y, (a) => { const r = bump * Math.cos(a * 32); return [[1.0, 1.9], [1.05, 2.13 + r], [1.75, 2.13 + r], [1.8, 1.9]]; }, { colour: 1 }, knit);
    const R = num(1.5, 3.9, t.s('bobble')) * k, o = at(1, 0), c: V3 = [o[0], o[1] + R * 0.72, o[2]];
    sheet(t, Array.from({ length: 11 }, (_, i) => { const e = (i / 10) * Math.PI; return Array.from({ length: 17 }, (_, j) => { const a = ((j % 16) / 16) * Math.PI * 2, r = R * (1 + (i && i < 10 ? 0.16 * Math.sin(i * 2.4 + (j % 16) * 2.7) : 0)); return [c[0] + Math.sin(e) * Math.sin(a) * r, c[1] - Math.cos(e) * r * 0.95, c[2] + Math.sin(e) * Math.cos(a) * r] as V3; }); }), onHead, { colour: 2 }, c);
  } },
  { id: 'hat-headscarf', hair: { front: 17.4, back: 7.6, out: 0.1 }, cut(t) {
    const f = num(-0.6, 1.6, t.s('front')), k = t.head.scale, ink: Ink = { colour: 0, print: true }, long = num(3.5, 13, t.s('back')), y = (a: number) => { const x = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); return num(num(17.2 + f, 12.6, step(0.35, 1.45, x)), 6.6, step(1.5, 2.9, x)); };
    const fold = (q: number, a: number) => { const x = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); return 1.4 + 0.16 * Math.sin(q * 9 + x * 5) * step(1.0, 2.6, x) * step(1, 0.6, q) + 0.35 * bell(x - Math.PI, 0.8) * (1 - q); };
    crown(t, y, fold, ink, 36, 8); wrap(t, y, [[-0.12, 0.35], [-0.12, 1.5], [0.32, 1.58], [0.4, 1.3]], { colour: 2 }, 40);
    // Knot at the nape, two tails, and the loose corner of the triangle between them.
    const K: V3 = [0, 6.7, -10.6], P = t.head.place; bead(t, P(K), 1.05 * k, onHead(), ink, 9, 6, [1.15, 0.9, 0.85]);
    const flap = (dx: number, w0: number, w1: number, l: number, z: number, tip: number) => { const R = 6, pts = Array.from({ length: R + 1 }, (_, r) => { const q = r / R, yy = K[1] - 0.3 - l * q, half = num(w0, w1, step(0, 0.55, q)) * (q > 0.55 ? num(1, tip, (q - 0.55) / 0.45) : 1); return [-1, -0.35, 0.35, 1].map((x) => P([dx * step(0, 0.7, q) * 1.0 + x * half, yy + (r === R ? Math.abs(x) * 0.3 : 0), K[2] - 0.2 + z - 0.55 * Math.sin(q * 2.4) + 0.18 * Math.cos(x * 3 + q * 5)])); }); leaf(t, pts, [0, 0.1, -1], ink); const e = pts.map((r) => r[0]), g = pts.map((r) => r[3]); for (const side of [e, g]) t.cord(side, 0.1 * k, onHead, { colour: 2 }, 3, R); };
    flap(0, 2.0, 3.0, long * 0.62, 0.35, 0.05); flap(1.9, 0.6, 1.25, long, -0.25, 0.7); flap(-2.0, 0.6, 1.2, long * 0.86, -0.15, 0.7);
  } },
  { id: 'hat-turban', hair: 'tuck', cut(t) {
    const f = t.s('full'), k = t.head.scale, P = t.head.place, ink: Ink = { colour: 0 }, big = num(1.5, 3.4, f);
    // Under wrap shows as a small triangle over the brow and closes the head behind.
    const y = (a: number) => { const x = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); return num(num(16.3, 14.2, step(0.3, 1.0, x)), 7.6, step(1.7, 2.8, x)); };
    sheet(t, [0, 0.35].map((q) => around(26).map((a) => t.head.skull(a, num(y(a), 23.7, q), 0.85 * k))), onHead, { colour: 1 }, t.head.place([0, 14, -0.8])); wrap(t, y, [[-0.1, 0.3], [-0.1, 0.95], [0.4, 1.0], [0.5, 0.8]], { colour: 1, shade: -0.06 });
    // Long cloth laid in layers. Each turn crosses the brow a little higher, alternating sides, so the front makes a peak.
    const N = 5; for (const s of [1, -1]) for (let j = 0; j < N; j++) {
      const u = j / (N - 1), M = 22, side = num(13.8, 20.4, u), front = num(19.0, 22.4, u ** 0.9), back = num(8.6, 18.6, u), wide = num(2.4, 1.9, u);
      const rows = Array.from({ length: M + 1 }, (_, i) => { const a = (i / M) * Math.PI * 2, x = a, peak = front, c = Math.cos(x), h = (c > 0 ? num(side, peak, c ** 1.5) : num(side, back, Math.abs(c) ** 1.3)) + s * 1.35 * Math.sin(a) * (c > -0.2 ? 1 : 0.6), o = big * (0.72 + 0.42 * Math.sin(Math.PI * (0.18 + 0.6 * u))) + (s > 0 ? 0.12 : 0);
        return [[-1.05, -0.75], [-0.65, 0.0], [0.05, 0.24], [0.75, -0.04], [1.15, -0.8]].map(([v, l]) => { const yy = h + v * wide; return t.head.skull(a, Math.min(23.6, yy), (o + l * 0.9) * k); }); });
      sheet(t, rows, onHead, { ...ink, shade: j % 2 ? -0.04 : 0.04 }, t.head.place([0, 14, -0.8]));
    }
    // Under the lowest turn on each side, back to the head.
    lining(t, (a) => num(num(13.8, 19, Math.max(0, Math.cos(a)) ** 1.5), 8.6, Math.max(0, -Math.cos(a)) ** 1.3) - 2.2 + 1.35 * Math.abs(Math.sin(a)), () => big * 0.9 - 0.4, ink);
    // Crown: the last turn is spread flat and tucked in.
    const top = (q: number, a: number): V3 => { const p = t.head.skull(a, num(19.7, 23.7, Math.sin(q * Math.PI * 0.5)), (big * num(1.05, 0.95, q) + 0.16 * Math.sin(Math.cos(a + 0.4) * 9 * (1 - q * 0.4))) * k); return q > 0.99 ? P([0, 23.9 + big * 0.98, -1.3]) : p; }; dome(t, around(5, 0, 1).map((q) => around(26).map((a) => top(q, a))), ink);
    const c = t.head.skull(0, 19.2, (big * 1.02 + 0.75) * k), n: V3 = [0, 0.25, 0.97]; t.disc({ p: c, n, w: onHead() }, 0.85 * k, 0.35 * k, { colour: 2, surface: 'plastic' }); bead(t, [c[0], c[1], c[2] + 0.35 * k], 0.42 * k, onHead(), { colour: 2, shade: 0.4, surface: 'plastic' }, 7, 4);
  } },
  { id: 'hat-headwrap', hair: 'tuck', cut(t) {
    const s = t.s('knot'), k = t.head.scale, P = t.head.place, ink: Ink = { colour: 0, print: true }, y = (a: number) => { const x = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); return num(num(17.3, 12.3, step(0.3, 1.45, x)), 6.6, step(1.55, 2.8, x)); };
    const pull = (q: number, a: number) => 1.45 + (0.2 + 0.3 * bell(Math.cos(a) + 0.2, 1.4)) * Math.sin(a * 9 + q * 5 * Math.sin(a)) * Math.sin(Math.PI * q) + 1.9 * bell(q - 0.5, 0.65) * (1 - 0.45 * Math.cos(a)) + 0.6 * bell(q - 0.95, 0.4);
    crown(t, y, pull, ink, 44, 9); wrap(t, y, (a) => { const e = 0.5 * (1 - Math.cos(a)) * 0.55; return [[-0.15, 0.4], [-0.15, 1.45 + e], [0.7, 1.95 + e], [1.5, 2.05 + e], [1.65, 1.5]]; }, { colour: 2 }, 40); lining(t, y, () => 1.0, { colour: 2 });
    // Bow of gathered cloth above the brow: two folded wings, a knot, and an upright fan.
    const c: V3 = [0, 20.0, 9.9], L = num(4.2, 8.6, s), face = P([0, 0, 1]), o0 = P([0, 0, 0]), out: V3 = [0, 0.25, face[2] - o0[2]];
    const wing = (dir: number, lift: number, l: number, w: number, z: number) => { const pts = around(6, 0, 1).map((q) => around(6, -1, 1).map((v) => { const wide = w * Math.sin(Math.PI * Math.min(0.62, 0.1 + q * 0.62)) ** 0.9; const px = Math.cos(dir) * l * q, py = Math.sin(dir) * l * q, nx = -Math.sin(dir), ny = Math.cos(dir); return P([c[0] + px + nx * v * wide, c[1] + py + ny * v * wide + lift * q * q, c[2] + z + 0.7 * Math.sin(q * 2.6) + 0.42 * Math.cos(v * 7) * q - 2.6 * q * q * Math.abs(Math.cos(dir)) - 1.6 * q * q * Math.sin(dir)]); })); leaf(t, pts, out, ink, 0.0022); };
    wing(0.42, 0.2, L, 2.0 + s * 1.5, 0.2); wing(Math.PI - 0.42, 0.2, L, 2.0 + s * 1.5, 0.2); wing(Math.PI / 2 - 0.1, 0, L * 0.95, 1.9 + s * 1.5, -0.6); bead(t, P([c[0], c[1], c[2] + 0.9]), num(1.3, 1.9, s) * k, onHead(), ink, 9, 6, [1.05, 1.15, 0.8]);
  } },
);
