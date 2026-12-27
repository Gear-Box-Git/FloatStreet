import '@/content';
import { itemProblem, roomProblem } from '@/build/rules';
import { sites } from '@/quests/contracts';
import { navOf } from '@/sim/nav';

/** Everything about a site, as found, that the building rules or people's feet would object to. */
export function odd(id: string): string[] {
  const h = sites.get(id).make(), out: string[] = [];
  if (h.raft.w > 12 || h.raft.d > 12) out.push('too big');
  for (const r of Object.values(h.rooms)) { const bad = roomProblem(h, r), walk = navOf(h).canReach(r.id, false); if (bad) out.push(bad); if (!walk.ok) out.push(walk.why ?? 'no way in'); }
  for (const i of Object.values(h.items)) { const bad = itemProblem(h, i); if (bad) out.push(bad); }
  return out;
}
