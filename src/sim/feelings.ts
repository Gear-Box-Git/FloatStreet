/** How friendships grow, cool, turn to love, and now and then turn to a row about a window. */
import type { GameState, Id, Resident } from '@/core/types';
import { hash } from '@/core/util';
import { justMended, pairKey, SORRY, TOPICS, type Topic } from './lines';

declare module '@/core/events' {
  interface EventMap {
    /** Two people now stand differently with each other. */
    'bond.turned': { a: Id; b: Id; to: 'sweet' | 'row' | 'mended'; why: string };
  }
}

/* Moored friends' ids hold a `~`. Their feelings are their own device's business. */
const foreign = (id: Id): boolean => id.includes('~');
const stamp = (s: Readonly<GameState>): number => s.clock.day * 1440 + s.clock.minute;
export const likes = (s: Readonly<GameState>, a: Id, b: Id): number => s.residents[a]?.bonds[b]?.like ?? 0;

/** Quirks that go together, even though you would not think so. */
const PAIRS: [string, string][] = [['storyteller', 'bookish'], ['storyteller', 'old-salt'], ['cake-maker', 'tea-first'], ['cake-maker', 'optimist'], ['worrier', 'optimist'], ['green-thumb', 'cake-maker'], ['tinkerer', 'bookish'], ['whistler', 'show-off'], ['night-owl', 'stargazer'], ['old-salt', 'splasher'], ['big-hugger', 'homebody'], ['chatterbox', 'host'], ['magpie', 'fish-tales'], ['early-tide', 'green-thumb'], ['just-so', 'worrier']];
/** 0..1: how well two people suit. The same every day, and the same both ways. */
export function suit(a: Resident, b: Resident): number {
  const same = a.quirks.filter((q) => b.quirks.includes(q)).length, well = PAIRS.filter(([x, y]) => (a.quirks.includes(x) && b.quirks.includes(y)) || (a.quirks.includes(y) && b.quirks.includes(x))).length;
  return Math.max(0, Math.min(1, 0.25 + same * 0.13 + well * 0.15 + (hash(`suit ${pairKey(a.id, b.id)}`) % 1000) / 2500));
}

/** Families by blood, or as good as. More can be written down as the fact `kin.a+b`. */
const FAMILY = new Set([pairKey('theo', 'pip')]);
export const kin = (s: Readonly<GameState>, a: Id, b: Id): boolean => FAMILY.has(pairKey(a, b)) || s.facts[`kin.${pairKey(a, b)}`] === true;
const young = (r: Resident): boolean => r.body.age === 'child' || r.body.age === 'teen';
/** Could these two ever be more than friends? Two grown-ups of an age, not family, not from a friend's harbour. */
export function couldLove(s: Readonly<GameState>, a: Id, b: Id): boolean {
  const x = s.residents[a], y = s.residents[b];
  if (!x || !y || a === b || foreign(a) || foreign(b) || young(x) || young(y) || x.body.age !== y.body.age || kin(s, a, b)) return false;
  // Someone the harbour watched growing up is only ever a match for somebody who grew up beside them.
  return (s.facts[`young.${a}`] === true) === (s.facts[`young.${b}`] === true);
}
export const sweetheart = (s: Readonly<GameState>, id: Id): Id | null => Object.entries(s.residents[id]?.bonds ?? {}).find(([o, k]) => k.love >= 50 && s.residents[o])?.[0] ?? null;

/* ---------- Rows ---------- */
export interface Row { a: Id; b: Id; cause: string; since: number; why: string }
const name = (s: Readonly<GameState>, id: Id): string => s.residents[id]?.name ?? 'someone';
export function rowBetween(s: Readonly<GameState>, a: Id, b: Id): Row | null {
  if (!s.residents[a]?.bonds[b]?.feud && !s.residents[b]?.bonds[a]?.feud) return null;
  const v = s.facts[`row.${pairKey(a, b)}`], [cause = '', since = '', , by = a] = typeof v === 'string' ? v.split('|') : [], t = TOPICS.find((p) => p.id === cause), other = by === a ? b : a;
  return { a: by, b: other, cause, since: Number(since) || 0, why: t?.why ? t.why.replaceAll('{a}', name(s, by)).replaceAll('{b}', name(s, other)) : `${name(s, a)} and ${name(s, b)} have had words` };
}
/** Everyone this person is not speaking to. */
export const rowsOf = (s: Readonly<GameState>, id: Id): Row[] => Object.keys(s.residents[id]?.bonds ?? {}).filter((o) => s.residents[o] && !foreign(o)).map((o) => rowBetween(s, id, o)).filter((r) => !!r);
/** Is there an argument under this roof? */
export const rowAt = (s: Readonly<GameState>, house: Id): Row | null => { for (const r of Object.values(s.residents)) if (r.home === house && !foreign(r.id)) { const w = rowsOf(s, r.id)[0]; if (w) return w; } return null; };

/** One row at a time in the whole harbour, and days of peace in between. */
const PEACE = 5 * 1440;
export function mayFallOut(s: Readonly<GameState>, a: Resident, b: Resident): boolean {
  if (foreign(a.id) || foreign(b.id) || a.body.age === 'child' || b.body.age === 'child' || likes(s, a.id, b.id) < 15 || s.clock.day < 9) return false;
  if (stamp(s) - Number(s.facts['row.last'] ?? -1e6) < PEACE) return false;
  return !Object.values(s.residents).some((r) => Object.values(r.bonds).some((k) => k.feud));
}
/** Rare at the best of times, and likelier between two tired people who never quite suited. */
export const temper = (a: Resident, b: Resident): number => 0.006 * (Math.min(a.needs.rest, b.needs.rest) < 50 ? 2.5 : 1) * (1.5 - suit(a, b));
/** What someone says when they come to make it up. */
export function sorry(s: Readonly<GameState>, by: Id, to: Id, rand: () => number): Topic {
  const r = rowBetween(s, by, to), t = TOPICS.find((p) => p.id === r?.cause), own = r?.b === by ? t?.sorry : undefined;
  return { id: 'sorry', lines: own ?? SORRY[Math.floor(rand() * SORRY.length)], mood: 'happy' };
}

