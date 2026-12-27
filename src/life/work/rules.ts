/** Work and play as plain sums over the save: ranks, hours, who may do what, and why it suits them. */
import { dayName, tideName } from '@/sim/clock';
import { PEOPLE } from '@/content/people/starters';
import type { GameState, Id, Resident } from '@/core/types';
import { hobbies, items, jobs, quirks, type HobbyDef, type JobDef } from '@/data/defs';
import { isForeign } from '@/net/doc';
import type { Standing } from '../contracts';
import { SCHOOL } from './school';

type S = Readonly<GameState>;
/** Ten a day at work, fifteen for someone it suits: the top is about three months of ordinary weeks away. */
export const JOB_STEPS = [0, 30, 90, 200, 400], JOB_XP = 10, JOB_XP_SUITED = 15;
/** Minutes of practice, of which no more than `HOBBY_DAY` sink in on any one day. */
export const HOBBY_STEPS = [0, 180, 750, 2000, 4200], HOBBY_DAY = 150;
/** Below this someone is too green to be any use to themselves, which is where a new job starts. */
export const rankAt = (xp: number, steps: number[]): number => steps.filter((n) => xp >= n).length - 1;

export const isChild = (r: Resident): boolean => r.body.age === 'child';
/** Children go to school, and everyone else to whatever they picked. */
export const jobOf = (r: Resident | undefined): JobDef | undefined => (r && !isForeign(r.id) ? (isChild(r) ? SCHOOL : jobs.find(r.job ?? '')) : undefined);
export const hobbyOf = (r: Resident | undefined): HobbyDef | undefined => (r && !isForeign(r.id) ? hobbies.find(r.hobby ?? '') : undefined);
export const xpOf = (s: S, who: Id, id: string): number => s.crafts[who]?.xp[id] ?? 0;

export function standing(s: S, who: Id, kind: 'job' | 'hobby'): Standing | null {
  const r = s.residents[who], def = kind === 'job' ? jobOf(r) : hobbyOf(r);
  if (!def) return null;
  const steps = kind === 'job' ? JOB_STEPS : HOBBY_STEPS, names = def.ranks.map((k) => (typeof k === 'string' ? k : k.title)), xp = xpOf(s, who, def.id), rank = Math.min(names.length - 1, rankAt(xp, steps));
  const a = steps[rank], b = steps[rank + 1];
  return { id: def.id, title: names[rank], rank, ranks: names.length, part: rank >= names.length - 1 ? 1 : Math.min(1, (xp - a) / (b - a)) };
}
export const payOf = (s: S, who: Id, job: JobDef): number => job.ranks[Math.min(job.ranks.length - 1, rankAt(xpOf(s, who, job.id), JOB_STEPS))].pay;

/** The first of their quirks or their hobby that goes with it. */
export function suitedBy(r: Resident, kind: 'job' | 'hobby', id: string): string | null {
  const def = kind === 'job' ? jobs.find(id) : hobbies.find(id);
  if (!def) return null;
  const by = kind === 'job' ? (def as JobDef).suits : (def as HobbyDef).quirks;
  return by.find((k) => r.quirks.includes(k) || (kind === 'job' && r.hobby === k)) ?? null;
}
export function suitText(r: Resident, kind: 'job' | 'hobby', id: string): string | null {
  const by = suitedBy(r, kind, id), def = kind === 'job' ? jobs.find(id) : hobbies.find(id);
  return by && def ? def.because?.[by] ?? `${quirks.find(by)?.name ?? hobbies.find(by)?.name}.` : null;
}

export const ofHome = (s: S, r: Resident): Resident[] => (r.home ? Object.values(s.residents).filter((o) => o.home === r.home) : [r]);
const has = (s: S, r: Resident, defs: string[]): boolean => Object.values(s.houses[r.home]?.items ?? {}).some((i) => defs.includes(i.def));
/** What is in the way of a job, in words, or null. */
export function jobProblem(s: S, r: Resident, job: JobDef): string | null {
  if (isChild(r)) return `${r.name} has school, and a very full diary after it.`;
  if (job.ages && !job.ages.includes(r.body.age as 'adult')) return r.body.age === 'elder' ? 'It’s a job for younger knees.' : 'It’s a grown-up’s job. It’ll keep.';
  if (job.first && rankAt(xpOf(s, r.id, job.first.job), JOB_STEPS) < job.first.rank) return job.first.why;
  if (job.where === 'home' && job.items && !has(s, r, job.items)) return `${r.name} would need ${job.needs ?? 'somewhere to work'} at home first.`;
  return null;
}
export const employable = (s: S, r: Resident | undefined): r is Resident => !!r && !isForeign(r.id) && r.home === s.player.house;

