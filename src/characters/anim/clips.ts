import type { Anim } from '../contracts';
import { CHAIR_SEAT, CHAIR_Z } from '../geom/chair';
import type { Measures } from '../geom/rig';
import { bell, num, step } from '../geom/vec';
import { SIDES, WHEEL, type Arm, type Hand, type Poser, type Side } from './poser';

export type Prop = 'book' | 'mug' | 'spoon' | 'bowl' | 'can' | 'rod' | 'box' | 'spanner' | 'cloth' | 'cane' | 'brush' | 'palette' | 'knitting' | 'squeezebox' | 'spyglass' | 'umbrella';
export interface Ctx {
  m: Measures; /** Seconds in this clip. */ t: number; /** Seconds since the person appeared, for breathing. */ now: number;
  /** 0..1, different for everyone, so a crowd never moves together. */ seed: number;
  speed: number; /** Distance walked or rolled. */ way: number; walk: string;
  /** Step cycles so far, when the speed varies. Distance over stride length would skip whenever the stride changes. */ step?: number; /** Turning, radians a second to the left. */ turn?: number;
  posture: Posture; /** Seat height above the floor. */ seat: number; cane: boolean; elder: boolean; child: boolean;
}
export type Posture = 'stand' | 'sit' | 'chair' | 'lie';
type Clip = (p: Poser, c: Ctx) => void;

const sin = Math.sin, TAU = Math.PI * 2;
/** Smooth wandering, -1..1. */
const drift = (t: number, s: number) => (sin(t * 0.73 + s * 9.1) + sin(t * 1.31 + s * 5.3) * 0.6 + sin(t * 0.37 + s * 2.7) * 0.8) / 2.4;
/** 0 → 1 → 0 once per period, up for `on` of it. Starts and ends gently, so nothing twitches. */
const beat = (t: number, period: number, on = 0.5) => { const f = (((t / period) % 1) + 1) % 1; if (f >= on) return 0; const s = sin((f / on) * Math.PI); return s * s * (3 - 2 * s); };
/** Rise to 1 and stay. */
const rise = (t: number, s = 0.35) => step(0, s, t);
const mix = (a: Arm, b: Arm, t: number): Arm => [0, 1, 2, 3, 4, 5].map((i) => num(a[i] ?? 0, b[i] ?? 0, t)) as Arm;
const other = (s: Side): Side => (s === 'L' ? 'R' : 'L');

/* ----- Postures: what the legs and hips do ----- */
function rest(c: Ctx, s: Side): Arm {
  if (c.posture === 'chair' || c.posture === 'sit') return s === 'L' ? [0.42, 0.13, 0.42, 1.02, 0.95, 0.12] : [0.46, 0.15, 0.36, 0.95, 1.0, 0.14];
  const d = drift(c.now * 0.5, c.seed + (s === 'L' ? 0 : 3)); return [0.02 + d * 0.03, 0.15 + Math.max(0, c.m.fat) * 0.14 + Math.max(0, c.m.mus) * 0.05, 0.12, 0.22 + d * 0.05 + (c.elder ? 0.12 : 0), 0.35, 0.08];
}
function breathe(p: Poser, c: Ctx, deep = 1): void { const b = sin(c.now * 1.55 + c.seed * 6) * deep; p.more('chest', -0.012 * b); p.more('neck', 0.01 * b); for (const s of SIDES) p.shrug(s, 0.016 * b + 0.01, 0); }
function lie(p: Poser, { m }: Ctx): void {
  p.hips.set(0, m.seat * 1.02, 0); p.turn('hips', -Math.PI / 2, 0, 0); p.back(0.06, 0.06, 0); p.head(0.22, 0.25, 0.05);
  p.turn('thighL', -0.1, 0.1, 0.06).turn('thighR', -0.32, -0.3, -0.12).turn('shinL', 0.12).turn('shinR', 0.6).turn('footL', 0.55, 0.2).turn('footR', 0.5, -0.2);
}
function base(p: Poser, c: Ctx): void {
  const { m } = c, k = m.k, d = drift(c.now * 0.8, c.seed), age = c.elder ? 0.13 : 0;
  breathe(p, c);
  if (c.posture === 'stand') {
    // Weight rolls slowly from one leg to the other; hips and shoulders answer each other.
    const w = Math.tanh(d * 2.4), x = m.hip[0]; p.hips.x = w * 0.038 * k; p.hips.y -= (0.008 + (1 - Math.abs(w)) * 0.008 + age * 0.05) * k; p.hips.z = -0.004 * k;
    p.turn('hips', age * 0.3, w * 0.07, w * 0.05); p.back(age * 0.9 + 0.015 * drift(c.now, c.seed + 1), -w * 0.05, -w * 0.075); p.head(-age * 0.7, 0, 0.04 * w);
    const free = c.seed > 0.5 ? 'L' : 'R'; for (const s of SIDES) p.foot(s, x * 1.02 + 0.006, 0, s === free ? 0.045 * k : -0.012 * k, 0.16 + (s === free ? 0.12 : 0), 0, 0.02);
  } else if (c.posture === 'sit') {
    const floor = -c.seat, reach = (m.hip[1] - m.knee) * (c.seat < 0.25 ? 1.45 : 1); p.hips.set(d * 0.006, m.seat, 0.02 * k); p.turn('hips', -0.06, 0, d * 0.012); p.back(0.1 + age * 0.7, d * 0.05, d * 0.03); p.head(-0.05 - age * 0.6);
    for (const s of SIDES) p.foot(s, m.hip[0] * 1.25, Math.max(floor, m.seat - (m.knee - m.ankle) - m.ankle * 1.35), (reach + 0.015) * (s === 'L' ? 1.0 : 1.05), 0.14, 0, 0.12);
  } else if (c.posture === 'chair') {
    p.hips.set(d * 0.005, CHAIR_SEAT + m.seat, CHAIR_Z + 0.045); p.turn('hips', -0.08, 0, d * 0.01); p.back(0.07 + age * 0.6, d * 0.04, d * 0.03); p.head(-0.04 - age * 0.5);
    for (const s of SIDES) p.foot(s, m.hip[0] * 1.05, 0.105, 0.46 * Math.min(1.05, k + 0.05), 0.08, 0.04, 0.05);
  } else lie(p, c);
  for (const s of SIDES) p.arm(s, rest(c, s)).hand(s, 'soft');
}

