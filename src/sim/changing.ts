import type { GameState, Id, Occasion, Resident } from '@/core/types';
import type { Mind } from './mind';

/** What the time calls for. Only sleep and Lantern Night come round by themselves. A shift brings its own clothes (`life/work`), and the player picks the rest. */
export function calledFor(clock: GameState['clock'], asleep: boolean): Occasion {
  const { day, minute } = clock, weekday = ((day % 7) + 7) % 7;
  if (asleep) return 'sleep';
  if (weekday === 5 && minute >= 1080) return 'party';
  return 'everyday';
}
/**
 * People at home change when the time calls for something else, not all the time, so clothes the player
 * picks stay on until then. Only outfits somebody has put together are used: with none saved for a party,
 * they go in what they usually wear. Returns who should change, and into what.
 */
export function changes(s: Readonly<GameState>, minds: Iterable<Mind>, last: Map<Id, Occasion>): { id: Id; to: Occasion }[] {
  const out: { id: Id; to: Occasion }[] = [];
  for (const m of minds) {
    const r: Resident | undefined = s.residents[m.id]; if (!r || s.houses[r.home]?.owner !== 'player' || m.actor.held) continue;
    // At work or in the water they have changed already, and change back by themselves. This waits its turn.
    if (m.visit?.act === 'work' || (r.wearing === 'swim' && !m.asleep)) continue;
    const call = calledFor(s.clock, m.asleep), before = last.get(m.id); if (call === before) continue;
    last.set(m.id, call);
    // On opening a save, leave everyone as they were, except anybody still up in their pyjamas.
    if (before === undefined && !(r.wearing === 'sleep' && call !== 'sleep')) continue;
    const to = r.outfits[call] && Object.keys(r.outfits[call]!).length ? call : 'everyday';
    // Dozing off in day clothes is fine. It is only a change if there is something to change into.
    if (to === r.wearing || (call === 'sleep' && to !== 'sleep')) continue;
    out.push({ id: r.id, to });
  }
  return out;
}
