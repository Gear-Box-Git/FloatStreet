/** Hands for stories 5 to 8. Everything goes through the player's own commands, so a refusal, or a price nobody could pay, fails the test. */
import { expect } from 'vitest';
import '@/build/commands';
import '@/characters/commands';
import type { Play } from '../support/play';
import type { CommandMap } from '@/core/store';
import type { ClothingLayer, Exterior, GameState, House, Look, Occasion, PlacedItem, Side } from '@/core/types';
import { nearestSpot, itemProblem, onWall } from '@/build/rules';
import { items, rooms } from '@/data/defs';
import { look } from '@/data/palette';

type At = PlacedItem['at'];
const at = (place: string): At => (place === 'deck' || place === 'roof' ? { kind: place } : { kind: 'room', id: place });
export function order<K extends keyof CommandMap>(p: Play, type: K, args: CommandMap[K]): void { const r = p.game.store.dispatch(type, args); expect(r.ok ? '' : `${type}: ${r.reason}`).toBe(''); }
const add = (p: Play, house: string, item: PlacedItem) => { order(p, 'item.add', { house, item }); return item.id; };
const made = (p: Play, house: string, def: string, place: string, c: string[], more: Partial<PlacedItem> = {}): PlacedItem =>
  ({ id: `made${Object.keys(p.s.houses[house].items).length}.${def}`, def, look: c.length ? look(c[0], c[1], c[2]) : structuredClone(items.get(def).look), at: at(place), x: 0, z: 0, y: 0, rot: 0, ...more });

/** Stand something in the free spot nearest to (x, z). Give colours to have it painted. */
export function stand(p: Play, def: string, place: string, x: number, z: number, c: string[] = [], house = 'home'): string {
  const it = made(p, house, def, place, c, { x, z }), spot = nearestSpot(p.s.houses[house] as House, it);
  if (!spot) throw new Error(`no room for a ${def} in ${place}`);
  return add(p, house, spot);
}
/** Put something small on top of something else. */
export function top(p: Play, def: string, on: string, dx = 0, c: string[] = [], house = 'home'): string {
  const b = p.s.houses[house].items[on];
  return add(p, house, { ...made(p, house, def, '', c, { x: b.x + dx * Math.cos(b.rot), z: b.z - dx * Math.sin(b.rot), y: b.y + items.get(b.def).top!, on }), at: { ...b.at } });
}
/** Hang something on the first bit of wall that will take it. */
export function hang(p: Play, def: string, room: string, c: string[] = [], house = 'home'): string {
  const h = p.s.houses[house] as House, r = h.rooms[room], size = rooms.get(r.def);
  for (const y of [1.1, 1.5, 0.8, 1.8]) for (const side of ['n', 'w', 'e', 's'] as Side[]) for (let t = 0.4; t < (side === 'n' || side === 's' ? size.w : size.d); t += 0.2) {
    const it = made(p, house, def, room, c, onWall(r, side, t, y));
    if (!itemProblem(h, it)) return add(p, house, it);
  }
  throw new Error(`no wall for a ${def} in ${room}`);
}
export const walls = (p: Play, room: string, c: string, print: string | null = null, house = 'home'): void => order(p, 'room.style', { house, room, part: 'wall', look: look(c, c, 'white', print) });
export const outside = (p: Play, patch: Partial<Exterior>): void => order(p, 'exterior.set', { house: 'home', patch });
export const dress = (p: Play, who: string, layer: ClothingLayer, def: string, c: string, print: string | null = null, occasion: Occasion = 'everyday'): void =>
  order(p, 'resident.wear', { resident: who, occasion, layer, piece: { def, look: look(c, c, c, print) as Look } });
/** The player's hands, on a budget. The shells are put back, because the harness counts the reward. */
export const hands = (fn: (p: Play) => void, budget = 250) => (p: Play): void => { const had = p.s.shells; fn(p); expect(had - p.s.shells, 'what it cost').toBeLessThanOrEqual(budget); p.edit((s) => { s.shells = had; }); };
/** Facts from earlier parts. */
export const was = (facts: Record<string, string | boolean>) => (s: GameState): void => void Object.assign(s.facts, facts);
/** Enough neighbours helped for a late story to begin, however many quests there are yet. */
export const helped = (n: number) => (s: GameState): void => { for (let i = Object.values(s.quests).filter((q) => q.status === 'done').length; i < n; i++) s.quests[`earlier.${i}`] = { status: 'done', step: 'end', answer: null, vars: {}, startedDay: 3, doneDay: 3 }; };