/** From `a` to `b` for a foot in the air: it leaves and lands moving with the ground, at `v` a swing, so it never snaps. */
const swing = (a: number, b: number, v: number, t: number) => { const u = t * t, w = u * t; return (2 * w - 3 * u + 1) * a + (w - 2 * u + t) * v + (3 * u - 2 * w) * b + (w - u) * v; };
/** Turns of the feet for a full turn on the spot: one step for about each forty degrees. */
const PIVOT = 1.4;
/** Step cycles a second, for a speed and a rate of turning. */
export const cadence = (m: Measures, v: number, turn: number, elder: boolean): number => Math.min(2.4, Math.hypot(v / strideLength(m, Math.abs(v), elder), turn / PIVOT));
/**
 * Feet move back exactly as fast as the body moves forwards, and turn back as fast as it turns, so
 * nobody skates and nobody spins on a plinth.
 */
function stride(p: Poser, c: Ctx): void {
  const { m } = c, k = m.k, leg = m.hip[1], turn = c.turn ?? 0, spin = Math.min(1, Math.abs(turn) / 2.6), v = Math.max(spin > 0.05 ? 0 : 0.12, Math.abs(c.speed)), way = c.speed < 0 ? -1 : 1, bounce = c.walk === 'walk-bouncy' || c.child ? 1.5 : c.walk === 'walk-stroll' || c.elder ? 0.6 : 1;
  const cycle = strideLength(m, v, c.elder), f = c.step ?? c.way / cycle, beat = Math.max(1e-3, cadence(m, v, turn, c.elder)), duty = num(0.64, 0.5, step(1.4, 3, v)), run = step(1.8, 2.8, v), A = (duty * v * way) / beat / 2, R = (duty * turn) / beat / 2, amp = Math.min(1, v / 1.1), lift = Math.max(amp, spin * 0.75, 0.3), age = c.elder ? 0.07 : 0;
  breathe(p, c, 0.6);
  const ph = f * TAU, lean = Math.max(-0.09, Math.min(0.09, turn * v * 0.028)); p.hips.set(sin(ph) * (0.017 + 0.012 * (1 - amp)) * k, leg - (0.02 + 0.018 * amp + age * 0.08) * k + Math.cos(ph * 2 - 0.5) * 0.012 * bounce * lift * k - run * 0.03, 0);
  p.turn('hips', 0.03 * way + run * 0.08 + age * 0.3, -Math.cos(ph) * 0.13 * amp, sin(ph) * 0.035 - lean); p.back(0.03 * amp + age + run * 0.12, Math.cos(ph) * 0.24 * amp + turn * 0.035, -sin(ph) * 0.05); p.head(-0.03 - age * 0.8 - run * 0.1, -Math.cos(ph) * 0.09 * amp + Math.max(-0.4, Math.min(0.4, turn * 0.11)));
  for (const s of SIDES) {
    const u = (((f + (s === 'L' ? 0.25 : 0.75)) % 1) + 1) % 1, back = (-2 * (1 - duty)) / duty; let z: number, r: number, y = 0, pitch = 0;
    if (u < duty) { const a = u / duty; z = A - a * 2 * A; r = R - a * 2 * R; pitch = -0.28 * (1 - step(0, 0.16, a)) * amp + 0.62 * step(0.62, 1, a) * amp; }
    else { const a = (u - duty) / (1 - duty); z = swing(-A, A, back * A, a); r = swing(-R, R, back * R, a); y = (0.055 + run * 0.12) * bounce * k * sin(a * Math.PI) ** 1.2 * lift; pitch = num(0.62, -0.28, step(0, 0.8, a)) * amp + 0.2 * sin(a * Math.PI) * lift; }
    // Rolling over the toes lifts the ankle; landing on the heel lifts it a little too.
    const o = s === 'L' ? 1 : -1, up = pitch > 0 ? sin(pitch) * 0.12 * k : -sin(pitch) * 0.035 * k, x = m.hip[0] * num(1, 0.6, step(0.2, 1.6, v)) * o, fz = z - 0.01 - (pitch > 0 ? (1 - Math.cos(pitch)) * 0.1 * k : 0), cr = Math.cos(r), sr = sin(r);
    p.foot(s, (x * cr + fz * sr) * o, y + up, fz * cr - x * sr, 0.09 + r * o, pitch, 0);
    const sw = Math.cos(u * TAU + 0.3) * amp * way, arm: Arm = [-sw * num(0.36, 0.7, run) + 0.02, 0.13 + Math.max(0, m.fat) * 0.12, 0.14, num(0.3 - sw * 0.18, 1.35, run), 0.3, 0.08]; p.arm(s, arm).hand(s, run > 0.5 ? 'fist' : 'soft', 0.7);
  }
}
/** Slow walks take short steps rather than long ones in slow motion. */
export const strideLength = (m: Measures, v: number, elder: boolean): number => m.hip[1] * num(0.45, 2.4, Math.min(1, v / 3) ** 0.7) * (elder ? 0.82 : 1);
/** How far a wheelchair goes for one push. */
export const PUSH = 1.15;

