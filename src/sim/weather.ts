/**
 * What the sky is doing. It follows from the save's seed and the clock, so nothing about it is saved:
 * a game opened again finds the same shower half way through, and the forecast is never wrong.
 */
import type { GameState } from '@/core/types';
import { clamp, hash, rng } from '@/core/util';
import { dayName, tideName } from './clock';

export type SkyKind = 'dry' | 'rain' | 'storm';
export interface Weather {
  kind: SkyKind;
  /** All 0..1. Cloud comes over before the rain and clears after it. */
  rain: number; wind: number; cloud: number;
  /** How near the thunder is. */
  storm: number;
}
/** One stretch of wet weather, in minutes of its day. */
export interface Spell { day: number; from: number; to: number; kind: 'rain' | 'storm'; /** 0..1 */ heavy: number }
export const DRY: Readonly<Weather> = { kind: 'dry', rain: 0, wind: 0, cloud: 0, storm: 0 };

const LANTERN_DAY = 5, LEAD = 50, RISE = 22, FALL = 32;
const weeks = new Map<string, Spell[]>();
/**
 * A week has one storm and two or three wet days. Never on a Saturday: that is Lantern Night, and
 * paper lanterns do not care for rain. The first wet day comes on the second day of a new game.
 */
function week(seed: number, n: number): Spell[] {
  const key = `${seed}:${n}`, had = weeks.get(key);
  if (had) return had;
  const r = rng(seed ^ hash(`weather ${n}`)), days = [0, 1, 2, 3, 4, 6].map((d) => ({ d, k: r() })).sort((a, b) => a.k - b.k).map((x) => x.d);
  // Nobody should wait a fortnight for their first storm.
  const storm = n === 1 ? Math.floor(r() * 3) : days.find((d) => d < 5)!, wet = days.filter((d) => d !== storm).slice(0, r() < 0.5 ? 2 : 3), out: Spell[] = [];
  if (n === 0 && !wet.includes(6)) wet[0] = 6;
  const at = (lo: number, hi: number) => Math.round(lo + r() * (hi - lo));
  const from = at(800, 1080);
  out.push({ day: n * 7 + storm, kind: 'storm', from, to: from + at(170, 250), heavy: 1 });
  for (const d of wet) {
    const start = n === 0 && d === 6 ? at(640, 760) : at(420, 1080);
    out.push({ day: n * 7 + d, kind: 'rain', from: start, to: start + at(110, 260), heavy: 0.4 + r() * 0.4 });
  }
  out.sort((a, b) => a.day - b.day);
  if (weeks.size > 24) weeks.clear();
  weeks.set(key, out);
  return out;
}

let pretended: SkyKind | null = null;
/** For tests and pictures: this weather and no other, until told null. */
export const pretend = (k: SkyKind | null): void => { pretended = k; };
const FULL: Record<SkyKind, Weather> = { dry: DRY, rain: { kind: 'rain', rain: 0.6, wind: 0.35, cloud: 0.85, storm: 0 }, storm: { kind: 'storm', rain: 1, wind: 1, cloud: 1, storm: 1 } };

type Told = Pick<GameState, 'seed' | 'clock' | 'settings'>;
/** Wet weather due on a day, as the player has asked for it. */
export function spellsOn(s: Readonly<Told>, day: number): Spell[] {
  const want = s.settings.weather ?? 'all';
  if (want === 'fine' || day < 0 || ((day % 7) + 7) % 7 === LANTERN_DAY) return [];
  return week(s.seed, Math.floor(day / 7)).filter((p) => p.day === day).map((p) => (want === 'calm' && p.kind === 'storm' ? { ...p, kind: 'rain', heavy: 0.6 } : p));
}
const ease = (t: number): number => { const k = clamp(t); return k * k * (3 - 2 * k); };
export function weatherAt(s: Readonly<Told>): Weather {
  if (pretended) return FULL[pretended];
  const { day, minute } = s.clock;
  for (const p of spellsOn(s, day)) {
    if (minute < p.from - LEAD || minute > p.to + LEAD) continue;
    const on = ease((minute - p.from) / RISE) * ease((p.to - minute) / FALL), over = ease((minute - p.from + LEAD) / LEAD) * ease((p.to + LEAD - minute) / LEAD), storm = p.kind === 'storm';
    return { kind: on > 0.02 ? p.kind : 'dry', rain: on * p.heavy, wind: (storm ? 1 : 0.2 + p.heavy * 0.3) * (storm ? over : on), cloud: over * (storm ? 1 : 0.6 + p.heavy * 0.3), storm: storm ? ease((minute - p.from - 12) / 30) * ease((p.to - 25 - minute) / 30) : 0 };
  }
  return DRY;
}
/** Wet enough to mind. */
export const isWet = (s: Readonly<Told>): boolean => weatherAt(s).rain > 0.12;

/** What an old salt would tell you: now, later today, or tomorrow. */
export function forecast(s: Readonly<Told>): { icon: 'sun' | 'cloud' | 'rain' | 'storm'; text: string } {
  if (pretended) return { icon: pretended === 'dry' ? 'sun' : pretended, text: { dry: 'Dry', rain: 'Raining', storm: 'Stormy' }[pretended] };
  const { day, minute } = s.clock, now = weatherAt(s), today = spellsOn(s, day), on = today.find((p) => minute >= p.from - LEAD && minute < p.to);
  const name = (p: Spell) => (p.kind === 'storm' ? 'A storm' : p.heavy < 0.55 ? 'A shower' : 'Rain'), until = (p: Spell) => { const t = tideName(p.to); return t === tideName(minute) ? 'Clearing soon' : `Clearing by ${t}`; };
  if (on && now.kind !== 'dry') return { icon: on.kind, text: `${on.kind === 'storm' ? 'Stormy' : 'Raining'}. ${until(on)}` };
  if (on && minute < on.from) return { icon: 'cloud', text: `Clouding over. ${name(on)} is close` };
  const later = today.find((p) => p.from > minute);
  if (later) return { icon: 'sun', text: `Dry for now. ${name(later)} by ${tideName(later.from)}` };
  for (let k = 1; k <= 3; k++) { const p = spellsOn(s, day + k)[0]; if (p) return { icon: 'sun', text: `Dry. ${name(p)} ${k === 1 ? 'tomorrow' : `on ${dayName(p.day)}`}` }; }
  return { icon: 'sun', text: 'Dry, and staying dry' };
}
