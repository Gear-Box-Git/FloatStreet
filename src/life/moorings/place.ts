/** What a mooring does for the people who live there. Small and steady, and good at both ends. */
import type { Id, NeedId } from '@/core/types';
import { isForeign } from '@/net/doc';
import { habits } from '@/sim/habits';
import type { Ctx } from '@/sim/mind';
import { BERTHS } from '@/world/berths';

/** Points an hour, at most. Tiredness costs three an hour, so this is a help and never the answer. */
const MOST: Partial<Record<NeedId, number>> = { rest: 0.9, company: 0.8 };
/** Nobody is topped up past this by a view alone. */
const ENOUGH = 82;
export function placeGives(quiet: number): Partial<Record<NeedId, number>> {
  return { rest: MOST.rest! * quiet, company: MOST.company! * (1 - quiet) };
}
habits.add({
  id: 'mooring', order: 90,
  minute(c: Ctx) {
    const s = c.game.store.state, lifts: [Id, NeedId, number][] = [];
    for (const r of Object.values(s.residents)) {
      const h = s.houses[r.home];
      if (!h || isForeign(r.id) || isForeign(h.id) || !BERTHS[h.berth] || c.minds.get(r.id)?.actor.house !== h.id) continue;
      const gives = placeGives(BERTHS[h.berth].quiet ?? 0.5);
      for (const n of ['rest', 'company'] as const) if (r.needs[n] < ENOUGH && gives[n]! > 0.05) lifts.push([r.id, n, gives[n]! / 60]);
    }
    if (lifts.length) c.game.store.dispatch('sim.write', { apply: (d) => { for (const [id, n, by] of lifts) { const v = d.residents[id].needs; v[n] = Math.round((v[n] + by) * 1000) / 1000; } } });
  },
});
