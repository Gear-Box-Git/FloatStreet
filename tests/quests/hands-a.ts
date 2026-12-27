/** The player's hands for favours 7 to 16: everything goes through the real commands, so prices, locks and rules all count. */
import { expect } from 'vitest';
import type { Play } from '../support/play';
import '@/build/commands';
import '@/characters/commands';
import { nearestSpot } from '@/build/rules';
import type { ClothingLayer, Exterior, Look, Occasion, PlacedItem } from '@/core/types';
import { items } from '@/data/defs';
import { look } from '@/data/palette';

const PURSE = 250;
const spent = new WeakMap<Play, number>();
/** Do it, check it was allowed and that the whole job stays affordable, then hand the shells back so that the reward can be counted. */
function run(p: Play, what: string, go: () => { ok: boolean }): void {
  const had = p.s.shells;
  expect(go(), what).toMatchObject({ ok: true });
  const cost = (spent.get(p) ?? 0) + had - p.s.shells;
  spent.set(p, cost); expect(cost, `the bill, after ${what}`).toBeLessThanOrEqual(PURSE);
  p.edit((s) => { s.shells = had; });
}
let made = 0;
/** Buy something and stand it in the first good place near here. Returns its id. */
export function add(p: Play, house: string, def: string, at: PlacedItem['at'], x: number, z: number, more: Partial<PlacedItem> = {}): string {
  const want: PlacedItem = { id: `made${++made}`, def, look: structuredClone(items.get(def).look), at, x, z, y: 0, rot: 0, ...more };
  const spot = more.on || more.wall ? want : nearestSpot(p.s.houses[house], want);
  expect(spot, `room for ${def}`).toBeTruthy();
  run(p, def, () => p.game.store.dispatch('item.add', { house, item: spot! }));
  return want.id;
}
/** Stand something on something else. */
export function top(p: Play, house: string, def: string, on: string, dx = 0, more: Partial<PlacedItem> = {}): string {
  const t = p.s.houses[house].items[on];
  return add(p, house, def, t.at, t.x + dx, t.z, { on, y: items.get(t.def).top!, ...more });
}
export const store = (p: Play, ...ids: string[]) => ids.forEach((item) => run(p, item, () => p.game.store.dispatch('item.store', { house: 'home', item })));
export const find = (p: Play, house: string, def: string, room?: string): PlacedItem => Object.values(p.s.houses[house].items).find((i) => i.def === def && (!room || (i.at.kind === 'room' && i.at.id === room)))!;
export const dye = (p: Play, house: string, item: string, l: Look) => run(p, item, () => p.game.store.dispatch('item.look', { house, item, look: l }));
export const paint = (p: Play, house: string, room: string, part: 'wall' | 'floor', l: Look, style?: string) => run(p, room, () => p.game.store.dispatch('room.style', { house, room, part, look: l, ...(style ? { style } : {}) }));
export const outside = (p: Play, patch: Partial<Exterior>) => run(p, 'outside', () => p.game.store.dispatch('exterior.set', { house: 'home', patch }));
export const wears = (p: Play, resident: string, layer: ClothingLayer, def: string | null, c = 'white', print: string | null = null, occasion: Occasion = 'everyday') =>
  run(p, def ?? layer, () => p.game.store.dispatch('resident.wear', { resident, occasion, layer, piece: def ? { def, look: look(c, c, c, print) } : null }));
export const room = (id: string) => ({ kind: 'room', id }) as const;
