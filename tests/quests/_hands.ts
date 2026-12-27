/** The player's hands, through the real commands, so a test also proves the rules and the prices allow it. */
import '@/build/commands';
import '@/characters/commands';
import { expect } from 'vitest';
import type { Play } from '../support/play';
import { roomProblem, nearestSpot } from '@/build/rules';
import type { CommandMap, CommandType } from '@/core/store';
import type { ClothingLayer, Exterior, Look, Occasion, PlacedItem, Turn } from '@/core/types';
import { items } from '@/data/defs';
import { look } from '@/data/palette';

export const plain = (c: string, print: string | null = null): Look => look(c, c, c, print);
/** Do it, and fail with the player's own message if the game would not let them. */
export function act<K extends CommandType>(p: Play, type: K, args: CommandMap[K]): void {
  const r = p.game.store.dispatch(type, args);
  expect(r.ok, `${type}: ${JSON.stringify(r)}`).toBe(true);
}
let n = 0;
interface More { house?: string; look?: Look; on?: string; wall?: PlacedItem['wall']; y?: number; rot?: number; stored?: string }
/** Put something new down as near as it will go to a spot. */
export function add(p: Play, def: string, at: 'deck' | string, x: number, z: number, more: More = {}): string {
  const house = more.house ?? 'home', h = p.s.houses[house], base = more.on ? h.items[more.on] : undefined, id = `made.${n++}`;
  const want: PlacedItem = {
    id, def, look: more.look ?? structuredClone(items.get(def).look), at: at === 'deck' ? { kind: 'deck' } : { kind: 'room', id: at }, rot: more.rot ?? 0,
    x: base ? base.x + x : x, z: base ? base.z + z : z, y: base ? items.get(base.def).top! : more.y ?? 0, ...(more.on ? { on: more.on } : {}), ...(more.wall ? { wall: more.wall } : {}),
  };
  const item = more.on || more.wall ? want : nearestSpot(h, want);
  expect(item, `a place for the ${def}`).toBeTruthy();
  act(p, 'item.add', { house, item: item!, ...(more.stored ? { stored: more.stored } : {}) });
  return id;
}
export const move = (p: Play, id: string, x: number, z: number, rot?: number, house = 'home'): void => { const i = p.s.houses[house].items[id]; act(p, 'item.move', { house, item: id, at: i.at, x, z, y: i.y, rot: rot ?? i.rot, ...(i.on ? { on: i.on } : {}) }); };
export const paint = (p: Play, id: string, l: Look, house = 'home'): void => act(p, 'item.look', { house, item: id, look: { ...l, shape: p.s.houses[house].items[id].look.shape } });
export const wall = (p: Play, room: string, l: Look, style?: string): void => act(p, 'room.style', { house: 'home', room, part: 'wall', look: l, ...(style ? { style } : {}) });
export const outside = (p: Play, patch: Partial<Exterior>, house = 'home'): void => act(p, 'exterior.set', { house, patch });
export const dress = (p: Play, resident: string, layer: ClothingLayer, def: string, l: Look, occasion: Occasion = 'everyday'): void => act(p, 'resident.wear', { resident, occasion, layer, piece: { def, look: l } });
/** The first place upstairs that the rules allow, as the tray's own "put it somewhere" would find. */
export function upstairs(p: Play, def: string, id: string): void {
  const h = p.s.houses.home;
  for (const rot of [0, 1] as Turn[]) for (let x = 0; x < h.raft.w; x++) for (let z = 0; z < h.raft.d; z++) {
    if (!roomProblem(h, { def, x, z, rot, level: 1, raised: false })) return act(p, 'room.add', { house: 'home', def, furnished: false, id, x, z, rot, level: 1, raised: false });
  }
  throw new Error(`no place upstairs for a ${def}`);
}
/** Nobody should need more than this for a favour. The shells are put back after, so the harness can count the reward. */
export const within = (shells: number, make: (p: Play) => void) => (p: Play): void => { const had = p.s.shells; make(p); expect(had - p.s.shells, 'what it cost').toBeLessThanOrEqual(shells); p.edit((s) => { s.shells = had; }); };
/** Juno has already lost her luggage. */
export const lostLuggage = (s: Play['s']): void => { (s as { quests: Record<string, unknown> }).quests['lost-luggage'] = { status: 'done', step: 'end', answer: 'kit', vars: {}, startedDay: 3, doneDay: 3 }; };
