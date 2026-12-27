/**
 * Growing older, as sums. Nothing here happens unless the player has switched it on.
 *
 * The numbers: a birthday comes round every 14 days. Children are children for 28 days, teenagers
 * for 28, grown-ups for 112, and elders from then on. Hair starts to turn at 126 days, in four steps.
 * After 56 days as an elder somebody in the player's house may start to talk about a long voyage.
 * It takes them 42 days, and then they come home and never want to go again.
 */
import type { Body, GameState, Id, Resident } from '@/core/types';
import { hash } from '@/core/util';
import { hexOf } from '@/data/palette';
import { HOUSEFUL } from '@/characters/contracts';
import { isForeign } from '@/net/doc';
import { quests } from '@/quests/contracts';

export type Stage = Body['age'];
export const YEAR = 14, STAGES: { id: Stage; from: number; name: string }[] = [
  { id: 'child', from: 0, name: 'child' }, { id: 'teen', from: 28, name: 'teenager' }, { id: 'adult', from: 56, name: 'grown-up' }, { id: 'elder', from: 168, name: 'elder' },
];
export const VOYAGE = 168 + 56;
export const stageAt = (days: number): Stage => STAGES.filter((s) => days >= s.from).at(-1)!.id;
/** Years to put on the cake. A harbour year is a quick one, so they go up by more than one. */
const YEARS: [number, number][] = [[0, 7], [28, 13], [56, 19], [168, 65], [168 + 140, 85]];
export function yearsAt(days: number): number {
  for (let i = 1; i < YEARS.length; i++) { const [d0, y0] = YEARS[i - 1], [d1, y1] = YEARS[i]; if (days < d1) return Math.floor(y0 + ((days - d0) / (d1 - d0)) * (y1 - y0)); }
  return Math.floor(85 + (days - YEARS.at(-1)![0]) / 28);
}
const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'], TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
export const inWords = (n: number): string => (n < 20 ? ONES[n] : n < 100 ? TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : '') : 'a hundred or so');

/** Everybody starts part way through, and no two of the first eight share a birthday. */
const START: Record<Id, number> = { pip: 10, wren: 63, mara: 72, ellis: 79, theo: 88, noor: 95, finn: 181, oda: 190 };
export function startDays(r: Resident): number {
  const known = START[r.id];
  if (known !== undefined && stageAt(known) === r.body.age) return known;
  const s = STAGES.find((q) => q.id === r.body.age)!, h = hash(r.id);
  return s.from + 1 + (h % (r.body.age === 'adult' ? 55 : 20));
}

/* ---------- Growing ---------- */
const TALL: Record<Stage, [number, number]> = { child: [1.14, 1.42], teen: [1.44, 1.74], adult: [1.52, 1.9], elder: [1.47, 1.83] };
/** The height slider that makes somebody of one age as tall as they were at another. */
export const sameHeight = (h: number, from: Stage, to: Stage): number => { const [a, b] = TALL[from], [c, d] = TALL[to]; return (a + (b - a) * h - c) / (d - c); };
const round = (v: number) => Math.round(v * 1000) / 1000;
/** Into the next stage of life overnight, at the height they went to bed. The rest of the growing takes a fortnight. */
export function grow(s: GameState, r: Resident, to: Stage): void {
  const key = `grow.${r.id}`, meant = typeof s.facts[key] === 'number' ? Number(s.facts[key]) : r.body.height;
  s.facts[key] = round(meant);
  r.body.height = round(Math.max(-1, Math.min(2, sameHeight(r.body.height, r.body.age, to))));
  r.body.age = to;
  if (to === 'teen' && r.voice === 'voice-small') { r.voice = 'voice-bright'; r.voicePitch = round(Math.min(1, r.voicePitch + 0.12)); }
  if (to === 'adult') r.voicePitch = round(Math.max(0, r.voicePitch - 0.1));
  if (to === 'elder') r.voicePitch = round(Math.max(0, r.voicePitch - 0.08));
}
/** A little nearer their own height each night. */
export function stretch(s: GameState, r: Resident): void {
  const key = `grow.${r.id}`, meant = s.facts[key];
  if (typeof meant !== 'number') return;
  const left = meant - r.body.height;
  if (Math.abs(left) < 0.02) { r.body.height = meant; delete s.facts[key]; } else r.body.height = round(r.body.height + Math.sign(left) * Math.min(Math.abs(left), Math.max(0.03, Math.min(0.1, Math.abs(left) * 0.2))));
}

