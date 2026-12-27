import type { SoundId } from '../contracts';
import { Biquad, dcBlock, edges, filter, glide, hiss, hz, level, ring, secs, strike, TAU, type Rand, type Sample } from './dsp';

const SR = 32000;
type Draw = (b: Float32Array, r: Rand, sr: number, variant: number) => void;
export interface Effect {
  /** Seconds. */ dur: number; draw: Draw;
  /** How many slightly different takes, so repeats never sound stamped. */ takes: number;
  /** Loudness of the loudest moment, relative to a full mix. */ rms: number;
  /** How much goes to the room. */ room: number;
  /** Written in C and moved to the key of the music that is playing. */ tuned?: boolean;
  /** Seconds before the same sound may play again. */ gap?: number;
  /** Random change of pitch each time, in semitones. */ drift?: number;
}
const WOOD = [[1, 1, 0.07], [2.1, 0.5, 0.045], [3.4, 0.28, 0.025], [5.2, 0.12, 0.012]] as const;
const BAR = [[1, 1, 0.5], [3.93, 0.2, 0.14], [9.4, 0.06, 0.05]] as const;
const BELL = [[0.5, 0.35, 2.2], [1, 1, 1.8], [1.19, 0.55, 1.5], [1.5, 0.4, 1.2], [2, 0.5, 1], [2.74, 0.28, 0.6], [3.76, 0.16, 0.4]] as const;
const GLOCK = [[1, 1, 1.1], [2.76, 0.24, 0.4], [5.4, 0.1, 0.18]] as const;
const n = (b: Float32Array, sr: number, at: number, midi: number, a: number, modes: readonly (readonly [number, number, number])[] = BAR): void => strike(b, sr, at, hz(midi), a, modes);
/** A soft hit with weight behind it. */
const thud = (b: Float32Array, sr: number, r: Rand, at: number, f: number, a: number, len = 0.16): void => { glide(b, sr, { at, dur: len, from: f * 1.9, to: f, amp: a, attack: 0.002, curve: 2.4 }); hiss(b, sr, r, { at, dur: 0.03, amp: a * 0.35, from: f * 6, q: 0.7 }); };
/** Bubbles: short rising sines. */
const plips = (b: Float32Array, sr: number, r: Rand, at: number, over: number, count: number, a: number, lo = 420, hi = 1300): void => { for (let i = 0; i < count; i++) { const f = lo * (hi / lo) ** r(); glide(b, sr, { at: at + r() ** 1.4 * over, dur: 0.03 + r() * 0.05, from: f, to: f * (1.25 + r() * 0.5), amp: a * (0.4 + r() * 0.6), attack: 0.004, curve: 1.8 }); } };
const wash = (b: Float32Array, sr: number, r: Rand, at: number, dur: number, a: number, attack = 0.04): void => { hiss(b, sr, r, { at, dur, amp: a, attack, from: 1500, to: 520, q: 0.5, curve: 2 }); hiss(b, sr, r, { at, dur: dur * 0.6, amp: a * 0.35, attack, from: 4200, to: 2400, q: 0.6, curve: 2.4 }); };
/** Stick, slip, stick: old wood or a hinge. */
const creak = (b: Float32Array, sr: number, r: Rand, at: number, dur: number, f: number, a: number): void => { let t = at; while (t < at + dur) { const k = (t - at) / dur; strike(b, sr, t, f * (1 + 0.25 * Math.sin(k * 3)) * (0.98 + r() * 0.04), a * Math.sin(Math.PI * k) * (0.6 + r() * 0.4), [[1, 1, 0.03], [2.3, 0.6, 0.02], [4.1, 0.3, 0.012]]); t += 0.009 + 0.012 * (1 - Math.sin(Math.PI * k)) + r() * 0.003; } };

