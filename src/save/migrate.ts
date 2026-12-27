import type { GameState } from '@/core/types';
import { SaveError } from './format';

/** Raise this and add a step to `STEPS` when an old save would no longer make sense as it is. */
export const SAVE_VERSION = 1;

type Raw = Record<string, unknown>;
/** `STEPS[n]` turns a version n document into version n + 1. It may change the document in place. */
export type Steps = Record<number, (doc: Raw) => Raw>;
export const STEPS: Steps = {};

const isObject = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Brings any older document up to `to`. */
export function migrate(doc: unknown, steps: Steps = STEPS, to = SAVE_VERSION): Raw {
  if (!isObject(doc) || !Number.isInteger(doc.version)) throw new SaveError('damaged', 'That save is damaged and can’t be opened.');
  if ((doc.version as number) > to) throw new SaveError('newer', 'That save is from a newer Float Street. Update the app, then open it again.');
  let out: Raw = doc;
  for (let v = doc.version as number; v < to; v++) {
    const step = steps[v];
    if (!step) throw new SaveError('damaged', 'That save is too old for this version of Float Street.');
    out = { ...step(out), version: v + 1 };
  }
  return out;
}

/**
 * Fills in what later versions added without needing a step (a new setting, a new collection), and
 * checks the few links the game cannot start without. `fallback` is a new game.
 */
export function settle(doc: Raw, fallback: GameState): GameState {
  const s = { ...structuredClone(fallback) as unknown as Raw, ...doc } as unknown as GameState;
  s.settings = { ...fallback.settings, ...(isObject(doc.settings) ? doc.settings : {}) } as GameState['settings'];
  const whole = (['houses', 'residents', 'player', 'clock', 'storage', 'unlocks', 'recipes', 'quests', 'facts', 'prints'] as const).every((k) => isObject(s[k]));
  if (!whole || !Number.isFinite(s.clock.day) || !Number.isFinite(s.clock.minute)) throw new SaveError('damaged', 'That save is damaged and can’t be opened.');
  if (!s.houses[s.player.house]) s.player = { ...s.player, house: Object.values(s.houses).find((h) => h.owner === 'player')?.id ?? '' };
  if (!s.residents[s.player.active]) s.player = { ...s.player, active: Object.values(s.residents).find((r) => r.home === s.player.house)?.id ?? '' };
  if (!s.player.house || !s.player.active) throw new SaveError('damaged', 'That save has no house in it, so it can’t be opened.');
  if (!Number.isFinite(s.shells)) s.shells = 0;
  // The first raft used to hold exactly the four rooms it came with.
  const home = s.houses[s.player.house];
  if (home.raft.maxRooms === 4) s.houses = { ...s.houses, [home.id]: { ...home, raft: { ...home.raft, maxRooms: 5 } } };
  return s;
}
