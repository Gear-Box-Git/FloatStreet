import { hash, rng } from '@/core/util';
import { Biquad, dcBlock, edges, level, secs, TAU, type Sample } from './dsp';

/**
 * Harbour talk: a made-up language with real melody. The same word always comes out the same way,
 * so names become familiar. Voices are a buzzing source through throat-shaped filters.
 */
export interface VoiceShape { name: string; f0: number; /** Throat size: above 1 is smaller. */ size: number; breath: number; rough: number; pace: number; range: number; bright: number }
export const VOICES: Record<string, VoiceShape> = {
  'voice-warm': { name: 'Warm', f0: 196, size: 1.08, breath: 0.05, rough: 0.006, pace: 1, range: 1, bright: 0.5 },
  'voice-bright': { name: 'Bright', f0: 172, size: 1.04, breath: 0.03, rough: 0.004, pace: 1.12, range: 1.25, bright: 0.72 },
  'voice-gravel': { name: 'Gravel', f0: 148, size: 1.0, breath: 0.09, rough: 0.03, pace: 0.86, range: 0.85, bright: 0.45 },
  'voice-deep': { name: 'Deep', f0: 104, size: 0.9, breath: 0.03, rough: 0.008, pace: 0.9, range: 0.85, bright: 0.42 },
  'voice-soft': { name: 'Soft', f0: 214, size: 1.12, breath: 0.16, rough: 0.004, pace: 0.96, range: 0.8, bright: 0.3 },
  'voice-small': { name: 'Small', f0: 290, size: 1.3, breath: 0.05, rough: 0.005, pace: 1.16, range: 1.35, bright: 0.62 },
};
const MOODS: Record<string, { pitch: number; range: number; pace: number; breath: number; force: number }> = {
  neutral: { pitch: 1, range: 1, pace: 1, breath: 1, force: 1 }, happy: { pitch: 1.1, range: 1.4, pace: 1.08, breath: 1, force: 1.05 },
  sad: { pitch: 0.9, range: 0.55, pace: 0.8, breath: 1.7, force: 0.75 }, cross: { pitch: 1.03, range: 1.15, pace: 1.14, breath: 0.6, force: 1.3 },
  surprised: { pitch: 1.2, range: 1.7, pace: 1.05, breath: 1.2, force: 1.1 }, love: { pitch: 1.03, range: 1.05, pace: 0.86, breath: 2, force: 0.8 },
  tired: { pitch: 0.88, range: 0.6, pace: 0.76, breath: 1.9, force: 0.75 }, laugh: { pitch: 1.18, range: 1.3, pace: 1.25, breath: 1.8, force: 1 },
};
const VOWELS: [number, number, number][] = [[760, 1280, 2550], [540, 1820, 2500], [330, 2220, 2950], [500, 930, 2450], [350, 880, 2300], [520, 1450, 2450]];
type Kind = 'stop' | 'buzz' | 'hum' | 'slide' | 'hush' | 'breath' | 'none';
const CONSONANTS: { kind: Kind; /** Noise or starting formant. */ f: number; f2: number }[] = [
  { kind: 'stop', f: 900, f2: 900 }, { kind: 'stop', f: 3000, f2: 1700 }, { kind: 'stop', f: 1800, f2: 2100 }, { kind: 'buzz', f: 700, f2: 950 }, { kind: 'buzz', f: 2600, f2: 1750 },
  { kind: 'hum', f: 270, f2: 1050 }, { kind: 'hum', f: 280, f2: 1650 }, { kind: 'slide', f: 340, f2: 1150 }, { kind: 'slide', f: 300, f2: 750 }, { kind: 'slide', f: 300, f2: 2250 },
  { kind: 'hush', f: 5200, f2: 1700 }, { kind: 'hush', f: 2900, f2: 1900 }, { kind: 'breath', f: 1400, f2: 1300 }, { kind: 'none', f: 0, f2: 0 },
];
const LAUGH = 12;

interface Syllable { at: number; dur: number; onset: number; c: number; v: number; v2: number; hum: boolean; p0: number; p1: number; loud: number }
export interface Utterance { voice: VoiceShape; pitch: number; mood: string; syllables: Syllable[]; seconds: number; seed: number }
const LONGEST = 5.6;