/** Hands push down the rims, let go, and swing back for the next push. */
function roll(p: Poser, c: Ctx): void {
  const cyc = c.step ?? c.way / PUSH, u = ((cyc % 1) + 1) % 1, go = Math.min(1, Math.abs(c.speed) / 0.4), push = u < 0.55, a = push ? num(-0.55, 0.95, step(0, 0.55, u)) : num(0.95, -0.55, step(0.55, 1, u)), off = push ? 0 : sin(((u - 0.55) / 0.45) * Math.PI) * 0.07;
  p.back((push ? 0.2 * sin((u / 0.55) * Math.PI) : 0) * go + 0.06); p.head(-0.1 * go);
  for (const s of SIDES) { const R = WHEEL.r + 0.035 + off; p.touch(s, WHEEL.x + 0.005 + off * 0.35, WHEEL.r + Math.cos(a) * R + 0.02, WHEEL.z + sin(a) * R - 0.02, { elbow: [0.62, 0.1, -0.8], palm: 0.5, wrist: 0.1 }); p.hand(s, 'hold', push ? 0.9 : 0.25); }
}

/* ----- What people do with the rest of themselves ----- */
/** The back and head of somebody absorbed in something: never quite still, and up for a look about every so often. Says how far they have looked up, 0..1. */
function absorbed(p: Poser, c: Ctx, k = 1): number {
  const t = c.t + c.seed * 17, up = beat(t, 10.5, 0.24), way = Math.floor(t / 10.5) % 2 ? 1 : -1;
  p.back((0.03 * drift(t * 1.5, 1) - 0.09 * up) * k, (0.07 * drift(t * 1.1, 2) + 0.08 * up * way) * k, 0.05 * drift(t * 0.9, 3) * k); p.head(-0.24 * up * k, (0.34 * up * way + 0.05 * drift(t * 1.3, 5)) * k, 0.05 * drift(t * 0.8, 4)); return up;
}
const gesture = (p: Poser, c: Ctx, s: Side, to: Arm, amt: number, h: Hand = 'open') => { p.arm(s, mix(rest(c, s), to, amt)); p.hand(s, h, amt); };
const talk = (size: number): Clip => (p, c) => {
  const t = c.t + c.seed * 7, big = size, a = 0.25 + 0.75 * beat(t, 2.6, 0.72), b = beat(t + 1.1, 3.7, 0.55) * (size > 1 ? 1 : 0.7), lead: Side = c.seed > 0.45 ? 'R' : 'L';
  p.head(0.03 * sin(t * 3.1), 0.09 * drift(t * 1.5, 2), 0.06 * drift(t, 4)); p.back(-0.02 * a, 0.06 * drift(t, 1) * big, 0.02);
  gesture(p, c, lead, [0.45 * big + 0.12 * sin(t * 2.7), 0.28 * big, 0.18 + 0.25 * sin(t * 2.1), 1.35 + 0.22 * sin(t * 3.4), -0.55 + 0.35 * sin(t * 1.9), -0.15 + 0.2 * sin(t * 3.4)], a);
  gesture(p, c, other(lead), [0.36 * big, 0.24 * big, 0.3 + 0.2 * sin(t * 2.4 + 1), 1.2 + 0.2 * sin(t * 2.9), -0.4, -0.1], b);
};
const front = (c: Ctx) => ({ y: c.posture === 'stand' ? c.m.waist + 0.02 * c.m.k : c.posture === 'sit' ? c.m.seat + 0.24 * c.m.k : CHAIR_SEAT + c.m.seat + 0.24 * c.m.k, z: (c.posture === 'stand' ? 0.32 : 0.36) * c.m.k + (c.posture === 'chair' ? CHAIR_Z : 0) });

