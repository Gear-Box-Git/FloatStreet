import { HEAD } from './style';
import { B, FINGERS, fromBone, THUMB, type Measures, type Rig } from './rig';
import { blendW, tidy, type W } from './buf';
import { add, bell, cross, curve, dot, mad, mix, mul, norm, num, step, sub, type V3 } from './vec';

/**
 * The bare body as sheets of points: a torso with armholes, arms, hands, legs and feet, all sharing
 * their edge points so it is one skin. Clothes are cut from the same sheets, which is why they fit anyone.
 */
export const TC = 36, AC = 20, LC = 22;
const HOLE = { c0: 7, c1: 11, rows: 6 };
export interface Surf { p: V3[]; n: V3[]; w: W[]; quads: [number, number, number, number][] }
export interface Sheet { rows: number[][]; /** Height or distance along for each row. */ at: number[] }
export interface BodySurf extends Surf {
  m: Measures; rig: Rig;
  torso: Sheet; /** First torso row of the armhole, and the row at the shoulder top. */ hole: [number, number];
  arms: [Sheet, Sheet]; legs: [Sheet, Sheet];
  /** Triangle and quad lists for parts that are not simple sheets. */
  hands: [number[][], number[][]]; feet: [number[][], number[][]]; crotch: number[][];
  /** Finger nails, for colour. */ nails: Set<number>;
}

interface Ring { f: [number, number]; s: V3; b: [number, number]; nf: number; nb: number }
/** A tilted oval through a front, a side and a back point. */
function onRing(r: Ring, a: number): V3 {
  const s = Math.sin(a), c = Math.cos(a), n = c >= 0 ? r.nf : r.nb, end = c >= 0 ? r.f : r.b, z = Math.abs(c) ** (2 / n);
  return [r.s[0] * Math.sign(s) * Math.abs(s) ** (2 / n), num(r.s[1], end[0], z ** 1.3), num(r.s[2], end[1], z)];
}

function torsoRings(m: Measures): (q: number) => Ring {
  const { k, g, fat, mus, hipP, shP } = m, up = Math.max(0, fat), dn = Math.min(0, fat), sx = m.shoulder[0], top = m.pit, nk = HEAD.neck;
  const y = (q: number) => num(m.crotch, top, q), slim = m.child ? 0.012 : 0, belly = up * 0.075 + (m.elder ? 0.012 : 0) + slim * 0.7;
  const fx = up * 0.045 + dn * 0.014, muscle = mus * 0.006;
  //        q      yF             zF                       xS                                       yS        zS     yB        zB              nf   nb
  const rows: [number, ...number[]][] = [
    [0, y(0.075), 0.082 + fx * 0.5, 0.148 + fx + hipP * 0.02, y(0.12), -0.005, y(0.045), -0.108 - fx * 0.6 - hipP * 0.008, 2.3, 2.4],
    [0.13, y(0.14), 0.091 + belly * 0.55 + fx * 0.2, 0.157 + fx * 1.1 + hipP * 0.024, y(0.16), -0.006, y(0.13), -0.121 - fx * 0.6 - hipP * 0.01, 2.3, 2.5],
    [0.28, y(0.28), 0.092 + belly * 0.95 + dn * 0.012, 0.133 + fx * 1.2 + hipP * 0.012 + slim, y(0.29), -0.008, y(0.29), -0.100 - fx * 0.5, 2.3, 2.4],
    [0.44, y(0.44), 0.086 + belly + dn * 0.012, 0.111 + fx * 1.25 - hipP * 0.005 + shP * 0.004 + slim + m.pec * 0.009, y(0.445), -0.008, y(0.45), -0.088 - fx * 0.5, 2.3, 2.4],
    [0.58, y(0.58), 0.098 + belly * 0.6 + dn * 0.01, 0.124 + fx * 1.0 + shP * 0.006 + muscle + slim * 0.4 + m.pec * 0.006, y(0.58), -0.008, y(0.6), -0.099 - fx * 0.5, 2.35, 2.5],
    [0.72, y(0.715), 0.108 + belly * 0.25 + muscle, 0.136 + fx * 0.8 + shP * 0.011 + muscle, y(0.72), -0.010, y(0.73), -0.110 - fx * 0.5 - muscle * 0.6, 2.4, 2.6],
    [0.83, y(0.83), 0.106 + fx * 0.3 + muscle, 0.138 + fx * 0.65 + shP * 0.014 + muscle, y(0.83), -0.012, y(0.845), -0.113 - fx * 0.4 - muscle * 0.6, 2.5, 2.7],
    [0.92, y(0.905), 0.091 + fx * 0.25 + muscle * 0.7, sx / g * 1.0 + fx * 0.3, y(0.925), -0.013, y(0.945), -0.112 - fx * 0.4, 2.5, 2.7],
    [1.0, y(0.955), 0.073 + fx * 0.2, sx / g * 0.95 + fx * 0.15, top + 0.019 * k + fx * 0.1, -0.015, top + 0.008 * k, -0.103 - fx * 0.3, 2.4, 2.6],
    [1.06, y(0.98), 0.058 + fx * 0.2 - (1 - nk) * 0.02, 0.088 - (1 - nk) * 0.05 + shP * 0.006 + fx * 0.2, top + (0.032 + Math.max(0, mus) * 0.012) * k, -0.020, top + 0.035 * k, -0.091 - fx * 0.2, 2.2, 2.3],
    [1.12, y(1.0), -0.017 + (0.061 + fx * 0.15) * nk, (0.055 + mus * 0.004 + m.pec * 0.006 + fx * 0.15) * nk, top + 0.058 * k, -0.022, top + 0.062 * k, -0.017 - (0.061 + fx * 0.15) * nk, 2, 2],
  ];
  const f = curve(rows);
  return (q) => { const r = f(q); return { f: [r[0], r[1] * g], s: [r[2] * g, r[3], r[4] * g], b: [r[5], r[6] * g], nf: r[7], nb: r[8] }; };
}