/* ---------- Hair ---------- */
/** Days, how far towards grey, and how far from grey to white. */
const TURNS: [number, number, number][] = [[126, 0.3, 0], [147, 0.62, 0], [168, 0.92, 0.1], [196, 1, 0.55]];
const mix = (a: string, b: string, t: number): string => { const p = [hexOf(a), hexOf(b)].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))); return `#${p[0].map((v, i) => Math.round(v + (p[1][i] - v) * t).toString(16).padStart(2, '0')).join('')}`; };
const GREYS = new Set(['hairgrey', 'hairwhite']);
/**
 * One step greyer when it is time. `grey.<id>` keeps the step, the colour we last left it, and the
 * colour it was. If it is not how we left it, somebody has been to the wardrobe, and we never touch it again.
 */
export function turn(s: GameState, r: Resident, days: number): void {
  const key = `grey.${r.id}`, was = typeof s.facts[key] === 'string' ? String(s.facts[key]).split('|') : null, step = TURNS.filter(([d]) => days >= d).length, now = r.hair.look.c[0];
  if (was?.[0] === 'own' || !step) return;
  if (was ? now !== was[1] : GREYS.has(now)) { s.facts[key] = 'own'; return; }
  if (was && Number(was[0]) >= step) return;
  const base = was?.[2] ?? now, [, grey, white] = TURNS[step - 1], to = mix(mix(base, 'hairgrey', grey), 'hairwhite', white);
  if (r.beard && r.beard.look.c[0] === now) r.beard.look.c[0] = to;
  r.hair.look.c[0] = to;
  s.facts[key] = `${step}|${to}|${base}`;
}

/* ---------- The long voyage ---------- */
export const voyageOf = (s: Readonly<GameState>, id: Id): 'none' | 'asks' | 'stays' | 'going' | 'gone' | 'home' => { const v = s.facts[`voyage.${id}`]; return typeof v === 'string' ? (v.split(':')[0] as 'asks') : 'none'; };
/** Days away, and how long before they are back that they write to say so. */
export const AWAY = 42, NOTICE = 2;
/** Days since they sailed. */
export const awayFor = (s: Readonly<GameState>, id: Id): number => s.clock.day - Number(String(s.facts[`voyage.${id}`]).split(':')[1]);
/** Is there a bed for one more? Whoever is at sea was not counted while they were gone. */
export const bedFree = (s: Readonly<GameState>): boolean => Object.values(s.residents).filter((r) => r.home === s.player.house && !isForeign(r.id)).length < HOUSEFUL;
/** Somebody is due off the launch today, so nobody at home goes out to work. */
export const expected = (s: Readonly<GameState>): boolean => bedFree(s) && Object.entries(s.facts).some(([k, v]) => k.startsWith('homeward.') && typeof v === 'number' && v <= s.clock.day);
const wantedStill = (s: Readonly<GameState>, id: Id): boolean => quests.all().some((q) => s.quests[q.id]?.status !== 'done' && (q.giver === id || q.visitors?.includes(id) || q.steps.some((p) => p.talk?.with === id)));
/** Why somebody cannot sail, or null. The house is never left empty, nor left to a child. */
export function voyageProblem(s: Readonly<GameState>, id: Id): string | null {
  const r = s.residents[id];
  if (!r || isForeign(id) || r.home !== s.player.house) return 'They don’t live here.';
  if (!Object.values(s.residents).some((o) => o.id !== id && o.home === s.player.house && !isForeign(o.id) && o.body.age !== 'child' && voyageOf(s, o.id) !== 'going')) return 'Somebody has to stay and mind the house.';
  return null;
}
export const mayAsk = (s: Readonly<GameState>, r: Resident): boolean => r.body.age === 'elder' && r.ageDays >= VOYAGE && voyageOf(s, r.id) === 'none' && !voyageProblem(s, r.id) && !wantedStill(s, r.id) && !Object.keys(s.facts).some((k) => k.startsWith('voyage.') && ['asks', 'going'].includes(voyageOf(s, k.slice(7))));