/** Animal and crowd voices: a buzzy tone through moving formants. */
function throat(b: Float32Array, sr: number, r: Rand, o: { at: number; dur: number; pitch: (t: number) => number; f1: (t: number) => number; f2: (t: number) => number; amp: number; rough?: number; breath?: number }): void {
  const a = Math.round(o.at * sr), len = Math.round(o.dur * sr), b1 = new Biquad('bp', sr, 500, 5), b2 = new Biquad('bp', sr, 1500, 7), b3 = new Biquad('bp', sr, 3300, 6);
  let ph = 0;
  for (let i = 0; i < len && a + i < b.length; i++) {
    const t = i / len; if (i % 32 === 0) { b1.set(o.f1(t), 5); b2.set(o.f2(t), 7); }
    ph += o.pitch(t) * (1 + (o.rough ?? 0) * (r() - 0.5)) / sr; ph -= Math.floor(ph);
    const src = (2 * ph - 1) * 0.6 + (r() * 2 - 1) * (o.breath ?? 0.04), e = Math.min(1, t / 0.12, (1 - t) / 0.3);
    b[a + i] += (b1.run(src) * 1.4 + b2.run(src) + b3.run(src) * 0.3 + src * 0.04) * e * o.amp;
  }
}
/** Several slow swells of low noise, each quieter than the last, more or less. */
function rumble(b: Float32Array, sr: number, r: Rand, at: number, dur: number, amp: number, tone: number, swells: number): void {
  const lp = new Biquad('lp', sr, tone, 0.8), again = new Biquad('lp', sr, tone * 1.6, 0.6), hp = new Biquad('hp', sr, 32, 0.7), from = Math.round(at * sr), n = Math.round(dur * sr);
  const waves = Array.from({ length: swells }, (_, i) => ({ t: (i / swells) ** 1.2 * dur * 0.7 + r() * 0.35, a: (1 - (i / swells) * 0.75) * (0.55 + 0.45 * r()), rise: 0.06 + r() * 0.22, fall: 0.5 + r() * 0.9 }));
  for (let i = 0; i < n && from + i < b.length; i++) {
    const t = i / sr; if (i % 64 === 0) lp.set(tone * (1 - 0.5 * t / dur), 0.8);
    let e = 0; for (const w of waves) if (t > w.t) e += w.a * Math.min(1, (t - w.t) / w.rise) * Math.exp(-(t - w.t) / w.fall);
    b[from + i] += hp.run(again.run(lp.run(r() * 2 - 1))) * e * amp * 4 * Math.min(1, (dur - t) / 0.8);
  }
}
const bump = (t: number, lo: number, hi: number, at = 0.4): number => lo + (hi - lo) * Math.sin(Math.PI * Math.min(1, t < at ? t / at / 2 : 0.5 + (t - at) / (1 - at) / 2));