/** Bones for a point on the trunk. */
function trunkW(m: Measures, p: V3): W {
  const y = (q: number) => num(m.crotch, m.pit, q), a = step(y(0.2), y(0.42), p[1]), b = step(y(0.46), y(0.68), p[1]);
  let w: W = tidy([[B.hips, 1 - a], [B.spine, a * (1 - b)], [B.chest, a * b]]);
  const n = step(m.pit + 0.012 * m.k, m.pit + 0.062 * m.k, p[1] + p[2] * 0.25) * step(0.12, 0.075, Math.abs(p[0]) / m.g);
  w = blendW(w, [[B.neck, 1]], n);
  const s = p[0] >= 0 ? 'L' : 'R', c = step(0.05, 0.15, Math.abs(p[0]) / m.g) * step(y(0.78), y(1), p[1]) * 0.75;
  return blendW(w, [[B[`clav${s}`], 1]], c);
}
function armW(m: Measures, side: string, t: number, base: W): W {
  // t is metres down the arm from the shoulder joint.
  const e = m.upper, r = 0.045 * m.g;
  let w = blendW(base, [[B[`swing${side}`], 1]], step(-0.075 * m.g, 0.085 * m.g, t));
  w = blendW(w, [[B[`upper${side}`], 1]], step(e * 0.25, e * 0.6, t));
  w = blendW(w, [[B[`fore${side}`], 1]], step(e - r, e + r, t));
  w = blendW(w, [[B[`twist${side}`], 1]], step(e + m.fore * 0.3, e + m.fore * 0.8, t));
  return blendW(w, [[B[`hand${side}`], 1]], step(e + m.fore - 0.02 * m.k, e + m.fore + 0.014 * m.k, t));
}
function legW(m: Measures, side: string, p: V3, base: W): W {
  const s = side === 'L' ? 1 : -1, across = step(-0.028, 0.028, p[0] * s);
  // The fold runs from the hip bone down to the crotch, so sitting creases where people do.
  const d = m.hip[1] - p[1] + (Math.abs(p[0]) - m.hip[0]) * 0.55 + (p[2] > 0 ? 0.012 : 0.0);
  const t = step(-0.055 * m.k, 0.075 * m.k, d), other = side === 'L' ? 'R' : 'L';
  let w = blendW(base, [[B[`thigh${side}`], across], [B[`thigh${other}`], 1 - across]], t);
  w = blendW(w, [[B[`shin${side}`], 1]], step(m.knee + 0.05 * m.k, m.knee - 0.05 * m.k, p[1]));
  return blendW(w, [[B[`foot${side}`], 1]], step(m.ankle + 0.045 * m.k, m.ankle - 0.004 * m.k, p[1]));
}