/** Works out the rhythm and tune of a line. Quick, so the caller knows at once how long it will last. */
export function planSpeech(voiceId: string, pitch: number, text: string, moodId = 'neutral'): Utterance {
  const voice = VOICES[voiceId] ?? VOICES['voice-warm'], mood = MOODS[moodId] ?? MOODS.neutral, seed = hash(text), rand = rng(seed), laugh = moodId === 'laugh';
  const pace = voice.pace * mood.pace, base = 2 ** ((pitch - 0.5) * 0.9) * mood.pitch, syllables: Syllable[] = [];
  let at = 0.02;
  const phrases = text.match(/[^.!?,;:…]+[.!?,;:…]*/g) ?? [text];
  for (const phrase of phrases) {
    const end = /[?]/.test(phrase) ? '?' : /[!]/.test(phrase) ? '!' : /[.…]/.test(phrase) ? '.' : ',';
    const words = phrase.toLowerCase().normalize('NFD').match(/[a-z0-9]+(?:['’][a-z]+)?/g) ?? [];
    const list: { c: number; v: number; v2: number; hum: boolean; stress: boolean; tail: boolean }[] = [];
    for (const word of words) {
      const wr = rng(hash(word)), count = Math.min(4, Math.max(1, (word.replace(/e$/, '').match(/[aeiouy]+/g) ?? ['a']).length)), beat = word.length > 3 ? Math.floor(wr() * Math.min(2, count)) : -1;
      for (let i = 0; i < count; i++) {
        const v = Math.floor(wr() * VOWELS.length), glideTo = wr() < 0.22 ? Math.floor(wr() * VOWELS.length) : v;
        list.push(laugh ? { c: LAUGH, v: 0, v2: 0, hum: false, stress: i === 0, tail: i === count - 1 } : { c: Math.floor(wr() * CONSONANTS.length), v, v2: glideTo, hum: i === count - 1 && wr() < 0.28, stress: i === beat, tail: i === count - 1 });
      }
    }
    list.forEach((s, i) => {
      const k = list.length < 2 ? 1 : i / (list.length - 1), last = i === list.length - 1;
      let tune = 2.2 - 3.6 * k + (s.stress ? 2.6 : 0) + (rand() - 0.5) * 1.8;             // semitones: starts high, settles
      let slope = s.stress ? -0.8 : -0.3;
      if (last && end === '?') { tune += 3.5; slope = 5; } else if (last && end === '.') { tune -= 1.6; slope = -2.4; } else if (last && end === ',') slope = 1.4; else if (last && end === '!') { tune += 2; slope = -3; }
      const range = voice.range * mood.range, dur = (0.118 + (s.stress ? 0.045 : 0) + (last ? 0.075 : 0) + (s.hum ? 0.03 : 0) + rand() * 0.022) / pace;
      const onset = (s.c === 13 ? 0.012 : CONSONANTS[s.c].kind === 'hush' ? 0.06 : 0.042) / pace;
      syllables.push({ at, dur: dur + onset, onset, c: s.c, v: s.v, v2: s.v2, hum: s.hum, p0: voice.f0 * base * 2 ** (tune * range / 12), p1: voice.f0 * base * 2 ** ((tune + slope) * range / 12), loud: (s.stress ? 1.12 : 0.92) * (last ? 0.9 : 1) });
      at += dur + onset + (s.tail && !last ? 0.012 / pace : 0);
    });
    if (at > LONGEST) break;
    if (words.length) at += (end === ',' ? 0.12 : 0.24) / pace;
  }
  while (syllables.length && syllables.at(-1)!.at > LONGEST) syllables.pop();
  const last = syllables.at(-1);
  return { voice, pitch, mood: moodId in MOODS ? moodId : 'neutral', syllables, seconds: last ? last.at + last.dur + 0.08 : 0, seed };
}

export function makeSpeech(u: Utterance): Sample {
  const sr = 24000, out = secs(sr, Math.max(0.05, u.seconds)), rand = rng(u.seed ^ 0x5bd1), mood = MOODS[u.mood], V = u.voice;
  const f = [new Resonator(sr), new Resonator(sr), new Resonator(sr), new Resonator(sr)], noise = new Biquad('bp', sr, 3000, 0.9), keep = 0.3 + 0.55 * V.bright;
  let ph = 0, soft = 0, wob = 0, F1 = 500, F2 = 1500, F3 = 2500, sub = 0, si = 0;
  const breath = V.breath * mood.breath;
  let noiseF = 0, amp = 0, fric = 0, pitch = u.syllables[0]?.p0 ?? 200;
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    while (si < u.syllables.length - 1 && t >= u.syllables[si + 1].at) si++;
    const s = u.syllables[si], c = CONSONANTS[s?.c ?? 13];
    let wantAmp = 0, wantFric = 0, t1 = F1, t2 = F2, t3 = F3, nf = 3000, glideRate = 0.0035;
    if (s && t >= s.at && t < s.at + s.dur) {
      const x = t - s.at, k = Math.max(0, (x - s.onset) / (s.dur - s.onset)), v = VOWELS[s.v], w = VOWELS[s.v2];
      if (x < s.onset) {
        t1 = c.kind === 'hum' ? 270 : c.kind === 'none' ? v[0] : 300; t2 = c.f2 || v[1]; nf = c.f; glideRate = 0.008;
        if (c.kind === 'stop') wantFric = x > s.onset * 0.62 ? 0.9 : 0;
        else if (c.kind === 'buzz') { wantAmp = x > s.onset * 0.75 ? 0.5 : 0.12; wantFric = x > s.onset * 0.75 ? 0.3 : 0; }
        else if (c.kind === 'hum') wantAmp = 0.42; else if (c.kind === 'slide') wantAmp = 0.62;
        else if (c.kind === 'hush') wantFric = 0.42; else if (c.kind === 'breath') wantFric = 0.5; else wantAmp = 0.7;
      } else {
        const m = k * k * (3 - 2 * k), nasal = s.hum && k > 0.68;
        t1 = v[0] + (w[0] - v[0]) * m; t2 = v[1] + (w[1] - v[1]) * m; t3 = v[2];
        if (nasal) { t1 = 280; t2 = 1200; }
        wantAmp = (nasal ? 0.45 : 1) * (k > 0.86 ? 1 - (k - 0.86) * 3 : 1);
      }
      wantAmp *= s.loud; pitch += (s.p0 + (s.p1 - s.p0) * k - pitch) * 0.002;
    }
    F1 += (t1 - F1) * glideRate; F2 += (t2 - F2) * glideRate; F3 += (t3 - F3) * glideRate;
    amp += (wantAmp - amp) * (wantAmp > amp ? 0.006 : 0.004); fric += (wantFric - fric) * 0.012;
    if (i % 24 === 0) {
      f[0].set(F1 * V.size, 80); f[1].set(F2 * V.size, 110); f[2].set(F3 * V.size, 170); f[3].set(3500 * V.size, 260);
      if (Math.abs(nf - noiseF) > 1) noise.set((noiseF = nf), 0.9);
      wob += (rand() - 0.5 - wob) * 0.2;
    }
    // One puff of air per turn: opens slowly, shuts fast. The snap is what makes it bright.
    ph += pitch * (1 + V.rough * wob * 2 + 0.006 * Math.sin(TAU * 5.2 * t)) / sr;
    if (ph >= 1) { ph -= 1; sub = V.rough > 0.02 ? (rand() < 0.5 ? 0.62 : 1) : 1; }
    const open = 0.62, x = ph / open, puff = (x < 1 ? 2 * x - 3 * x * x : 0) * (sub || 1);
    soft += (puff - soft) * keep;
    const air = rand() * 2 - 1, src = soft * mood.force ** 0.5 + air * breath * 0.6 * (0.35 + (x < 1 ? 2.5 * x * x * (1 - x) : 0) * 1.6);
    const asp = c.kind === 'breath' ? fric * air * 0.5 : 0, voiced = src * amp + asp;
    const y = f[0].run(voiced) * 1 + f[1].run(voiced) * 0.9 + f[2].run(voiced) * 0.6 + f[3].run(voiced) * 0.4 * (0.5 + V.bright);
    out[i] = y * 0.5 + (c.kind === 'breath' ? 0 : noise.run(air) * fric * 0.2);
  }
  dcBlock(out); edges(out, sr, 0.004, 0.03); level([out], sr, 0.17 * Math.min(1.1, 0.75 + mood.force * 0.25), 0.88);
  return { sr, ch: [out] };
}
/** Two-pole resonance with equal height at any pitch. */
class Resonator {
  private a1 = 0; private a2 = 0; private g = 0; private y1 = 0; private y2 = 0;
  constructor(private sr: number) {}
  set(f: number, bw: number): void { const r = Math.exp(-Math.PI * bw / this.sr), w = TAU * Math.min(f, this.sr * 0.46) / this.sr; this.a1 = 2 * r * Math.cos(w); this.a2 = -r * r; this.g = (1 - r) * Math.sqrt(1 + r * r - 2 * r * Math.cos(2 * w)); }
  run(x: number): number { const y = this.g * x + this.a1 * this.y1 + this.a2 * this.y2; this.y2 = this.y1; this.y1 = y; return y; }
}
