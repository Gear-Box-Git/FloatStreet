import { Biquad, hiss, level, ring, seamless, secs, glide, type Rand, type Sample } from './dsp';

/** Long stereo beds that repeat without a seam. */
export const BEDS = ['water', 'wind', 'crickets', 'night-water', 'rain', 'rain-roof'] as const;
export type BedId = (typeof BEDS)[number];
const SR = 24000;

export function makeBed(id: BedId, rand: Rand): Sample {
  const len = id === 'crickets' ? 9 : 16, lead = 1.5, dur = lead + len;
  const ch = [secs(SR, dur), secs(SR, dur)];
  if (id === 'water' || id === 'night-water') {
    const calm = id === 'night-water', shared = drift(dur, 2.6, rand);
    ch.forEach((c) => {
      const own = drift(dur, 1.4, rand), low = new Biquad('bp', SR, calm ? 260 : 340, 0.5), mid = new Biquad('bp', SR, calm ? 620 : 900, 0.6), high = new Biquad('bp', SR, 2600, 0.6), dull = new Biquad('lp', SR, calm ? 700 : 1000, 0.6);
      for (let i = 0; i < c.length; i++) {
        const t = i / SR, s = shared(t) * 0.6 + own(t) * 0.4, x = rand() * 2 - 1;
        c[i] = dull.run(low.run(x) * (0.08 + 0.26 * s) + mid.run(x) * 0.24 * s * s) + high.run(x) * (calm ? 0.008 : 0.025) * s ** 3;
      }
    });
    // Slaps and bubbles where the water meets the hulls
    for (let t = 0.2; t < dur - 0.6; t += (calm ? 0.5 : 0.3) + rand() * (calm ? 1.3 : 0.7)) {
      const p = rand(), near = 0.4 + rand() * 0.6;
      for (const [c, g] of [[ch[0], Math.cos(p * Math.PI / 2)], [ch[1], Math.sin(p * Math.PI / 2)]] as const) {
        const r2 = rand;
        hiss(c, SR, r2, { at: t, dur: 0.14 + near * 0.22, amp: 0.85 * near * g, attack: 0.03, from: 820, to: 320, q: 0.9 });
        hiss(c, SR, r2, { at: t + 0.16 + near * 0.1, dur: 0.3, amp: 0.34 * near * g, attack: 0.09, from: 480, to: 900, q: 0.8 });
      }
      for (let k = 0; k < 1 + rand() * 4; k++) { const f = 330 * 2 ** (rand() * 1.6), at = t + 0.05 + rand() * 0.35, d = 0.03 + rand() * 0.06, a = 0.3 * near * rand(); glide(ch[0], SR, { at, dur: d, from: f, to: f * 1.5, amp: a * Math.cos(p * Math.PI / 2), attack: 0.005 }); glide(ch[1], SR, { at, dur: d, from: f, to: f * 1.5, amp: a * Math.sin(p * Math.PI / 2), attack: 0.005 }); }
    }
  } else if (id === 'wind') {
    const shared = drift(dur, 3.2, rand);
    ch.forEach((c) => { const own = drift(dur, 2.2, rand), a = new Biquad('bp', SR, 300, 0.7), b = new Biquad('lp', SR, 500, 0.7); for (let i = 0; i < c.length; i++) { const s = shared(i / SR) * 0.7 + own(i / SR) * 0.3; if (i % 64 === 0) a.set(240 + 420 * s, 1.1); c[i] = b.run(a.run(rand() * 2 - 1)) * (0.25 + 0.75 * s); } });
  } else if (id === 'rain') {
    // Thousands of drops too small to tell apart, and a few close by that are not.
    const shared = drift(dur, 2.4, rand);
    ch.forEach((c) => { const own = drift(dur, 1.7, rand), body = new Biquad('bp', SR, 1500, 0.35), air = new Biquad('hp', SR, 3800, 0.5), top = new Biquad('lp', SR, 8200, 0.6); for (let i = 0; i < c.length; i++) { const s = 0.72 + 0.28 * (shared(i / SR) * 0.6 + own(i / SR) * 0.4), x = rand() * 2 - 1; c[i] = (body.run(x) * 0.3 + top.run(air.run(x)) * 0.2) * s; } });
    for (let t = 0.05; t < dur - 0.2; t += 0.004 + rand() * 0.03) { const p = rand(), a = 0.05 + 0.22 * rand() ** 4, f = 1300 + 3600 * rand(); ring(ch[0], SR, t, f, a * Math.cos(p * Math.PI / 2), 0.012 + rand() * 0.02); ring(ch[1], SR, t, f, a * Math.sin(p * Math.PI / 2), 0.012 + rand() * 0.02); }
  } else if (id === 'rain-roof') {
    // The sound of being indoors: soft knocks on boards overhead.
    ch.forEach((c) => { const a = new Biquad('lp', SR, 620, 0.6); for (let i = 0; i < c.length; i++) c[i] = a.run(rand() * 2 - 1) * 0.3; });
    for (let t = 0.02; t < dur - 0.2; t += 0.003 + rand() * 0.022) { const p = rand(), a = 0.08 + 0.4 * rand() ** 3, f = 190 + 520 * rand(); ring(ch[0], SR, t, f, a * Math.cos(p * Math.PI / 2), 0.03 + rand() * 0.04); ring(ch[1], SR, t, f, a * Math.sin(p * Math.PI / 2), 0.03 + rand() * 0.04); }
  } else {
    // Three crickets on the far bank, each with its own beat and place
    for (const [f, every, p, a] of [[4150, 0.9, 0.2, 0.5], [4420, 1.125, 0.75, 0.4], [3880, 1.5, 0.5, 0.3]] as const) for (let t = 0.05; t < dur; t += every) for (let k = 0; k < 3; k++) {
      const v = a * (0.8 + rand() * 0.2); ring(ch[0], SR, t + k * 0.045, f, v * Math.cos(p * Math.PI / 2), 0.05); ring(ch[1], SR, t + k * 0.045, f, v * Math.sin(p * Math.PI / 2), 0.05);
    }
  }
  const loop = seamless(ch, SR, lead, lead + len, id === 'crickets' ? 0.02 : 1.2, id !== 'crickets');
  level(ch, SR, 0.12, 0.8);
  return { sr: SR, ch, loop };
}
/** Slow wandering between 0 and 1. */
function drift(dur: number, every: number, rand: Rand): (t: number) => number {
  const pts = Array.from({ length: Math.ceil(dur / every) + 3 }, () => rand());
  return (t) => { const x = t / every, i = x | 0, k = x - i, s = k * k * (3 - 2 * k); return pts[i] + (pts[i + 1] - pts[i]) * s; };
}

/** The room everything is heard in: a boathouse with the doors open. */
export function makeRoom(rand: Rand, sr: number): Sample {
  const ch = [0, 1].map(() => {
    const b = secs(sr, 1.9), lp = new Biquad('lp', sr, 6500, 0.6), hp = new Biquad('hp', sr, 220, 0.6);
    for (let i = 0; i < b.length; i++) { const t = i / sr; if (i % 64 === 0) lp.set(6500 * Math.exp(-t * 1.6) + 700, 0.6); b[i] = hp.run(lp.run(rand() * 2 - 1)) * Math.exp(-t * 3.7) * Math.min(1, t / 0.012) * Math.min(1, (1.9 - t) / 0.2); }
    for (let k = 0; k < 9; k++) b[Math.round((0.011 + rand() * 0.055) * sr)] += (rand() - 0.5) * 0.9;
    return b;
  });
  let e = 0; for (const c of ch) for (const v of c) e += v * v / 2;
  const g = 1 / Math.sqrt(e); for (const c of ch) for (let i = 0; i < c.length; i++) c[i] *= g;
  return { sr, ch };
}