const armShape = (m: Measures) => {
  const f = Math.max(0, m.fat) * 0.014 + Math.min(0, m.fat) * 0.005, u = m.mus * 0.006, c = m.child ? -0.004 : 0;
  // Share of upper arm (0..1) then forearm (1..2): out-to-in radius, front-to-back radius, outward shift.
  return curve([
    [-0.2, 0.042, 0.047, 0], [0.05, 0.045 + f + u, 0.050 + f + u, 0.005], [0.25, 0.041 + f + u * 1.4, 0.046 + f + u * 1.3, 0.004], [0.5, 0.0365 + f + u * 1.2, 0.042 + f + u * 1.4, 0],
    [0.8, 0.0345 + f * 0.9 + u * 0.5, 0.037 + f * 0.9 + u * 0.5, 0], [1, 0.0325 + f * 0.7, 0.034 + f * 0.7, 0], [1.22, 0.0345 + f * 0.7 + u * 0.7, 0.037 + f * 0.7 + u, 0.001],
    [1.5, 0.030 + f * 0.6 + u * 0.4, 0.033 + f * 0.6 + u * 0.4, 0], [1.8, 0.0215 + f * 0.35, 0.0265 + f * 0.35, 0], [2, 0.0185 + f * 0.25, 0.0255 + f * 0.25, 0],
  ].map((r) => [r[0], r[1] + c, r[2] + c, r[3]] as [number, ...number[]]));
};
const legShape = (m: Measures) => {
  const f = Math.max(0, m.fat) * 0.03 + Math.min(0, m.fat) * 0.008 + m.hipP * 0.005, u = m.mus * 0.006, c = m.child ? -0.006 : 0;
  // 0 hip, 1 knee, 2 ankle: side, front and back radius.
  return curve([
    [0, 0.079 + f, 0.082 + f, 0.090 + f, 0], [0.18, 0.076 + f, 0.080 + f + u, 0.085 + f, 0], [0.45, 0.065 + f * 0.8 + u, 0.075 + f * 0.8 + u, 0.072 + f * 0.8 + u, 0], [0.75, 0.053 + f * 0.6 + u * 0.6, 0.060 + f * 0.6 + u * 0.5, 0.058 + f * 0.6, 0],
    [0.93, 0.048 + f * 0.45, 0.056 + f * 0.4, 0.050 + f * 0.4, 0], [1.06, 0.049 + f * 0.4, 0.052 + f * 0.35, 0.051 + f * 0.4, 0], [1.3, 0.0495 + f * 0.4 + u, 0.045 + f * 0.3, 0.063 + f * 0.45 + u, 0],
    [1.65, 0.038 + f * 0.25, 0.037 + f * 0.2, 0.046 + f * 0.3, 0], [1.9, 0.031 + f * 0.15, 0.034 + f * 0.1, 0.036 + f * 0.15, 0], [2, 0.032 + f * 0.1, 0.037 + f * 0.1, 0.037 + f * 0.1, 0],
  ].map((r) => [r[0], r[1] + c, r[2] + c, r[3] + c, r[4]] as [number, ...number[]]));
};