export const EFFECTS: Record<SoundId, Effect> = {
  // Interface: small pieces of wood, so tapping feels like touching the house
  tap: { dur: 0.09, takes: 3, rms: 0.05, room: 0.04, gap: 0.03, drift: 0.4, draw: (b, r, sr) => { strike(b, sr, 0, 760, 0.5, WOOD); hiss(b, sr, r, { dur: 0.008, amp: 0.12, from: 2600 }); } },
  select: { dur: 0.45, takes: 1, rms: 0.075, room: 0.12, tuned: true, gap: 0.05, draw: (b, _r, sr) => { n(b, sr, 0, 72, 0.35); n(b, sr, 0.055, 79, 0.4); } },
  back: { dur: 0.4, takes: 1, rms: 0.065, room: 0.1, tuned: true, gap: 0.05, draw: (b, _r, sr) => { n(b, sr, 0, 74, 0.36); n(b, sr, 0.06, 67, 0.36); } },
  confirm: { dur: 0.9, takes: 1, rms: 0.09, room: 0.2, tuned: true, gap: 0.1, draw: (b, _r, sr) => { n(b, sr, 0, 67, 0.35); n(b, sr, 0.07, 72, 0.38); n(b, sr, 0.14, 76, 0.42); n(b, sr, 0.14, 88, 0.09, GLOCK); } },
  error: { dur: 0.36, takes: 1, rms: 0.075, room: 0.06, gap: 0.25, draw: (b, r, sr) => { strike(b, sr, 0, 250, 0.4, WOOD); strike(b, sr, 0.11, 205, 0.45, WOOD); thud(b, sr, r, 0, 120, 0.12, 0.08); thud(b, sr, r, 0.11, 100, 0.14, 0.09); } },

  // Building and decorating
  pickup: { dur: 0.24, takes: 3, rms: 0.07, room: 0.08, drift: 0.6, gap: 0.08, draw: (b, r, sr) => { hiss(b, sr, r, { dur: 0.15, amp: 0.3, attack: 0.03, from: 900, to: 2300, q: 0.8 }); strike(b, sr, 0.005, 420, 0.22, WOOD); glide(b, sr, { at: 0.02, dur: 0.12, from: 300, to: 520, amp: 0.12, attack: 0.02 }); } },
  place: { dur: 0.32, takes: 4, rms: 0.12, room: 0.14, drift: 0.8, gap: 0.08, draw: (b, r, sr, v) => { thud(b, sr, r, 0, 82 + v * 7, 0.6); strike(b, sr, 0.002, 300 + v * 34, 0.28, WOOD); strike(b, sr, 0.032, 360 + v * 20, 0.1, WOOD); } },
  rotate: { dur: 0.2, takes: 3, rms: 0.055, room: 0.06, drift: 0.5, gap: 0.05, draw: (b, _r, sr) => { for (let i = 0; i < 3; i++) strike(b, sr, i * 0.034, 1050 + i * 130, 0.24 + i * 0.05, WOOD); } },
  paint: { dur: 0.42, takes: 4, rms: 0.055, room: 0.08, drift: 1, gap: 0.14, draw: (b, r, sr, v) => { hiss(b, sr, r, { dur: 0.2, amp: 0.4, attack: 0.05, from: 1300 + v * 120, to: 3000, q: 0.8, curve: 1.4 }); hiss(b, sr, r, { at: 0.17, dur: 0.22, amp: 0.34, attack: 0.05, from: 2800, to: 1200, q: 0.8, curve: 1.6 }); } },
  crane: { dur: 1.9, takes: 2, rms: 0.075, room: 0.2, gap: 1, draw: (b, r, sr) => {
    glide(b, sr, { dur: 1.85, from: 74, to: 98, amp: 0.2, attack: 0.25, curve: 0.5, harmonics: [1, 0.6, 0.35, 0.3, 0.12, 0.1], vibrato: [11, 0.012] });
    for (let t = 0.08; t < 1.7; t += 0.085) { strike(b, sr, t + r() * 0.006, 1500 + r() * 160, 0.07, WOOD); }
    hiss(b, sr, r, { dur: 1.8, amp: 0.05, attack: 0.3, from: 700, to: 1100, q: 1.2, curve: 0.6 }); creak(b, sr, r, 0.5, 0.6, 520, 0.06); } },
  'crane-drop': { dur: 1.5, takes: 2, rms: 0.17, room: 0.24, gap: 0.3, draw: (b, r, sr) => {
    thud(b, sr, r, 0, 46, 0.9, 0.34); thud(b, sr, r, 0.05, 70, 0.35, 0.2); for (let i = 0; i < 6; i++) strike(b, sr, 0.012 + r() * 0.12, 180 + r() * 340, 0.2 * (1 - i * 0.12), WOOD);
    for (let i = 0; i < 5; i++) ring(b, sr, 0.06 + r() * 0.22, 1900 + r() * 1800, 0.022, 0.14); wash(b, sr, r, 0.12, 1.3, 0.16, 0.18); plips(b, sr, r, 0.3, 0.9, 8, 0.05); } },
  pack: { dur: 0.5, takes: 2, rms: 0.09, room: 0.1, drift: 0.5, gap: 0.1, draw: (b, r, sr) => { hiss(b, sr, r, { dur: 0.16, amp: 0.25, attack: 0.05, from: 2200, to: 900, q: 0.7 }); creak(b, sr, r, 0.08, 0.14, 430, 0.1); thud(b, sr, r, 0.24, 96, 0.45, 0.14); strike(b, sr, 0.242, 270, 0.3, WOOD); strike(b, sr, 0.3, 1700, 0.06, WOOD); } },
  hammer: { dur: 0.9, takes: 2, rms: 0.09, room: 0.18, drift: 0.5, gap: 0.5, draw: (b, r, sr) => { [0, 0.24, 0.48].forEach((t, i) => { thud(b, sr, r, t, 130, 0.25, 0.06); strike(b, sr, t, 560 + i * 45, 0.32, WOOD); ring(b, sr, t, 2700, 0.05, 0.08); }); } },
  'cast-off': { dur: 1.6, takes: 1, rms: 0.09, room: 0.2, gap: 1, draw: (b, r, sr) => { creak(b, sr, r, 0, 0.45, 300, 0.2); hiss(b, sr, r, { at: 0.35, dur: 0.4, amp: 0.3, attack: 0.1, from: 1400, to: 600, q: 0.7 }); thud(b, sr, r, 0.62, 110, 0.25); wash(b, sr, r, 0.7, 0.85, 0.32, 0.03); plips(b, sr, r, 0.8, 0.6, 7, 0.08); } },
  tow: { dur: 2.4, takes: 1, rms: 0.08, room: 0.16, gap: 2, draw: (b, r, sr) => { for (let t = 0, i = 0; t < 2.1; t += 0.115, i++) thud(b, sr, r, t, 62 + (i % 2) * 6, 0.5 * Math.min(1, t / 0.4 + 0.2, (2.3 - t) / 0.6), 0.09); hiss(b, sr, r, { dur: 2.3, amp: 0.16, attack: 0.5, from: 700, q: 0.5, curve: 0.8 }); } },

  // Water, wood and doors
  splash: { dur: 1.1, takes: 3, rms: 0.12, room: 0.2, drift: 1.5, gap: 0.15, draw: (b, r, sr) => { thud(b, sr, r, 0, 95, 0.3, 0.12); wash(b, sr, r, 0.01, 0.9, 0.6, 0.015); plips(b, sr, r, 0.1, 0.75, 14, 0.13); } },
  door: { dur: 0.75, takes: 2, rms: 0.09, room: 0.16, drift: 0.6, gap: 0.4, draw: (b, r, sr) => { strike(b, sr, 0, 1250, 0.18, WOOD); strike(b, sr, 0.035, 900, 0.16, WOOD); creak(b, sr, r, 0.08, 0.26, 640, 0.07); thud(b, sr, r, 0.44, 105, 0.5, 0.16); strike(b, sr, 0.442, 240, 0.26, WOOD); strike(b, sr, 0.475, 1400, 0.07, WOOD); } },
  knock: { dur: 0.75, takes: 2, rms: 0.12, room: 0.2, drift: 0.5, gap: 0.8, draw: (b, r, sr) => { [0, 0.17, 0.4].forEach((t, i) => { strike(b, sr, t, 215 + i * 6, 0.45, WOOD); thud(b, sr, r, t, 130, 0.35, 0.07); }); } },
  'step-wood': { dur: 0.16, takes: 6, rms: 0.08, room: 0.1, drift: 1.2, gap: 0.09, draw: (b, r, sr, v) => { thud(b, sr, r, 0, 84 + v * 6, 0.4, 0.07); strike(b, sr, 0.003, 205 + v * 19, 0.17, WOOD); hiss(b, sr, r, { at: 0.012, dur: 0.06, amp: 0.07, attack: 0.01, from: 1500, q: 0.6 }); } },
  wheel: { dur: 0.5, takes: 4, rms: 0.05, room: 0.08, drift: 0.8, gap: 0.2, draw: (b, r, sr) => { hiss(b, sr, r, { dur: 0.48, amp: 0.5, attack: 0.16, from: 260, q: 0.6, curve: 1.2 }); [0.1, 0.27].forEach((t) => { thud(b, sr, r, t + r() * 0.03, 120, 0.14, 0.05); strike(b, sr, t + 0.01, 260 + r() * 60, 0.05, WOOD); }); for (let i = 0; i < 3; i++) ring(b, sr, 0.05 + i * 0.13, 3100, 0.012, 0.03); } },
  creak: { dur: 0.8, takes: 4, rms: 0.045, room: 0.2, drift: 3, gap: 1, draw: (b, r, sr, v) => creak(b, sr, r, 0.02, 0.5 + r() * 0.2, 230 + v * 60, 0.3) },

  // Rewards and quests, in tune with the music
  chime: { dur: 1.5, takes: 1, rms: 0.08, room: 0.34, tuned: true, gap: 0.2, draw: (b, _r, sr) => { n(b, sr, 0, 79, 0.3, GLOCK); n(b, sr, 0.09, 84, 0.34, GLOCK); } },
  'quest-start': { dur: 2, takes: 1, rms: 0.1, room: 0.3, tuned: true, gap: 1, draw: (b, _r, sr) => { [[0, 67], [0.14, 72], [0.28, 74], [0.5, 79]].forEach(([t, m]) => { n(b, sr, t, m, 0.36); n(b, sr, t, m + 12, 0.08, GLOCK); }); n(b, sr, 0.5, 60, 0.26); } },
  'quest-step': { dur: 1.3, takes: 1, rms: 0.09, room: 0.28, tuned: true, gap: 0.5, draw: (b, _r, sr) => { [[0, 72], [0.11, 76], [0.22, 79]].forEach(([t, m]) => { n(b, sr, t, m, 0.34); n(b, sr, t, m + 12, 0.09, GLOCK); }); } },
  'quest-done': { dur: 3.4, takes: 1, rms: 0.13, room: 0.34, tuned: true, gap: 1.5, draw: (b, r, sr) => {
    // The street's own tune, turned into a fanfare
    [[0, 67], [0.2, 72], [0.4, 74], [0.6, 72], [0.8, 76]].forEach(([t, m]) => { n(b, sr, t, m, 0.34); n(b, sr, t, m + 12, 0.12, GLOCK); });
    [48, 55, 64, 67, 72, 76, 84].forEach((m, i) => n(b, sr, 1.12 + i * 0.03, m, 0.27, m > 80 ? GLOCK : [[1, 1, 1.6], [3.93, 0.12, 0.3]])); for (let i = 0; i < 7; i++) n(b, sr, 1.3 + i * 0.07, [84, 88, 91, 96, 91, 96, 100][i], 0.05 + r() * 0.02, GLOCK); } },
  shells: { dur: 0.7, takes: 4, rms: 0.07, room: 0.14, drift: 1, gap: 0.12, draw: (b, r, sr) => { for (let i = 0; i < 9; i++) { const f = 2300 + r() * 2600; strike(b, sr, r() ** 1.3 * 0.42, f, 0.16 * (0.5 + r() * 0.5), [[1, 1, 0.07], [1.63, 0.6, 0.05], [2.4, 0.3, 0.03]]); } hiss(b, sr, r, { dur: 0.3, amp: 0.05, attack: 0.03, from: 4200, q: 0.7 }); } },
  bell: { dur: 2.6, takes: 1, rms: 0.09, room: 0.36, gap: 0.6, draw: (b, _r, sr) => { strike(b, sr, 0, 880, 0.3, BELL); strike(b, sr, 0.28, 880, 0.22, BELL); } },
  lantern: { dur: 2.6, takes: 2, rms: 0.09, room: 0.42, tuned: true, gap: 0.3, draw: (b, r, sr) => { hiss(b, sr, r, { dur: 0.55, amp: 0.3, attack: 0.22, from: 420, to: 1100, q: 0.7, curve: 1.6 }); [72, 76, 79, 83, 88].forEach((m, i) => n(b, sr, 0.22 + i * 0.13, m, 0.24 - i * 0.02, [[1, 1, 1.5], [5.4, 0.08, 0.1]])); wash(b, sr, r, 0.9, 1, 0.06, 0.2); plips(b, sr, r, 1, 0.8, 5, 0.03); } },
  camera: { dur: 0.3, takes: 1, rms: 0.09, room: 0.06, gap: 0.2, draw: (b, r, sr) => { [0, 0.095].forEach((t, i) => { strike(b, sr, t, 1900 - i * 420, 0.3, WOOD); hiss(b, sr, r, { at: t, dur: 0.035, amp: 0.4, from: 3400 - i * 900, q: 0.7 }); }); } },
  // A house's flag changing
  'flag-sun': { dur: 1.7, takes: 1, rms: 0.07, room: 0.34, tuned: true, gap: 2, draw: (b, r, sr) => { flap(b, r, sr); [72, 76, 79].forEach((m, i) => n(b, sr, 0.2 + i * 0.1, m, 0.3)); } },
  'flag-heart': { dur: 1.9, takes: 1, rms: 0.07, room: 0.36, tuned: true, gap: 2, draw: (b, r, sr) => { flap(b, r, sr); [76, 74, 79, 84].forEach((m, i) => n(b, sr, 0.2 + i * 0.14, m, 0.26, GLOCK)); } },
  'flag-waves': { dur: 1.9, takes: 1, rms: 0.065, room: 0.34, tuned: true, gap: 2, draw: (b, r, sr) => { flap(b, r, sr); [76, 74, 69].forEach((m, i) => n(b, sr, 0.2 + i * 0.22, m, 0.28)); } },
  'flag-lightning': { dur: 1.5, takes: 1, rms: 0.08, room: 0.3, gap: 2, draw: (b, r, sr) => { flap(b, r, sr); [57, 58, 57].forEach((m, i) => n(b, sr, 0.2 + i * 0.1, m, 0.34)); hiss(b, sr, r, { at: 0.25, dur: 1.1, amp: 0.3, attack: 0.2, from: 160, to: 80, q: 0.6 }); } },

  // Creatures and people
  meow: { dur: 0.75, takes: 4, rms: 0.08, room: 0.14, drift: 1.5, gap: 0.6, draw: (b, r, sr, v) => { const p = 520 + v * 50, d = 0.45 + v * 0.06; throat(b, sr, r, { at: 0.01, dur: d, pitch: (t) => bump(t, p * 0.86, p * 1.3, 0.35), f1: (t) => bump(t, 420, 1050, 0.45), f2: (t) => 2500 - 1100 * t, amp: 0.7, breath: 0.05 }); } },
  purr: { dur: 1.8, takes: 2, rms: 0.045, room: 0.05, gap: 1.6, draw: (b, r, sr) => { for (let t = 0; t < 1.7; t += 1 / 25) { const inn = Math.sin(TAU * t / 1.8) > 0 ? 1 : 0.7; hiss(b, sr, r, { at: t, dur: 0.034, amp: 0.8 * inn * Math.min(1, t * 6, (1.75 - t) * 5), attack: 0.006, from: 190 + inn * 60, q: 0.9 }); } } },
  gull: { dur: 1.7, takes: 4, rms: 0.07, room: 0.4, drift: 1.5, gap: 0.5, draw: (b, r, sr, v) => { const calls = [2, 3, 4, 1][v % 4]; for (let i = 0; i < calls; i++) { const p = 1080 - i * 50 + r() * 60, d = calls === 1 ? 0.7 : 0.3; throat(b, sr, r, { at: 0.02 + i * 0.37, dur: d, pitch: (t) => bump(t, p * 0.72, p * 1.12, 0.22), f1: () => 1500, f2: (t) => 2900 - 500 * t, amp: 0.55, rough: 0.12, breath: 0.12 }); } } },
  cheer: { dur: 1.9, takes: 2, rms: 0.12, room: 0.3, drift: 0.4, gap: 1, draw: (b, r, sr) => {
    for (let i = 0; i < 9; i++) { const p = 150 * 2 ** (r() * 1.5); throat(b, sr, r, { at: r() * 0.16, dur: 0.75 + r() * 0.5, pitch: (t) => bump(t, p * 0.9, p * 1.35, 0.3), f1: (t) => bump(t, 480, 760, 0.5), f2: (t) => 1950 - 700 * t, amp: 0.22, rough: 0.03, breath: 0.06 }); }
    for (let i = 0; i < 26; i++) hiss(b, sr, r, { at: 0.15 + r() * 1.5, dur: 0.03, amp: 0.3 * (0.4 + r() * 0.6), from: 900 + r() * 1300, q: 1.1 }); } },

  // Things people do at home
  sizzle: { dur: 1.8, takes: 2, rms: 0.045, room: 0.06, gap: 1.2, draw: (b, r, sr) => { hiss(b, sr, r, { dur: 1.75, amp: 0.2, attack: 0.25, from: 5200, q: 0.5, curve: 1.1 }); for (let i = 0; i < 70; i++) hiss(b, sr, r, { at: r() * 1.55, dur: 0.004 + r() * 0.012, amp: 0.25 * r(), from: 2500 + r() * 5000, q: 1.5 }); } },
  'tap-water': { dur: 1.8, takes: 2, rms: 0.045, room: 0.1, gap: 1.2, draw: (b, r, sr) => { hiss(b, sr, r, { dur: 1.75, amp: 0.3, attack: 0.15, from: 1700, q: 0.4, curve: 0.8 }); plips(b, sr, r, 0.05, 1.5, 44, 0.09, 500, 1900); } },
  keys: { dur: 0.6, takes: 4, rms: 0.045, room: 0.05, drift: 0.7, gap: 0.4, draw: (b, r, sr) => { for (let t = 0, i = 0; i < 5; i++, t += 0.07 + r() * 0.06) { strike(b, sr, t, 1500 + r() * 500, 0.2, WOOD); thud(b, sr, r, t, 180, 0.06, 0.03); } } },
  page: { dur: 0.5, takes: 3, rms: 0.045, room: 0.06, drift: 1, gap: 0.6, draw: (b, r, sr) => { hiss(b, sr, r, { dur: 0.3, amp: 0.4, attack: 0.12, from: 2100, to: 4600, q: 0.7, curve: 1.3 }); hiss(b, sr, r, { at: 0.27, dur: 0.12, amp: 0.3, attack: 0.01, from: 3200, to: 1500, q: 0.7 }); } },
  cup: { dur: 0.6, takes: 4, rms: 0.05, room: 0.12, drift: 1, gap: 0.5, draw: (b, r, sr, v) => { strike(b, sr, 0, 2050 + v * 170, 0.2, [[1, 1, 0.28], [2.32, 0.5, 0.18], [4.1, 0.3, 0.08]]); strike(b, sr, 0.06 + r() * 0.03, 2350 + v * 90, 0.09, [[1, 1, 0.2], [2.5, 0.4, 0.1]]); strike(b, sr, 0.004, 420, 0.1, WOOD); } },
  cloth: { dur: 0.42, takes: 4, rms: 0.05, room: 0.05, drift: 1.2, gap: 0.12, draw: (b, r, sr) => { hiss(b, sr, r, { dur: 0.17, amp: 0.4, attack: 0.05, from: 1100, to: 2600, q: 0.6 }); hiss(b, sr, r, { at: 0.13, dur: 0.24, amp: 0.36, attack: 0.05, from: 2300, to: 800, q: 0.6 }); } },
  snip: { dur: 0.4, takes: 3, rms: 0.05, room: 0.06, drift: 0.8, gap: 0.4, draw: (b, r, sr) => { [0, 0.17].forEach((t) => { hiss(b, sr, r, { at: t, dur: 0.05, amp: 0.2, attack: 0.02, from: 3800, to: 6000, q: 1.2 }); strike(b, sr, t + 0.05, 3300 + r() * 300, 0.1, [[1, 1, 0.05], [1.7, 0.6, 0.04]]); }); } },
  dig: { dur: 0.6, takes: 3, rms: 0.055, room: 0.05, drift: 1, gap: 0.5, draw: (b, r, sr) => { hiss(b, sr, r, { dur: 0.22, amp: 0.4, attack: 0.05, from: 700, to: 1500, q: 0.5 }); for (let i = 0; i < 12; i++) hiss(b, sr, r, { at: 0.2 + r() * 0.25, dur: 0.012, amp: 0.2 * r(), from: 900 + r() * 1800 }); } },

  // The harbour, further off
  rigging: { dur: 1.3, takes: 4, rms: 0.035, room: 0.5, drift: 1, gap: 0.6, draw: (b, r, sr, v) => { let t = 0; for (let i = 0; i < 3 + v; i++) { strike(b, sr, t, 1720 + r() * 40, 0.2 * (0.5 + r() * 0.5), [[1, 1, 0.3], [2.71, 0.6, 0.2], [5.1, 0.3, 0.1]]); t += 0.13 + r() * 0.16; } } },
  buoy: { dur: 3.2, takes: 2, rms: 0.05, room: 0.7, drift: 0.3, gap: 2, draw: (b, _r, sr, v) => { strike(b, sr, 0, 392, 0.3, BELL); strike(b, sr, 0.62 + v * 0.2, 392, 0.2, BELL); } },
  horn: { dur: 3.4, takes: 1, rms: 0.06, room: 0.8, drift: 0.2, gap: 8, draw: (b, _r, sr) => { for (const f of [116.5, 146.8]) glide(b, sr, { dur: 2.8, from: f, to: f * 0.995, amp: 0.25, attack: 0.3, curve: 0.45, harmonics: [1, 0.7, 0.5, 0.3, 0.2, 0.1] }); filter(b, new Biquad('lp', sr, 620)); } },
  // A long roll from over the hills, and the kind that rattles the cups. Both are weight, not crack: nobody should jump.
  thunder: { dur: 7, takes: 3, rms: 0.09, room: 0.8, drift: 2, gap: 3, draw: (b, r, sr, v) => { rumble(b, sr, r, 0, 6.6, 0.8, 150, 6 + v); } },
  'thunder-near': { dur: 6.4, takes: 2, rms: 0.17, room: 0.6, drift: 1, gap: 4, draw: (b, r, sr) => {
    hiss(b, sr, r, { dur: 0.5, amp: 0.3, attack: 0.03, from: 1500, to: 260, q: 0.5, curve: 2.6 }); hiss(b, sr, r, { at: 0.12, dur: 0.6, amp: 0.26, attack: 0.05, from: 900, to: 180, q: 0.5, curve: 2.2 });
    glide(b, sr, { at: 0.02, dur: 1.5, from: 74, to: 36, amp: 0.5, attack: 0.05, curve: 2 }); rumble(b, sr, r, 0.1, 6.1, 1, 240, 7); } },
  fish: { dur: 0.7, takes: 3, rms: 0.045, room: 0.35, drift: 2, gap: 0.5, draw: (b, r, sr) => { glide(b, sr, { dur: 0.07, from: 300, to: 620, amp: 0.35, attack: 0.006 }); wash(b, sr, r, 0.03, 0.4, 0.2, 0.02); plips(b, sr, r, 0.1, 0.4, 5, 0.08); } },
};
function flap(b: Float32Array, r: Rand, sr: number): void { for (let i = 0; i < 3; i++) hiss(b, sr, r, { at: i * 0.085, dur: 0.09, amp: 0.3 - i * 0.07, attack: 0.02, from: 700, to: 420, q: 0.7 }); }

export function makeEffect(id: SoundId, take: number, rand: Rand): Sample {
  const e = EFFECTS[id], b = secs(SR, e.dur);
  e.draw(b, rand, SR, take); dcBlock(b); edges(b, SR, 0.0004, Math.min(0.06, e.dur * 0.2)); level([b], SR, e.rms * 1.6, 0.92);
  return { sr: SR, ch: [b] };
}
