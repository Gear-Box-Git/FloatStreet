/** The player's hands, through the same commands the building and dressing screens use, so the rules and the prices apply. */
import '@/build/commands';
import '@/characters/commands';
import type { ClothingLayer, Look, Occasion, PlacedItem } from '@/core/types';
import type { CommandMap, CommandType } from '@/core/store';
import { cloneLook, clothing, items } from '@/data/defs';
import { look } from '@/data/palette';
import type { Play } from '../support/play';

const purse = new WeakMap<Play['game'], number>();
export function act<K extends CommandType>(p: Play, type: K, args: CommandMap[K]): void {
  const before = p.s.shells, r = p.game.store.dispatch(type, args), cost = before - p.s.shells, spent = (purse.get(p.game) ?? 0) + cost;
  if (!r.ok) throw new Error(`${type} ${JSON.stringify(args).slice(0, 200)}: ${r.reason}`);
  if (spent > 250) throw new Error(`that comes to ${spent} shells, more than somebody may have`);
  // Handed back, so the pay for the quest can be told from what was spent on it.
  purse.set(p.game, spent); p.edit((s) => { s.shells += cost; });
}
let n = 0;
/** Buy something and put it exactly here. Returns its id. */
export function add(p: Play, house: string, def: string, at: PlacedItem['at'], x: number, z: number, more: Partial<PlacedItem> = {}): string {
  const id = `made.${n++}`;
  act(p, 'item.add', { house, item: { id, def, look: cloneLook(items.get(def).look), at, x, z, y: 0, rot: 0, ...more } });
  return id;
}
/** Stand something on a table that is already there. */
export function onto(p: Play, house: string, table: string, def: string, dx = 0, l?: Look): string {
  const t = p.s.houses[house].items[table];
  return add(p, house, def, t.at, t.x + dx, t.z, { on: table, y: items.get(t.def).top!, ...(l ? { look: l } : {}) });
}
export const paint = (p: Play, house: string, item: string, l: Look): void => act(p, 'item.look', { house, item, look: l });
export const find = (p: Play, house: string, def: string, room?: string): string => Object.values(p.s.houses[house].items).find((i) => i.def === def && (!room || (i.at.kind === 'room' ? i.at.id : i.at.kind) === room))!.id;
export const dress = (p: Play, resident: string, occasion: Occasion, layer: ClothingLayer, def: string, c: string, print: string | null = null): void =>
  act(p, 'resident.wear', { resident, occasion, layer, piece: { def: clothing.get(def).id, look: look(c, c, c, print) } });
