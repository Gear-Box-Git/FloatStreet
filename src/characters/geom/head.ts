import { HEAD } from './style';
import type { Body } from '@/core/types';
import { B, EYE, type Measures } from './rig';
import { blendW, Buf, rgb, tint, type RGB, type W } from './buf';
import { TC, type BodySurf } from './body';
import { hairline } from './hairline';
import { bell, curve, mix, num, pm, sat, step, type V3 } from './vec';

/**
 * The head is modelled in centimetres on a head 24 cm tall: chin at 0, crown at 24, ears on z = 0,
 * then scaled. Loops of edges run round the eyes and mouth so lids close and lips move cleanly.
 * Every expression is the same head built again with different muscle settings, so nothing can drift apart.
 */
export interface FaceHandle { id: string; name: string; /** Where to pull, in shares of head height from the chin. x is mirrored. */ at: V3; /** Which way to pull to raise the value, on the head: x out to the side, y up, z forward. */ pull: V3 }
const at = (x: number, y: number, z: number): V3 => [x / 24, y / 24, z / 24];
export const FACE_HANDLES: FaceHandle[] = [
  { id: 'jaw', name: 'Jaw width', at: at(5.8, 3.6, 4), pull: [1, 0, 0] },
  { id: 'chin', name: 'Chin length', at: at(0, 1.1, 8.8), pull: [0, -1, 0] },
  { id: 'chinDepth', name: 'Chin forward', at: at(0, 1.8, 9.4), pull: [0, 0, 1] },
  { id: 'cheeks', name: 'Cheeks', at: at(4.6, 8.4, 7.4), pull: [1, 0, 0] },
  { id: 'noseLength', name: 'Nose length', at: at(0, 7.6, 11), pull: [0, -1, 0] },
  { id: 'noseWidth', name: 'Nose width', at: at(1.4, 7.8, 9.8), pull: [1, 0, 0] },
  { id: 'noseBridge', name: 'Nose bridge', at: at(0, 10.6, 10), pull: [0, 0, 1] },
  { id: 'brow', name: 'Brow height', at: at(3.2, 13.7, 8.6), pull: [0, 1, 0] },
  { id: 'browWeight', name: 'Brow thickness', at: at(1.6, 13.4, 9), pull: [0, 1, 0] },
  { id: 'eyeSize', name: 'Eye size', at: at(3.36, 12.3, 8.5), pull: [0, 1, 0] },
  { id: 'eyeGap', name: 'Eye spacing', at: at(1.35, 10.5, 8.5), pull: [1, 0, 0] },
  { id: 'eyeTilt', name: 'Eye slant', at: at(5.6, 10.8, 6.8), pull: [0, 1, 0] },
  { id: 'lips', name: 'Lip fullness', at: at(0, 3.9, 9.8), pull: [0, -1, 0] },
  { id: 'mouth', name: 'Mouth width', at: at(2.5, 5.1, 8.9), pull: [1, 0, 0] },
  { id: 'ears', name: 'Ears', at: at(8, 11.4, 0), pull: [1, 0, 0] },
];

export const EXPRESSIONS = ['blinkL', 'blinkR', 'squint', 'smile', 'frown', 'oo', 'grin', 'browUp', 'browSad', 'browCross', 'wide'] as const;
export type Expression = (typeof EXPRESSIONS)[number];
type Muscles = Partial<Record<Expression, number>>;

export const HC = 56;
/** Column to angle: close together over the face, wider round the back. */
export const headAngle = (c: number): number => { const s = Math.min(c, HC - c) / (HC / 2), a = Math.PI * (0.4 * s + 0.6 * s ** 2.2); return c <= HC / 2 ? a : Math.PI * 2 - a; };

export interface HeadSurf {
  /** Smooth skull without features, in metres in body space. a = angle from the front, y = height in head units (0..24). */
  skull(a: number, y: number, out?: number): V3;
  /** Body space from head centimetres. */
  place(p: V3): V3;
  scale: number;
  /** Face surface at a spot, in head centimetres, with the expression applied. */
  face(x: number, y: number): V3;
  lookOf: (id: string) => number;
}

