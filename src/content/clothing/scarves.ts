import { B } from '@/characters/geom/rig';
import { blendW, type W } from '@/characters/geom/buf';
import { bead, garments, sheet, type Ink, type Tailor } from '@/characters/geom/tailor';
import { bell, mad, mix, norm, num, step, sub, type V3 } from '@/characters/geom/vec';
import { clothing } from '@/data/defs';
import { look } from '@/data/palette';

const slider = (id: string, name: string, def: number, low: string, high: string) => ({ id, name, def, low, high });
clothing.add(
  { id: 'scarf-neckerchief', name: 'Neckerchief', layer: 'scarf', parts: ['Cloth', 'Print', 'Edging'], look: look('red', 'white', 'white', 'dots'), printable: true, price: 8, tags: ['everyday', 'work'], sliders: [slider('size', 'Size', 0.45, 'Neat', 'Generous')] },
  { id: 'scarf-bowtie', name: 'Bow tie', layer: 'scarf', parts: ['Bow', 'Print', 'Knot'], look: look('wine', 'blush', 'wine'), printable: true, price: 12, tags: ['party', 'work'], sliders: [slider('size', 'Size', 0.45, 'Neat', 'Showy'), slider('droop', 'Droop', 0.25, 'Crisp', 'Floppy')] },
  { id: 'scarf-tie', name: 'Tie', layer: 'scarf', parts: ['Silk', 'Print', 'Clip'], look: look('navy', 'sun', 'sun', 'stripe-pin'), printable: true, price: 14, tags: ['work', 'party'], sliders: [slider('length', 'Length', 0.65, 'Short', 'Long'), slider('width', 'Width', 0.4, 'Skinny', 'Broad')] },
  { id: 'scarf-shawl', name: 'Shawl', layer: 'scarf', parts: ['Wool', 'Print', 'Fringe'], look: look('violet', 'lilac', 'marigold'), printable: true, price: 26, warmth: 2, tags: ['cold', 'party', 'sleep'], sliders: [slider('length', 'Length', 0.45, 'Shoulders', 'Elbows'), slider('fringe', 'Fringe', 0.5, 'None', 'Long')] },
  { id: 'scarf-beads', name: 'Bead necklace', layer: 'scarf', parts: ['Beads', 'Small beads', 'Pendant'], look: look('coral', 'cream', 'sun'), price: 16, tags: ['party', 'everyday'], sliders: [slider('length', 'Length', 0.35, 'Short', 'Long'), slider('size', 'Beads', 0.45, 'Fine', 'Chunky')] },
);
const TAU = Math.PI * 2, C = 36, fifth = (a: number) => (a / TAU) * C;
/** The body under a scarf: a share of the trunk and an angle from the front, standing off whatever is worn beneath. */
function on(t: Tailor, q: number, a: number, off: number): V3 { const s = t.torso(t.row(q), fifth(a)); return mad(s.p, s.n, off + t.level); }
const boneAt = (t: Tailor) => (p: V3): W => { let best: W = [[B.chest, 1]], d = 9; for (const q of [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.06, 1.12]) for (let c = 0; c < C; c += 3) { const s = t.torso(t.row(q), c), e = (s.p[0] - p[0]) ** 2 + (s.p[1] - p[1]) ** 2 + (s.p[2] - p[2]) ** 2; if (e < d) { d = e; best = s.w; } } return best; };
/** Front of the chest at a sideways place and a height. Lies as a shirt does: across the dip between breasts and straight down from the fullest point. */
function chestOf(t: Tailor): (x: number, y: number, off: number) => V3 {
  const seen = new Map<number, [number, number][]>(), n = t.bs.torso.rows.length - 1, over = t.level > 0.01;
  const cut = (y: number) => { const key = Math.round(y * 400); let l = seen.get(key); if (!l) seen.set(key, (l = Array.from({ length: 19 }, (_, i) => { const c = i - 9; let lo = 0, hi = n; for (let j = 0; j < 12; j++) { const r = (lo + hi) / 2; if (t.torso(r, c).p[1] < key / 400) lo = r; else hi = r; } const p = t.torso(lo, c).p; return [p[0], p[2]] as [number, number]; }))); return l; };
  return (x, y, off) => { let z = -1; for (let i = 0; i < (over ? 5 : 1); i++) { const dy = i * 0.035, yy = y + dy; if (yy > t.m.pit && i) break; const l = cut(yy); for (let c = 0; c < l.length - 1; c++) { const [x0, z0] = l[c], [x1, z1] = l[c + 1]; if (x >= x0 && x <= x1) z = Math.max(z, num(z0, z1, (x - x0) / (x1 - x0 || 1)) - dy * 0.12); if (Math.abs(x0) < 0.1 * t.m.g) z = Math.max(z, z0 - Math.abs(x - x0) * (over ? 0.14 : 0.5) - dy * 0.12); } } return [x, y, z + off + t.level]; };
}
/** Soft roll of cloth close round the neck. `h` is its height; it dips towards the front. */
function collarRoll(t: Tailor, ink: Ink, h: number, off: number, dip: number, folds = 2): (a: number) => V3 {
  const A = Array.from({ length: 33 }, (_, i) => (i / 32) * TAU), k = t.m.k, base = (a: number): V3 => { const p = on(t, 1.12, a, 0), f = (1 + Math.cos(a)) / 2, d = norm([p[0], 0, p[2] + 0.022]); return [p[0] + d[0] * off, p[1] - 0.008 * k - dip * f ** 2 * k, p[2] + d[2] * off]; };
  const R = 7, rows = Array.from({ length: R + 1 }, (_, r) => A.map((a) => { const v = r / R, p = base(a), d = norm([p[0], 0, p[2] + 0.022]), o = 0.0075 * Math.sin(Math.PI * v) + 0.0026 * Math.cos(v * TAU * folds + a * 2) * Math.sin(Math.PI * v) - (r === R ? 0.007 : r === 0 ? 0.003 : 0); return [p[0] + d[0] * o, p[1] + (v - 0.45) * h, p[2] + d[2] * o] as V3; }));
  sheet(t, rows, () => [[B.neck, 0.7], [B.chest, 0.3]], ink, (p) => [p[0], 0, p[2] + 0.022]); return base;
}
const NECK: W = [[B.neck, 0.55], [B.chest, 0.45]];
garments.add(
  { id: 'scarf-neckerchief', cut(t) {
    const { k, g } = t.m, s = t.s('size'), ink: Ink = { colour: 0, print: true }, chest = chestOf(t), w = boneAt(t), base = collarRoll(t, ink, 0.03 * k, 0.007 + t.level * 0.4, 0.016), f = base(0), K: V3 = [0, f[1] - 0.004 * k, f[2] + 0.012];
    // A folded triangle lies on the back; the ends are knotted in front.
    const drop = num(0.075, 0.17, s) * k, wide = num(0.09, 0.15, s) * g, y0 = on(t, 1.1, Math.PI, 0)[1] - 0.002; const back = (u: number, v: number, lift = 0): V3 => { const x = u * wide * (1 - v * 0.96), y = y0 - drop * v - 0.03 * k * u * u * (1 - v), r = t.rowAtY(Math.min(y, t.m.pit + 0.02 * k)), c = C / 2; let i = 0; while (i < 8 && Math.abs(t.torso(r, c - i - 1).p[0]) < Math.abs(x)) i++; const sd = x < 0 ? 1 : -1, p = t.torso(r, c + sd * i).p, n = t.torso(r, c + sd * (i + 1)).p, q = Math.min(1, Math.max(0, (Math.abs(x) - Math.abs(p[0])) / (Math.abs(n[0]) - Math.abs(p[0]) || 1))); return [x, y, num(p[2], n[2], q) - 0.008 - t.level - lift - 0.002 * Math.cos(u * 6)]; };
    const U = Array.from({ length: 11 }, (_, i) => i / 5 - 1), V = [0, 0.25, 0.5, 0.75, 1]; sheet(t, V.map((v) => U.map((u) => back(u, v))), w, ink, () => [0, 0, -1]);
    for (const d of [-1, 1]) t.cord(V.map((v) => back(d, v, 0.001)), 0.0024, w, { colour: 2 }, 4, 8);
    // Knot and two pointed ends
    bead(t, K, 0.0125 * g, NECK, ink, 9, 6, [1.05, 1, 0.85]);
    for (const d of [1, -1]) { const l = num(0.055, 0.095, s) * k * (d > 0 ? 1 : 0.88), pts = (h: number) => [0, 0.3, 0.6, 0.85, 1].map((q) => { const half = num(0.006, 0.021, step(0, 0.65, q)) * g * (q > 0.65 ? num(1, 0.05, (q - 0.65) / 0.35) : 1), x = d * (0.004 + 0.034 * q) * g, y = K[1] - 0.004 - l * q; return [-1, 0, 1].map((v) => { const c = chest(x + v * half, y + v * d * half * 0.5, 0.007 + h); c[2] = Math.max(c[2], K[2] * (1 - q) + c[2] * q) + (v ? 0 : 0.0035); return c; }); }); const a = pts(0); sheet(t, a, w, ink, () => [0, 0, 1]); sheet(t, pts(-0.004), w, { ...ink, shade: -0.25 }, () => [0, 0, -1]); for (const e of [0, 2]) t.cord(a.map((r) => r[e]), 0.0019, w, { colour: 2 }, 3, 5); }
  } },
  { id: 'scarf-bowtie', cut(t) {
    const { k, g } = t.m, s = num(0.75, 1.5, t.s('size')), dr = t.s('droop'), ink: Ink = { colour: 0, print: true }, base = collarRoll(t, { colour: 2, shade: -0.05 }, 0.013 * k, 0.003, 0.012, 1), f = base(0), o: V3 = [0, f[1] - 0.006 * k, Math.max(f[2] + 0.012, chestOf(t)(0, f[1] - 0.012 * k, 0.004)[2])];
    for (const d of [1, -1]) { const wing = (h: number, l: number) => Array.from({ length: 7 }, (_, i) => { const q = i / 6, x = 0.004 + q * 0.047 * s * l, half = (0.0075 + 0.017 * s * step(0.05, 0.9, q)) * (q > 0.95 ? 0.94 : 1); return Array.from({ length: 7 }, (_, j) => { const v = j / 3 - 1; return [d * x * g, o[1] + (v * half - dr * 0.03 * s * q * q) * k, o[2] + (h + 0.0045 * Math.cos(v * 5.4) * (1 - q * 0.75) + 0.005 * Math.sin(q * 3) - q * q * 0.006) * 1] as V3; }); });
      const a = wing(0, 1); sheet(t, a, () => NECK, ink, () => [0, 0, 1]); const b = wing(-0.0075, 1); sheet(t, b, () => NECK, { ...ink, shade: -0.22 }, () => [0, 0, -1]); sheet(t, [a[6], b[6]], () => NECK, ink, () => [d, 0, 0]); sheet(t, [a.map((r) => r[6]), b.map((r) => r[6])], () => NECK, ink, () => [0, 1, 0]); sheet(t, [a.map((r) => r[0]), b.map((r) => r[0])], () => NECK, { ...ink, shade: -0.15 }, () => [0, -1, 0]);
    }
    // The knot is a small folded loop, a little narrower in the middle.
    sheet(t, [-1, -0.75, 0, 0.75, 1].map((v) => Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * TAU, q = Math.abs(v) === 1 ? 0.55 : 1; return [Math.sin(a) * 0.0085 * g * q * s ** 0.5, o[1] + v * 0.0125 * k * s ** 0.5, o[2] + 0.001 + Math.cos(a) * 0.0095 * q] as V3; })), () => NECK, { colour: 2 }, o);
  } },
  { id: 'scarf-tie', cut(t) {
    const { k, g } = t.m, ink: Ink = { colour: 0, print: true }, w = boneAt(t), chest = chestOf(t), wide = num(0.017, 0.04, t.s('width')) * g, base = collarRoll(t, ink, 0.013 * k, 0.003, 0.014, 1), f = base(0), y0 = f[1] - 0.006 * k, z0 = Math.max(f[2] + 0.008, chest(0, f[1] - 0.014 * k, 0.004)[2]), y1 = num(num(t.m.crotch, t.m.pit, 0.72), num(t.m.crotch, t.m.pit, 0.3), t.s('length'));
    // Knot: a wedge with a dimple under it.
    const kn = [[0.013, 0.006, 0.75], [0.008, 0.0115, 1], [-0.012, 0.0095, 0.8], [-0.017, 0.007, 0.55]].map(([y, z, x]) => Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * TAU; return [Math.sin(a) * 0.0155 * g * x, y0 + y * k, z0 + Math.cos(a) * z] as V3; })); sheet(t, kn, () => NECK, { ...ink, shade: -0.04 }, [0, y0, z0]);
    const top = y0 - 0.014 * k, tip = wide * 0.95, blade = (h: number) => Array.from({ length: 12 }, (_, i) => { const q = i / 11, half = num(0.0085 * g, wide, q ** 0.7); return [-1, -0.92, -0.4, 0, 0.4, 0.92, 1].map((v) => { const y = num(top, y1, q) - (i === 11 ? tip * (1 - Math.abs(v)) : 0), c = chest(0, y, 0.009 + h); return [v * half, y, num(Math.max(c[2], z0 - 0.002), c[2], step(0, 0.2, q)) - (Math.abs(v) === 1 ? 0.003 : 0) - 0.003 * bell(v, 0.5) * bell(q, 0.25) + 0.0008 * Math.cos(v * 3)] as V3; }); });
    sheet(t, blade(0), w, ink, () => [0, 0, 1]); sheet(t, blade(-0.0045), w, { ...ink, shade: -0.3 }, () => [0, 0, -1]);
    const cy = num(top, y1, 0.55), c = chest(0, cy, 0.013), half = num(0.0085 * g, wide, 0.66) + 0.002; sheet(t, [[-0.0045, -0.004], [-0.0035, 0.001], [0.0035, 0.001], [0.0045, -0.004]].map(([y, z]) => [-1.0, -0.96, 0.7, 0.74].map((x, i) => [x * half, cy + y * k, c[2] + z - (i % 3 ? 0 : 0.003)] as V3)), w, { colour: 2, surface: 'plastic' }, () => [0, 0, 1]);
  } },
  { id: 'scarf-shawl', cut(t) {
    const { k, g } = t.m, len = t.s('length'), fr = t.s('fringe'), ink: Ink = { colour: 0, print: true }, off = 0.012, w0 = boneAt(t);
    // Each column starts at the neck and runs down over the body, and at the sides down the arm, borrowing its bones as it goes.
    interface Dot { p: V3; w: W } const arm = num(0.3, 0.92, len) * t.m.upper, N = 44, R = 8;
    const front = 0.2, A = Array.from({ length: N + 1 }, (_, i) => num(front, TAU - front, i / N));
    const col = (a: number): Dot[] => {
      const c = fifth(a), e = Math.min(c, C - c), side: 0 | 1 = c < C / 2 ? 0 : 1, over = bell(e - 9, 6.2) ** 0.5, back = step(9, 17, e), low = num(num(0.82, 0.55, len), num(0.74, 0.44, len), back) - (e < 6 ? (6 - e) * 0.035 * (0.6 + len) : 0), pts: Dot[] = [];
      for (let r = 0; r <= R; r++) {
        const q = r / R, body = t.torso(t.row(num(1.115, low, q)), c), o = off + t.level + 0.004 * q, tp = mad(body.p, body.n, o);
        // Arm: from the shoulder top out and down. The arm's first column faces out, then front, in and behind.
        const d = Math.max(0, q - 0.28) / 0.72 * arm, ac = ((9 - e) / 9) * 6.4, al = t.limb('arm', side, Math.max(0.004, d), Math.floor(((ac % 20) + 20) % 20)), bl = t.limb('arm', side, Math.max(0.004, d), Math.floor(((ac % 20) + 20) % 20) + 1), u = ac - Math.floor(ac), ap = mix(al.p, bl.p, u), an = norm(mix(al.n, bl.n, u)), sp = mad(ap, an, o + 0.006), m = over * step(0.12, 0.42, q);
        const fold = 0.0045 * q * Math.sin(a * 13 + q * 2) + 0.003 * q * Math.sin(a * 7.3), p = mix(tp, sp, m), nn = norm(mix(body.n, an, m)); pts.push({ p: mad(p, nn, fold + 0.014 * bell(q - 0.3, 0.3) * over), w: blendW(body.w, al.w, m) });
      }
      return pts;
    };
    // Sleeves and shoulders well inside the shawl are left out, so a thick jumper cannot push through it.
    t.hide((part, at, c) => part === 'torso' ? at > t.row(num(0.86, 0.66, len)) && at < t.row(1.0) && Math.min(c, C - c) > 7.5 : (part === 'armL' || part === 'armR') && at < arm * 0.72 && Math.min(c, 20 - c) < 5.5);
    const cols = A.map(col); for (let s = 0; s < 2; s++) { const old = cols.map((x) => x.map((d) => d.p)); for (let i = 1; i < N; i++) for (let r = 1; r <= R; r++) cols[i][r].p = mix(old[i][r], mix(old[i - 1][r], old[i + 1][r], 0.5), 0.5); }
    const find = new Map<V3, W>(), rows = Array.from({ length: R + 1 }, (_, r) => cols.map((x) => { find.set(x[r].p, x[r].w); return x[r].p; })), w = (p: V3): W => find.get(p) ?? [[B.chest, 1]], axis: V3 = [0, 0, -0.02], out = (p: V3): V3 => [p[0] - axis[0], 0.02, p[2] - axis[2]];
    // A band of the fringe colour runs near the edge; the top is rolled softly round the neck.
    sheet(t, rows, w, ink, out); const inner = rows.map((r) => r.map((p) => { const d = norm([p[0], 0, p[2] + 0.02]), q: V3 = [p[0] - d[0] * 0.005, p[1] - 0.001, p[2] - d[2] * 0.005]; find.set(q, w(p)); return q; })); sheet(t, inner.slice(R - 3), w, { ...ink, shade: -0.3 }, out, true); sheet(t, [rows[R], inner[R]], w, { colour: 2 }, () => [0, -1, 0]);
    for (const i of [0, N]) sheet(t, [rows.map((r) => r[i]), inner.map((r) => r[i])], w, { colour: 2 }, () => [i ? 1 : -1, 0, 0.4]);
    const roll = cols.map((x) => { const p = x[0].p, d = norm([p[0], 0, p[2] + 0.02]), q: V3 = [p[0] + d[0] * 0.003, p[1] - 0.004, p[2] + d[2] * 0.003]; find.set(q, x[0].w); return q; }), near = (p: V3): W => { let b = roll[0], m = 9; for (const q of roll) { const e = (q[0] - p[0]) ** 2 + (q[2] - p[2]) ** 2; if (e < m) { m = e; b = q; } } return w(b); }; t.cord(roll, 0.0085, near, ink, 5, 30);
    if (fr > 0.05) for (let i = 0; i < N * 1.5; i++) { const x = (i + 0.5) / 1.5, j = Math.floor(x), p = mix(rows[R][j], rows[R][j + 1], x - j), q = w(rows[R][j]), up = norm(sub(p, rows[R - 1][j])), l = num(0.01, 0.075, fr) * k, end = mad(p, up, l * (0.93 + 0.07 * Math.sin(i * 2.6))); t.cord([p, end], (v) => num(0.005, 0.0078, v) * g, () => q, { colour: 2 }, 3, 1, 0.7); }
    // Brooch where the two edges meet
    const m: V3 = mix(rows[2][0], rows[2][N], 0.5); m[2] += 0.006; t.disc({ p: m, n: [0, 0.2, 0.98], w: w0(m) }, 0.0135 * g, 0.006, { colour: 2, surface: 'plastic' }); t.cord([rows[2][0], [m[0], m[1], m[2] - 0.004], rows[2][N]], 0.0045, () => w0(m), ink, 5, 6);
  } },
  { id: 'scarf-beads', cut(t) {
    const { k, g } = t.m, L = t.s('length'), r = num(0.0048, 0.0098, t.s('size')) * g, w = boneAt(t), chest = chestOf(t), low = num(num(t.m.crotch, t.m.pit, 0.9), num(t.m.crotch, t.m.pit, 0.56), L), top = on(t, 1.12, Math.PI, 0)[1] - 0.006 * k, half = 0.062 * g;
    // A hanging curve in front that joins a snug line behind the neck.
    const line = (u: number): V3 => { const a = u * TAU, c = Math.cos(a); if (c < -0.1) { const p = on(t, 1.11, a, 0.003 + r); return [p[0], num(p[1], top, 0.3), p[2]]; } const s = Math.abs(Math.sin(a)), y = num(on(t, 1.09, Math.PI / 2, 0)[1], low, Math.sqrt(Math.max(0, 1 - s ** 2.6)) ** 0.9), x = Math.sign(Math.sin(a)) * half * s ** 0.8; if (y > t.m.pit - 0.01 * k) { const p = on(t, num(1.03, 1.1, step(0.75, 1, s)), a, 0.003 + r); return mix(p, chest(x, Math.min(y, t.m.pit), 0.002 + r), step(0.99, 0.7, s)); } return chest(x, y, 0.002 + r); };
    const P = Array.from({ length: 121 }, (_, i) => line(i / 120)), run = [0]; for (let i = 1; i <= 120; i++) run.push(run[i - 1] + Math.hypot(...sub(P[i], P[i - 1]))); const total = run[120], at = (d: number): V3 => { let i = 0; while (i < 119 && run[i + 1] < d) i++; return mix(P[i], P[i + 1], (d - run[i]) / (run[i + 1] - run[i] || 1)); };
    t.cord(Array.from({ length: 25 }, (_, i) => line(i / 24)), 0.0013, w, { colour: 'bark' }, 3, 30);
    // Big and small beads take turns; the ones behind the neck are all small.
    const pair = r * 3.3, n = Math.min(22, Math.floor(total / 2 / pair)); for (const s of [1, -1]) for (let i = 0; i < n; i++) { const d = pair * (i + 0.62), p = at(s > 0 ? d : total - d), q = at(s > 0 ? d + pair * 0.5 : total - d - pair * 0.5), grade = num(1.12, 0.72, i / n); bead(t, p, r * grade, w(p), { colour: 0, surface: 'plastic' }, 7, 4); bead(t, q, r * 0.55, w(q), { colour: 1, surface: 'plastic' }, 5, 3); }
    const e = at(0), y = e[1] - r * 2.2, c = chest(0, y, 0.004 + r * 0.5); bead(t, [0, e[1] - r * 0.4, Math.max(e[2], c[2])], r * 0.5, w(e), { colour: 1, surface: 'plastic' }, 5, 3); bead(t, c, r * 1.75, w(c), { colour: 2, surface: 'plastic' }, 10, 6, [0.85, 1.15, 0.5]);
  } },
);
