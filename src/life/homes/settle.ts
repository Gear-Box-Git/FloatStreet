import type { GameState, Id } from '@/core/types';
import { PEOPLE } from '@/content/people/starters';
import { HOUSEHOLDS } from '@/content/street';
import { LEMON } from '@/content/street/theo';
import { isForeign } from '@/net/doc';
import { BERTHS } from '@/world/berths';

/** Friends from before the story starts, and how fond they are. Everyone else gets to know each other as they go. */
const FRIENDS: [Id, Id, number][] = [['finn', 'oda', 62], ['theo', 'pip', 84], ['noor', 'finn', 34], ['pip', 'finn', 40], ['noor', 'theo', 30], ['wren', 'noor', 26], ['pip', 'wren', 24], ['oda', 'pip', 28]];

/** Anywhere a house may simply tie up: not a building site, not still closed, not kept for friends. */
export function freeBerth(s: Readonly<GameState>, first?: Id): Id | null {
  const taken = new Set<unknown>([...Object.values(s.houses).map((h) => h.berth), s.facts['net.berth']]);
  return [first, ...Object.keys(BERTHS)].find((id) => id && BERTHS[id] && !taken.has(id) && !BERTHS[id].site && !BERTHS[id].locked && !/^f\d/.test(id)) ?? null;
}

/** Has Theo given the tree away? */
export function lemonGiven(s: Readonly<GameState>): boolean {
  const q = s.quests['theo-lemon'];
  return !!q && (q.status === 'done' || q.answer === 'window' || q.answer === 'deck');
}
/** What is left on the raft is a cutting. He is hopeful. */
export function potCutting(s: GameState): void {
  const it = s.houses['theo-house']?.items[LEMON];
  if (it && lemonGiven(s)) it.look.shape = { ...it.look.shape, height: 0, crown: 0 };
}

/** Is there nothing left to do? Asked at every start, so a settled harbour is not written to at all. */
export const isSettled = (s: Readonly<GameState>): boolean =>
  HOUSEHOLDS.every((h) => (!!s.houses[h.house] || !freeBerth(s)) && h.people.every((p) => { const r = s.residents[p.id]; return !!r && !!s.houses[r.home]; }))
  && FRIENDS.every(([a, b]) => !s.residents[a] || !s.residents[b] || (!!s.residents[a].bonds[b] && !!s.residents[b].bonds[a]));

/**
 * Everyone at home, whatever the save knew before. Only ever fills gaps: a house that is there stays
 * as it is, someone who has met the player keeps what they feel, and someone who moved in stays in.
 */
export function settle(s: GameState): void {
  for (const h of HOUSEHOLDS) {
    if (!s.houses[h.house]) {
      const house = h.build(), berth = freeBerth(s, house.berth);
      if (berth) s.houses[h.house] = { ...house, berth };
    }
    if (!s.houses[h.house]) continue;
    for (const p of h.people) {
      const spot = { house: h.house, x: p.x, z: p.z, y: 0, heading: p.heading }, now = s.residents[p.id];
      if (!now) s.residents[p.id] = { ...structuredClone(PEOPLE[p.id]), home: h.house, spot };
      else if (!s.houses[now.home]) { now.home = h.house; if (!s.houses[now.spot.house]) now.spot = spot; }
    }
  }
  for (const [a, b, like] of FRIENDS) for (const [me, you] of [[a, b], [b, a]]) {
    const r = s.residents[me];
    if (r && s.residents[you] && !isForeign(me)) r.bonds[you] ??= { like, love: 0, met: true };
  }
  potCutting(s);
}
