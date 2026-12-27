/** Which moorings there are, how far apart they lie, and what may be moored where. */
import { gangwayEdges } from '@/build/access';
import { boxOf, overlaps } from '@/build/boxes';
import { roomRect } from '@/build/layout';
import { accessBoxes, gangwayBox, roomName } from '@/build/wayUp';
import type { GameState, House, Id } from '@/core/types';
import { clamp } from '@/core/util';
import { isForeign } from '@/net/doc';
import { jettyRoute } from '@/sim/gangway';
import { BERTHS, isLocked, type Berth } from '@/world/berths';
import type { Mooring } from '../contracts';

type State = Readonly<GameState>;
/** Four berths belong to the friends' jetty and are given out there, never here. */
export const isFriendly = (berth: Id): boolean => /^f\d/.test(berth);
/** Railings and rules ask which side a gangway is on. The world says so when there is one; tests have none. */
export const fillEdges = (): void => { for (const b of Object.values(BERTHS)) gangwayEdges.set(b.id, b.edge); };

const nameOf = (b: Berth): string => isFriendly(b.id) && !b.name ? 'The friends’ jetty' : b.name;
export const isLockedBerth = (s: State, b: Berth): boolean => isLocked(b, s.unlocks);
export const atBerth = (s: State, berth: Id): House | undefined => Object.values(s.houses).find((h) => h.berth === berth);

/* ---------- How far ---------- */
const walks = new Map<string, number>();
/** Metres on foot, from the jetty end of one gangway to the other. */
export function walkBetween(a: Id, b: Id): number {
  if (a === b) return 0;
  const p = BERTHS[a], q = BERTHS[b];
  if (!p || !q) return Infinity;
  const key = a < b ? `${a}|${b}` : `${b}|${a}`;
  let m = walks.get(key);
  if (m === undefined) {
    const line = jettyRoute(p.jetty, q.jetty);
    m = 0;
    for (let i = 1; i < line.length; i++) m += Math.hypot(line[i].x - line[i - 1].x, line[i].z - line[i - 1].z);
    walks.set(key, m);
  }
  return m;
}
/** This near counts as next door. */
export const NEXT_DOOR = 24;
let widest = 0;
function across(): number {
  if (!widest) { const all = Object.keys(BERTHS).filter((b) => !isFriendly(b)); for (const a of all) for (const b of all) widest = Math.max(widest, walkBetween(a, b)); }
  return widest;
}
/** 1 next door, 0 at the far side of the harbour, with no sudden steps in between. */
export function closenessAt(metres: number): number {
  // The first few minutes matter more than the last few, or half the harbour would count as close.
  const t = clamp((metres - NEXT_DOOR) / Math.max(1, across() - NEXT_DOOR)) ** 0.7;
  return 1 - t * t * (3 - 2 * t);
}
/** Neighbours of a berth by foot, nearest first. `moving` says where houses would be after a tow. */
export function nearTo(s: State, berth: Id, moving: Record<Id, Id> = {}): { house: Id; metres: number }[] {
  return Object.values(s.houses).map((h) => ({ house: h.id, at: moving[h.id] ?? h.berth })).filter((h) => h.at !== berth && BERTHS[h.at])
    .map((h) => ({ house: h.house, metres: Math.round(walkBetween(berth, h.at)) })).filter((h) => Number.isFinite(h.metres)).sort((a, b) => a.metres - b.metres);
}

export function describe(s: State, b: Berth): Mooring {
  const h = atBerth(s, b.id), locked = isLockedBerth(s, b);
  return {
    id: b.id, name: nameOf(b), about: b.about, quiet: clamp(b.quiet), house: h?.id ?? null, near: nearTo(s, b.id),
    state: h ? (h.id === s.player.house ? 'mine' : 'neighbour') : b.site || locked ? 'locked' : 'free',
    ...(!h && b.site ? { why: 'This water is kept for something the whole harbour is building.' } : !h && locked ? { why: b.locked } : {}),
  };
}
/** Every mooring on the harbour's own jetties. The friends' ones turn up only while somebody is tied to them. */
export const moorings = (s: State): Mooring[] => [
  ...Object.values(BERTHS).filter((b) => !isFriendly(b.id) || atBerth(s, b.id)).map((b) => describe(s, b)),
  // A house tied up somewhere the plan does not show is still somebody's home.
  ...Object.values(s.houses).filter((h) => !BERTHS[h.berth]).map((h): Mooring => ({ id: h.berth, name: 'The friends’ jetty', about: 'Tied up together for a while.', quiet: 0.3, house: h.id, near: [], state: h.id === s.player.house ? 'mine' : 'neighbour' })),
];

/* ---------- What may go where ---------- */
/** What stands where the gangway would come down, that cannot simply be shifted along. */
function wedged(h: House, berth: Id): string | null {
  const there = { ...h, berth }, land = gangwayBox(there);
  const room = Object.values(h.rooms).find((r) => { const q = roomRect(r); return r.level === 0 && overlaps(boxOf(q.x, q.z, q.w, q.d), land); });
  if (room) return roomName(h, room.id);
  return Object.values(h.access).find((a) => accessBoxes(there, a).some((b) => overlaps(b, land)))?.kind ?? null;
}
/** Why a house cannot be towed to a berth, or null. One plain sentence. */
export function moorProblem(s: State, house: Id, berth: Id): string | null {
  const h = s.houses[house], b = BERTHS[berth];
  if (!h || h.owner !== 'player' || s.player.house !== house) return 'Only your own house is yours to move.';
  if ('net.berth' in s.facts || Object.keys(s.houses).some(isForeign)) return 'You are moored with friends. Cast off from them first.';
  if (isFriendly(berth)) return 'That jetty is for mooring with friends.';
  if (!b) return 'There is no mooring there.';
  if (b.site) return 'That water is kept for one of the harbour’s own projects.';
  if (h.berth === berth) return 'You are already moored there.';
  if (isLockedBerth(s, b)) return b.locked!;
  const mine = wedged(h, berth);
  if (mine) return `The ${mine} ${mine === 'steps' ? 'are' : 'is'} where the gangway would land. Move ${mine === 'steps' ? 'them' : 'it'} back a little first.`;
  const other = atBerth(s, berth), theirs = other && wedged(other, h.berth);
  return theirs ? `${other.name} would not fit at your mooring. The ${theirs} would block the gangway.` : null;
}
