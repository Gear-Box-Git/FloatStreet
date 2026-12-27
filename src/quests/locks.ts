/**
 * A thing is locked because a quest gives it. This reads the quests' own rewards, so content never
 * has to say so itself, and a reward can never be something the player already had.
 */
import { clothing, decks, floorStyles, items, openings, porches, prints, railings, roofs, rooms, sidings, wallStyles } from '@/data/defs';
import { BERTHS } from '@/world/berths';
import { quests, sites, type Effect } from './contracts';

type Lockable = { id: string; name: string; locked?: string };
const SHELVES: Record<string, { find(id: string): Lockable | undefined }> = {
  roof: roofs, porch: porches, siding: sidings, railing: railings, deck: decks, wallStyle: wallStyles, floorStyle: floorStyles,
  print: prints, clothing, item: items, room: rooms, opening: openings,
};
export const rewardDef = (key: string): Lockable | undefined => { const k = key.indexOf(':'); return SHELVES[key.slice(0, k)]?.find(key.slice(k + 1)); };
/** Every effect a quest can have, wherever it is written. */
export const effectsOf = (q: ReturnType<typeof quests.all>[number]): Effect[] => [
  ...q.rewards, ...q.steps.flatMap((s) => s.then ?? []), ...q.talk.flatMap((n) => [...(n.effects ?? []), ...(n.choices ?? []).flatMap((c) => c.effects ?? [])]),
];
export function lockRewards(): void {
  for (const q of quests.all()) for (const e of effectsOf(q)) if (e.do === 'unlock') { const def = rewardDef(e.key); if (def) def.locked ??= `Comes from “${q.title}”`; }
}
/** A project needs somewhere to tie up. Until the harbour has the berth, the quest that starts it waits. */
export const hasBerth = (q: ReturnType<typeof quests.all>[number]): boolean => effectsOf(q).every((e) => { const def = e.do === 'site' ? sites.find(e.site) : undefined; return !def || !!BERTHS[def.make().berth]; });
