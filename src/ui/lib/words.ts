import type { FlagId, GameState, NeedId, Resident } from '@/core/types';
import { quirks } from '@/data/defs';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const dayName = (day: number): string => DAYS[((day % 7) + 7) % 7];

export type TideIcon = 'sun' | 'dusk' | 'moon';
/** From this minute of the day onwards. */
const TIDES: [number, string, TideIcon][] = [
  [0, 'deep night', 'moon'], [300, 'first light', 'dusk'], [420, 'early tide', 'sun'], [600, 'mid tide', 'sun'],
  [780, 'high tide', 'sun'], [960, 'late tide', 'sun'], [1140, 'dusk', 'dusk'], [1260, 'lamplight', 'moon'],
];
/** "Saturday, late tide". The harbour has no digital clock. */
export function tide(clock: { day: number; minute: number }): { text: string; icon: TideIcon } {
  const [, name, icon] = TIDES.findLast(([from]) => clock.minute >= from) ?? TIDES[0];
  return { text: `${dayName(clock.day)}, ${name}`, icon };
}

const NEEDS: Record<NeedId, { name: string; words: [string, string, string, string] }> = {
  rest: { name: 'Rest', words: ['Dead on their feet', 'Could use a sit-down', 'Rested', 'Full of beans'] },
  company: { name: 'Company', words: ['Lonely', 'Could use a natter', 'Good company', 'Well loved'] },
  purpose: { name: 'Purpose', words: ['At a loose end', 'A bit restless', 'Busy enough', 'Proud of today'] },
};
export const NEED_IDS: NeedId[] = ['rest', 'company', 'purpose'];
export function needWords(id: NeedId, value: number): { name: string; word: string } {
  const n = NEEDS[id];
  return { name: n.name, word: n.words[value < 25 ? 0 : value < 50 ? 1 : value < 80 ? 2 : 3] };
}

/** The little flag on a portrait: one person's weather, where a house flag is everybody's. */
export function moodFlag(r: Resident): FlagId {
  const bonds = Object.values(r.bonds);
  if (bonds.some((b) => b.feud)) return 'lightning';
  if (Math.min(r.needs.rest, r.needs.company, r.needs.purpose) < 35) return 'waves';
  return bonds.some((b) => b.love >= 50) ? 'heart' : 'sun';
}
export const FLAGS: Record<FlagId, { label: string; cloth: string; mark: string }> = {
  sun: { label: 'all well', cloth: '#e9b93c', mark: '#cf4238' },
  heart: { label: 'love in the air', cloth: '#f77fa9', mark: '#ffffff' },
  waves: { label: 'could use a hand', cloth: '#94c6ea', mark: '#2f62a3' },
  lightning: { label: 'a falling-out', cloth: '#5b4a86', mark: '#f2dc7a' },
};

export const sentence = (id: string): string => { const t = id.replace(/^[a-z]+:/, '').replaceAll('-', ' '); return t.charAt(0).toUpperCase() + t.slice(1); };
export const quirkOf = (id: string): { name: string; text: string } => quirks.find(id) ?? { name: sentence(id), text: '' };
export const shells = (n: number): string => n.toLocaleString('en-GB');
export const possessive = (name: string): string => `${name}’${name.endsWith('s') ? '' : 's'}`;

export const isLocked = (s: Readonly<GameState>, kind: string, def: { id: string; locked?: string }): boolean => !!def.locked && !s.unlocks[`${kind}:${def.id}`];