const CLIPS: Record<Anim, Clip> = {
  idle: (p, c) => {
    // Now and then: a look round, a hand to the hip, a stretch of the neck.
    const t = c.now * 0.75 + c.seed * 40, g = beat(t, 11, 0.36), n = Math.floor(t / 11) % 4; p.head(0.03 * drift(t, 1), 0.2 * drift(t * 1.3, 2), 0.06 * drift(t, 3));
    if (c.posture === 'stand' && n === 0 && !c.cane) { const s: Side = c.seed > 0.5 ? 'L' : 'R'; gesture(p, c, s, [-0.28, 0.72, 0.95, 1.62, 0.75, 0.5], step(0.1, 0.7, g), 'soft'); }
    else if (c.posture === 'stand' && n === 3 && !c.cane) { const a = step(0.05, 0.7, g); for (const s of SIDES) { p.shrug(s, 0.05 * a, 0.08 * a); gesture(p, c, s, [0.42, 0.05, 0.75, 1.0 + (s === 'L' ? 0.06 : 0), 0.8, 0.1], a, 'soft'); } p.head(0.1 * a, 0.1 * a); }
    else if (n === 1) p.head(0, 0.35 * g * (c.seed > 0.5 ? 1 : -1)); else p.head(-0.03 * g, 0, 0.12 * g);
  },
  walk: () => {}, sit: (p, c) => CLIPS.idle(p, c),
  'sit-relax': (p, c) => { if (c.posture === 'sit') { p.hips.z += 0.05; p.turn('hips', -0.3); for (const s of SIDES) p.foot(s, c.m.hip[0] * 1.3, Math.max(-c.seat, c.m.seat - c.m.knee), (c.m.hip[1] - c.m.knee) * 1.16 + (s === 'L' ? 0.1 : 0.02), 0.2, 0, 0.1); } p.back(-0.03); p.head(0.18, 0.12 * drift(c.now * 0.6, c.seed), 0.05); p.arm('L', [0.3, 0.32, 0.55, 1.0, 0.8, 0.1]).arm('R', [0.25, 0.22, 0.6, 0.95, 0.9, 0.1]); },
  sleep: (p, c) => { const b = sin(c.now * 0.9 + c.seed * 6); p.more('chest', -0.03 * b); p.arm('L', [0.25, 0.22, 0.75, 1.15, 0.9, 0.15]).arm('R', [0.08, 0.3, 0.1, 0.25, 0.3]); if (c.posture !== 'lie') { p.head(0.45, 0, 0.2); } },
  /** On their back in something that sags: head and knees a little up, one arm behind the head. For a wheelchair it is a nap where they are. */
  'sit-doze': (p, c) => {
    if (c.posture !== 'sit') return CLIPS.sleep(p, c);
    const b = sin(c.now * 0.9 + c.seed * 6); lie(p, c); p.hips.set(0, c.m.seat * 0.95, 0); p.turn('hips', -1.32); p.back(0.12); p.head(0.3, 0.2); p.turn('thighL', -0.3, 0.04).turn('thighR', -0.34, -0.04).turn('shinL', 0.08).turn('shinR', 0.12);
    p.more('chest', -0.03 * b); p.arm('L', [0.12, 0.2, 0.75, 1.2, 0.9, 0.15]).arm('R', [0.16, 0.16, 0.7, 1.3, 0.9, 0.15]);
  },
  /** Feet up along a long seat, leaning back on the cushions. */
  'sit-stretch': (p, c) => {
    if (c.posture === 'sit') { p.hips.z += 0.03; p.turn('hips', -0.34); for (const s of SIDES) p.foot(s, c.m.hip[0] * (s === 'L' ? 0.9 : 0.5), c.m.ankle * 0.9 + (s === 'R' ? 0.05 : 0), (c.m.hip[1] - c.m.ankle) * 0.985, 0.1, -0.35, 0.05); }
    p.back(-0.03); p.head(0.2, 0.12 * drift(c.now * 0.6, c.seed), 0.05);
  },
  /** Piano: hands low and wide, wandering up and down the keys. */
  'sit-keys': (p, c) => {
    const f = front(c), t = c.t; p.head(0.2 + 0.05 * drift(t, 1), 0.1 * drift(t * 0.8, 2)); p.back(0.09 + 0.03 * sin(t * 0.9), 0, 0.03 * sin(t * 0.7));
    for (const s of SIDES) { const o = s === 'L' ? 0 : 2; p.touch(s, 0.17 + 0.07 * drift(t * 0.9, o), f.y - 0.07 + 0.012 * Math.abs(sin(t * 5 + o)), f.z + 0.02, { palm: 1.35, wrist: 0.05, elbow: [0.7, -0.7, -0.3] }); p.hand(s, 'soft', 0.8); p.more(`index1${s}`, 0, 0, (s === 'L' ? -1 : 1) * 0.3 * Math.max(0, sin(t * 9 + o))); }
  },
  talk: talk(1), 'talk-big': talk(1.75),
  listen: (p, c) => { const t = c.t + c.seed * 5, nod = beat(t, 3.4, 0.4), way = Math.tanh(3 * drift(t * 0.7, 6)); p.head(0.03 + 0.2 * nod * (0.5 - 0.5 * Math.cos(t * 9)), 0.05 * drift(t, 1), 0.1 * way + 0.02 * sin(t * 0.7)); p.back(0.05 + 0.03 * nod + 0.02 * drift(t * 0.9, 2), 0.05 * way, 0.03 * way); if (c.posture === 'stand' && c.seed > 0.4) { p.touch('L', 0.03, c.m.waist + 0.02, 0.17 * c.m.k + c.m.fat * 0.05, { palm: 0.5 }); p.touch('R', 0.02, c.m.waist + 0.035, 0.2 * c.m.k + c.m.fat * 0.05, { palm: 0.6 }); } },
  laugh: (p, c) => { const t = c.t, s = 0.5 + 0.5 * sin(t * 1.6), h = sin(t * 17) * (0.4 + 0.6 * s); p.back(-0.1 + 0.26 * s + 0.018 * h); p.head(-0.18 + 0.22 * s + 0.02 * h, 0, 0.06); for (const x of SIDES) p.shrug(x, 0.1 + 0.03 * h, 0.05); const f = front(c); p.touch('R', 0.06, f.y + 0.03, 0.17 * c.m.k + (c.posture === 'chair' ? CHAIR_Z + 0.06 : 0.02) + s * 0.05, { palm: 0.9, elbow: [0.9, -0.5, -0.2] }); gesture(p, c, 'L', [0.35, 0.35, 0.3, 1.1, 0.2], 0.7 * s); },
  wave: (p, c) => { const a = rise(c.t), w = sin(c.t * 8.5); gesture(p, c, 'R', [0.35, 1.15 + 0.05 * w, -0.9, 1.75 + 0.26 * w, -0.2, 0.18 * w], a); p.back(0, -0.06 * a, -0.05 * a); p.head(0.02, -0.05, 0.07 * a); },
  point: (p, c) => { const a = rise(c.t); gesture(p, c, 'R', [1.32 + 0.02 * sin(c.t * 2), 0.28, 0, 0.14, 0.9, 0], a, 'point'); p.back(0.03, 0.18 * a); p.head(0, -0.22 * a); },
  cook: (p, c) => { const t = c.t, f = front(c), a = t * 3.4 + 0.5 * sin(t * 0.8), up = absorbed(p, c), w = 1 - 0.75 * up; p.head(0.34, -0.04); p.back(0.07 + 0.02 * sin(a) * w, 0.03 * Math.cos(a) * w); p.touch('R', 0.1 + 0.055 * Math.cos(a) * w, f.y + 0.17 + 0.02 * up, f.z + 0.02 + 0.055 * sin(a) * w, { palm: 0.7, elbow: [0.8, -0.6, -0.3] }); p.hand('R', 'hold'); p.touch('L', 0.17, f.y + 0.06 + 0.01 * sin(t * 1.3), f.z - 0.02, { palm: 0.5 }); p.hand('L', 'hold', 0.8); },
  eat: (p, c) => { const f = front(c), a = beat(c.t, 3.2, 0.62), up = c.m.chin[1] + p.hips.y - c.m.hip[1]; p.head(0.16 + 0.1 * (1 - a) + (a < 0.05 ? 0.02 * sin(c.t * 9) : 0)); p.back(0.09); p.touch('R', num(0.09, 0.055, a), num(f.y + 0.14, up - 0.035, a), num(f.z, 0.2 + p.hips.z, a), { palm: num(0.9, 0.1, a), wrist: 0.35, elbow: [0.9, -0.5, -0.1] }); p.hand('R', 'hold'); p.touch('L', 0.1, f.y + 0.1, f.z - 0.05, { palm: -0.7 }); p.hand('L', 'soft', 1); },
  drink: (p, c) => { const f = front(c), a = beat(c.t + 0.6, 5, 0.5), up = c.m.chin[1] + p.hips.y - c.m.hip[1]; p.head(0.08 - 0.2 * a); p.touch('R', num(0.12, 0.075, a), num(f.y + 0.13, up - 0.02, a), num(f.z - 0.04, 0.185 + p.hips.z, a), { palm: 0.05, elbow: [0.9, -0.5, -0.1] }); p.hand('R', 'hold'); },
  wash: (p, c) => { const f = front(c), t = c.t; absorbed(p, c, 0.8); p.head(0.3); p.back(0.1 + 0.02 * sin(t * 3.5), 0.02 * sin(t * 7)); for (const s of SIDES) { const o = s === 'L' ? 0 : Math.PI; p.touch(s, 0.045 + 0.012 * sin(t * 7 + o), f.y + 0.12 + 0.02 * Math.cos(t * 7 + o), f.z + 0.03 * sin(t * 7 + o), { palm: 0.7 + 0.3 * sin(t * 3.5 + o) }); p.hand(s, 'soft'); } },
  type: (p, c) => { const f = front(c), t = c.t; p.head(0.14 + 0.03 * drift(t, 1), 0.06 * drift(t * 1.4, 2)); absorbed(p, c, 0.8); p.back(0.06); for (const s of SIDES) { const o = s === 'L' ? 0 : 2; p.touch(s, 0.085 + 0.02 * drift(t * 2, o), f.y + 0.09 + 0.006 * sin(t * 13 + o), f.z - 0.01, { palm: 1.35, wrist: 0.05, elbow: [0.7, -0.7, -0.3] }); p.hand(s, 'soft', 0.8); p.more(`index1${s}`, 0, 0, (s === 'L' ? -1 : 1) * 0.3 * Math.max(0, sin(t * 15 + o))); p.more(`grip1${s}`, 0, 0, (s === 'L' ? -1 : 1) * 0.25 * Math.max(0, sin(t * 12 + o + 2))); } },
  read: (p, c) => { const f = front(c), turn = beat(c.t, 6.5, 0.14); absorbed(p, c, 0.9); p.head(0.36, 0.07 * sin(c.t * 1.4)); p.back(0.05); p.touch('L', 0.1, f.y + 0.16, f.z - 0.06, { palm: -1.0, wrist: 0.1, elbow: [0.6, -0.8, -0.2] }); p.hand('L', 'soft'); p.touch('R', num(0.1, -0.02, turn), f.y + 0.16 + turn * 0.05, f.z - 0.06 + turn * 0.03, { palm: num(-1.0, 0.2, turn), wrist: 0.1, elbow: [0.6, -0.8, -0.2] }); p.hand('R', 'soft'); },
  garden: (p, c) => { const f = front(c), a = beat(c.t, 4.2, 0.7), across = sin(c.t * 0.75); absorbed(p, c, 0.5); p.head(0.38, 0.1 * across); p.back(0.16 + 0.1 * a, 0.06 * a + 0.13 * across); p.touch('R', 0.08 - 0.1 * across, f.y + 0.13 + 0.06 * a, f.z + 0.06 + 0.04 * a, { palm: 0.1, elbow: [0.8, -0.5, -0.4] }); p.hand('R', 'hold'); gesture(p, c, 'L', [0.25, 0.25, 0.4, 0.7, 0.4], 0.8, 'soft'); },
  fish: (p, c) => { const f = front(c), j = beat(c.t, 7, 0.12), t = c.t; absorbed(p, c, 0.7); p.head(0.1, 0.12 * drift(t * 0.7, 2)); p.back(-0.03 - 0.12 * j); p.touch('R', 0.09, f.y + 0.06 + 0.05 * j + 0.006 * sin(t * 1.7), f.z - 0.04, { palm: 0.15 }); p.touch('L', -0.03, f.y + 0.13 + 0.08 * j, f.z + 0.08, { palm: -0.2 }); p.hand('L', 'hold').hand('R', 'hold'); },
  dance: (p, c) => {
    const t = c.t * 1.9, b = Math.abs(sin(t * Math.PI * 0.5 * 2)), w = sin(t * Math.PI * 0.5), k = c.m.k;
    if (c.posture === 'stand') { p.hips.x = w * 0.06 * k; p.hips.y = c.m.hip[1] - (0.02 + 0.045 * b) * k; p.turn('hips', 0, w * 0.22, -w * 0.09); for (const s of SIDES) { const up = Math.max(0, (s === 'L' ? -1 : 1) * w); p.foot(s, c.m.hip[0] * 1.35, up * 0.05 * k, 0.02 + up * 0.04, 0.3, up * 0.35, 0.1); } }
    p.back(0.03, -w * 0.3, w * 0.12); p.head(0.08 * b, w * 0.18, -w * 0.1); for (const s of SIDES) { const o = s === 'L' ? w : -w; p.shrug(s, 0.08 * o); gesture(p, c, s, [0.55 + 0.35 * o, 0.55 + 0.25 * o, 0.1, 1.55 + 0.35 * o, 0.3, 0.2 * o], 1, 'soft'); }
  },
  hug: (p, c) => { const a = rise(c.t, 0.6), k = c.m.k, y = p.hips.y + 0.34 * k, sq = 0.012 * sin(c.t * 2.2); p.back(0.13 * a); p.head(0.06 * a, 0.2 * a, 0.16 * a); const go = new Map<Side, [number, number, number]>([['L', [-0.02, y + 0.1 * k, 0.33 * k - sq]], ['R', [-0.0, y - 0.06 * k, 0.31 * k - sq]]]); for (const s of SIDES) { const [x, yy, z] = go.get(s)!; const w = 1 - a; p.touch(s, x + 0.35 * w, yy - 0.1 * w, z + 0.1 * w, { elbow: [1, -0.25, 0.1], palm: 0.4, wrist: 0.35 * a }); p.hand(s, 'flat'); } },
  argue: (p, c) => { const t = c.t + c.seed * 3, a = beat(t, 1.3, 0.8), b = beat(t + 0.5, 2.1, 0.6); p.back(0.08 + 0.09 * a, 0.09 * a - 0.04); p.head(0.03 + 0.07 * a, 0.1 * sin(t * 4.2) * b, 0.04 * drift(t * 2, 2)); gesture(p, c, 'R', [0.6 + 0.35 * a, 0.28, 0.25, 1.65 - 0.85 * a, 0.7], 1, b > 0.4 ? 'point' : 'flat'); if (c.posture === 'stand') gesture(p, c, 'L', [-0.28, 0.72, 0.95, 1.62, 0.75, 0.5], 1, 'soft'); else gesture(p, c, 'L', [0.5, 0.3, 0.2, 1.1 + 0.2 * b, 0.2], b); for (const s of SIDES) p.shrug(s, 0.06); },
  sad: (p, c) => { p.back(0.2 + 0.015 * sin(c.now * 1.1)); p.head(0.34, 0.06 * drift(c.now * 0.4, 1), 0.05); for (const s of SIDES) { p.shrug(s, -0.05, 0.25); p.arm(s, mix(rest(c, s), [0.16, 0.06, 0.3, 0.3, 0.5], c.posture === 'stand' ? 1 : 0.2)); } },
  cheer: (p, c) => { const b = Math.abs(sin(c.t * 5)), a = rise(c.t, 0.4); if (c.posture === 'stand') { p.hips.y += (b * 0.13 - 0.06) * a * c.m.k; for (const s of SIDES) p.foot(s, c.m.hip[0] * 1.15, Math.max(0, b * 0.13 - 0.06) * a, 0, 0.15, 0.45 * b * a); } p.back(-0.04 - 0.05 * b); p.head(-0.14 - 0.06 * b); for (const s of SIDES) gesture(p, c, s, [0.3, 2.62 + 0.12 * b, -0.2, 0.95 - 0.7 * b, 0], a, 'fist'); },
  think: (p, c) => { const t = c.t, a = rise(t, 0.5), y = c.m.chin[1] + p.hips.y - c.m.hip[1]; p.back(-0.02 + 0.03 * drift(t * 0.7, 3), 0.07 * drift(t * 0.6, 4), 0.04 * drift(t * 0.5, 5)); p.head(0.02 - 0.12 * drift(t * 0.8, 1), 0.3 * drift(t * 0.7, 2) + 0.08, 0.1); p.touch('R', num(0.2, 0.035, a), y - 0.055 * c.m.k + 0.004 * sin(t * 4), num(0.2, 0.135, a) * c.m.k + p.hips.z, { palm: -0.7, wrist: 0.45, elbow: [0.35, -1, 0.25] }); p.hand('R', 'point', 0.75); const f = front(c); p.touch('L', -0.06, f.y + 0.055, 0.19 * c.m.k + p.hips.z + c.m.bust * 0.02, { palm: 0.9, elbow: [0.9, -0.5, -0.1] }); p.hand('L', 'soft'); },
  carry: (p, c) => { const f = front(c); p.back(-0.05); for (const s of SIDES) { p.touch(s, 0.155, f.y + 0.05, f.z - 0.03, { palm: -0.35, wrist: 0.15, elbow: [0.7, -0.7, -0.5] }); p.hand(s, 'flat'); } },
  'pet-cat': (p, c) => { const t = c.t, a = sin(t * 2.2), k = c.m.k; if (c.posture === 'stand') { p.hips.y -= 0.42 * k; p.hips.z = -0.1 * k; p.turn('hips', 0.3); p.foot('L', c.m.hip[0] * 1.2, 0, 0.16 * k, 0.2, 0, 0.3); p.foot('R', c.m.hip[0] * 1.1, 0.08 * k, -0.2 * k, 0.1, 0.75, 0.25); p.back(0.35, 0.1); p.head(0.1, -0.1); p.touch('R', 0.08, 0.3 * k, (0.42 + 0.07 * a) * k, { palm: 1.3, elbow: [0.6, 0.3, -0.5] }); p.touch('L', 0.13, p.hips.y - 0.02, 0.3 * k, { palm: 1.2 }); } else { p.back(0.2); p.head(0.35, -0.12); const f = front(c); p.touch('R', 0.12, f.y - 0.02, f.z - 0.02 + 0.07 * a, { palm: 1.3 }); } p.hand('R', 'soft'); },
  'work-hands': (p, c) => { const f = front(c), t = c.t, up = absorbed(p, c), a = beat(t, 1.25, 0.8) * (1 - 0.85 * up); p.head(0.34, 0.04 * sin(t)); p.back(0.1 + 0.05 * a, 0.05 * a, -0.03 * a); p.shrug('R', 0.06 * a, 0.08 * a); p.touch('R', 0.11 - 0.05 * a, f.y + 0.17 - 0.07 * a, f.z + 0.02 + 0.03 * a, { palm: 0.4 + 0.8 * a, elbow: [0.9, -0.4, -0.3] }); p.hand('R', 'hold'); p.touch('L', 0.06, f.y + 0.08, f.z + 0.03, { palm: -0.2 }); p.hand('L', 'hold', 0.8); },
  pose: (p, c) => { const t = c.now, n = c.seed; if (c.posture === 'stand') { p.hips.x = 0.03 * c.m.k; p.turn('hips', 0, 0.06, 0.05); p.back(0, -0.04, -0.07); for (const s of SIDES) p.foot(s, c.m.hip[0] * 1.05, 0, s === 'R' ? 0.055 * c.m.k : -0.01, s === 'R' ? 0.35 : 0.12, 0, 0.03); } p.head(0, 0.03 * drift(t * 0.6, n), 0.05); gesture(p, c, 'L', [0.05, 0.2, 0.2, 0.42, 0.25, 0.1], 1, 'soft'); gesture(p, c, 'R', [0.42, 0.5, -0.35, 1.35 + 0.05 * drift(t, n), -0.55, -0.1 + 0.08 * sin(t * 1.3)], 1); },
  // Dab, dab, lean back, think better of it.
  paint: (p, c) => { const t = c.t, f = front(c), look = beat(t, 9, 0.24), dab = sin(t * 5.2) * (1 - look), k = c.m.k; p.back(0.08 - 0.16 * look, -0.06 + 0.06 * drift(t * 1.6, 1), 0.05 * look); p.head(0.1 - 0.05 * look, -0.05, 0.2 * look); p.touch('R', 0.15 + 0.07 * drift(t * 1.6, 1), f.y + (0.36 + 0.05 * drift(t * 1.2, 4)) * k - 0.1 * look, f.z + 0.1 * k + 0.02 * dab - 0.1 * look, { palm: 0.35, wrist: 0.15, elbow: [0.8, -0.6, -0.3] }); p.hand('R', 'hold'); p.touch('L', 0.2, f.y + 0.1, f.z - 0.06, { palm: -1.1, elbow: [0.7, -0.8, -0.3] }); p.hand('L', 'flat'); },
  knit: (p, c) => { const f = front(c), t = c.t, a = sin(t * 6.4), b = beat(t, 8, 0.2); absorbed(p, c, 0.4); p.head(0.34 - 0.24 * b, 0.12 * b); p.back(0.06); p.touch('R', 0.045 + 0.012 * a, f.y + 0.1 + 0.018 * Math.cos(t * 6.4), f.z - 0.05, { palm: 0.5, wrist: 0.2 + 0.15 * a }); p.touch('L', 0.05 - 0.008 * a, f.y + 0.1, f.z - 0.05, { palm: 0.4, wrist: 0.2 }); p.hand('R', 'hold').hand('L', 'hold'); },
  // In and out goes the squeezebox, and the rest of them follows it.
  tune: (p, c) => { const f = front(c), t = c.t, a = 0.5 + 0.5 * sin(t * 3.1), w = sin(t * 1.55); p.back(0.02, w * 0.1, w * 0.07); p.head(0.08 + 0.05 * sin(t * 6.2), w * 0.12, w * 0.12); if (c.posture === 'stand') { p.hips.x += w * 0.02 * c.m.k; p.hips.y -= 0.012 * Math.abs(sin(t * 3.1)); p.foot('R', c.m.hip[0] * 1.15, 0, 0.09 * c.m.k, 0.3, -0.22 * Math.max(0, sin(t * 6.2))); } for (const s of SIDES) { p.touch(s, 0.13 + 0.09 * a, f.y + 0.14, f.z - 0.07, { palm: 0.1, elbow: [0.95, -0.45, -0.2] }); p.hand(s, 'hold', 0.8); } },
  gaze: (p, c) => { const t = c.t, a = rise(t, 0.6), k = c.m.k, y = c.m.chin[1] + p.hips.y - c.m.hip[1], sweep = 0.22 * drift(t * 0.45, 2); p.back(-0.1 * a, sweep * 0.5); p.head(-0.2 * a, sweep, 0.03); p.touch('R', 0.045 - sweep * 0.12, y + 0.1 * k, (0.2 + 0.03 * a) * k + p.hips.z, { palm: 0.1, elbow: [0.75, -0.75, 0.1] }); p.hand('R', 'hold'); if (c.posture === 'stand') { gesture(p, c, 'L', [0.42, 0.5, -0.35, 1.35, -0.55, -0.1], a); } },
  // Breaststroke, chin well up. The root is at the waterline.
  swim: (p, c) => {
    const f = ((c.t / 1.9) % 1 + 1) % 1, pull = f < 0.45 ? step(0, 0.45, f) : 1 - step(0.45, 0.85, f), k = c.m.k, kick = f > 0.35 && f < 0.75 ? sin(((f - 0.35) / 0.4) * Math.PI) : 0;
    p.reset(); p.hips.set(0, (-0.3 + 0.03 * pull) * k, -0.42 * k); p.turn('hips', 1.12 - 0.1 * pull); p.back(-0.12); p.head(-0.72 - 0.06 * pull, 0.08 * drift(c.t, 1));
    for (const s of SIDES) { p.arm(s, mix([2.5, 0.12, 0.1, 0.25, 1.1], [1.35, 0.95, 0.3, 1.1, 0.9], pull)); p.hand(s, 'flat'); const o = s === 'L' ? 1 : -1; p.turn(`thigh${s}`, -0.5 * kick, 0, o * (0.08 + 0.3 * kick)).turn(`shin${s}`, 0.18 + 1.0 * kick).turn(`foot${s}`, 0.9 - 0.8 * kick); }
  },
  /** Something small and bright held at the waist by its raft. */
  lantern: (p, c) => { const f = front(c), t = c.now; p.back(-0.03); p.head(0.1 + 0.05 * drift(t * 0.5, 1), 0.22 * drift(t * 0.4, c.seed)); for (const s of SIDES) { p.touch(s, 0.12 * c.m.k, f.y - 0.03 + 0.006 * sin(t * 1.5), f.z - 0.02, { palm: 0.95, wrist: 0.1, elbow: [0.75, -0.7, -0.4] }); p.hand(s, 'soft'); } },
  /** Down on one knee, arms out over the edge, a moment there, and up again. */
  'set-down': (p, c) => {
    const k = c.m.k, d = step(0, 1.15, c.t) * (1 - step(2.6, 3.7, c.t)), out = step(0.35, 1.3, c.t) * (1 - step(1.75, 2.5, c.t)), f = front(c);
    if (c.posture === 'stand') { p.hips.y -= 0.47 * k * d; p.hips.z = -0.06 * k * d; p.turn('hips', 0.42 * d); p.foot('L', c.m.hip[0] * 1.2, 0, 0.2 * k * d, 0.12, 0, 0.25 * d); p.foot('R', c.m.hip[0] * 1.1, 0.08 * k * d, -0.24 * k * d, 0.08, 0.8 * d, 0.15 * d); p.back(0.42 * d); p.head(0.12 + 0.1 * d); } else { p.back(0.5 * d); p.head(0.25); }
    for (const s of SIDES) { p.touch(s, 0.12 * k, num(f.y - 0.03 - (c.posture === 'stand' ? 0.4 * k * d : 0), c.posture === 'stand' ? 0.02 : 0.3, out), num(f.z - 0.02, (c.posture === 'stand' ? 0.66 : 0.72) * k, out), { palm: 0.9, wrist: 0.1, elbow: [0.6, -0.5, -0.5] }); p.hand(s, 'soft'); }
  },
  clap: (p, c) => { const f = front(c), a = rise(c.t, 0.3), w = Math.abs(sin(c.t * 9 + c.seed * 5)); p.head(-0.04 + 0.02 * w, 0.1 * drift(c.now, 2)); for (const s of SIDES) { p.touch(s, 0.012 + 0.1 * w + 0.12 * (1 - a), f.y + 0.24 * a, f.z - 0.02, { palm: 0.15, wrist: 0.1, elbow: [0.9, -0.5, -0.2] }); p.hand(s, 'flat'); } },
  /** Folding, pressing the crease, holding it up to look. */
  'make-lantern': (p, c) => { const f = front(c), t = c.t + c.seed * 6, press = beat(t, 2.4, 0.5), look = beat(t, 9, 0.2); p.head(0.34 - 0.2 * look, 0.05 * sin(t * 0.8)); p.back(0.1 - 0.05 * look); p.touch('R', 0.08 + 0.07 * press, f.y + 0.12 - 0.02 * press + 0.16 * look, f.z + 0.02, { palm: 1.1, elbow: [0.8, -0.5, -0.3] }); p.touch('L', 0.09, f.y + 0.11 + 0.16 * look, f.z, { palm: 0.5, elbow: [0.8, -0.5, -0.3] }); p.hand('R', 'flat').hand('L', 'soft'); },
};
export const PROPS: Partial<Record<Anim, [Prop, Side][]>> = { read: [['book', 'L']], drink: [['mug', 'R']], eat: [['spoon', 'R'], ['bowl', 'L']], cook: [['spoon', 'R']], garden: [['can', 'R']], fish: [['rod', 'R']], carry: [['box', 'L']], 'work-hands': [['spanner', 'R']],
  paint: [['brush', 'R'], ['palette', 'L']], knit: [['knitting', 'R']], tune: [['squeezebox', 'L']], gaze: [['spyglass', 'R']] };