/** Half widths of a head nobody has changed. */
const PLAIN = [4.5, 5, 5.5, 5.95, 6.35, 6.75, 6.85, 7.05, 7.22, 7.3, 7.35, 7.45, 7.5];
interface Shape { f: (u: number) => number[]; F: (id: string) => number; body: Body; /** Found skull points by (x, y). */ near: Map<number, V3> }
const shapes = new WeakMap<Body, Shape>();
/** The skull is the same for every expression, so what has been worked out once is kept. */
function skullRows(body: Body): Shape {
  const hit = shapes.get(body); if (hit) return hit; const s = shapeOf(body); shapes.set(body, s); return s;
}
const memo = <T>(f: (k: number) => T): ((k: number) => T) => { const m = new Map<number, T>(); return (k) => { let v = m.get(k); if (v === undefined) { v = f(k); if (m.size < 30000) m.set(k, v); } return v; }; };
function shapeOf(body: Body): Shape {
  const F = (id: string) => pm(body.face[id]), child = body.age === 'child', elder = body.age === 'elder', masc = sat((0.55 - body.chest) * 2) * (child ? 0 : 1), fat = Math.max(-0.5, pm(body.weight));
  const J = F('jaw') * 0.75 + masc * 0.5 + fat * 0.45 + (child ? 0.15 : 0), C = -F('chin') * 0.9 + (child ? 0.5 : 0) - masc * 0.25 + HEAD.chin, D = F('chinDepth') * 0.6, K = F('cheeks') * 0.35 + (child ? 0.35 : 0) + fat * 0.2, sag = elder ? 0.25 : 0;
  //  u   yF     zF       xS          yS    zS    yB    zB    nF   nB
  const rows: [number, ...number[]][] = [
    [0, -1.5 + C * 0.4, 3.3, 4.5 + masc * 0.75 + fat * 0.3, -0.6, -1.6, 0.2, -6.9, 2, 2],
    [1, -0.75 + C, 5.2, 5.0 + masc * 0.4 + J * 0.4, 1.4, -1.0, 2.6, -7.8, 2, 2.1],
    [2, -0.15 + C, 7.1 + D * 0.6, 5.5 + masc * 0.2 + J * 0.85, 2.9, -0.5, 4.8, -8.7, 1.85, 2.2],
    [3, 0.55 + C, 8.2 + D, 5.95 + J + sag, 4.1, -0.1, 6.6, -9.3, 1.8, 2.2],
    [4, 1.8 + C * 0.75, 8.62 + D, 6.35 + J * 0.9 + sag, 5.4, 0.2, 8, -9.7, 1.86, 2.2],
    [5, 3.2 + C * 0.4, 8.55 + D * 0.6, 6.75 + J * 0.65, 6.6, 0.4, 9.1, -10, 1.95, 2.2],
    [6, 4.6, 8.7, 6.85 + J * 0.35 + K * 0.3, 7.8, 0.5, 10.1, -10.2, 2.05, 2.2],
    [7, 6.2, 8.8, 7.05 + K * 0.7, 9, 0.5, 11, -10.4, 2.12, 2.2],
    [8, 8, 8.8, 7.22 + K, 10.2, 0.4, 12, -10.5, 2.2, 2.2],
    [9, 9.6, 8.78, 7.3 + K * 0.6, 11.3, 0.3, 12.9, -10.55, 2.25, 2.2],
    [10, 11.2, 8.8, 7.35, 12.5, 0.1, 13.9, -10.5, 2.25, 2.2],
    [11, 13, 8.98, 7.45, 14, -0.1, 15, -10.35, 2.32, 2.2],
    [12, 15.2, 9.05, 7.5, 15.8, -0.4, 16.4, -10, 2.25, 2.2],
    [13, 17.6, 8.55, 7.35, 17.8, -0.7, 18, -9.4, 2.15, 2.15],
    [14, 19.8, 7.3, 6.65, 19.8, -1, 19.8, -8.4, 2.05, 2.1],
    [15, 21.7, 5.4, 5.6, 21.6, -1.2, 21.5, -6.9, 2, 2],
    [16, 23.1, 3.0, 3.6, 23.05, -1.3, 22.95, -5, 2, 2],
    [17, 23.75, 0.6, 1.6, 23.75, -1.3, 23.7, -3, 2, 2],
  ];
  // The jaw climbs to the ear and the skull ends at the nape, so there is a jawline with a neck under it.
  const lift = [[2.6, -0.6, 3.4, 0.9, -1.2], [1.6, -0.5, 2.6, 0.6, -0.6], [1.1, -0.3, 1.8, 0.4, -0.1], [0.8, -0.15, 1.1, 0.2, 0], [0.45, -0.05, 0.6, 0, 0]], U = HEAD.under;
  rows.forEach((r, i) => {
    const l = lift[i]; if (l) { r[4] += l[0] * U; r[3] += l[1] * U; r[6] += l[2] * U; r[7] += l[3] * U; }
    // Their own jaw, cheeks and weight stay as offsets from whichever outline it is.
    const ball = 7.45 * Math.max(0, 1 - Math.abs((r[4] - 11) / 13) ** 2.6) ** 0.5; if (i > 1 && i < 12) r[3] += (ball - PLAIN[i]) * HEAD.round;
    r[3] *= HEAD.wide;
  });
  return { f: memo(curve(rows)), F, body, near: new Map() };
}
function onSkull(s: Shape, u: number, a: number): V3 {
  const [yF, zF, xS, yS, zS, yB, zB, nF, nB] = s.f(u), sn = Math.sin(a), c = Math.cos(a), n = c >= 0 ? nF : nB, z = Math.abs(c) ** (2 / n);
  return [xS * Math.sign(sn) * Math.abs(sn) ** (2 / n), num(yS, c >= 0 ? yF : yB, Math.abs(c) ** 1.5), num(zS, c >= 0 ? zF : zB, z)];
}
/** Find the skull point in front of (x, y). */
function skullAt(s: Shape, x: number, y: number): V3 {
  const key = Math.round((x + 20) * 1e4) * 1e7 + Math.round((y + 20) * 1e4), hit = s.near.get(key); if (hit) return hit;
  let u = 6, a = 0.3 * Math.sign(x || 1), p: V3 = [0, 0, 0];
  for (let i = 0; i < 9; i++) {
    const u0 = u, a0 = a;
    p = onSkull(s, u, a);
    const du = onSkull(s, u + 0.05, a), slope = (du[1] - p[1]) / 0.05 || 1; u = Math.max(0, Math.min(16, u + (y - p[1]) / slope));
    const q = onSkull(s, u, a), da = onSkull(s, u, a + 0.01), k = (da[0] - q[0]) / 0.01 || 8; a = Math.max(-1.45, Math.min(1.45, a + (x - q[0]) / k)); if (Math.abs(u - u0) + Math.abs(a - a0) < 1e-5) break;
  }
  p = onSkull(s, u, a); s.near.set(key, p); return p;
}

