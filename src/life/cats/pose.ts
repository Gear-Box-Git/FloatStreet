/**
 * Every shape a cat can hold, as a short list of numbers: where the hips are, how the back bends,
 * where each paw is. Mixing two lists gives a smooth change, and the legs are worked out last, so a
 * paw on the ground stays on the ground.
 */
import { TAIL } from './body';

export const CAT_ANIMS = ['stand', 'walk', 'trot', 'sit', 'watch', 'stare', 'loaf', 'curl', 'sprawl', 'stretch', 'groom', 'bat', 'hunt', 'jump', 'stroked', 'rub', 'greet', 'eat', 'reach'] as const;
export type CatAnim = (typeof CAT_ANIMS)[number];

/** hips x y z, pitch (nose up), roll, yaw; shoulder drop; neck pitch and yaw; head pitch (from level), yaw, roll; ears back, ears out; lids; under lids; pupil. */
export const Q = { hx: 0, hy: 1, hz: 2, pitch: 3, roll: 4, yaw: 5, drop: 6, np: 7, ny: 8, hp: 9, hyaw: 10, hr: 11, back: 12, out: 13, lid: 14, under: 15, pupil: 16, sp: 17, sy: 21, tp: 25, ty: 25 + TAIL, paw: 25 + TAIL * 2 };
/** Each paw: x y z, how far the heel or wrist leans, how far the toes lift. Order: front left, front right, back left, back right. */
export const PAW = 5, SIZE = Q.paw + PAW * 4;
export type Pose = Float32Array;
export const HOME: readonly [number, number][] = [[0.049, 0.106], [-0.049, 0.106], [0.053, -0.148], [-0.053, -0.148]];

const sin = Math.sin, TAU = Math.PI * 2;
const ease = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const all = (p: Pose, at: number, ...v: number[]) => v.forEach((x, i) => { p[at + i] = x; });
const paw = (p: Pose, i: number, x: number, y: number, z: number, lean = 0, toe = 0) => all(p, Q.paw + i * PAW, x, y, z, lean, toe);
const tail = (p: Pose, lift: number[], side: number[]) => { all(p, Q.tp, ...lift); all(p, Q.ty, ...side); };

/** `t` seconds in this anim, `now` seconds alive, `part` 0..1 through a jump, `side` which way it favours. */
export interface CatCtx { t: number; now: number; seed: number; part: number; side: 1 | -1; speed: number; calm: boolean; /** Tail up while walking, and paws together on something narrow. */ hello?: boolean; slim?: boolean }

function stand(p: Pose): void {
  p.fill(0);
  all(p, 0, 0, 0.213, -0.118); p[Q.np] = 0.1; p[Q.pupil] = 0.8;
  HOME.forEach(([x, z], i) => paw(p, i, x, 0.018, z));
  tail(p, [-0.5, -0.12, 0.08, 0.16, 0.2, 0.22, 0.2], [0, 0, 0, 0, 0, 0, 0]);
}
const breathe = (p: Pose, c: CatCtx, depth = 0.0022, rate = 1.5) => { p[Q.hy] += sin(c.now * rate) * depth * 0.4; p[Q.sp + 1] += sin(c.now * rate) * depth * 5; p[Q.sp + 2] -= sin(c.now * rate) * depth * 5; };
/** A tail that thinks: a slow sweep, livelier at the tip. */
const sway = (p: Pose, c: CatCtx, by: number, rate: number, from = 0) => { const k = c.calm ? 0.4 : 1; for (let i = from; i < TAIL; i++) p[Q.ty + i] += k * by * (0.3 + i / TAIL) * sin(c.now * rate - i * 0.55 + c.seed * 9); };