export function buildBody(m: Measures, rig: Rig): BodySurf {
  const p: V3[] = [], w: W[] = [], quads: [number, number, number, number][] = [], nails = new Set<number>(), knuckles = new Set<number>();
  const v = (at: V3, bones: W) => { w.push(tidy(bones)); return p.push(at) - 1; };
  const q4 = (a: number, b: number, c: number, d: number, flip: boolean) => void quads.push(flip ? [a, d, c, b] : [a, b, c, d]);
  const { g, k } = m;

  /* ----- Torso ----- */
  const ring = torsoRings(m), low = [0, 0.05, 0.1, 0.16, 0.22, 0.28, 0.34, 0.4, 0.46, 0.52, 0.58, 0.63, 0.675, 0.72, 0.765, 0.8], hole0 = low.length - 1;
  const at = [...low, ...Array.from({ length: HOLE.rows }, (_, i) => num(0.8, 1, (i + 1) / HOLE.rows)), 1.035, 1.07, 1.12], hole1 = hole0 + HOLE.rows;
  const bustY = m.chestY - 0.008 * k, bustX = (0.074 + m.bust * 0.006) * g;
  const mould = (a: V3): V3 => {
    const x = Math.abs(a[0]), s = Math.sign(a[0]) || 1, out: V3 = [...a];
    if (a[2] > 0) {
      const dy = a[1] - bustY, b = bell(x - bustX, 0.078 * g) * bell(dy, (dy > 0 ? 0.105 : 0.072) * k) * m.bust;
      out[2] += b * 0.062 * g; out[0] += s * b * 0.008; out[1] -= b * 0.008;
      out[2] += bell(x - 0.07 * g, 0.085 * g) * bell(a[1] - (m.chestY + 0.025 * k), 0.09 * k) * (0.006 + Math.max(0, m.mus) * 0.012) * (1 - m.bust * 0.8);
      out[2] -= bell(x, 0.02 * g) * bell(a[1] - m.chestY, 0.12 * k) * 0.004;
    } else {
      const gy = m.crotch + 0.055 * k;
      out[2] -= bell(x - 0.078 * g, 0.09 * g) * bell(a[1] - gy, 0.115 * k) * (0.016 + 0.01 * m.hipP + Math.max(0, m.fat) * 0.012) * g;
      out[2] += bell(x, 0.03 * g) * step(m.crotch + 0.1 * k, m.waist, a[1]) * step(m.pit, m.chestY, a[1]) * 0.006;
    }
    return out;
  };
  const isHole = (r: number, c: number) => { const e = c > TC / 2 ? TC - c : c; return r > hole0 && r < hole1 && e > HOLE.c0 && e < HOLE.c1; };
  const torso: number[][] = at.map((q, r) => Array.from({ length: TC + 1 }, (_, c) => {
    if (c === TC || isHole(r, c)) return -1;
    const a = mould(onRing(ring(q), (c / TC) * Math.PI * 2)); return v(a, trunkW(m, a));
  }));
  torso.forEach((row) => { row[TC] = row[0]; });
  for (let r = 0; r + 1 < at.length; r++) for (let c = 0; c < TC; c++) {
    const e = c >= TC / 2 ? TC - 1 - c : c; if (r >= hole0 && r < hole1 && e >= HOLE.c0 && e < HOLE.c1) continue;
    q4(torso[r][c], torso[r][c + 1], torso[r + 1][c + 1], torso[r + 1][c], false);
  }

  /* ----- Arms ----- */
  const arm = armShape(m), arms: Sheet[] = [], hands: number[][][] = [], soft: number[] = [];
  for (const [side, s] of [['L', 1], ['R', -1]] as const) {
    const col = (c: number) => (s > 0 ? c : TC - c), loop: number[] = [], mid = (HOLE.c0 + HOLE.c1) / 2;
    // From the shoulder top forwards, down the front, under the arm and up the back.
    for (let c = mid; c > HOLE.c0; c--) loop.push(torso[hole1][col(c)]);
    for (let r = hole1; r > hole0; r--) loop.push(torso[r][col(HOLE.c0)]);
    for (let c = HOLE.c0; c < HOLE.c1; c++) loop.push(torso[hole0][col(c)]);
    for (let r = hole0; r < hole1; r++) loop.push(torso[r][col(HOLE.c1)]);
    for (let c = HOLE.c1; c > mid; c--) loop.push(torso[hole1][col(c)]);
    const bone = fromBone(rig, `swing${side}`), L = m.upper, F = m.fore;
    const ts = [0.012, 0.03, 0.05, 0.075, 0.105].map((x) => x * g).concat([0.5, 0.7, 0.86, 0.94, 1, 1.06, 1.15, 1.32, 1.55, 1.8, 2].map((x) => (x <= 1 ? x * L : L + (x - 1) * F)));
    const rows = [[...loop, loop[0]]], dist = [0];
    ts.forEach((t, j) => {
      const [rl, rf, sh] = arm(t <= L ? t / L : 1 + (t - L) / F), join = step(-1.2, 4, j), row: number[] = [];
      for (let i = 0; i < AC; i++) {
        const a = (i / AC) * Math.PI * 2, c = Math.cos(a), f = Math.sin(a), back = t > L * 0.9 && t < L * 1.1 && c < 0.3 && f < 0 ? 0.003 : 0;
        const q = bone([s * (rl * c + sh) * g, -t, (rf * f - back) * g]), from = p[loop[i]];
        const flow = add(from, mul(sub(bone([0, -t, 0]), bone([0, 0, 0])), 1)), pos = mix(flow, q, join);
        row.push(v(pos, armW(m, side, t, w[loop[i]])));
        if (j < 5) soft.push(row[i]);
      }
      row.push(row[0]); rows.push(row); dist.push(t);
    });
    for (let r = 0; r + 1 < rows.length; r++) for (let c = 0; c < AC; c++) q4(rows[r][c], rows[r][c + 1], rows[r + 1][c + 1], rows[r + 1][c], s < 0);
    loop.forEach((i) => soft.push(i));
    arms.push({ rows, at: dist }); hands.push(hand(m, rig, side, s, rows.at(-1)!, v, q4, nails, knuckles));
  }

  /* ----- Legs ----- */
  const leg = legShape(m), legs: Sheet[] = [], feet: number[][][] = [], front = torso[0][0], back = torso[0][TC / 2];
  const bridge = [1, 2, 3].map((i) => { const t = i / 4, a = mix(p[front], p[back], t); a[1] = m.crotch - Math.sin(t * Math.PI) * 0.004 + 0.012 * k; return v(a, [[B.hips, 0.6], [B.thighL, 0.2], [B.thighR, 0.2]]); });
  for (const [side, s] of [['L', 1], ['R', -1]] as const) {
    const loop: number[] = []; for (let c = 0; c <= TC / 2; c++) loop.push(torso[0][s > 0 ? c : (TC - c) % TC]);
    loop.push(...[...bridge].reverse());
    const rows = [[...loop, loop[0]]], hs = [0, 0.05, 0.1, 0.17, 0.28, 0.44, 0.62, 0.8, 0.9, 0.95, 1, 1.05, 1.12, 1.26, 1.45, 1.7, 1.9, 2], dist = [p[loop[4]][1]];
    const y0 = m.crotch + 0.02 * k;
    hs.forEach((h, j) => {
      const y = h <= 1 ? num(y0, m.knee, h) : num(m.knee, m.ankle, h - 1), [rx, rf, rb] = leg(h), join = step(-1.5, 3.2, j), row: number[] = [];
      const cx = m.hip[0] * num(1, 0.96, h / 2), cz = num(-0.012, -0.012, h / 2) + bell(h - 1, 0.6) * 0.012;
      for (let i = 0; i < LC; i++) {
        const a = ((i + 2) / LC) * Math.PI * 2, c = -Math.cos(a), f = Math.sin(a), n = 2.15;
        let x = Math.sign(c) * Math.abs(c) ** (2 / n) * rx * g; const z = Math.sign(f) * Math.abs(f) ** (2 / n) * (f > 0 ? rf : rb) * g;
        if (h > 1.8) x += c < -0.7 ? -0.003 : c > 0.7 ? 0.003 : 0; // ankle bones
        const q: V3 = [s * Math.max(cx + x, 0.0015), y, cz + z], from = p[loop[i]];
        const pos = mix([from[0] || q[0], from[1] - (y0 - y) - 0.012 * (j + 1) * (i <= TC / 2 ? 1 : 0.4), from[2]], q, join);
        if (j < 3 && pos[0] * s < 0.0015) pos[0] = s * 0.0015;
        row.push(v(pos, legW(m, side, pos, [[B.hips, 1]])));
        if (j < 4) soft.push(row[i]);
      }
      row.push(row[0]); rows.push(row); dist.push(y);
    });
    loop.forEach((i) => { w[i] = legW(m, side, p[i], w[i]); soft.push(i); });
    for (let r = 0; r + 1 < rows.length; r++) for (let c = 0; c < LC; c++) q4(rows[r][c], rows[r][c + 1], rows[r + 1][c + 1], rows[r + 1][c], s > 0);
    legs.push({ rows, at: dist }); feet.push(foot(m, side, s, rows.at(-1)!, v, q4, nails));
  }
  for (let r = 1; r < 5; r++) for (let c = 0; c < TC; c++) soft.push(torso[r][c]);

  smooth(p, w, quads, new Set(soft), 4, 0.5);
  smooth(p, w, quads, knuckles, 3, 0.45);
  smooth(p, w, quads, new Set(p.keys()), 2, 0.5, true);
  return { p, w, quads, n: normalsOf(p, quads), m, rig, torso: { rows: torso, at }, hole: [hole0, hole1], arms: arms as [Sheet, Sheet], legs: legs as [Sheet, Sheet], hands: hands as [number[][], number[][]], feet: feet as [number[][], number[][]], crotch: [bridge], nails };
}