/** Soft pushes on the clay: centre, reach and direction. Everything on the face comes from this list. */
type Push = [number, number, number, number, V3];
function pushes(s: Shape, m: Muscles): Push[] {
  const { F, body } = s, child = body.age === 'child', elder = body.age === 'elder', masc = sat((0.55 - body.chest) * 2) * (child ? 0 : 1);
  const nl = -F('noseLength') * 0.7 + (child ? 0.6 : 0.22), nw = 1 + F('noseWidth') * 0.28 + (child ? -0.05 : 0) + masc * 0.08, nb = F('noseBridge') * 0.5 - (child ? 0.45 : 0) + masc * 0.15, small = (child ? 0.8 : 1) * HEAD.nose;
  const smile = (m.smile ?? 0) + (m.grin ?? 0) * 0.9, up = m.browUp ?? 0, sad = m.browSad ?? 0, cross = m.browCross ?? 0, frown = m.frown ?? 0;
  const easy = HEAD.soft, wide = 1 + easy * 0.4;
  const both = (x: number, y: number, rx: number, ry: number, d: V3): Push[] => [[x, y, rx, ry, d], [-x, y, rx, ry, [-d[0], d[1], d[2]]]];
  return [
    ...both(2.7, 13.3, 3.2, 1.7, [0, 0, 0.3 + masc * 0.28]), ...both(EYE.x * 24, EYE.y * 24 - 0.1, 2.9, 2.5, [0, 0, -0.68 * HEAD.eye.socket]), ...both(EYE.x * 12, EYE.y * 24 + 0.3, 1.0, 1.5, [0, 0, -0.15]),
    [0, 11.6 + nl * 0.4, 1.7, 3.2, [0, 0, (0.85 + nb) * HEAD.nose]], [0, 9.2 + nl * 0.7, 1.75 * nw, 2.7, [0, 0, 1.0 * small + nb * 0.4]], [0, 8.0 + nl, 1.5 * nw, 1.5, [0, 0.2, 1.3 * small]],
    ...both(1.25 * nw, 7.65 + nl, 1.0 * nw, 1.0, [0.12, 0, 0.8 * small]), ...both(0.55 * nw, 7.0 + nl, 0.42, 0.34, [0, 0.1, -0.5]),
    ...both(4.3, (easy ? 8.0 : 8.3) - (elder ? 0.6 : 0) - easy * 0.5, 2.8 * wide, 2.6 * wide, [0.12, 0, (0.5 + (child ? 0.25 : 0)) / wide]), ...both(5.6, 5.3, 2.2, 2.4, [-0.12, 0, -0.18 * (1 - sat(easy)) - (elder ? 0.25 : 0)]),
    [0, 1.7, 2.3, 1.8, [0, 0, 0.42 + masc * 0.2]], [0, 3.05, 2.4, 0.8, [0, 0, -0.3]], [0, 5.0, 3.4, 2.6, [0, 0, 0.5]], [0, 6.35, 0.42, 0.8, [0, 0, -0.14]],
    ...(elder ? both(3.0, 6.7, 0.65, 1.7, [0, 0, -0.16]) : []), ...(elder ? both(3.2, 9.3, 1.6, 0.6, [0, 0, 0.14]) : []),
    // Muscles
    ...both(3.4, 7.0, 2.6 * wide, 2.2 * wide, [0.25 * smile, 0.32 * smile / wide, 0.34 * smile / wide ** 2]), ...both(3.1, 5.6, 0.55, 1.1, [0, 0, -0.18 * smile]),
    ...both(2.4, 14.4, 3.4, 2.6, [0, 0.45 * up, 0]), ...both(1.3, 14.0, 1.7, 1.9, [0, 0.55 * sad - 0.45 * cross, 0.12 * cross]), ...both(0.8, 13.5, 1.0, 1.4, [-0.12 * (cross + sad), 0, 0]),
    ...both(3.0, 2.6, 1.8, 1.6, [0, -0.15 * frown, 0]),
  ];
}
const mould = (p: V3, list: Push[]): V3 => {
  const o: V3 = [...p];
  if (p[2] < 1) return o;
  for (const [x, y, rx, ry, d] of list) { const k = 1 - ((p[0] - x) / rx) ** 2 - ((p[1] - y) / ry) ** 2; if (k > 0) { const w = k * k; o[0] += d[0] * w; o[1] += d[1] * w; o[2] += d[2] * w; } }
  return o;
};

const EB = { c0: 2, c1: 13 }, MB = { c: 6 };
/** Row heights as skull row numbers. The eye and mouth gaps sit between the marked rows. */
const EVEN = [0, 0.8, 1.6, 2.4, 3, 3.7, 4.4, 5.1, /* mouth */ 5.45, 5.8, 6.15, 6.5, 6.9, /* nose */ 7.17, 7.42, 7.65, 7.95, 8.35, 8.8, /* eye */ 9.25, 9.65, 10.05, 10.45, 10.85, 11.25, 11.8, 12.6, 13.6, 14.6, 15.5, 16.3, 17], MOVE = (EYE.y - 0.462) * 14, GROW = (EYE.r / 0.074) * Math.max(1, HEAD.eye.open) ** 0.6, LO = 10.05 + MOVE - 1.25 * GROW, HI = 10.05 + MOVE + 1.2 * GROW;
/** The gap for the eye goes where the eye is and grows with it; the rows above and below share out what is left. */
const ROWS = EVEN.map((u) => (u <= 6.9 || u >= 13.6 ? u : u < 8.8 ? num(6.9, LO, (u - 6.9) / 1.9) : u <= 11.25 ? num(LO, HI, (u - 8.8) / 2.45) : num(HI, 13.6, (u - 11.25) / 2.35)));
const MR0 = 7, MR1 = 11, ER0 = 18, ER1 = 24;

export interface HeadPart { /** Body-space points, same order for every expression. */ p: V3[]; w: W[]; c: RGB[]; faces: number[][]; /** Set for faces a full head of hair hides. */ scalp: boolean[] }
export interface Skin { base: RGB; hair: RGB; brow: RGB }