export const knownAnim = (a: string): Anim => (a in CLIPS ? (a as Anim) : a.startsWith('sit') ? 'sit' : /^(walk|run)/.test(a) ? 'walk' : 'idle');
/** Work out a whole frame of someone staying where they are. */
export function still(p: Poser, anim: Anim, c: Ctx): void {
  p.reset(); base(p, c); CLIPS[anim === 'walk' ? 'idle' : anim](p, c);
  if (c.cane && c.posture === 'stand' && !(anim in PROPS)) { p.touch('R', c.m.hip[0] + 0.13, CANE * c.m.k + 0.03, 0.12, { palm: 1.2, elbow: [0.6, -0.3, -0.8] }); p.hand('R', 'hold'); }
}
/** And of someone on the move, on foot or on wheels, with whatever they are carrying. */
export function going(p: Poser, anim: Anim, c: Ctx): void {
  p.reset();
  if (c.posture === 'chair') { base(p, c); roll(p, c); return; }
  stride(p, c); if (anim === 'carry' || anim === 'lantern') CLIPS[anim](p, c); else if (c.cane) caneWalk(p, c);
}
/** One or the other, for looking at a single frame. */
export function pose(p: Poser, anim: Anim, c: Ctx): void { if ((c.posture === 'stand' || c.posture === 'chair') && (anim === 'walk' || Math.abs(c.speed) > 0.08)) going(p, anim, c); else still(p, anim, c); }
/** Poses that leave an arm free for an umbrella, whatever the legs are doing. */
const FREE = new Set<Anim>(['idle', 'walk', 'talk', 'listen', 'think', 'laugh', 'wave', 'sad', 'point']);
export const canShelter = (a: Anim): boolean => FREE.has(a);
/** Held upright by the shoulder, in the hand a cane does not need. */
export function shelter(p: Poser, c: Ctx): void { const k = c.m.k, y = c.m.chin[1] + p.hips.y - c.m.hip[1]; p.touch('L', 0.15 * k, y - 0.27 * k + 0.004 * sin(c.now * 1.7), p.hips.z + 0.2 * k, { palm: 0.1, wrist: 0.05, elbow: [0.7, -0.8, -0.2] }); p.hand('L', 'hold'); }
export const CANE = 0.86;
function caneWalk(p: Poser, c: Ctx): void { const cyc = strideLength(c.m, Math.max(0.12, Math.abs(c.speed)), c.elder), u = ((((c.step ?? c.way / cyc) + 0.25) % 1) + 1) % 1, A = 0.3 * cyc, down = u < 0.64, z = down ? A - (u / 0.64) * 2 * A : num(-A, A, step(0.64, 1, u)); p.touch('R', c.m.hip[0] + 0.14, CANE * c.m.k + 0.03 + (down ? 0 : 0.04 * bell(u - 0.82, 0.18)), z * 0.8 + 0.1, { palm: 1.2, elbow: [0.6, -0.3, -0.8] }); p.hand('R', 'hold'); }
