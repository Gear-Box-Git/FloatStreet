/** Small questions that quests ask about houses and people, and a few effects they share. */
import type { Game } from '@/core/game';
import type { ClothingLayer, GameState, House, Id, PlacedItem, WornPiece } from '@/core/types';
import { deriveLayout, itemBox } from '@/build/layout';
import { items, rooms, type ItemCategory } from '@/data/defs';
import { colourWord } from '@/sim/words';
import type { Effect, GoalStatus } from './contracts';

export const homeOf = (s: Readonly<GameState>): House => s.houses[s.player.house];
export const varsOf = (s: Readonly<GameState>, quest: string) => s.quests[quest]?.vars ?? {};
export const answerOf = (s: Readonly<GameState>, quest: string): string | null => s.quests[quest]?.answer ?? null;
export const roomOfKind = (h: House, kind: string): Id | undefined => Object.values(h.rooms).find((r) => rooms.find(r.def)?.kind === kind)?.id;
export const isA = (it: PlacedItem, ...kinds: ItemCategory[]): boolean => { const d = items.find(it.def); return !!d && kinds.includes(d.category); };
export const canSit = (it: PlacedItem): boolean => isA(it, 'seating') || !!items.find(it.def)?.uses?.some((u) => u.anim.startsWith('sit'));
export const placeOf = (it: PlacedItem): string => (it.at.kind === 'room' ? it.at.id : it.at.kind);
export const all = (h: House): PlacedItem[] => Object.values(h.items).filter((i) => items.has(i.def));
/** Metres between the middles of two things. */
export const apart = (h: House, a: PlacedItem, b: PlacedItem): number => { const [p, q] = [itemBox(h, a), itemBox(h, b)]; return Math.hypot(p.x - q.x, p.z - q.z); };
export function nearWindow(h: House, it: PlacedItem, reach: number): boolean {
  const p = itemBox(h, it);
  return it.at.kind === 'room' && deriveLayout(h).walls.some((w) => (w.room === placeOf(it) || w.other === placeOf(it)) && w.openings.some((o) => {
    if (o.kind !== 'window') return false;
    const t = o.t / w.length;
    return Math.hypot(w.x0 + (w.x1 - w.x0) * t - p.x, w.z0 + (w.z1 - w.z0) * t - p.z) < reach;
  }));
}
export const worn = (s: Readonly<GameState>, who: Id, layer: ClothingLayer): WornPiece | undefined => { const r = s.residents[who]; return r?.outfits[r.wearing]?.[layer] ?? r?.outfits.everyday?.[layer]; };
/** Everything they have on. */
export const outfitOf = (s: Readonly<GameState>, who: Id) => { const r = s.residents[who]; return r ? { ...r.outfits.everyday, ...r.outfits[r.wearing] } : {}; };
export { colourWord };

/** A goal made of parts, done when all are. The hint is the first one still missing. */
export function checklist(parts: [boolean, string][]): GoalStatus {
  const done = parts.filter(([ok]) => ok).length, next = parts.find(([ok]) => !ok);
  return { done: !next, progress: done / parts.length, ...(next ? { hint: next[1] } : {}) };
}

export const setVars = (game: Game, quest: string, vars: Record<string, string | number | boolean>): void =>
  void game.store.dispatch('quest.apply', { quest, key: 'vars', effects: Object.entries(vars).map(([key, value]) => ({ do: 'set', key, value })) });
export const setFacts = (game: Game, quest: string, facts: Record<string, string | number | boolean>): void =>
  void game.store.dispatch('quest.apply', { quest, key: 'facts', effects: Object.entries(facts).map(([key, value]) => ({ do: 'fact', key, value })) });
/** Note how something looks now, so a goal can tell when the player has changed it. Only the first note counts. */
export const remember = (quest: string, key: string, read: (s: Readonly<GameState>) => string): Effect => ({
  do: 'run', fn: (game) => { if (varsOf(game.store.state, quest)[key] === undefined) setVars(game, quest, { [key]: read(game.store.state) }); },
});
/** Friendship with whoever went over, and a little with the rest of the house. */
export const thank = (quest: string, who: Id, like: number): Effect => ({
  do: 'run', fn: (game) => {
    const s = game.store.state, mine = Object.values(s.residents).filter((r) => r.home === s.player.house && r.id !== who);
    game.store.dispatch('quest.apply', { quest, key: `thanks.${who}`, effects: mine.map((r) => ({ do: 'bond', a: r.id, b: who, like: r.id === s.player.active ? like : Math.round(like / 2) })) });
  },
});
/** Open the current step's tool once the talk is over. */
export const openTool: Effect = { do: 'mode', mode: 'tool' };
