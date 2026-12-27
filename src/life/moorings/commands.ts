import { current, isDraft } from 'immer';
import { overlaps } from '@/build/boxes';
import { itemBox } from '@/build/layout';
import { nearestSpot, restingOn } from '@/build/rules';
import { gangwayBox } from '@/build/wayUp';
import { defineCommand, reject } from '@/core/store';
import type { GameState, House, Id } from '@/core/types';
import { newId } from '@/core/util';
import { cloneLook, items } from '@/data/defs';
import { atBerth, moorProblem } from './plan';

const plain = <T>(v: T): T => (isDraft(v) ? current(v as object) : v) as T;

/** The gangway may land on the other side now. Pots and chairs in its way shuffle along, or go to storage on a full deck. */
function clearGangway(s: GameState, h: House): void {
  const land = gangwayBox(plain(h));
  for (const it of Object.values(plain(h).items)) {
    if (it.at.kind !== 'deck' || it.on || !items.has(it.def) || items.get(it.def).mount === 'rug' || !overlaps(itemBox(plain(h), it), land)) continue;
    const spot = nearestSpot(plain(h), it), riders = restingOn(plain(h), it.id);
    if (spot) { for (const q of [it, ...riders]) { h.items[q.id].x += spot.x - it.x; h.items[q.id].z += spot.z - it.z; } continue; }
    // A neighbour's things are not ours to pack away. They will step round it.
    if (h.id !== s.player.house) continue;
    for (const q of [it, ...riders]) { s.storage[s.storage[q.id] ? newId('kept') : q.id] = { def: q.def, look: cloneLook(q.look) }; delete h.items[q.id]; }
  }
}

// Not undoable: a tow is an outing, not an edit, and undo belongs to whatever was built last.
defineCommand('house.moor', {}, (s, a) => {
  const no = moorProblem(plain(s), a.house, a.berth);
  if (no) return reject(no);
  const h = s.houses[a.house], other = atBerth(plain(s), a.berth), from = h.berth;
  h.berth = a.berth;
  if (other) s.houses[other.id].berth = from;
  clearGangway(s, h);
  if (other) clearGangway(s, s.houses[other.id]);
  return { swapped: other?.id ?? null } satisfies { swapped: Id | null };
});

export const NAME_MAX = 24;
export const tidyName = (name: string): string => name.replace(/\s+/g, ' ').replace(/[\p{C}<>]/gu, '').trim();
defineCommand('house.name', {}, (s, a) => {
  const h = s.houses[a.house], name = typeof a.name === 'string' ? tidyName(a.name) : '';
  if (!h || h.owner !== 'player' || s.player.house !== a.house) return reject('Only your own house is yours to name.');
  if (!name) return reject('A house needs a name, even a short one.');
  if ([...name].length > NAME_MAX) return reject(`That is too long to paint on the stern. Keep it to ${NAME_MAX} letters.`);
  h.name = name;
});
