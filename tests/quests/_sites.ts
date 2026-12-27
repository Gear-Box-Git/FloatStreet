/** Hands for building at a harbour site. Everything goes through the real commands, so it also has to be allowed. */
import '@/build/commands';
import '@/characters/commands';
import { expect } from 'vitest';
import type { Play } from '../support/play';
import type { CommandMap } from '@/core/store';
import type { ClothingLayer, Exterior, GameState, Look, PlacedItem } from '@/core/types';
import { cloneLook, items } from '@/data/defs';
import { look } from '@/data/palette';
import { sites } from '@/quests/contracts';

export const on = { kind: 'deck' } as const;
export const in_ = (id: string) => ({ kind: 'room', id }) as const;
/** A site as an earlier part would have left it. */
export const built = (s: GameState, id: string, facts: Record<string, string> = {}): void => { s.houses[id] = sites.get(id).make(); Object.assign(s.facts, { [`lend.${id}`]: true }, facts); };
export function cmd<K extends keyof CommandMap>(p: Play, type: K, args: CommandMap[K]): void { const r = p.game.store.dispatch(type, args); expect(r.ok, `${type} ${JSON.stringify(args)}: ${r.ok ? '' : r.reason}`).toBe(true); }
export const paint = (p: Play, house: string, patch: Partial<Exterior>) => cmd(p, 'exterior.set', { house, patch });
let n = 0;
/** Put something down at an exact spot, in one colour if given. */
export function add(p: Play, house: string, def: string, at: PlacedItem['at'], x: number, z: number, more: Partial<PlacedItem> & { c?: string } = {}): string {
  const { c, ...rest } = more, id = `made.${n++}`, l: Look = c ? { ...cloneLook(items.get(def).look), c: [c, c, c] } : cloneLook(items.get(def).look);
  cmd(p, 'item.add', { house, item: { id, def, look: l, at, x, z, y: 0, rot: 0, ...rest } });
  return id;
}
export const room = (p: Play, house: string, def: string, x: number, z: number, more: { level?: 0 | 1; raised?: boolean; id?: string; rot?: 0 | 1 | 2 | 3 } = {}) => cmd(p, 'room.add', { house, def, x, z, rot: 0, level: 0, raised: false, furnished: false, ...more });
export const dress = (p: Play, resident: string, layer: ClothingLayer, def: string, c: string) => cmd(p, 'resident.wear', { resident, occasion: 'everyday', layer, piece: { def, look: look(c) } });
/** Enough favours done for a late project to be offered, however few of the other quests exist yet. */
export const seasoned = (s: GameState): void => { for (let i = 0; i < 30; i++) s.quests[`old.${i}`] = { status: 'done', step: '', answer: null, vars: {}, startedDay: 3, doneDay: 3 }; };