export function headSurf(body: Body, m: Measures, mus: Muscles = {}): HeadSurf {
  const s = skullRows(body), k = m.headH / 24, list = pushes(s, mus), place = (p: V3): V3 => [m.chin[0] + p[0] * k, m.chin[1] + p[1] * k, m.chin[2] + p[2] * k];
  return {
    scale: k, place, lookOf: s.F,
    face: (x, y) => mould(skullAt(s, x, y), list),
    skull(a, y, out = 0) {
      let lo = 0, hi = 17; for (let i = 0; i < 16; i++) { const u = (lo + hi) / 2; if (onSkull(s, u, a)[1] < y) lo = u; else hi = u; }
      const p = onSkull(s, (lo + hi) / 2, a), c: V3 = [0, 13, -0.8], d: V3 = [p[0] - c[0], (p[1] - c[1]) * (p[1] > 13 ? 1 : 0.15), p[2] - c[2]], l = Math.hypot(...d) || 1, o = out / k / l;
      return place([p[0] + d[0] * o, p[1] + d[1] * o, p[2] + d[2] * o]);
    },
  };
}

export function buildHead(body: Body, m: Measures, bs: BodySurf, mus: Muscles, skin: Skin): HeadPart {
  const s = skullRows(body), F = s.F, H = headSurf(body, m, mus), list = pushes(s, mus), out: HeadPart = { p: [], w: [], c: [], faces: [], scalp: [] };
  const elder = body.age === 'elder', child = body.age === 'child', masc = sat((0.55 - body.chest) * 2) * (child ? 0 : 1);
  const HB: W = [[B.head, 1]], JB: W = [[B.jaw, 1]], base = skin.base;
  const lipC: RGB = [base[0] * 0.86 + 0.05, base[1] * 0.5 + 0.008, base[2] * 0.52 + 0.012], rosy: RGB = [Math.min(1, base[0] * 1.03 + 0.015), base[1] * 0.74, base[2] * 0.72], dark: RGB = [0.045, 0.012, 0.01];
  const jawAt = (p: V3) => step(6.0, 3.0, p[1]) * step(-3, 4, p[2]) * step(-2.2, 0.2, p[1] + p[2] * 0.1);
  const colour = (p: V3): RGB => {
    if (p[2] < 0) return base;
    const x = Math.abs(p[0]);
    let c = tint(base, rosy, 0.5 * bell(x - 4.4, 2.9) * bell(p[1] - 8.0, 2.6) + 0.42 * bell(x, 1.7) * bell(p[1] - 7.9, 1.7) + 0.2 * bell(x, 2.6) * bell(p[1] - 1.6, 1.8));
    c = tint(c, [base[0] * 0.62, base[1] * 0.5, base[2] * 0.5], 0.26 * HEAD.eye.shade * bell(x - EYE.x * 24, 2.5) * bell(p[1] - EYE.y * 24 - 0.5, 1.9) + 0.5 * step(1.2, -1.5, p[1]) * step(8, 4, p[2]));
    if (elder) c = tint(c, [base[0] * 0.6, base[1] * 0.5, base[2] * 0.48], 0.4 * bell(x - 3.05 - (6.7 - p[1]) * 0.25, 0.5) * bell(p[1] - 6.4, 1.6) + 0.3 * bell(p[1] - 9.4, 0.35) * bell(x - 3.2, 1.5) + 0.22 * bell(p[1] - 15.4, 0.3) * bell(x, 4) + 0.2 * bell(p[1] - 16.6, 0.3) * bell(x, 3.6));
    return c;
  };
  const v = (p: V3, w: W, c: RGB = colour(p)) => { out.w.push(w); out.c.push(c); return out.p.push(H.place(p)) - 1; };
  const face = (f: number[], hidden = false) => { out.faces.push(f); out.scalp.push(hidden); };

  /* ----- Neck: joins the 36-point torso ring to the 56-point head ----- */
  const topRow = bs.torso.rows.at(-1)!, top = (a: number): V3 => { const f = (a / (Math.PI * 2)) * TC, i = Math.floor(f) % TC; return mix(bs.p[topRow[i]], bs.p[topRow[(i + 1) % TC]], f - Math.floor(f)); };
  const raw = (p: V3, w: W, c: RGB) => { out.w.push(w); out.c.push(c); return out.p.push(p) - 1; };
  const seam = Array.from({ length: TC }, (_, i) => raw(bs.p[topRow[i]], bs.w[topRow[i]], base));
  const grid: number[][] = [];
  // Straight up out of the collar first, then out to the jaw.
  for (const t of [0.3, 0.6, 0.85]) {
    const row: number[] = [];
    for (let c = 0; c < HC; c++) {
      const a = headAngle(c), lo = top(a), hi = H.place(onSkull(s, 0, a)), rise = t ** 1.6, q: V3 = [num(lo[0], hi[0], rise), num(lo[1], hi[1], t), num(lo[2], hi[2], rise)], pinch = Math.sin(t * Math.PI) * 0.0035 * (1 + 0.4 * Math.cos(a));
      const tendon = masc * 0.004 * bell(a, 0.45) * bell(t - 0.6, 0.5); // Adam's apple
      q[0] *= 1 - pinch / 0.055; q[2] += (Math.cos(a) > 0 ? -1 : 1) * pinch + tendon;
      row.push(raw(q, blendW([[B.chest, (1 - t) * 0.35], [B.neck, 1 - (1 - t) * 0.35]], HB, step(0.35, 1.25, t)), tint(base, [base[0] * 0.62, base[1] * 0.5, base[2] * 0.5], 0.35 * step(0.2, 1, t) * step(1.6, 0.4, Math.min(a, Math.PI * 2 - a)))));
    }
    grid.push(row);
  }
  for (let i = 0, j = 0; i < TC || j < HC;) {
    const a = ((i + 1) / TC) * Math.PI * 2, b = j + 1 >= HC ? Math.PI * 2 : headAngle(j + 1);
    if (j >= HC || (i < TC && a < b)) { face([seam[i], seam[(i + 1) % TC], grid[0][j % HC]]); i++; } else { face([seam[i % TC], grid[0][(j + 1) % HC], grid[0][j]]); j++; }
  }

  /* ----- Skull and face ----- */
  const R0 = grid.length, inEye = (r: number, c: number) => { const e = Math.min(c, HC - c); return r > ER0 && r < ER1 && e > EB.c0 && e < EB.c1; }, inMouth = (r: number, c: number) => r > MR0 && r < MR1 && Math.min(c, HC - c) < MB.c;
  ROWS.forEach((u, r) => grid.push(Array.from({ length: HC }, (_, c) => {
    if (inEye(r, c) || inMouth(r, c)) return -1;
    const p = mould(onSkull(s, u, headAngle(c)), list), n = r < 2 ? blendW(HB, [[B.neck, 1]], 0.3 - r * 0.15) : HB;
    return v(p, blendW(n, JB, jawAt(p)), nostril(p, F) ? tint(colour(p), dark, 0.75) : colour(p));
  })));
  const G = (r: number, c: number) => grid[r + R0][((c % HC) + HC) % HC];
  for (let r = -R0; r + 1 < ROWS.length; r++) for (let c = 0; c < HC; c++) {
    const e = c >= HC / 2 ? HC - 1 - c : c;
    if (r >= ER0 && r < ER1 && e >= EB.c0 && e < EB.c1) continue;
    if (r >= MR0 && r < MR1 && e < MB.c) continue;
    const y = onSkull(s, ROWS[Math.max(0, r)], headAngle(c))[1];
    face([G(r, c), G(r, c + 1), G(r + 1, c + 1), G(r + 1, c)], y > Math.max(hairline(headAngle(c)), hairline(headAngle(c + 1))) + 0.9);
  }
  const crown = v(onSkull(s, 17, 0).map((x, i) => (i === 1 ? 23.95 : i === 2 ? -1.3 : 0)) as V3, HB);
  for (let c = 0; c < HC; c += 2) face([G(ROWS.length - 1, c), G(ROWS.length - 1, c + 1), G(ROWS.length - 1, c + 2), crown], true);

  /* ----- Eyes ----- */
  const size = (1.06 + F('eyeSize') * 0.16 + (child ? 0.1 : 0)) * HEAD.eye.open * (EYE.r / 0.074), gap = F('eyeGap') * 0.28, tilt = 0.12 + F('eyeTilt') * 0.35 - (elder ? 0.1 : 0), ex = EYE.x * 24 + gap, ey = EYE.y * 24, ez = EYE.z * 24, er = EYE.r * 24;
  const wide = mus.wide ?? 0, squint = (mus.squint ?? 0) + (mus.grin ?? 0) * 0.3;
  for (const sd of [1, -1]) {
    const blink = (sd > 0 ? mus.blinkL : mus.blinkR) ?? 0, loop: number[] = [], col = (c: number) => sd * c;
    for (let c = EB.c1; c > EB.c0; c--) loop.push(G(ER1, col(c)));
    for (let r = ER1; r > ER0; r--) loop.push(G(r, col(EB.c0)));
    for (let c = EB.c0; c < EB.c1; c++) loop.push(G(ER0, col(c)));
    for (let r = ER0; r < ER1; r++) loop.push(G(r, col(EB.c1)));
    const n = loop.length, k = H.scale, ringRows: number[][] = [loop];
    const ang = loop.map((i) => { const q = out.p[i], x = ((q[0] - m.chin[0]) / k) * sd - ex, y = (q[1] - m.chin[1]) / k - ey; return Math.atan2(y / 1.9, x / 2.1); });
    const xy = loop.map((i) => [((out.p[i][0] - m.chin[0]) / k) * sd - ex, (out.p[i][1] - m.chin[1]) / k - ey]), room = [-Math.min(...xy.map((q) => q[0])), Math.max(...xy.map((q) => q[0]))];
    // Lid line: an almond, fuller towards the nose on top and towards the ear below.
    const edge = (a: number, grow: number): [number, number] => {
      const c = Math.cos(a), sn = Math.sin(a), w = 1.52 * size * (1 + (grow - 1) * 0.42), upH = (0.73 + wide * 0.22) * size, dnH = (0.6 + wide * 0.1 - squint * 0.3) * size;
      const lean = 1 - c * (sn > 0 ? 0.12 : -0.16), body0 = Math.abs(sn) ** 0.9;
      let y = sn > 0 ? upH * body0 * lean : -dnH * body0 * lean;
      // Closed lids meet a little below the middle, the upper just over the lower, with nothing of the eye between.
      y = num(y, -dnH * (sn > 0 ? 0.72 : 0.66) * body0, blink);
      // The corners stay on the ball and short of the gap's border, or the skin between them would fold over itself.
      const lim = Math.min(room[c > 0 ? 1 : 0] * (grow > 1 ? 0.94 : 0.86), er * (1.05 + (grow - 1) * 0.6)), x = c * Math.min(w * (c < 0 ? 0.93 : 1), lim);
      return [x, y + (sn > 0 ? 1 : -1) * (grow - 1) * (sn > 0 ? 0.85 + blink * 0.35 : 0.62) * body0 + x * tilt * 0.35];
    };
    // Halfway rings run between the gap's border and the lid crease, so they never cross whatever the sliders say.
    // Full lids: the skin keeps to the brow and cheek until it is nearly at the eye.
    const hug = 0.25 + 0.75 * HEAD.eye.socket, steps = [[1.28, 0.35, 0.42], [1.28, 0.72, 0.76], [1.28, 0.95, 1], [1.08, 1, 1], [1, 1, 1]] as const;
    steps.forEach(([grow, own, near], j) => {
      const row: number[] = [];
      for (let i = 0; i < n; i++) {
        const a = ang[i], ed = edge(a, grow), dx = num(xy[i][0], ed[0], near), dy = num(xy[i][1], ed[1], near), over = Math.sin(a) > 0, f = H.face(sd * (ex + dx), ey + dy);
        const R = er * (over ? 1.075 : 1.05), d2 = R * R - dx * dx - dy * dy, ball = d2 > 0 ? ez + Math.sqrt(d2) : -9;
        // Skin follows the face away from the eye and wraps the ball near it.
        const soft = Math.max(ball, num(f[2], ball > 0 ? ball : f[2], own * hug)) + (j === 1 && over ? -0.1 * hug : 0), z = j >= 2 ? Math.max(ball, Math.min(ez + er * 0.45, f[2] + 0.12)) : soft;
        const q: V3 = [sd * (ex + dx), ey + dy, z], line = j >= 3 ? (over ? 0.85 : 0.35) : j === 1 && over ? 0.22 : 0;
        row.push(v(q, HB, tint(colour(q), j === 4 && !over ? [base[0] * 0.8, base[1] * 0.45, base[2] * 0.45] : [0.02, 0.01, 0.008], line)));
      }
      ringRows.push(row);
    });
    const inner = ringRows.at(-1)!.map((_, i) => { const [dx, dy] = edge(ang[i], 1), q: V3 = [sd * (ex + dx * 0.97), ey + dy * 0.97, 0]; q[2] = ez + Math.sqrt(Math.max(0.4, er * er * 0.96 - dx * dx - dy * dy)); return v(q, HB, [0.05, 0.02, 0.018]); });
    ringRows.push(inner);
    for (let r = 0; r + 1 < ringRows.length; r++) for (let i = 0; i < n; i++) { const o = (i + 1) % n, q = [ringRows[r][i], ringRows[r][o], ringRows[r + 1][o], ringRows[r + 1][i]]; face(sd > 0 ? q : q.reverse()); }
    // Lashes: a dark fin that thickens towards the outer corner.
    const lash: number[][] = [[], []];
    for (let i = 0; i <= 12; i++) {
      const a = num(0.0, Math.PI * 0.93, i / 12), [dx, dy] = edge(a, 1), t = Math.sin(Math.PI * Math.min(1, (i + 1.2) / 13)) * (i < 6 ? 1.15 : 0.8) * (1.15 - masc * 0.75) * (elder ? 0.6 : 1), R = er * 1.075;
      const z = ez + Math.sqrt(Math.max(0.3, R * R - dx * dx - dy * dy)), lift = 1 - blink * 1.5;
      lash[0].push(v([sd * (ex + dx), ey + dy, z + 0.01], HB, [0.012, 0.008, 0.007]));
      lash[1].push(v([sd * (ex + dx * (1 + 0.06 * t)), ey + dy + 0.2 * t * lift, z + 0.2 * t], HB, [0.012, 0.008, 0.007]));
    }
    for (let i = 0; i < 12; i++) { const q = [lash[0][i], lash[0][i + 1], lash[1][i + 1], lash[1][i]]; face(q); face([...q].reverse()); }

    // Brow
    const bh = F('brow') * 0.55 + masc * -0.25, thick = HEAD.brow * (0.27 + F('browWeight') * 0.13 + masc * 0.12) * (child ? 0.85 : 1), rows: number[][] = [];
    for (let i = 0; i <= 9; i++) {
      const t = i / 9, x = num(1.25, 5.35, t) + gap * 0.6, arch = Math.sin(Math.min(1, t * 1.12) * Math.PI * 0.72) * (0.62 - masc * 0.2), up = mus.browUp ?? 0, sad = mus.browSad ?? 0, cr = mus.browCross ?? 0;
      const y = 13.3 + (EYE.y - 0.462) * 24 + (EYE.r - 0.074) * 45 + bh + arch * 0.85 - t * t * 0.45 + up * (0.75 + 0.25 * Math.sin(t * Math.PI)) + sad * (0.75 - t * 1.25) - cr * (0.75 - t * 0.85) + wide * 0.3, th = thick * (t < 0.12 ? 0.7 + t * 2.5 : 1.02 - (t - 0.12) ** 1.6 * 0.95), row: number[] = [];
      for (const [o, z] of [[-1, 0.0], [-0.55, 0.13], [0.35, 0.15], [1, 0.0]]) { const xx = x - o * th * 0.35 - (cr + sad * 0.5) * 0.15 * (1 - t), f = H.face(sd * xx, y + o * th); row.push(v([f[0], f[1], f[2] + z + 0.015], HB, tint(skin.brow, base, Math.abs(o) > 0.9 ? 0.35 : 0))); }
      rows.push(row);
    }
    for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) { const q = [rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1]]; face(sd > 0 ? q : q.reverse()); }
  }

  /* ----- Mouth ----- */
  {
    const loop: number[] = [], c = MB.c, smile = (mus.smile ?? 0), grin = mus.grin ?? 0, oo = mus.oo ?? 0, frown = mus.frown ?? 0;
    for (let i = c; i > -c; i--) loop.push(G(MR1, i));
    for (let r = MR1; r > MR0; r--) loop.push(G(r, -c));
    for (let i = -c; i < c; i++) loop.push(G(MR0, i));
    for (let r = MR0; r < MR1; r++) loop.push(G(r, c));
    const n = loop.length, k = H.scale, my = 4.9, full = HEAD.lips + F('lips') * 0.38 - (elder ? 0.22 : 0) - masc * 0.16, half = HEAD.mouth * (2.12 + F('mouth') * 0.35 - (child ? 0.25 : 0)) * (1 + smile * 0.14 + grin * 0.22 - oo * 0.36);
    const ang = loop.map((i) => { const q = out.p[i], x = (q[0] - m.chin[0]) / k, y = (q[1] - m.chin[1]) / k - my; return Math.atan2(y / 1.35, x / 2.6); });
    const line = (x: number) => { const t = Math.abs(x) / half; return my + 0.05 * (1 - t) - (0.06 - (smile * 0.6 + grin * 0.62) + frown * 0.5) * (t * t) + 0.09 * (smile + 0.6) * t ** 4; };
    // Rings from the skin into the mouth: skin, lip border, lip crest, where the lips meet, and back inside.
    const rim = loop.map((i) => [(out.p[i][0] - m.chin[0]) / k, (out.p[i][1] - m.chin[1]) / k]);
    const lips = [[1.03, 1, 0], [1.03, 1, 0.1], [0.99, 0.55, 0.34], [0.955, -0.03, 0.14], [0.9, 0.12, -0.45], [0.8, 0.5, -1.4]] as const, rings = [loop];
    lips.forEach(([wx, hy, puff], j) => {
      const row: number[] = [];
      for (let i = 0; i < n; i++) {
        const a = ang[i], cs = Math.cos(a), sn = Math.sin(a), over = sn >= 0; let x = cs * half * wx; const t = Math.min(1, Math.abs(x) / half), side = Math.sqrt(Math.max(0, 1 - t * t));
        const bow = over ? (0.56 * side + 0.22 * bell(Math.abs(x) - 0.6, 1.0) - 0.08 * bell(x, 0.45)) : 0.92 * side ** 0.8;
        const part = (grin * (over ? 0.32 : 0.42) + oo * (over ? 0.34 : 0.4)) * side; let y = line(x) + (over ? 1 : -1) * (bow * hy * full * (1 - grin * 0.22) + (j >= 2 ? part : part * 0.75));
        if (j === 0) { x = num(rim[i][0], x, 0.62); y = num(rim[i][1], y, 0.62); }
        const f = H.face(x, y), pout = (puff > 0 ? puff * full * (0.3 + 0.7 * side) : puff) + oo * 0.45 * (j > 0 && j < 5 ? 1 : 0.4) - (1 - side) * 0.12 * (j > 0 ? 1 : 0);
        const q: V3 = [x, y, f[2] + pout], jaw = over ? 0.5 * (1 - Math.abs(sn)) ** 2 : 0.5 + 0.5 * Math.abs(sn) ** 0.6, w = blendW(HB, JB, j === 0 ? num(jawAt(q), jaw, 0.6) : jaw);
        const lip = j === 0 ? 0 : j < 4 ? 0.62 + (over ? 0.12 : 0) : 1, deep = j === 3 ? 0.5 : 0;
        row.push(v(q, w, j >= 4 ? (j === 4 ? tint(lipC, dark, 0.6) : dark) : tint(tint(colour(q), lipC, lip * (masc ? 0.72 : 0.95)), dark, deep)));
      }
      rings.push(row);
    });
    for (let r = 0; r + 1 < rings.length; r++) for (let i = 0; i < n; i++) { const o = (i + 1) % n; face([rings[r][i], rings[r][o], rings[r + 1][o], rings[r + 1][i]]); }
    const throat = v([0, my, 4.5], HB, [0.02, 0.004, 0.004]), last = rings.at(-1)!;
    for (let i = 0; i < n; i++) face([last[i], last[(i + 1) % n], throat]);
    // Teeth and tongue
    const band = (y0: number, y1: number, z: number, w: W, col: RGB, wide0: number, bow: number) => {
      const rows: number[][] = [[], []]; for (let i = 0; i <= 8; i++) { const x = num(-wide0, wide0, i / 8), zz = H.face(0, my)[2] + z - x * x * 0.2; rows[0].push(v([x, y0 + bow * (1 - (x / wide0) ** 2), zz], w, col)); rows[1].push(v([x, y1, zz + 0.05], w, col)); }
      for (let i = 0; i < 8; i++) face([rows[0][i], rows[0][i + 1], rows[1][i + 1], rows[1][i]]);
    };
    band(my - 0.22, my + 0.9, -0.62, HB, [0.86, 0.82, 0.74], 1.75, 0); band(my - 1.3, my - 0.5, -1.0, JB, [0.52, 0.16, 0.15], 1.3, 0);
  }

  /* ----- Ears ----- */
  const big = HEAD.ear + F('ears') * 0.22 + (elder ? 0.1 : 0), flare = 0.32 + F('ears') * 0.14;
  for (const sd of [1, -1]) {
    // Rim, fold and bowl as rings of a lopsided oval that stands off the side of the head.
    const N = 12, prof: [number, number, number][] = [[1.0, 0, 0], [1.05, 0.34, 0], [0.96, 0.52, 0], [0.8, 0.4, 0.28], [0.54, 0.32, 0.24], [0.28, -0.04, 0.6]], rows: number[][] = [];
    prof.forEach(([r, hgt, shade], j) => {
      const row: number[] = [];
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a), lobe = sn < 0 ? 1 - 0.32 * sn * sn : 1, back = -c * 1.75 * r * lobe * big, y = sn * 2.95 * r * big, front = sat((c + 0.2) / 1.2);
        const lean = flare * Math.max(0, back + 1.4) * 0.62, yy = 10.6 + y + back * 0.18, z = -0.55 - back - y * 0.12;
        const wall = Math.abs(skullSide(s, yy, z)), notch = front * (r > 0.8 ? 0.55 : 0.1);
        const x = wall - (j === 0 ? 0.35 : 0.05) + lean * (j === 0 ? 0.72 : 1) + Math.max(-0.2, hgt - notch * hgt) * 0.8 * big;
        row.push(v([sd * x, yy, z], HB, tint(tint(base, rosy, 0.35), [base[0] * 0.5, base[1] * 0.36, base[2] * 0.34], shade)));
      }
      rows.push(row);
    });
    const hub = v([sd * (Math.abs(skullSide(s, 10.6, -0.5)) + 0.15), 10.4, -0.6], HB, [base[0] * 0.35, base[1] * 0.22, base[2] * 0.2]);
    for (let r = 0; r + 1 < rows.length; r++) for (let i = 0; i < N; i++) { const o = (i + 1) % N, q = [rows[r][i], rows[r + 1][i], rows[r + 1][o], rows[r][o]]; face(sd > 0 ? q : q.reverse()); }
    for (let i = 0; i < N; i++) { const q = [rows.at(-1)![i], hub, rows.at(-1)![(i + 1) % N]]; face(sd > 0 ? q : q.reverse()); }
  }

  /* ----- Freckles: a scatter of tiny flecks across the nose and cheeks ----- */
  const many = Math.round(body.freckles * 60), fleck = tint(base, [base[0] * 0.55, base[1] * 0.33, base[2] * 0.2], 0.55);
  for (let i = 0; i < many; i++) {
    const h1 = Math.sin(i * 12.9898) * 43758.5453, h2 = Math.sin(i * 78.233) * 12543.123, r1 = h1 - Math.floor(h1), r2 = h2 - Math.floor(h2), x = (r1 * 2 - 1) * 5.4, y = 8.9 + (r2 - 0.5) * 2.4 - Math.abs(x) * 0.12, r = 0.055 + 0.05 * ((r1 * 7) % 1);
    const c = H.face(x, y), a = H.face(x + r, y), b = H.face(x, y + r), up = 0.035;
    const pt = (u: number, w: number) => v([c[0] + (a[0] - c[0]) * u + (b[0] - c[0]) * w, c[1] + (a[1] - c[1]) * u + (b[1] - c[1]) * w, c[2] + (a[2] - c[2]) * u + (b[2] - c[2]) * w + up], HB, fleck);
    face([pt(-1, 0), pt(0, -1), pt(1, 0), pt(0, 1)]);
  }
  return out;
}
const nostril = (p: V3, F: (id: string) => number) => { const nl = -F('noseLength') * 0.7; return Math.abs(Math.abs(p[0]) - 0.55) < 0.32 && Math.abs(p[1] - 7.1 - nl) < 0.3 && p[2] > 8.6; };
/** Half width of the skull at a height and depth. */
function skullSide(s: Shape, y: number, z: number): number {
  let u = 9, a = Math.PI / 2;
  for (let i = 0; i < 6; i++) { const p = onSkull(s, u, a), q = onSkull(s, u + 0.05, a); u += (y - p[1]) / ((q[1] - p[1]) / 0.05 || 1); const o = onSkull(s, u, a), d = onSkull(s, u, a + 0.02); a += Math.max(-0.4, Math.min(0.4, (z - o[2]) / ((d[2] - o[2]) / 0.02 || -8))); }
  return onSkull(s, u, a)[0];
}

