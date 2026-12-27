/** How the map puts things. */
import type { GameState, House, Id } from '@/core/types';
import { hash } from '@/core/util';
import { NEXT_DOOR } from './plan';

type State = Readonly<GameState>;
export const household = (s: State, house: Id) => Object.values(s.residents).filter((r) => r.home === house);
export const listed = (names: string[]): string => (names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
/** "next door", "a minute away", "three minutes away". Nobody hurries on a jetty. */
export function away(metres: number): string {
  if (metres <= NEXT_DOOR) return 'next door';
  const n = Math.max(1, Math.round(metres / 32));
  return n === 1 ? 'a minute away' : `${NUMBERS[n] ?? n} minutes away`;
}
/** "Oda next door, Noor two minutes away." People the same way off are said in one breath. */
export function neighbours(s: State, near: { house: Id; metres: number }[], most = 2): string {
  const said = new Map<string, string[]>();
  for (const { house, metres } of near.slice(0, most)) {
    const who = household(s, house).map((r) => r.name), how = away(metres);
    said.set(how, [...(said.get(how) ?? []), ...(house === s.player.house ? ['you'] : who.length ? who : [s.houses[house].name])]);
  }
  if (!said.size) return 'Nobody within shouting distance.';
  return `${[...said].map(([how, who]) => `${listed(who)} ${how}`).join(', ').replace(/^./, (c) => c.toUpperCase())}.`;
}

export const QUIET = (q: number): string => (q >= 0.8 ? 'Very quiet' : q >= 0.6 ? 'Quiet' : q > 0.4 ? 'A bit of both' : q > 0.2 ? 'Lively' : 'In the thick of it');
/** What living there does for people. Both ends are good, just at different things. */
export const EFFECT = (q: number): string => (q >= 0.6 ? 'Whoever lives here rests a little better.' : q > 0.4 ? 'Whoever lives here gets a little of both: rest and company.' : 'Whoever lives here is seldom short of company.');

const GLAD: Record<string, string[]> = {
  oda: ['I’ve told everyone at this end the goat story. Time for a new audience.', 'A change of view, and somebody else does the pulling. Lovely.'],
  finn: ['She floats. Floating things ought to move now and then.', 'Better fishing over there. Don’t tell anyone.'],
  noor: ['The bread will manage. I’ll hold the shelves.', 'Is it far? No? Then yes. Mind the oven.'],
  theo: ['The lemon likes a change of light. So do I.', 'Fine by me. The tomatoes will think they’re on holiday.'],
  wren: ['A moving house? With people watching? Obviously yes.', 'I was going to redecorate the view anyway.'],
  pip: ['Can I steer? I’ll be so careful.'],
};
const ANYONE = ['Suits me. I was getting used to the view.', 'Go on, then. I’ll put the kettle where it can’t fall.', 'Water’s water. Mind the paint.'];
/** Why the neighbour does not mind changing places. The same answer each time you ask on one day. */
export function glad(s: State, h: House): { who: string | null; says: string } {
  const r = household(s, h.id).find((q) => GLAD[q.id]) ?? household(s, h.id)[0], lines = (r && GLAD[r.id]) || ANYONE;
  return { who: r?.name ?? null, says: lines[hash(`${h.id}${s.clock.day}`) % lines.length] };
}