/* ---------- Meeting ---------- */
export interface Meeting { a: Id; b: Id; /** 1.5 for a chat, 3 for a chat and a hug. */ like: number; /** A tiff, and its cause. */ row?: string; /** How often they have already met today. */ today: number }
/** Everything a meeting does to two people. Returns what turned, if anything did. */
export function meeting(s: GameState, m: Meeting): 'sweet' | 'row' | 'mended' | null {
  const a = s.residents[m.a], b = s.residents[m.b];
  if (!a || !b) return null;
  const well = suit(a, b), most = 45 + 55 * well, now = stamp(s), key = `row.${pairKey(m.a, m.b)}`;
  let turned: 'sweet' | 'row' | 'mended' | null = null;
  const feud = !!(a.bonds[b.id]?.feud || b.bonds[a.id]?.feud), mended = feud && m.row === undefined;
  for (const [x, y] of [[a, b], [b, a]]) {
    if (foreign(x.id)) continue;
    const k = (x.bonds[y.id] ??= { like: 0, love: 0, met: true });
    k.met = true;
    if (m.row !== undefined) { k.feud = true; k.like = Math.max(-100, k.like + m.like); continue; }
    // The first chat of the day counts most, new friends are quick, and the last stretch to the top is slow.
    const step = (m.like * (0.6 + well * 0.8)) / (1 + m.today * 0.7) * (k.like > 60 ? (105 - k.like) / 45 : 1) * (k.like > most ? 0.25 : 1) * (k.like < 40 && x.home !== y.home ? 2 : 1);
    k.like = Math.min(100, Math.round((k.like + step) * 100) / 100);
    if (mended) { delete k.feud; k.like = Math.min(100, k.like + 8); }
  }
  if (m.row !== undefined) { s.facts[key] = `${m.row}|${now}||${m.a}`; s.facts['row.last'] = now; return 'row'; }
  if (mended) { const v = String(s.facts[key] ?? '').split('|'); s.facts[key] = `${v[0] ?? ''}|${v[1] ?? now}|${now}|${v[3] ?? m.a}`; s.facts['row.last'] = now; turned = 'mended'; }
  // Love takes its time: weeks of being glad to see each other.
  if (couldLove(s, m.a, m.b) && well >= 0.5 && Math.min(likes(s, m.a, m.b), likes(s, m.b, m.a)) >= 68 && [[a, b], [b, a]].every(([x, y]) => { const o = sweetheart(s, x.id); return !o || o === y.id; })) {
    const ka = a.bonds[b.id], kb = b.bonds[a.id], was = Math.min(ka.love, kb.love), step = (0.9 * (0.5 + well)) / (1 + m.today * 1.2);
    for (const k of [ka, kb]) k.love = Math.min(100, Math.round((k.love + step) * 100) / 100);
    if (was < 50 && Math.min(ka.love, kb.love) >= 50) turned = 'sweet';
  }
  return turned;
}
/** Once a day: friends who have not seen each other drift a little, and old grudges wear thin. */
export function coolOff(s: GameState, met: (a: Id, b: Id) => boolean): void {
  for (const r of Object.values(s.residents)) {
    if (foreign(r.id)) continue;
    for (const [o, k] of Object.entries(r.bonds)) {
      const them = s.residents[o];
      if (!them || foreign(o) || k.feud || kin(s, r.id, o) || r.home === them.home || met(r.id, o)) continue;
      if (k.like < 0) k.like = Math.min(0, k.like + 0.5); else if (k.like > 20) k.like = Math.round((k.like - (k.like > 45 + 55 * suit(r, them) ? 0.6 : 0.25)) * 100) / 100;
      if (k.love > 0 && k.love < 50) k.love = Math.max(0, Math.round((k.love - 0.3) * 100) / 100);
    }
  }
  // Rows long since mended need no more remembering.
  for (const [k, v] of Object.entries(s.facts)) if (k.startsWith('row.') && typeof v === 'string' && v.split('|')[2] && !justMended(s, ...k.slice(4).split('+') as [Id, Id])) delete s.facts[k];
}

/** How two people stand, in words. */
export function bondWords(s: Readonly<GameState>, a: Id, b: Id): string {
  const x = s.residents[a], y = s.residents[b], k = x?.bonds[b], like = k?.like ?? 0, love = Math.min(k?.love ?? 0, y?.bonds[a]?.love ?? 0);
  if (!x || !y) return 'Haven’t met';
  if (rowBetween(s, a, b)) return 'Not speaking, loudly';
  if (justMended(s, a, b)) return 'Made up, and very polite';
  if (love >= 75) return 'Head over heels';
  if (love >= 50) return 'Sweethearts';
  if (love >= 22) return 'Something in the air';
  if (kin(s, a, b)) return like >= 60 || !k ? 'Family, and glad of it' : 'Family';
  if (!k?.met) return 'Haven’t really met';
  return like >= 88 ? 'Thick as thieves' : like >= 70 ? 'The best of friends' : like >= 50 ? 'Good friends' : like >= 30 ? 'Friends' : like >= 15 ? 'On biscuit terms' : like >= 0 ? 'On nodding terms' : like >= -20 ? 'A bit frosty' : 'Best kept apart';
}
