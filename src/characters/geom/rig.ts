import { Bone, Euler, Matrix4, Quaternion, Skeleton, Vector3 } from 'three';
import type { Body } from '@/core/types';
import { HEAD } from './style';
import { num, pm, type V3 } from './vec';

/**
 * The skeleton. Every bone's resting pose is someone standing with straight arms at their sides,
 * so animations read like body language: x swings forward and back, z leans or lifts sideways, y twists.
 * The skin is drawn with the arms held out a little (BIND_ARM), which bends better both ways.
 */
const ARM = ['clav', 'swing', 'upper', 'fore', 'twist', 'hand', 'thumb1', 'thumb2', 'index1', 'index2', 'grip1', 'grip2'] as const;
const LEG = ['thigh', 'shin', 'foot', 'toe'] as const;
export const BONE_NAMES = ['hips', 'spine', 'chest', 'neck', 'head', 'jaw', 'eyeL', 'eyeR',
  ...ARM.map((b) => `${b}L`), ...ARM.map((b) => `${b}R`), ...LEG.map((b) => `${b}L`), ...LEG.map((b) => `${b}R`), 'chair', 'wheelL', 'wheelR', 'castL', 'castR',
  /* The middle of a skirt, before and behind, above and below the knee. See Poser.drape. */ 'skirtF', 'hemF', 'skirtB', 'hemB'];
export const B: Record<string, number> = Object.fromEntries(BONE_NAMES.map((n, i) => [n, i]));
export const BIND_ARM = 0.72;

export interface Measures {
  S: number; /** Length against a 1.7 m adult. */ k: number; /** Girth scale. */ g: number;
  crotch: number; hip: V3; knee: number; ankle: number;
  pit: number; shoulder: V3; upper: number; fore: number; hand: number;
  headH: number; /** Head space (chin at 0, z on the ear line) to body space. */ chin: V3;
  waist: number; chestY: number;
  fat: number; mus: number; hipP: number; shP: number; bust: number; pec: number;
  elder: boolean; child: boolean;
  seat: number;
}
const TALL = { child: [1.14, 1.42], teen: [1.44, 1.74], adult: [1.52, 1.9], elder: [1.47, 1.83] } as const;
export function measure(b: Body): Measures {
  const [lo, hi] = TALL[b.age], S = num(lo, hi, b.height), child = b.age === 'child', teen = b.age === 'teen';
  const k = S / 1.7, own = child ? 0.212 + 0.02 * b.height : teen ? 0.232 : 0.24 + 0.012 * pm(b.height), headH = own * HEAD.size;
  const crotch = S * (child ? 0.452 : 0.476), chin = S - own - (headH - own) * (1 - HEAD.rise), pit = chin - S * (child ? 0.034 : b.age === 'elder' ? 0.041 : 0.047);
  const g = child ? k * 1.0 : k ** 0.7, shP = pm(b.shoulders), fat = pm(b.weight), mus = pm(b.muscle);
  return {
    S, k, g, crotch, hip: [0.079 * g + pm(b.hips) * 0.006, crotch + 0.07 * k, -0.005], knee: S * 0.272, ankle: S * 0.046,
    pit, shoulder: [(0.146 + shP * 0.021 + Math.max(0, mus) * 0.006) * g * (child ? 0.95 : 1), pit - 0.03 * k, -0.014], upper: S * 0.166, fore: S * 0.144, hand: S * (child ? 0.097 : 0.1),
    headH, chin: [0, chin, b.age === 'elder' ? 0.022 : 0.012],
    waist: num(crotch, pit, 0.45), chestY: num(crotch, pit, child ? 0.72 : 0.715),
    fat, mus, hipP: pm(b.hips), shP, bust: child ? 0 : Math.max(0, b.chest - 0.35) / 0.65, pec: Math.max(0, 0.5 - b.chest) * 2,
    elder: b.age === 'elder', child, seat: 0.095 * g + fat * 0.012,
  };
}

export interface Rig { names: string[]; parent: number[]; offset: Vector3[]; bindQ: Quaternion[]; bind: Matrix4[] }
/** Finger roots in the hanging hand's space (wrist at 0, fingers down, thumb forwards), as shares of hand length. */
export const FINGERS = { z: [0.17, 0.055, -0.06, -0.165], y: [-0.5, -0.52, -0.5, -0.46], len: [0.42, 0.47, 0.43, 0.34], r: [0.051, 0.053, 0.05, 0.044] };
export const THUMB = { at: [-0.03, -0.17, 0.2] as V3, dir: [-0.28, -0.66, 0.7] as V3, len: 0.42 };