type Vertex = (at: V3, w: W) => number; type Quad = (a: number, b: number, c: number, d: number, flip: boolean) => void;

/** Palm, four fingers and a thumb. Returns rows for reference; faces go straight to the skin. */
function hand(m: Measures, rig: Rig, side: string, s: number, wrist: number[], v: Vertex, q4: Quad, nails: Set<number>, knuckles: Set<number>): number[][] {
  const h = m.hand, put = fromBone(rig, `hand${side}`), hb = B[`hand${side}`], F = FINGERS, plump = 1 + Math.max(0, m.fat) * 0.12 + (m.child ? 0.08 : 0);
  // Around the palm: 9 points over the back of the hand, one on the little-finger edge, 9 across the palm, one at the thumb edge.
  const edgeZ = [0.24, 0.17, 0.113, 0.055, -0.003, -0.06, -0.113, -0.165, -0.215].map((z) => z * h * plump);
  const palmRow = (t: number): V3[] => {
    const y = -t * h * 0.5, wide = num(0.62, 1, step(0, 0.55, t)), th = num(0.12, 0.064, t) * h, heel = bell(t - 0.3, 0.6), out: V3[] = [];
    const dome = (i: number) => 1 - ((i - 4) / 5.2) ** 2, arc = (i: number) => -Math.abs(i - 3) * 0.004 * h * t;
    const knuckle = (i: number) => (t > 0.85 && i % 2 === 1 ? 0.012 * h : 0);
    for (let i = 0; i < 9; i++) out.push([s * (th * (0.45 + 0.55 * dome(i)) + knuckle(i)), y + arc(i) * 3, edgeZ[i] * wide]);
    out.push([0, y + arc(9) * 3, edgeZ[8] * wide * 1.09]);
    for (let i = 8; i >= 0; i--) {
      const pad = heel * ((i < 3 ? 0.06 : 0) + (i > 6 ? 0.03 : 0)) * h - bell(i - 4, 3) * 0.028 * h;
      out.push([-s * (th * (0.45 + 0.5 * dome(i)) + pad), y + arc(i) * 3, edgeZ[i] * wide]);
    }
    out.push([0, y + arc(0) * 3, edgeZ[0] * wide * 1.07]);
    return out;
  };
  // The arm's first point is the outside; the palm's fifth is, so turn the wrist ring to match.
  const start = 4, turned = Array.from({ length: AC }, (_, i) => wrist[(((start - i) % AC) + AC) % AC]), rows: number[][] = [turned];
  const ts = [0.14, 0.3, 0.46, 0.62, 0.8, 1];
  ts.forEach((t) => rows.push(palmRow(t).map((x) => v(put(x), [[hb, 1]]))));
  const isThumb = (r: number, c: number) => r >= 2 && r < 4 && (c === AC - 1 || c === AC - 2);
  for (let r = 0; r + 1 < rows.length; r++) for (let c = 0; c < AC; c++) { if (!isThumb(r, c)) { const d = (c + 1) % AC; q4(rows[r][c], rows[r][d], rows[r + 1][d], rows[r + 1][c], s > 0); } }
  rows.slice(1).flat().forEach((i) => knuckles.add(i));
  const end = rows.at(-1)!, webs = [end[19], ...[2, 4, 6].map((i) => { const a = palmRow(1)[i]; return v(put([0, a[1] + 0.012 * h, a[2]]), [[hb, 0.7], [B[`grip1${side}`], 0.3]]); }), end[9]];
  for (let f = 0; f < 4; f++) {
    const [b1, b2] = f === 0 ? [B[`index1${side}`], B[`index2${side}`]] : [B[`grip1${side}`], B[`grip2${side}`]];
    const t0 = f * 2, base = [end[t0], end[t0 + 1], end[t0 + 2], webs[f + 1], end[18 - t0 - 2], end[18 - t0 - 1], end[18 - t0], webs[f]];
    tube(base, [0, F.y[f] * h, F.z[f] * h * plump], [0, -1, (F.z[f] - 0.02) * 0.22], F.len[f] * h, F.r[f] * h * plump, false, s, [b1, b2], hb);
  }
  // Thumb, from the two by two gap at the front edge of the palm.
  const tb = [rows[2][0], rows[3][0], rows[4][0], rows[4][19], rows[4][18], rows[3][18], rows[2][18], rows[2][19]];
  tube(tb, [s * THUMB.at[0] * h, THUMB.at[1] * h, THUMB.at[2] * h], [s * THUMB.dir[0], THUMB.dir[1], THUMB.dir[2]], THUMB.len * h, 0.062 * h * plump, true, s, [B[`thumb1${side}`], B[`thumb2${side}`]], hb);
  return rows;

  function tube(base: number[], o: V3, dir: V3, length: number, r: number, thumb: boolean, sgn: number, bones: [number, number], from: number): void {
    const d = norm(dir), across: V3 = norm([0, d[2], -d[1]]), side: V3 = [sgn, 0, 0];
    const back = norm(sub(side, mul(d, dot(side, d)))), joints = thumb ? [0.2, 0.42, 0.58, 0.8, 0.93, 1] : [0.12, 0.38, 0.52, 0.74, 0.93, 1];
    let prev = base;
    joints.forEach((t, j) => {
      const tip = t >= 0.92, knuck = Math.abs(t - 0.46) < 0.02 ? 1.06 : 1, R = r * num(1.02, 0.84, t) * knuck * (t === 1 ? 0.5 : t > 0.9 ? 0.83 : 1), row: number[] = [];
      for (let i = 0; i < 8; i++) {
        // Points 0..2 lie over the back of the finger, 4..6 along the pad.
        const a = ((i - 1) / 8) * Math.PI * 2, c = Math.cos(a) * (tip && Math.cos(a) > 0 ? 0.75 : 1), z = Math.sin(a);
        const c0 = mad(o, d, t * length);
        const w1 = step(-0.05, 0.12, t), w2 = step(0.36, 0.56, t);
        row.push(v(put(add(add(c0, mul(back, c * R)), mul(across, -z * R))), blendW([[from, 1 - w1], [bones[0], w1]], [[bones[1], 1]], w2)));
      }
      for (let i = 0; i < 8; i++) { const n = (i + 1) % 8; q4(prev[i], prev[n], row[n], row[i], s > 0); }
      if (tip || j === joints.length - 2) [0, 1, 2].forEach((i) => nails.add(row[i]));
      if (j < 3) row.forEach((i) => knuckles.add(i));
      prev = row;
    });
    const cap = v(put(add(o, mul(d, length * 1.025))), [[bones[1], 1]]);
    for (let i = 0; i < 8; i += 2) q4(prev[i], prev[i + 1], prev[(i + 2) % 8], cap, s > 0);
  }
}