/** Eyeballs with a coloured iris drawn in rings, so they stay crisp at any size. Goes in the glossy mesh. */
export function buildEyes(buf: Buf, body: Body, m: Measures): void {
  const k = m.headH / 24, r = EYE.r * 24, iris = rgb(body.eyes), child = body.age === 'child', big = (child ? 1.08 : 1) * HEAD.eye.iris, gap = pm(body.face.eyeGap) * 0.28;
  const white: RGB = body.age === 'elder' ? [0.78, 0.74, 0.67] : [0.84, 0.82, 0.78], ink: RGB = [0.008, 0.007, 0.008];
  const rings: [number, RGB][] = [[0, ink], [11.5, ink], [12.5, tint(iris, [1, 1, 1], 0.06)], [26.5, tint(iris, ink, 0.35)], [29.5, tint(iris, ink, 0.8)], [31, white], [62, tint(white, [0.7, 0.4, 0.36], 0.35)], [82, tint(white, [0.6, 0.3, 0.28], 0.6)]];
  for (const [sd, bone] of [[1, 'eyeL'], [-1, 'eyeR']] as const) {
    const c: V3 = [sd * (EYE.x * 24 + gap), EYE.y * 24, EYE.z * 24], w: W = [[B[bone], 1]], N = 14;
    const spot = (deg: number, a: number, lift = 0): V3 => { const t = (deg * big * Math.PI) / 180, q = r * (deg < 30 ? 1.012 : 1) + lift; return [m.chin[0] + (c[0] + Math.sin(t) * Math.cos(a) * q) * k, m.chin[1] + (c[1] + Math.sin(t) * Math.sin(a) * q) * k, m.chin[2] + (c[2] + Math.cos(t) * q) * k]; };
    const rows = rings.map(([deg, col]) => Array.from({ length: N + 1 }, (_, i) => {
      const a = (i / N) * Math.PI * 2, glow = deg > 11 && deg < 23 ? 0.28 * sat(-Math.sin(a - 0.4)) : 0;
      return buf.v(spot(deg, a), tint(col, [Math.min(1, iris[0] * 2.6 + 0.05), Math.min(1, iris[1] * 2.4 + 0.04), Math.min(1, iris[2] * 2.2 + 0.02)], glow), w);
    }));
    buf.sheet(rows.map((x) => [...x].reverse()));
    // Catchlights: one bright, one faint, on the same side in both eyes.
    for (const [deg, a, rad, col] of [[12.5, 2.2, 0.17, [1, 1, 1]], [13, -0.9, 0.085, [0.75, 0.78, 0.8]]] as [number, number, number, RGB][]) {
      const o = spot(deg, a, 0.03), hub = buf.v(o, col, w, [0, 0], undefined, 9), rim = Array.from({ length: 9 }, (_, i) => buf.v([o[0] + Math.cos(i * Math.PI / 4) * rad * k, o[1] + Math.sin(i * Math.PI / 4) * rad * k, o[2]], col, w, [0, 0], undefined, 9));
      for (let i = 0; i < 8; i++) buf.tri(hub, rim[i], rim[i + 1]);
    }
  }
}