function sit(p: Pose): void {
  stand(p);
  all(p, 0, 0, 0.082, -0.092, 0.84); all(p, Q.sp, 0.1, 0.06, -0.06, -0.12); p[Q.drop] = 0.034; p[Q.np] = 0.12;
  paw(p, 0, 0.03, 0.018, 0.07); paw(p, 1, -0.03, 0.018, 0.07);
  paw(p, 2, 0.071, 0.02, 0.008, -1.1); paw(p, 3, -0.071, 0.02, 0.008, -1.1);
}
/** The tail laid round the feet on one side, flat on the floor. */
const wrapTail = (p: Pose, side: number) => { tail(p, [-0.6, 0.45, 0.13, 0.02, 0, 0, 0.05], [0.55, 0.85, 0.75, 0.4, 0.12, 0.2, 0.3].map((v) => v * side)); };

export function catPose(p: Pose, anim: CatAnim, c: CatCtx): void {
  const { t, now, side } = c, calm = c.calm ? 0.4 : 1;
  switch (anim) {
    case 'stand': stand(p); breathe(p, c); sway(p, c, 0.13, 1.1); p[Q.hyaw] = 0.18 * sin(now * 0.31 + c.seed * 7); break;
    case 'walk': case 'trot': {
      stand(p); const fast = anim === 'trot';
      p[Q.np] = fast ? -0.12 : -0.02; p[Q.hy] -= fast ? 0.008 : 0.003;
      tail(p, fast ? [0.1, 0.1, 0.02, -0.02, -0.05, -0.05, 0] : [-0.1, 0.12, 0.2, 0.24, 0.2, 0.1, -0.1], [0, 0, 0, 0, 0, 0, 0]); if (c.hello) tail(p, [1.15, 0.36, 0.1, 0.02, 0, -0.3, -0.75], [0, 0, 0, 0, 0, 0, 0]); sway(p, c, 0.1, 2.2); p[Q.back] = fast ? 0.15 : 0; break;
    }
    case 'greet': {
      stand(p); p[Q.np] = 0.16; p[Q.hp] = 0.12; p[Q.pupil] = 0.95;
      // Straight up with a hook at the end: a cat saying hello.
      tail(p, [1.15, 0.36, 0.1, 0.02, 0, -0.3, -0.75], [0, 0, 0, 0, 0, 0, 0]); sway(p, c, 0.1, 3.4, 3); p[Q.hr] = 0.12 * sin(now * 1.3); break;
    }
    case 'sit': sit(p); wrapTail(p, side); breathe(p, c); p[Q.ty + 6] += 0.35 * calm * Math.max(0, sin(now * 0.9 + c.seed * 5)) ** 3; p[Q.hyaw] = 0.28 * sin(now * 0.23 + c.seed * 11) * calm; p[Q.lid] = 0.12; p[Q.pupil] = 0.75; break;
    case 'watch': {
      sit(p); tail(p, [-0.6, 0.45, 0.13, 0.02, 0, 0.05, 0.1], [0.1, 0.12, 0.1, 0.1, 0.1, 0.12, 0.12].map((v) => v * side)); breathe(p, c);
      p[Q.np] = -0.1; p[Q.hp] = -0.42 + 0.03 * sin(now * 0.7); p[Q.hyaw] = 0.16 * sin(now * 0.5 + c.seed * 3); p[Q.pupil] = 1; p[Q.back] = -0.1;
      const flick = Math.max(0, sin(now * 1.7)) ** 6 * calm; p[Q.ty + 5] += flick * 0.5 * side; p[Q.ty + 6] += flick * 0.9 * side; break;
    }
    case 'stare': sit(p); wrapTail(p, side); breathe(p, c, 0.0012); p[Q.hp] = 0.12; p[Q.pupil] = 1; p[Q.back] = -0.12; p[Q.np] = 0.22; break;
    case 'loaf': {
      stand(p); all(p, 0, 0, 0.081, -0.112, 0.05); all(p, Q.sp, 0.1, 0.02, -0.08, -0.04); p[Q.drop] = -0.05; p[Q.np] = 0.02; breathe(p, c, 0.003, 1.2);
      paw(p, 0, 0.031, 0.028, 0.108, 1.35, -0.2); paw(p, 1, -0.031, 0.028, 0.108, 1.35, -0.2); paw(p, 2, 0.066, 0.02, -0.03, -1.15); paw(p, 3, -0.066, 0.02, -0.03, -1.15);
      wrapTail(p, side); all(p, Q.tp, -0.95, -0.1, 0.65, 0.35, 0.05); p[Q.lid] = 0.45 + 0.4 * ease(-0.2, 0.7, sin(now * 0.17 + c.seed * 9)); p[Q.under] = 0.35; p[Q.hp] = -0.04 - 0.05 * p[Q.lid]; p[Q.pupil] = 0.6; break;
    }
    case 'curl': {
      stand(p); const s = side;
      all(p, 0, -0.085 * s, 0.075, -0.05, 0.0, -0.2 * s, -0.5 * s); all(p, Q.sp, 0, -0.03, -0.05, -0.08); all(p, Q.sy, 0.42 * s, 0.5 * s, 0.5 * s, 0.5 * s); p[Q.drop] = -0.045; breathe(p, c, 0.0042, 0.95);
      all(p, Q.np, -0.42, 0.5 * s, -0.16, 0.42 * s, 0.3 * s); all(p, Q.back, 0.25, 0.2, 1, 0.5, 0.5);
      const near = s > 0 ? 0 : 1, off = 1 - near;
      paw(p, near, 0.012 * s, 0.026, 0.012, 1.2); paw(p, off, 0.03 * s, 0.024, 0.075, 1.2); paw(p, 2 + near, 0.0, 0.022, -0.035, -1.2); paw(p, 2 + off, -0.05 * s, 0.022, 0.03, -1.2);
      tail(p, [-0.95, -0.1, 0.65, 0.35, 0.05, 0.04, 0.04], [0.95, 0.62, 0.55, 0.5, 0.46, 0.42, 0.4].map((v) => v * s)); break;
    }
    case 'sprawl': {
      // On one side in the sun, all four legs along the floor.
      stand(p); const s = side;
      all(p, 0, 0, 0.078, -0.11, 0, 1.12 * s, 0.1 * s); all(p, Q.sp, -0.05, -0.05, -0.02, 0.05); all(p, Q.sy, -0.08 * s, -0.1 * s, -0.1 * s, 0); breathe(p, c, 0.004, 1);
      all(p, Q.np, 0.1, -0.1 * s, 0.05, -0.15 * s, 0.62 * s); all(p, Q.back, 0.1, 0.1, 0.96, 0.6, 0.5);
      const a = s > 0 ? 0 : 1, b = 1 - a, w = -s; // legs point away from the way it rolled
      paw(p, a, 0.17 * w, 0.028, 0.13, 0.2, -0.4); paw(p, b, 0.16 * w, 0.075, 0.075, 0.5, -0.5); paw(p, 2 + a, 0.17 * w, 0.026, -0.17, -0.4, -0.4); paw(p, 2 + b, 0.15 * w, 0.075, -0.115, -0.5, -0.5);
      tail(p, [-0.8, -0.05, 0.5, 0.3, 0.05, 0.03, 0.03], [0.2 * w, 0.2 * w, 0.2 * w, 0.2 * w, 0.2 * w, 0.2 * w, 0.2 * w]); p[Q.ty + 6] += 0.5 * w * calm * Math.max(0, sin(now * 0.6)) ** 4; break;
    }
    case 'stretch': {
      // Front first, then one back leg at a time, as if it had all day. It has.
      const a = ease(0, 0.7, t) * (1 - ease(1.9, 2.5, t)), b = ease(2.3, 2.9, t) * (1 - ease(3.7, 4.3, t));
      stand(p); p[Q.pitch] = -0.42 * a + 0.12 * b; p[Q.hy] += 0.012 * a - 0.008 * b; p[Q.hz] += -0.02 * a + 0.035 * b; all(p, Q.sp, 0.14 * a, 0.12 * a, 0.02 * a, -0.12 * a); p[Q.drop] = -0.03 * a;
      for (const i of [0, 1]) paw(p, i, HOME[i][0] * (1 + 0.25 * a), 0.018, 0.106 + 0.095 * a + 0.02 * b, -0.5 * a, 0.25 * a);
      paw(p, side > 0 ? 2 : 3, HOME[2][0] * side, 0.018 + 0.03 * b, -0.148 - 0.095 * b, 0.55 * b, -0.9 * b);
      p[Q.np] = 0.5 * a + 0.2 * b; p[Q.hp] = 0.3 * a + 0.25 * b; p[Q.lid] = 0.95 * Math.max(a, b); p[Q.under] = 0.5 * a; p[Q.back] = 0.5 * a;
      tail(p, [0.9 * a - 0.5 * (1 - a), 0.3 * a, 0.22, 0.2, 0.16, 0.1, 0.05], [0, 0, 0, 0, 0, 0, 0]); break;
    }
    case 'groom': {
      sit(p); wrapTail(p, side); breathe(p, c); const s = side, lick = sin(t * 5.2), up = ease(0, 0.6, t), wipe = ease(0.2, 0.8, sin(t * 0.8)) * up, i = s > 0 ? 0 : 1;
      p[Q.roll] = -0.07 * s * up; p[Q.np] = -0.16 * up; p[Q.hp] = (-0.52 + 0.1 * lick) * up + 0.12 * wipe; p[Q.hyaw] = (0.24 - 0.1 * wipe) * s * up; p[Q.hr] = (-0.1 - 0.22 * wipe) * s; p[Q.lid] = 0.8 * up; p[Q.under] = 0.4;
      paw(p, i, (0.032 + 0.014 * wipe) * s, 0.018 + (0.185 + 0.012 * lick + 0.05 * wipe) * up, 0.07 + (0.062 - 0.012 * wipe) * up, -0.9 * up, -0.8 * up); break;
    }
    case 'bat': {
      sit(p); tail(p, [-0.6, 0.45, 0.15, 0.03, 0.06, 0.1, 0.1], [0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2].map((v) => v * side)); sway(p, c, 0.4, 5, 3); const s = side, beat = (t * 0.9) % 1, hit = ease(0.1, 0.28, beat) * (1 - ease(0.42, 0.75, beat)), i = s > 0 ? 0 : 1;
      p[Q.pitch] += 0.06; p[Q.hp] = -0.12 - 0.1 * hit; p[Q.hyaw] = 0.12 * s; p[Q.pupil] = 1; p[Q.back] = -0.15; p[Q.hr] = -0.12 * s * hit;
      paw(p, i, (0.045 - 0.035 * hit) * s, 0.018 + 0.1 + 0.06 * hit, 0.11 + 0.055 * hit, -0.7 + 0.5 * hit, -0.2 - 0.5 * hit); break;
    }
    case 'hunt': {
      stand(p); const w = sin(now * 13) * ease(0.6, 1.2, t) * calm;
      all(p, 0, 0.008 * w, 0.16, -0.1, -0.22, 0, 0.05 * w); all(p, Q.sp, 0.04, 0.04, 0.02, 0); p[Q.np] = -0.22; p[Q.hp] = 0.05; p[Q.pupil] = 1; p[Q.back] = -0.15; p[Q.drop] = -0.055;
      paw(p, 0, 0.05, 0.018, 0.125, 0.2); paw(p, 1, -0.05, 0.018, 0.1, 0.2); paw(p, 2, 0.056, 0.018, -0.1 + 0.006 * w, -0.35); paw(p, 3, -0.056, 0.018, -0.1 - 0.006 * w, -0.35);
      tail(p, [-1.0, -0.1, 0.55, 0.45, 0.1, 0.06, 0.05], [0, 0, 0, 0, 0, 0, 0]); sway(p, c, 0.35, 7, 4); break;
    }
    case 'jump': {
      // part: 0 to 0.22 gathering, to 0.8 in the air, then landing.
      stand(p); const k = c.part, down = ease(0, 0.14, k) * (1 - ease(0.16, 0.26, k)), air = ease(0.16, 0.3, k) * (1 - ease(0.72, 0.84, k)), land = ease(0.76, 0.86, k) * (1 - ease(0.88, 1, k)), rise = air * (1 - 2 * ease(0.3, 0.74, k));
      p[Q.hy] -= 0.075 * down + 0.045 * land; p[Q.pitch] = 0.1 * down + 0.42 * rise; all(p, Q.sp, 0, -0.06 * down, -0.06 * down, 0); p[Q.drop] = -0.045 * down - 0.04 * land; p[Q.np] = 0.1 * down - 0.1 * air; p[Q.hp] = 0.16 * rise + 0.1 * down; p[Q.back] = 0.2 * air; p[Q.pupil] = 1;
      for (const i of [0, 1]) paw(p, i, HOME[i][0] * (1 - 0.15 * air), 0.018 + 0.055 * air * (rise > 0 ? 1 : 0.35), 0.106 + air * 0.075, 0.5 * air * Math.max(0, rise), -0.5 * air);
      for (const i of [2, 3]) paw(p, i, HOME[i][0], 0.018 + 0.05 * air * (rise < 0 ? 1.3 : 0.2), -0.148 + 0.05 * down - 0.085 * air * Math.max(-0.2, rise) + 0.03 * land, -0.35 * down + 0.5 * air * rise, -0.8 * air * Math.max(0, rise));
      tail(p, [0.2 * air - 0.4, 0.1, 0.1, 0.1, 0.1, 0.05, 0], [0, 0, 0, 0, 0, 0, 0]); break;
    }
    case 'stroked': {
      stand(p); const w = sin(t * 2.2); breathe(p, c);
      p[Q.pitch] = -0.08 - 0.03 * w; p[Q.hy] += 0.01 + 0.006 * w; all(p, Q.sp, -0.1, -0.05 + 0.03 * w, 0.1, 0.14); p[Q.np] = 0.24 + 0.06 * w; p[Q.hp] = 0.24 + 0.08 * w; p[Q.hr] = 0.24 * side + 0.08 * sin(t * 1.1); p[Q.hyaw] = 0.12 * side; p[Q.lid] = 0.9; p[Q.under] = 0.55; p[Q.out] = 0.15;
      tail(p, [1.05, 0.4, 0.12, 0, -0.1, -0.25, -0.5], [0, 0, 0, 0, 0, 0, 0]); sway(p, c, 0.14, 2.2, 2);
      const knead = sin(t * 3); paw(p, 0, 0.049, 0.018 + 0.012 * Math.max(0, knead), 0.106); paw(p, 1, -0.049, 0.018 + 0.012 * Math.max(0, -knead), 0.106); break;
    }
    case 'rub': {
      // Leans its cheek, then its whole side, against whatever it has decided to own.
      stand(p); const w = sin(t * 1.9), s = side;
      p[Q.roll] = 0.13 * s; p[Q.hx] = -0.012 * s; all(p, Q.sy, 0.08 * s * w, 0.08 * s, 0.08 * s, 0.05 * s); p[Q.np] = 0.16; p[Q.ny] = 0.15 * s; p[Q.hp] = 0.1 + 0.08 * w; p[Q.hyaw] = 0.2 * s; p[Q.hr] = (0.38 + 0.12 * w) * s; p[Q.lid] = 0.85; p[Q.under] = 0.5;
      tail(p, [1.1, 0.36, 0.1, 0, 0, -0.25, -0.6], [0.05 * s, 0.05 * s, 0.05 * s, 0.1 * s, 0.1 * s, 0.1 * s, 0]); sway(p, c, 0.12, 2.6, 2); break;
    }
    case 'reach': {
      // Up on its back legs, with both paws on somebody's knee.
      stand(p); const w = sin(t * 2.1), up = ease(0, 0.5, t); breathe(p, c);
      all(p, 0, 0, 0.213 - 0.03 * up, -0.118, 1.12 * up); all(p, Q.sp, 0.04 * up, 0.02, -0.05 * up, -0.1 * up); p[Q.drop] = 0.01; p[Q.np] = -0.1 * up; p[Q.hp] = 0.42 * up + 0.05 * w; p[Q.hr] = 0.12 * side + 0.05 * w; p[Q.lid] = 0.5; p[Q.under] = 0.45;
      const knead = 0.012 * sin(t * 3); paw(p, 0, 0.05, 0.018 + (0.375 + Math.max(0, knead)) * up, 0.106 + 0.085 * up, -0.3 * up, -0.5 * up); paw(p, 1, -0.05, 0.018 + (0.375 + Math.max(0, -knead)) * up, 0.106 + 0.085 * up, -0.3 * up, -0.5 * up); paw(p, 2, 0.055, 0.018, -0.15, -0.35 * up); paw(p, 3, -0.055, 0.018, -0.13, -0.35 * up);
      tail(p, [-0.75, 0.2, 0.35, 0.2, 0.1, -0.1, -0.2], [0, 0, 0, 0, 0, 0, 0]); sway(p, c, 0.16, 2, 2); break;
    }
    case 'eat': {
      stand(p); const chew = sin(t * 7); p[Q.hy] = 0.165; p[Q.hz] = -0.105; p[Q.pitch] = -0.28; all(p, Q.sp, 0.06, 0.04, 0, -0.05); p[Q.drop] = -0.055; p[Q.np] = -0.62; p[Q.hp] = -0.62 + 0.05 * chew; p[Q.lid] = 0.55; p[Q.back] = 0.1;
      paw(p, 0, 0.05, 0.018, 0.075, 0.1); paw(p, 1, -0.05, 0.018, 0.075, 0.1); paw(p, 2, 0.06, 0.018, -0.105, -0.35); paw(p, 3, -0.06, 0.018, -0.105, -0.35);
      tail(p, [-0.95, -0.1, 0.6, 0.38, 0.07, 0.05, 0.05], [0.1, 0.15, 0.2, 0.2, 0.2, 0.2, 0.2].map((v) => v * side)); break;
    }
  }
  if (c.slim && (anim === 'sit' || anim === 'watch' || anim === 'stand')) {
    // On a rail: paws in a line, tail hanging down behind.
    for (let i = 0; i < 4; i++) p[Q.paw + i * PAW] *= i < 2 ? 0.75 : 0.5;
    if (anim !== 'stand') { tail(p, [-1.15, -0.22, -0.05, 0.05, 0.2, 0.35, 0.4], [0.1, 0.05, 0, 0, 0, 0, 0]); sway(p, c, 0.16, 1.2, 2); }
  }
}