/** Heel, arch and five toes (the last row lists the toes), sweeping round from the ankle ring. */
function foot(m: Measures, side: string, s: number, ankle: number[], v: Vertex, q4: Quad, nails: Set<number>): number[][] {
  const { k, g } = m, cx = s * m.hip[0] * 0.96, fb = B[`foot${side}`], tb = B[`toe${side}`], rows = [ankle];
  // Each row is an oval that starts level at the ankle and swings upright towards the toes. Ground is y = 0.
  const keys: [number, number, number, number, number][] = [
    // front y, front z, back y, back z, half width
    [0.066, 0.036, 0.055, -0.050, 0.033], [0.060, 0.050, 0.030, -0.060, 0.034], [0.054, 0.066, 0.006, -0.054, 0.036], [0.048, 0.085, 0.001, -0.022, 0.037], [0.041, 0.108, 0.002, 0.03, 0.041], [0.033, 0.134, 0.001, 0.085, 0.047], [0.026, 0.160, 0.001, 0.13, 0.047], [0.021, 0.173, 0.003, 0.162, 0.044],
  ];
  keys.forEach(([fy, fz, by, bz, hw], j) => {
    const row: number[] = [];
    for (let i = 0; i < LC; i++) {
      const a = ((i + 2) / LC) * Math.PI * 2, c = -Math.cos(a), f = Math.sin(a), t = (f + 1) / 2, y = num(by, fy, t) * k, z = num(bz, fz, t) * k;
      // The big toe side reaches further forward.
      const lead = j > 5 ? (c < 0 ? 0.006 : -0.016 * c) * k * (j - 5) : 0, flat = f < -0.2 && j > 2 ? 1.1 : 1;
      row.push(v([cx + s * (c * hw * flat * g + (j > 3 ? 0.003 : 0)), Math.max(0.001, y), z + lead], blendW([[fb, 1]], [[tb, 1]], step(0.085 * k, 0.125 * k, z))));
    }
    row.push(row[0]);
    const prev = rows.at(-1)!; for (let c = 0; c < LC; c++) q4(prev[c], prev[c + 1], row[c + 1], row[c], s > 0);
    rows.push(row);
  });
  const last = rows.at(-1)!, tip = v([cx, 0.011 * k, 0.17 * k], [[tb, 1]]), more: number[] = [tip];
  for (let c = 0; c < LC; c += 2) q4(last[c], last[c + 1], last[c + 2], tip, s > 0);
  // Toes: big one on the inside, each a little shorter than the last.
  for (const [x, end, r] of [[-0.027, 0.206, 0.0135], [-0.0055, 0.204, 0.0094], [0.0105, 0.197, 0.0088], [0.0255, 0.188, 0.0084], [0.039, 0.176, 0.008]]) {
    let prev: number[] = []; const z0 = end - 0.045;
    for (const [q, w, up] of [[0, 0.95, 0.006], [0.6, 1, 0.002], [0.88, 0.86, 0], [1, 0.42, 0]]) {
      const row = Array.from({ length: 6 }, (_, i) => { const a = ((i + 0.5) / 6) * Math.PI * 2, y = r * (1 + Math.sin(a) * w) + up; return v([cx + s * (x + Math.cos(a) * r * w) * g, Math.max(0.0012, y) * k, num(z0, end, q) * k], [[tb, 1]]); });
      if (prev.length) for (let i = 0; i < 6; i++) q4(prev[i], prev[(i + 1) % 6], row[(i + 1) % 6], row[i], s < 0);
      if (q >= 0.88) row.slice(0, 3).forEach((i) => nails.add(i)); more.push(...row); prev = row;
    }
    q4(prev[0], prev[1], prev[2], prev[3], s < 0); q4(prev[0], prev[3], prev[4], prev[5], s < 0);
  }
  rows.push(more);
  return rows;
}