export function makeRig(m: Measures): Rig {
  const parent: number[] = [], offset: Vector3[] = [], bindQ: Quaternion[] = [], at: Record<string, V3> = {};
  const put = (n: string, p: string | null, w: V3, rot?: Euler) => {
    const i = B[n], o = p ? at[p] : [0, 0, 0]; at[n] = w; parent[i] = p ? B[p] : -1;
    offset[i] = new Vector3(w[0] - o[0], w[1] - o[1], w[2] - o[2]); bindQ[i] = rot ? new Quaternion().setFromEuler(rot) : new Quaternion();
  };
  const { chin, headH: H } = m, eye = eyeCentre(H);
  put('hips', null, [0, m.hip[1], 0]);
  put('spine', 'hips', [0, num(m.crotch, m.pit, 0.3), -0.02 * m.k]);
  put('chest', 'spine', [0, num(m.crotch, m.pit, 0.56), -0.025 * m.k]);
  put('neck', 'chest', [0, m.pit + 0.015 * m.k, -0.028 * m.k]);
  put('head', 'neck', [0, chin[1] + H * 0.1, chin[2] - H * 0.09]);
  put('jaw', 'head', [0, chin[1] + H * 0.42, chin[2] + H * 0.04]);
  for (const [side, s] of [['L', 1], ['R', -1]] as const) {
    put(`eye${side}`, 'head', [chin[0] + s * eye[0], chin[1] + eye[1], chin[2] + eye[2]]);
    const [sx, sy, sz] = m.shoulder, X = s * sx, h = m.hand;
    put(`clav${side}`, 'chest', [s * 0.025 * m.g, m.pit - 0.012 * m.k, 0.01]);
    put(`swing${side}`, `clav${side}`, [X, sy, sz], new Euler(0, 0, s * BIND_ARM));
    put(`upper${side}`, `swing${side}`, [X, sy - m.upper * 0.35, sz]);
    put(`fore${side}`, `upper${side}`, [X, sy - m.upper, sz]);
    put(`twist${side}`, `fore${side}`, [X, sy - m.upper - m.fore * 0.5, sz]);
    const wy = sy - m.upper - m.fore;
    put(`hand${side}`, `twist${side}`, [X, wy, sz]);
    const T = THUMB, l1 = T.len * h * 0.5;
    put(`thumb1${side}`, `hand${side}`, [X + s * T.at[0] * h, wy + T.at[1] * h, sz + T.at[2] * h * 0.8]);
    put(`thumb2${side}`, `thumb1${side}`, [X + s * (T.at[0] * h + T.dir[0] * l1), wy + T.at[1] * h + T.dir[1] * l1, sz + T.at[2] * h * 0.8 + T.dir[2] * l1]);
    const F = FINGERS;
    put(`index1${side}`, `hand${side}`, [X, wy + F.y[0] * h, sz + F.z[0] * h]);
    put(`index2${side}`, `index1${side}`, [X, wy + (F.y[0] - F.len[0] * 0.46) * h, sz + F.z[0] * h]);
    put(`grip1${side}`, `hand${side}`, [X, wy + F.y[1] * h, sz + F.z[2] * h]);
    put(`grip2${side}`, `grip1${side}`, [X, wy + (F.y[1] - F.len[1] * 0.45) * h, sz + F.z[2] * h]);
    const hx = s * m.hip[0];
    put(`thigh${side}`, 'hips', [hx, m.hip[1], m.hip[2]]);
    put(`shin${side}`, `thigh${side}`, [hx * 0.98, m.knee, 0.002]);
    put(`foot${side}`, `shin${side}`, [hx * 0.96, m.ankle, -0.012]);
    put(`toe${side}`, `foot${side}`, [hx * 0.96, m.S * 0.012, 0.095 * m.k]);
  }
  for (const e of ['F', 'B']) { put(`skirt${e}`, 'hips', [0, m.hip[1], m.hip[2]]); put(`hem${e}`, `skirt${e}`, [0, m.knee, 0.002]); }
  put('chair', null, [0, 0, 0]);
  for (const [side, s] of [['L', 1], ['R', -1]] as const) {
    put(`wheel${side}`, 'chair', [s * WHEEL.x, WHEEL.r, WHEEL.z]); put(`cast${side}`, 'chair', [s * CASTER.x, CASTER.r, CASTER.z]);
  }
  const bind: Matrix4[] = [], one = new Vector3(1, 1, 1), order = parent.map((_, i) => i);
  const world = (i: number): Matrix4 => (bind[i] ??= (parent[i] < 0 ? new Matrix4() : world(parent[i]).clone()).multiply(new Matrix4().compose(offset[i], bindQ[i], one)));
  order.forEach(world);
  return { names: BONE_NAMES, parent, offset, bindQ, bind };
}
export const WHEEL = { x: 0.29, r: 0.3, z: -0.1 }, CASTER = { x: 0.235, r: 0.085, z: 0.36 };
/** Eye centres in head space (metres, before the head is placed on the body). */
export const EYE = { x: HEAD.eye.x, y: HEAD.eye.y, z: HEAD.eye.front - HEAD.eye.r, r: HEAD.eye.r };
export const eyeCentre = (H: number): V3 => [EYE.x * H, EYE.y * H, EYE.z * H];

export function makeSkeleton(rig: Rig): { bones: Bone[]; roots: Bone[]; skeleton: Skeleton } {
  const bones = rig.names.map((n, i) => { const b = new Bone(); b.name = n; b.position.copy(rig.offset[i]); b.quaternion.copy(rig.bindQ[i]); return b; });
  const roots: Bone[] = [];
  bones.forEach((b, i) => { if (rig.parent[i] < 0) roots.push(b); else bones[rig.parent[i]].add(b); });
  return { bones, roots, skeleton: new Skeleton(bones, rig.bind.map((m) => m.clone().invert())) };
}
/** Turn a point in a bone's own hanging-pose space into the pose the skin is drawn in. */
export function fromBone(rig: Rig, bone: string): (p: V3) => V3 {
  const e = rig.bind[B[bone]].elements;
  return ([x, y, z]) => [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]];
}
