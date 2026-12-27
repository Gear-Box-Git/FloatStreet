import type { Cat, GameState, Id } from '@/core/types';
import '../contracts';

/** A little fish, in shells. */
export const FISH = 4;
/** Trust at which a cat may choose somebody, the number of separate days of kindness it wants first, and how many cats one household can be chosen by. */
export const CHOOSE = 72, KIND_DAYS = 4, MOST = 2;

declare module '@/core/store' {
  interface CommandMap {
    /** Puts the harbour's cats in a save that has none of them yet. */
    'cats.arrive': Record<string, never>;
    /** Trust gained. `kind` marks a day on which somebody was good to it. `shells` is what the fish cost. */
    'cat.trust': { cat: Id; resident: Id; by: number; kind?: boolean; shells?: number };
    /** The cat has chosen. Only the cats themselves send this. */
    'cat.choose': { cat: Id; resident: Id };
  }
}
/** How a cat stands with somebody, in words. */
export function trustWords(trust: number, chosen = false): string {
  if (chosen) return 'Has chosen them';
  return trust >= CHOOSE ? 'Would follow them anywhere' : trust >= 50 ? 'Comes when they sit down' : trust >= 28 ? 'Lets them stroke its ears' : trust >= 10 ? 'Knows their footsteps' : 'Has looked in their direction';
}
export const kindDays = (s: Readonly<GameState>, cat: Id): number => Number(s.facts[`${cat}.days`] ?? 0);
export const household = (s: Readonly<GameState>, cat: Cat): boolean => !!cat.chose && s.residents[cat.chose]?.home === s.player.house;
/** Somebody in the player's house this cat is ready to choose. */
export function chosenOne(s: Readonly<GameState>, cat: Cat): Id | null {
  if (cat.chose || kindDays(s, cat.id) < KIND_DAYS || Object.values(s.cats).filter((c) => household(s, c)).length >= MOST) return null;
  const best = Object.entries(cat.trust).filter(([id, t]) => t >= CHOOSE && s.residents[id]?.home === s.player.house).sort((a, b) => b[1] - a[1])[0];
  return best?.[0] ?? null;
}