function smooth(p: V3[], w: W[], quads: [number, number, number, number][], which: Set<number>, rounds: number, amount: number, weightsOnly = false): void {
  const near = new Map<number, Set<number>>();
  for (const q of quads) for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4]; for (const [x, y] of [[a, b], [b, a]]) if (which.has(x) && x !== y) { let n = near.get(x); if (!n) near.set(x, (n = new Set())); n.add(y); } }
  for (let r = 0; r < rounds; r++) {
    const np = new Map<number, V3>(), nw = new Map<number, W>();
    for (const [i, ns] of near) {
      const c: V3 = [0, 0, 0], bones: W = []; for (const j of ns) { for (let q = 0; q < 3; q++) c[q] += p[j][q] / ns.size; for (const [b, s] of w[j]) bones.push([b, s / ns.size]); }
      if (!weightsOnly) np.set(i, mix(p[i], c, amount)); nw.set(i, blendW(w[i], tidy(bones), amount));
    }
    for (const [i, x] of np) p[i] = x; for (const [i, x] of nw) w[i] = x;
  }
}
export function normalsOf(p: V3[], quads: [number, number, number, number][]): V3[] {
  const n: V3[] = p.map(() => [0, 0, 0]);
  for (const [a, b, c, d] of quads) { const x = cross(sub(p[c], p[a]), sub(p[d], p[b])); for (const i of [a, b, c, d]) n[i] = add(n[i], x); }
  return n.map(norm);
}
