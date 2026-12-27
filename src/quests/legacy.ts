/** What a quest leaves behind on the street once it is over: small talk, and habits. */
import { TOPICS, type Topic } from '@/sim/lines';
import { ROUTINES, type Routine } from '@/sim/street';

/** Things people say to each other from now on. Give each a `when`, usually on a fact the quest set. */
export function smallTalk(...topics: (Topic & Required<Pick<Topic, 'when'>>)[]): void { add(TOPICS, topics); }
/** Places people go from now on. `from` and `to` are minutes of the day they may set out. */
export function habits(...routines: (Routine & Required<Pick<Routine, 'when'>>)[]): void { add(ROUTINES, routines); }
function add<T extends { id: string }>(to: T[], more: T[]): void {
  for (const m of more) { const at = to.findIndex((t) => t.id === m.id); if (at < 0) to.push(m); else if (import.meta.hot) to[at] = m; else throw new Error(`"${m.id}" is there already`); }
}