/* ---------- Hours ---------- */
const span = (days: number[]): string => {
  const runs: number[][] = [];
  for (const d of [...days].sort((a, b) => a - b)) { const l = runs.at(-1); if (l && l.at(-1) === d - 1) l.push(d); else runs.push([d]); }
  const words = runs.flatMap((r) => (r.length > 2 ? [`${dayName(r[0])} to ${dayName(r.at(-1)!)}`] : r.map(dayName)));
  return words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words.at(-1)}` : words[0] ?? '';
};
export const daysText = (job: JobDef): string => span(job.days);
export function hoursText(job: JobDef): string { const a = tideName(job.from), b = tideName(job.to); return a === b ? `Through ${a}` : `${a.charAt(0).toUpperCase()}${a.slice(1)} to ${b}`; }
/** "back by high tide", for a card. */
export function backText(now: number, until: number): string {
  const left = until - now, then = tideName(until % 1440);
  return left < 25 ? 'back any minute' : then === tideName(now % 1440) && left < 720 ? 'back before the tide turns' : `back by ${then}`;
}

/* ---------- Old saves ---------- */
const OLD: Record<string, string> = {
  'bakes for the ferry': 'baker', 'ferry baker': 'baker', building: 'woodwork', tinkering: 'woodwork', reading: 'reading', 'growing the harbour’s first lemon': 'gardening', 'growing things': 'gardening', plants: 'gardening',
};
/** Plain words from before there was a register, as an id if we know what was meant. */
export function idFor(kind: 'job' | 'hobby', text: string): string {
  const all = kind === 'job' ? jobs : hobbies, t = text.trim().toLowerCase();
  if (all.has(text)) return text;
  const old = OLD[t];
  return old && all.has(old) ? old : all.all().find((d) => d.name.toLowerCase() === t || d.id === t)?.id ?? text;
}
/** What the people of the harbour had already learned before the player turned up. */
const BEFORE: Record<Id, Record<string, number>> = {
  mara: { 'boat-builder': 14, woodwork: 60 }, ellis: { librarian: 8, reading: 60 }, noor: { baker: 230, baking: 900 }, finn: { 'net-mender': 260, fishing: 2300 },
  theo: { gardener: 120, gardening: 2100 }, wren: { band: 100, music: 900 }, oda: { knitting: 2700 }, pip: { shells: 300 }, juno: { deckhand: 95 },
};
export function needsSettling(s: S): boolean {
  return Object.values(s.residents).some((r) => !isForeign(r.id) && (!s.crafts[r.id] || (r.job && idFor('job', r.job) !== r.job) || (r.hobby && idFor('hobby', r.hobby) !== r.hobby)));
}
/** Bring people from an older save, or new to the harbour, up to date. */
export function settle(s: GameState): void {
  // Nobody dashes off to work the moment the harbour opens. There is a day to look round first.
  s.facts['jobs.from'] ??= s.clock.day + 1;
  for (const r of Object.values(s.residents)) {
    if (isForeign(r.id)) continue;
    // Somebody we have no record of has never been asked, so they get what their own story says.
    if (!s.crafts[r.id]) {
      const was = PEOPLE[r.id];
      if (r.job === undefined && was?.job && !isChild(r)) r.job = was.job;
      if (r.hobby === undefined && was?.hobby) r.hobby = was.hobby;
      s.crafts[r.id] = { xp: { ...BEFORE[r.id] } };
    }
    if (r.job) r.job = idFor('job', r.job);
    if (r.hobby) r.hobby = idFor('hobby', r.hobby);
  }
}
export const itemNames = (defs: string[]): string => { const n = defs.map((d) => (items.find(d)?.name ?? d).toLowerCase()); return n.length > 1 ? `${n.slice(0, -1).join(', ')} or ${n.at(-1)}` : n[0] ?? ''; };
