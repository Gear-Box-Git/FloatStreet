/** A harbour where all eight live in houses of their own, and somebody to watch it for days at a time. */
import { newGame } from '@/app/newGame';
import { PEOPLE } from '@/content/people/starters';
import type { GameState, House, Id } from '@/core/types';
import { look } from '@/data/palette';
import { quests } from '@/quests/contracts';
import { navOf } from '@/sim/nav';
import type { Play } from './play';

/** Homes for everyone, copied from Oda's, and every favour already done. */
export function harbour(facts: GameState['facts'] = {}): GameState {
  const s = newGame(), oda = s.houses['oda-house'];
  oda.access = { up: { id: 'up', kind: 'ramp', look: look('coral'), x: 5.8, z: 7, dir: 's', width: 1, legs: [{ length: 1.2, turn: 0 }, { length: 4.4, turn: -1 }] } };
  delete oda.items['oda-house.d1'];
  for (const [who, berth] of [[['finn'], 'b3'], [['noor'], 'b6'], [['theo', 'pip'], 'b4'], [['wren'], 'b7']] as const) {
    const id = `${who[0]}-house`;
    if (!s.houses[id]) s.houses[id] = { ...JSON.parse(JSON.stringify(oda).replaceAll('oda-house', id).replaceAll('oda.', `${who[0]}.`)) as House, name: `${PEOPLE[who[0]].name}’s place`, berth };
    for (const [i, p] of who.entries()) if (!s.residents[p]) s.residents[p] = { ...structuredClone(PEOPLE[p]), home: id, spot: { house: id, x: 6.5 - i * 2, y: 0, z: 9, heading: 0 } };
  }
  s.residents.oda.needs = { rest: 70, company: 70, purpose: 70 };
  s.facts = { 'oda.fix': 'ramp', 'oda.home': true, ...facts };
  for (const q of quests.all()) s.quests[q.id] = { status: 'done', step: q.steps.at(-1)!.id, answer: q.answers[0].id, vars: {}, startedDay: 0, doneDay: 0 };
  return s;
}

export interface Watched { faults: string[]; /** Callers at the player's house, by day. */ callers: Map<number, Id[]>; calls: { day: number; who: Id; house: Id }[]; doing: Map<Id, Set<string>>; topics: Map<string, number>; jetty: number[] }
/** Lives a number of days as fast as it can, writing down anything a player would call broken. */
export async function watch(p: Play, days: number, each?: (minute: number) => void): Promise<Watched> {
  const faults: string[] = [], callers = new Map<number, Id[]>(), calls: Watched['calls'] = [], doing = new Map<Id, Set<string>>(), topics = new Map<string, number>(), jetty: number[] = [];
  const inside = new Map<Id, number>(), still = new Map<Id, { x: number; z: number; since: number; doing: string }>(), from = p.s.clock.day, off = [
    p.game.bus.on('neighbour.called', ({ resident, house }) => { const day = p.s.clock.day; calls.push({ day, who: resident, house }); if (house === p.s.player.house) (callers.get(day) ?? callers.set(day, []).get(day)!).push(resident); }),
    p.game.bus.on('resident.says', (e) => topics.set(e.text, (topics.get(e.text) ?? 0) + 1)),
  ];
  let last = -1;
  while (p.s.clock.day < from + days) {
    p.game.tick(0.1);
    const { day, minute } = p.s.clock, now = day * 1440 + minute, time = `day ${day} ${Math.floor(minute / 60)}:${minute % 60}`;
    if (now === last) continue;
    last = now;
    await Promise.resolve();
    each?.(minute);
    const list = [...p.game.actors.values()];
    jetty.push(list.filter((a) => !a.house).length);
    for (const a of list) {
      (doing.get(a.id) ?? doing.set(a.id, new Set()).get(a.id)!).add(a.doing);
      if (![a.x, a.y, a.z, a.heading].every(Number.isFinite)) faults.push(`${time} ${a.id} is nowhere`);
      const s = still.get(a.id);
      if (!s || Math.hypot(s.x - a.x, s.z - a.z) > 0.05 || s.doing !== a.doing) still.set(a.id, { x: a.x, z: a.z, since: now, doing: a.doing });
      else if (now - s.since > (/sleep/i.test(a.doing + a.anim) ? 700 : 150)) { faults.push(`${time} ${a.id} stuck: ${a.doing} at ${a.house} ${a.x.toFixed(1)},${a.z.toFixed(1)}`); s.since = now; }
      if (a.house && !a.using && a.speed === 0 && navOf(p.s.houses[a.house]).clearance(a, a.id === 'oda') < -0.12) { const n = (inside.get(a.id) ?? 0) + 1; inside.set(a.id, n); if (n === 5) faults.push(`${time} ${a.id} is inside something: ${a.doing}`); } else inside.delete(a.id);
      // By the small hours everybody is in a bed of their own.
      if (minute === 200 && (a.house !== p.s.residents[a.id].home || a.anim !== 'sleep')) faults.push(`${time} ${a.id} is not asleep at home: ${a.doing} at ${a.house}`);
    }
    if (minute === 200) for (const id of Object.keys(p.s.residents)) if (!p.game.actors.has(id) && p.s.houses[p.s.residents[id].home]) faults.push(`${time} ${id} is missing`);
  }
  off.forEach((f) => f());
  return { faults, callers, calls, doing, topics, jetty };
}
