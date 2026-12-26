import type { Game } from '@/core/game';
import type { GameState, Id } from '@/core/types';
import type { Mood } from '@/characters/contracts';
import { Registry } from '@/core/registry';

export type IconName = string;
export interface Line { who: Id | 'player'; text: string; mood?: Mood; anim?: string }
export interface Choice {
  id: string; text: string; icon?: IconName; tone?: 'primary' | 'warm' | 'plain';
  /** Hide the choice unless this is true. */
  when?: (s: GameState) => boolean;
  /** Runs when picked. */
  effects?: Effect[];
  /** Next dialogue node, or end the talk. */
  to?: string;
  /** Marks this as the player's answer to the quest. */
  answer?: string;
}
export interface TalkNode { id: string; lines: Line[]; choices?: Choice[]; to?: string; effects?: Effect[] }

export type Effect =
  | { do: 'step'; step: string }
  | { do: 'set'; key: string; value: string | number | boolean }      // quest var
  | { do: 'fact'; key: string; value: string | number | boolean }     // lasting fact
  | { do: 'unlock'; key: string } | { do: 'shells'; amount: number }
  | { do: 'give'; def: string } | { do: 'bond'; a: Id; b: Id; like?: number; love?: number }
  | { do: 'mode'; mode: string; args?: Record<string, string> }
  | { do: 'moveIn'; resident: Id; house: Id } | { do: 'lend'; house: Id; on: boolean }   // let the player edit a neighbour's house
  | { do: 'scene'; scene: string }
  | { do: 'run'; fn: (game: Game) => void };

export interface GoalStatus { done: boolean; progress?: number; hint?: string }
export interface QuestStep {
  id: string;
  /** Short task line for the HUD card, for example "Find a way up without stairs". */
  task: string | ((s: GameState) => string);
  /** Conversation that opens this step when you talk to someone. */
  talk?: { with: Id; start: string };
  /** Checked after every change. When done, `then` runs. */
  goal?: (game: Game) => GoalStatus;
  then?: Effect[];
  /** Where the arrow points. */
  marker?: (s: GameState) => { house?: Id; resident?: Id; item?: Id } | null;
}
/**
 * House rule from the concept: every quest has at least two answers, and at least one must be
 * something the player designs. `tests/content.test.ts` fails the build otherwise.
 */
export interface QuestAnswer { id: string; label: string; designed: boolean; /** What stays different afterwards. */ legacy: string }
export interface QuestDef {
  id: string; title: string; kind: 'favour' | 'story' | 'project';
  giver: Id; summary: string;
  answers: QuestAnswer[];
  /** When it may be offered. */
  when?: (s: GameState) => boolean;
  start: string;
  steps: QuestStep[];
  talk: TalkNode[];
  rewards: Effect[];
  /** Shown before finishing. */
  rewardText: string;
}
export const quests = new Registry<QuestDef>('quests');

export interface QuestService {
  offer(id: string): void; begin(id: string): void;
  /** Quest card for the HUD: the pinned quest. */
  pinned(): { id: string; title: string; task: string; progress: number; hint?: string; dots: { done: number; total: number } } | null;
  /** Current conversation, or null. UI draws it. */
  talk(): { quest: string | null; with: Id; line: Line; choices: Choice[]; more: boolean } | null;
  startTalk(withWho: Id): boolean;
  next(): void; choose(id: string): void;
  /** Bumps whenever talk() or pinned() may have changed. */
  onChange(fn: () => void): () => void;
}
declare module '@/core/services' { interface ServiceMap { quests: QuestService } }