/* ---------- Walking ---------- */
/** Metres in one full step cycle, and how much of it each foot is down. */
export const strideOf = (speed: number): { length: number; down: number } => ({ length: 0.27 + 0.13 * Math.min(1.6, speed), down: speed > 0.85 ? 0.52 : 0.64 });
/** When each foot starts its step: a walk goes round the corners, a trot in diagonal pairs. */
export const beatOf = (speed: number): readonly number[] => (speed > 0.85 ? [0, 0.5, 0.5, 0] : [0.25, 0.75, 0, 0.5]);
/** The rest of the body follows the feet. `way` counts step cycles. */
export function gait(p: Pose, way: number, speed: number, k: number): void {
  const a = way * TAU, fast = Math.min(1, speed / 1.4);
  p[Q.hy] += k * (0.0035 + 0.005 * fast) * sin(a * 2 + 0.6); p[Q.roll] += k * 0.035 * (1 - fast * 0.5) * sin(a); p[Q.yaw] += k * 0.05 * sin(a + 0.9); p[Q.sy + 1] -= k * 0.05 * sin(a + 0.9); p[Q.sy + 3] -= k * 0.04 * sin(a + 0.9);
  p[Q.np] += k * 0.03 * sin(a * 2 + 1.9); p[Q.hyaw] += k * 0.02 * sin(a + 0.9);
}
