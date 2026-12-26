import { Biquad, dcBlock, edges, filter, glide, hiss, hz, level, ring, seamless, secs, strike, TAU, type Rand, type Sample } from './dsp';

export const NOTE_SR = 32000;

export interface Instrument {
  /** Notes that are really made. Others are the nearest one, played a little faster or slower. */
  lo: number; hi: number; step: number;
  /** Mix: level, left/right, and how much goes to the room. */
  gain: number; pan: number; room: number;
  /** Held for as long as the note lasts (a reed), or left to ring (a string). */
  held: boolean;
  /** Seconds to fade once let go. */
  release: number; attack?: number;
  make(midi: number, sr: number, rand: Rand): Sample;
}

/** Plucked string: a burst of noise going round a delay line that dulls it a little each time. */
function pluck(f: number, sr: number, rand: Rand, dur: number, o: { bright: number; t60: number; where: number; soft: number }): Float32Array {
  const out = secs(sr, dur), damp = 0.5 * (1 - o.bright), period = sr / f - damp;
  let n = Math.floor(period), frac = period - n;
  if (frac < 0.2) { n--; frac++; }
  const c = (1 - frac) / (1 + frac), line = new Float32Array(n), g = 10 ** (-3 / (o.t60 * f));
  const shape = new Biquad('lp', sr, o.soft, 0.6);
  for (let i = 0; i < n; i++) line[i] = shape.run(rand() * 2 - 1);
  // Plucking part-way along the string takes out every nth harmonic.
  const gap = Math.max(1, Math.round(n * o.where)), pick = line.map((v, i) => v - line[(i - gap + n) % n]);
  let mean = 0; for (const v of pick) mean += v / n;
  for (let i = 0; i < n; i++) line[i] = pick[i] - mean;
  let last = 0, apX = 0, apY = 0;
  for (let i = 0, p = 0; i < out.length; i++) {
    const x = line[p]; out[i] = x;
    const lp = (1 - damp) * x + damp * last; last = x;
    const y = c * lp + apX - c * apY; apX = lp; apY = y;
    line[p] = y * g; p = p + 1 === n ? 0 : p + 1;
  }
  return out;
}
const one = (sr: number, buf: Float32Array, rms = 0.16): Sample => { dcBlock(buf); edges(buf, sr, 0.0008, 0.05); level([buf], sr, rms); return { sr, ch: [buf] }; };

/** Steady tone from a list of harmonics, long enough to loop. Several slightly mistuned layers beat like real reeds and bows. */
function sustain(midi: number, sr: number, rand: Rand, o: {
  harmonics: (h: number, f: number) => number; layers: readonly number[]; attack: number; breath?: [number, number]; vib?: [number, number, number]; rms?: number; trem?: [number, number]; loop?: number;
}): Sample {
  const loopFrom = 1.1, loopLen = o.loop ?? 2, dur = loopFrom + loopLen + 0.02, out = secs(sr, dur), f0 = hz(midi);
  const max = Math.min(40, Math.floor(sr * 0.42 / f0)), amps: number[] = [];
  for (let h = 1; h <= max; h++) amps.push(o.harmonics(h, f0 * h));
  for (const cents of o.layers) {
    // Whole beats inside the loop keep the seam silent.
    const f = Math.round(f0 * 2 ** (cents / 1200) * loopLen) / loopLen, size = 2048, wave = new Float32Array(size + 1);
    amps.forEach((a, i) => { if (Math.abs(a) < 1e-4) return; const ph = rand() * TAU; for (let k = 0; k <= size; k++) wave[k] += a * Math.sin(ph + TAU * (i + 1) * k / size); });
    let ph = rand();
    for (let i = 0; i < out.length; i++) {
      const t = i / sr; let k = f;
      if (o.vib) k *= 1 + o.vib[1] * Math.min(1, Math.max(0, (t - o.vib[2]) / 0.4)) * Math.sin(TAU * o.vib[0] * t);
      ph += k / sr; ph -= Math.floor(ph);
      const x = ph * size, j = x | 0; out[i] += wave[j] + (wave[j + 1] - wave[j]) * (x - j);
    }
  }
  if (o.breath) { const bp = new Biquad('bp', sr, Math.min(o.breath[0], sr * 0.4), 0.8), a = o.breath[1] * o.layers.length; for (let i = 0; i < out.length; i++) out[i] += bp.run(rand() * 2 - 1) * a * (1 + 2 * Math.exp(-i / sr / 0.05)); }
  if (o.trem) for (let i = 0; i < out.length; i++) out[i] *= 1 - o.trem[1] * (0.5 + 0.5 * Math.sin(TAU * o.trem[0] * i / sr));
  const a = o.attack * sr; for (let i = 0; i < a; i++) { const t = i / a; out[i] *= t * t * (3 - 2 * t); }
  const loop = seamless([out], sr, loopFrom, loopFrom + loopLen, 0.35);
  level([out], sr, o.rms ?? 0.13);
  return { sr, ch: [out], loop };
}

