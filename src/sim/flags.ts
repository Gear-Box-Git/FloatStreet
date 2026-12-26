import type { FlagId, GameState, House, Id, NeedId, Resident } from '@/core/types';
import { couldLove, rowAt } from './feelings';
import { navOf } from './nav';
import { isWheels } from './mind';

const WANTS: Record<NeedId, string> = { rest: 'could do with a sit-down', company: 'wants company', purpose: 'is at a loose end' };
const joined = (n: string[]) => (n.length < 2 ? n[0] ?? '' : `${n.slice(0, -1).join(', ')} and ${n.at(-1)}`);

/** Can everyone who lives here get to every room of it? */
export function shutOut(house: House, people: Resident[]): { who: Resident; why: string } | null {
  for (const who of people) for (const room of Object.keys(house.rooms)) {
    if (!isWheels(who) || house.rooms[room].level === 1) continue;
    const r = navOf(house).canReach(room, true);
    if (!r.ok) return { who, why: r.why ?? '' };
  }
  return null;
}
/**
 * The flag tells the harbour how a house is doing. Quests can fly one themselves with the fact
 * `flag.<houseId>`, for example "waves:Finn needs a second opinion".
 */
export function readFlag(s: Readonly<GameState>, id: Id): { flag: FlagId; why: string } {
  const house = s.houses[id];
  if (!house) return { flag: 'sun', why: 'All well' };
  const people = Object.values(s.residents).filter((r) => r.home === id);
  const flown = s.facts[`flag.${id}`];
  if (typeof flown === 'string' && flown.includes(':')) { const k = flown.indexOf(':'); return { flag: flown.slice(0, k) as FlagId, why: flown.slice(k + 1) }; }
  const out = shutOut(house, people);
  if (out) return { flag: 'waves', why: `${out.who.name} can’t get up to ${out.who.pronouns === 'she' ? 'her' : out.who.pronouns === 'he' ? 'his' : 'their'} own front door` };
  const row = rowAt(s, id);
  if (row) return { flag: 'lightning', why: row.why };
  for (const a of people) for (const b of people) if (a.id !== b.id && (a.bonds[b.id]?.like ?? 0) < -20) return { flag: 'lightning', why: `${a.name} and ${b.name} have had words` };
  const low = people.flatMap((r) => (['rest', 'company', 'purpose'] as NeedId[]).filter((n) => r.needs[n] < 32).map((n) => ({ r, n }))).sort((a, b) => a.r.needs[a.n] - b.r.needs[b.n])[0];
  if (low) return { flag: 'waves', why: `${low.r.name} ${WANTS[low.n]}` };
  // In love, or about to be.
  for (const a of people) for (const [b, k] of Object.entries(a.bonds)) if (k.love >= 50 && s.residents[b]) return { flag: 'heart', why: `${a.name} and ${s.residents[b].name} are sweet on each other` };
  for (const a of people) for (const [b, k] of Object.entries(a.bonds)) if (k.love >= 34 && couldLove(s, a.id, b)) return { flag: 'heart', why: a.home === s.residents[b].home ? `${a.name} keeps making ${s.residents[b].name} tea` : `${a.name} keeps finding reasons to pass ${s.residents[b].name}’s door` };
  return { flag: 'sun', why: people.length ? `${joined(people.map((p) => p.name))} ${people.length > 1 ? 'are' : 'is'} doing nicely` : 'Nobody home' };
}
