import { afterEach, describe, expect, it } from 'vitest';
import { newGame } from '@/app/newGame';
import { forecast, isWet, pretend, spellsOn, weatherAt } from './weather';

const base = newGame();
const at = (seed: number, day: number, minute: number, weather?: 'all' | 'calm' | 'fine') => ({ ...base, seed, clock: { ...base.clock, day, minute }, settings: { ...base.settings, weather } });
const SEEDS = Array.from({ length: 60 }, (_, i) => i * 7919 + 3);

describe('weather', () => {
  afterEach(() => pretend(null));
  it('gives every week one storm and two or three wet days, and leaves Lantern Night alone', () => {
    for (const seed of SEEDS) for (let w = 0; w < 6; w++) {
      const all = Array.from({ length: 7 }, (_, d) => spellsOn(at(seed, 0, 0), w * 7 + d)).flat();
      expect(all.filter((p) => p.kind === 'storm')).toHaveLength(1);
      expect(all.length).toBeGreaterThanOrEqual(3); expect(all.length).toBeLessThanOrEqual(4);
      expect(all.some((p) => p.day % 7 === 5)).toBe(false);
      for (const p of all) { expect(p.from).toBeGreaterThanOrEqual(400); expect(p.to).toBeLessThan(1400); }
    }
  });
  it('rains on the second day of a new game, with a storm by the fifth', () => {
    for (const seed of SEEDS) {
      expect(spellsOn(at(seed, 0, 0), 5)).toEqual([]);
      expect(spellsOn(at(seed, 0, 0), 6).map((p) => p.kind)).toEqual(['rain']);
      expect([7, 8, 9].flatMap((d) => spellsOn(at(seed, 0, 0), d)).some((p) => p.kind === 'storm')).toBe(true);
    }
  });
  it('comes and goes smoothly, cloud first, and is the same every time it is asked', () => {
    const wrong: string[] = [];
    for (const seed of SEEDS.slice(0, 12)) for (let day = 6; day < 13; day++) {
      let was = weatherAt(at(seed, day, 0));
      for (let m = 0; m < 1440; m++) {
        const now = weatherAt(at(seed, day, m));
        for (const k of ['rain', 'wind', 'cloud', 'storm'] as const) if (!(now[k] >= 0 && now[k] <= 1 && Math.abs(now[k] - was[k]) < 0.08)) wrong.push(`${k} ${day} ${m}`);
        if (now.rain > 0.1 && now.cloud < 0.3) wrong.push(`no cloud ${day} ${m}`);
        was = now;
      }
      expect(was).toEqual(weatherAt(at(seed, day, 1439)));
    }
    expect(wrong).toEqual([]);
  });
  it('does as the settings ask', () => {
    for (const seed of SEEDS) for (let day = 6; day < 20; day++) {
      expect(spellsOn(at(seed, 0, 0, 'fine'), day)).toEqual([]);
      expect(spellsOn(at(seed, 0, 0, 'calm'), day).some((p) => p.kind === 'storm')).toBe(false);
      expect(spellsOn(at(seed, 0, 0, 'calm'), day)).toHaveLength(spellsOn(at(seed, 0, 0), day).length);
    }
  });
  it('is forecast in words, and the forecast is right', () => {
    for (const seed of SEEDS.slice(0, 20)) for (let day = 5; day < 15; day++) for (let m = 0; m < 1440; m += 30) {
      const s = at(seed, day, m), f = forecast(s);
      expect(f.text).not.toMatch(/undefined|NaN/); expect(f.text.length).toBeLessThan(48);
      if (isWet(s)) expect(f.icon).toMatch(/rain|storm/);
      if (f.text === 'Dry, and staying dry') for (let k = 1; k <= 3; k++) expect(spellsOn(s, day + k)).toEqual([]);
    }
  });
});