const drum = (gain: number, pan: number, room: number, dur: number, draw: (b: Float32Array, sr: number, r: Rand) => void, rms = 0.14): Instrument => ({
  lo: 60, hi: 60, step: 1, gain, pan, room, held: false, release: 0.2,
  make: (_m, sr, r) => { const b = secs(sr, dur); draw(b, sr, r); return one(sr, b, rms); },
});

export const INSTRUMENTS = {
  /** Nylon-string guitar, the harbour's own sound. */
  guitar: { lo: 40, hi: 79, step: 3, gain: 0.62, pan: -0.28, room: 0.22, held: false, release: 0.28,
    make(m, sr, r) {
      const b = pluck(hz(m), sr, r, 2.6, { bright: 0.3, t60: 4.2 - (m - 40) * 0.055, where: 0.19, soft: 2600 });
      filter(b, new Biquad('peak', sr, 110, 1.6, 4), new Biquad('peak', sr, 215, 1.8, 4), new Biquad('peak', sr, 430, 1.6, 2), new Biquad('peak', sr, 2600, 0.8, -3));
      return one(sr, b);
    } },
  /** Small and bright, for daytime strumming. */
  uke: { lo: 60, hi: 84, step: 3, gain: 0.4, pan: 0.34, room: 0.18, held: false, release: 0.12,
    make(m, sr, r) {
      const b = pluck(hz(m), sr, r, 1.3, { bright: 0.22, t60: 1.5, where: 0.24, soft: 3400 });
      filter(b, new Biquad('peak', sr, 420, 1.4, 5), new Biquad('peak', sr, 900, 1.6, 3), new Biquad('hp', sr, 180));
      return one(sr, b);
    } },
  /** Upright piano with felt over the strings. */
  piano: { lo: 36, hi: 88, step: 4, gain: 0.6, pan: 0.12, room: 0.26, held: false, release: 0.35,
    make(m, sr, r) {
      const f = hz(m), b = secs(sr, 3.4), stiff = 0.00035 * 2 ** ((m - 60) / 18), life = 5.5 * 2 ** (-(m - 48) / 20);
      for (let h = 1; h <= 14; h++) {
        const fh = f * h * Math.sqrt(1 + stiff * h * h), a = Math.exp(-0.46 * (h - 1)) * Math.exp(-fh / 3600) * (h % 7 === 0 ? 0.3 : 1), t = Math.max(0.12, life / (1 + 0.42 * (h - 1)));
        for (const c of [-0.6, 0.7]) { ring(b, sr, 0, fh * 2 ** (c / 1200), a * 0.32, t, r() * TAU); ring(b, sr, 0, fh * 2 ** (c / 1200), a * 0.34, t * 0.28, r() * TAU); }
      }
      hiss(b, sr, r, { dur: 0.05, amp: 0.1, from: 380, q: 0.9 }); hiss(b, sr, r, { dur: 0.018, amp: 0.05, from: 1700, q: 0.8 });
      edges(b, sr, 0.004, 0.05); return one(sr, b);
    } },
  marimba: { lo: 48, hi: 91, step: 4, gain: 0.52, pan: 0.2, room: 0.2, held: false, release: 0.3,
    make(m, sr, r) {
      const b = secs(sr, 1.5), life = 1.5 * 2 ** (-(m - 60) / 16);
      strike(b, sr, 0, hz(m), 0.5, [[1, 1, life], [3.93, 0.2, life * 0.3], [9.4, 0.07, life * 0.12]]);
      hiss(b, sr, r, { dur: 0.02, amp: 0.12, from: 900, q: 0.8 }); edges(b, sr, 0.0015, 0.05); return one(sr, b);
    } },
  /** Thumb piano: soft, close and slightly buzzy. */
  kalimba: { lo: 55, hi: 91, step: 4, gain: 0.46, pan: -0.16, room: 0.32, held: false, release: 0.5,
    make(m, sr, r) {
      const b = secs(sr, 2), life = 2.1 * 2 ** (-(m - 60) / 22);
      strike(b, sr, 0, hz(m), 0.5, [[1, 1, life], [2.0, 0.09, life * 0.5], [5.4, 0.13, 0.16], [8.7, 0.05, 0.08]]);
      hiss(b, sr, r, { dur: 0.012, amp: 0.1, from: 2400, q: 0.7 }); edges(b, sr, 0.001, 0.05); return one(sr, b);
    } },
  glock: { lo: 67, hi: 100, step: 5, gain: 0.2, pan: 0.38, room: 0.42, held: false, release: 0.6,
    make(m, sr, r) {
      const b = secs(sr, 2.2), life = 2.4 * 2 ** (-(m - 72) / 24);
      strike(b, sr, 0, hz(m), 0.5, [[1, 1, life], [2.76, 0.28, life * 0.4], [5.4, 0.12, life * 0.2]]);
      hiss(b, sr, r, { dur: 0.006, amp: 0.05, from: 5000, q: 0.7 }); return one(sr, b, 0.14);
    } },
  /** Metal bars with a slow turn in them, for the small hours. */
  vibes: { lo: 50, hi: 86, step: 4, gain: 0.46, pan: 0.22, room: 0.38, held: false, release: 0.7,
    make(m, sr, r) {
      const b = secs(sr, 3.6), life = 4.4 * 2 ** (-(m - 60) / 24);
      strike(b, sr, 0, hz(m), 0.5, [[1, 1, life], [3.99, 0.16, life * 0.35], [9.9, 0.03, 0.2]]);
      for (let i = 0; i < b.length; i++) b[i] *= 1 - 0.22 * (0.5 - 0.5 * Math.cos(TAU * 4.1 * i / sr));
      hiss(b, sr, r, { dur: 0.02, amp: 0.04, from: 700 }); edges(b, sr, 0.003, 0.05); return one(sr, b);
    } },
  bass: { lo: 28, hi: 55, step: 3, gain: 0.72, pan: 0, room: 0.08, held: false, release: 0.12,
    make(m, sr, r) {
      const f = hz(m), b = secs(sr, 1.8), life = 2 * 2 ** (-(m - 36) / 30);
      [1, 0.62, 0.4, 0.2, 0.11, 0.06, 0.035].forEach((a, i) => { ring(b, sr, 0, f * (i + 1) * (1 + 0.0002 * i * i), a * 0.4, life / (1 + i * 0.55), i * 0.9); });
      hiss(b, sr, r, { dur: 0.04, amp: 0.16, from: 300, q: 0.7 }); hiss(b, sr, r, { dur: 0.014, amp: 0.04, from: 1300, q: 0.7 });
      edges(b, sr, 0.005, 0.05); return one(sr, b, 0.2);
    } },
  /** Squeezebox: two reeds a shade apart. */
  concertina: { lo: 52, hi: 86, step: 4, gain: 0.34, pan: 0.26, room: 0.24, held: true, release: 0.1, attack: 0.03,
    make: (m, sr, r) => sustain(m, sr, r, { layers: [-3.5, 4], attack: 0.045, trem: [1, 0.08], harmonics: (h, f) => (h % 2 ? 1 : 0.62) / h ** 0.95 * Math.exp(-f / 2600) * (1 + 0.6 * Math.exp(-(((f - 1100) / 500) ** 2))) }) },
  whistle: { lo: 67, hi: 95, step: 4, gain: 0.3, pan: -0.1, room: 0.36, held: true, release: 0.09, attack: 0.02,
    make: (m, sr, r) => sustain(m, sr, r, { layers: [0], attack: 0.05, vib: [5, 0.0045, 0.28], breath: [hz(m) * 2, 0.045], harmonics: (h) => [1, 0.22, 0.1, 0.03, 0.012][h - 1] ?? 0 }) },
  clarinet: { lo: 50, hi: 86, step: 4, gain: 0.36, pan: -0.18, room: 0.3, held: true, release: 0.1, attack: 0.03,
    make: (m, sr, r) => sustain(m, sr, r, { layers: [0], attack: 0.06, vib: [4.5, 0.0022, 0.5], breath: [1500, 0.012], harmonics: (h, f) => (h % 2 ? 1 : 0.09 + 0.012 * h) / h ** 1.05 * Math.exp(-f / 2300) }) },
  strings: { lo: 43, hi: 84, step: 5, gain: 0.26, pan: 0, room: 0.5, held: true, release: 0.6, attack: 0.35,
    make: (m, sr, r) => sustain(m, sr, r, { layers: [-9, -3.5, 2, 8], attack: 0.3, vib: [5, 0.0018, 0.3], harmonics: (h, f) => 1 / h * Math.exp(-f / 1500), loop: 4, rms: 0.12 }) },
  /** A low hum of air and wood under quiet pieces. */
  hum: { lo: 43, hi: 76, step: 6, gain: 0.26, pan: 0, room: 0.5, held: true, release: 0.9, attack: 0.6,
    make: (m, sr, r) => sustain(m, sr, r, { layers: [-5, 5], attack: 0.5, breath: [700, 0.02], harmonics: (h) => [1, 0.3, 0.12, 0.03][h - 1] ?? 0, loop: 4, rms: 0.12 }) },

  kick: drum(0.5, 0, 0.06, 0.35, (b, sr, r) => { glide(b, sr, { dur: 0.28, from: 105, to: 52, amp: 0.8, curve: 2 }); hiss(b, sr, r, { dur: 0.02, amp: 0.08, from: 700 }); }),
  brush: drum(0.22, 0.14, 0.14, 0.24, (b, sr, r) => hiss(b, sr, r, { dur: 0.17, amp: 0.7, attack: 0.012, from: 3600, to: 2600, q: 0.5, curve: 2.6 })),
  sweep: drum(0.12, 0.1, 0.16, 0.6, (b, sr, r) => hiss(b, sr, r, { dur: 0.5, amp: 0.4, attack: 0.2, from: 2400, to: 4600, q: 0.6, curve: 1.5 })),
  shaker: drum(0.13, -0.36, 0.1, 0.12, (b, sr, r) => hiss(b, sr, r, { dur: 0.085, amp: 0.6, attack: 0.022, from: 6800, q: 0.8, curve: 2 })),
  block: drum(0.2, 0.42, 0.18, 0.2, (b, sr) => strike(b, sr, 0, 830, 0.6, [[1, 1, 0.09], [2.42, 0.4, 0.05], [4.1, 0.12, 0.02]])),
  hand: drum(0.42, -0.1, 0.14, 0.3, (b, sr, r) => { glide(b, sr, { dur: 0.22, from: 190, to: 128, amp: 0.7, curve: 2.4 }); hiss(b, sr, r, { dur: 0.03, amp: 0.25, from: 900, q: 0.6 }); }),
  slap: drum(0.24, -0.1, 0.18, 0.2, (b, sr, r) => { strike(b, sr, 0, 330, 0.3, [[1, 1, 0.1], [1.7, 0.7, 0.07], [2.9, 0.4, 0.04]]); hiss(b, sr, r, { dur: 0.05, amp: 0.4, from: 2100, q: 0.6 }); }),
  tambourine: drum(0.13, 0.4, 0.22, 0.3, (b, sr, r) => { for (let i = 0; i < 9; i++) ring(b, sr, r() * 0.02, 5200 + r() * 6500, 0.1, 0.1 + r() * 0.14); hiss(b, sr, r, { dur: 0.1, amp: 0.2, from: 7000, q: 0.6 }); }),
  triangle: drum(0.09, 0.45, 0.4, 1.2, (b, sr) => strike(b, sr, 0, 2640, 0.4, [[1, 1, 1.1], [1.51, 0.5, 0.9], [2.2, 0.5, 0.7], [3.1, 0.3, 0.5]])),
} satisfies Record<string, Instrument>;
export type InstrumentId = keyof typeof INSTRUMENTS;
export const instrument = (id: InstrumentId): Instrument => INSTRUMENTS[id];
/** The note that is really made for this one. */
export function nearestNote(id: InstrumentId, midi: number): number {
  const i = INSTRUMENTS[id];
  return Math.min(i.hi, i.lo + Math.max(0, Math.round((midi - i.lo) / i.step)) * i.step);
}
