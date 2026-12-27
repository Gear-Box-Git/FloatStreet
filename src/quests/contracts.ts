import type { Game, ModeId } from '@/core/game';
import type { GameState, House, Id, Look } from '@/core/types';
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
/**
 * Lines are said in order, then a choice is offered, or the talk moves `to` another node, or ends.
 * Effects run as the talk leaves the node. A line may use {me}, for whoever the player is, and {name}
 * for any quest variable.
 */
export interface TalkNode {
  id: string; lines: Line[]; choices?: Choice[]; to?: string; effects?: Effect[];
  /** Picks the next node from what the player actually did. Used in place of `to`. */
  go?: (s: GameState) => string;
}

export type Effect =
  | { do: 'step'; step: string }
  | { do: 'set'; key: string; value: string | number | boolean }      // quest var
  | { do: 'fact'; key: string; value: string | number | boolean }     // lasting fact
  | { do: 'unlock'; key: string } | { do: 'shells'; amount: number }
  | { do: 'give'; def: string } | { do: 'bond'; a: Id; b: Id; like?: number; love?: number }
  /** Mode 'tool' opens whatever the current step's `tool` says. */
  | { do: 'mode'; mode: string; args?: Record<string, string> }
  /** Room for more: the player's raft grows until it holds this many rooms. Never shrinks. */
  | { do: 'raft'; rooms: 6 | 8 | 10 | 12 }
  /** Tie up a building for the street to mend together, and let the player work on it. See `sites`. */
  | { do: 'site'; site: string }
  /** Visitors to this quest go and wait somewhere else, for example at a building site. */
  | { do: 'gather'; who: Id[]; house: Id }
  /** What they do with their days. */
  | { do: 'about'; resident: Id; job?: string; hobby?: string }
  /** Fall out, or make it up. A house with a feud in it, or a feuding owner, flies lightning. */
  | { do: 'feud'; a: Id; b: Id; on: boolean }
  | { do: 'moveIn'; resident: Id; house: Id } | { do: 'lend'; house: Id; on: boolean }   // let the player edit a neighbour's house
  | { do: 'scene'; scene: string }
  /** A finish of theirs to use on anything. */
  | { do: 'recipe'; id: string; name: string; maker: string; look: Look }
  | { do: 'run'; fn: (game: Game) => void };

export interface GoalStatus { done: boolean; progress?: number; hint?: string }
export interface QuestStep {
  id: string;
  /** Short task line for the HUD card, for example "Find a way up without stairs". */
  task: string | ((s: GameState) => string);
  /** Conversation that opens this step when you talk to someone. */
  talk?: { with: Id; start: string; /** Starts by itself as soon as the step begins. */ auto?: boolean };
  /** Which dot on the card this belongs to, from 0. Steps that share one are different ways through the same part. */
  phase: number;
  /** Opens the right tool again if the player left it, for example { mode: 'dress', args: { resident: 'finn' } }. */
  tool?: (s: GameState) => { mode: ModeId; args?: Record<string, string> };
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
  /** Of each kind, one is offered at a time, lowest first. */
  order?: number;
  /** Life stories and harbour projects come in parts, days apart. Each part is a quest with its own answers. */
  series?: { id: string; title: string; part: number; of: number };
  /** Neighbours who come over and wait on your deck while this is going on. */
  visitors?: Id[];
  /** A card for the quiet spell afterwards. No goal, just an idea. */
  after?: { title: string; task: string };
}
export const quests = new Registry<QuestDef>('quests');

/** A line in the player's book of favours. */
export interface QuestEntry {
  id: string; title: string; kind: QuestDef['kind']; giver: Id; series?: QuestDef['series']; pinned: boolean; started: boolean;
  /** What to do next, or, once it is over, what stayed different. */
  text: string;
  /** What the player did about it. */
  answer?: string;
}
export interface QuestService {
  /** Everything going on, and everything that has been, newest first. */
  log(): { open: QuestEntry[]; done: QuestEntry[] };
  /** Follow this one on the card. */
  pin(id: string): void;
  offer(id: string): void; begin(id: string): void;
  /** Quest card for the HUD: the pinned quest. */
  pinned(): { id: string; title: string; task: string; progress: number; hint?: string; dots: { done: number; total: number }; /** What a tap on the card will do, if anything. */ action?: { text: string; icon: IconName }; /** The mode this step is worked on in, so that screen can say what is wanted. */ tool?: ModeId; /** The step’s goal is met, and only waits for them to finish up. */ met?: boolean; /** A scene is being acted out, so the interface can step back. */ acting?: boolean } | null;
  /** Current conversation, or null. UI draws it. */
  talk(): { quest: string | null; with: Id; line: Line; choices: Choice[]; more: boolean } | null;
  startTalk(withWho: Id): boolean;
  next(): void; choose(id: string): void;
  /** Do the obvious next thing for the pinned quest: walk over and talk, or open the right tool. For a tap on the quest card. */
  follow(): boolean;
  /** Bumps whenever talk() or pinned() may have changed. */
  onChange(fn: () => void): () => void;
}
declare module '@/core/services' { interface ServiceMap { quests: QuestService } }
declare module '@/core/events' {
  interface EventMap {
    /** A favour is finished, and this is the thank you. */
    /** Look what they made: the whole building from outside, for a moment, before anybody says anything. */
    'quest.show': { house: Id };
    'quest.gift': { from: Id; text: string };
    /** Somebody has set off next door for a talk, or is about to step aboard there. The camera goes along. */
    'quest.trip': { resident: Id; to: Id; house: Id; part: 'leaving' | 'arriving' };
  }
}

/** A building the whole street works on. It is an ordinary house that nobody lives in. */
export interface SiteDef { id: string; /** As it was found: weathered, and not much use to anybody. */ make(): House }
export const sites = new Registry<SiteDef>('sites');

/** A short piece of acting between steps. It must leave things right even if it is cut short. */
export interface SceneTools {
  game: Game;
  /** Seconds of play, not of the harbour's clock. */
  wait(seconds: number): Promise<void>;
  says(who: Id, text: string, mood?: Mood): void;
  /** True once the scene has been given up on, so it should stop where it is. */
  readonly over: boolean;
}
export interface SceneDef { id: string; play(t: SceneTools): Promise<void>; /** Puts everything where the scene would have left it. Safe to run twice. */ settle(game: Game): void }
export const scenes = new Registry<SceneDef>('scenes');

declare module '@/core/store' {
  interface CommandMap {
    'quest.offer': { quest: string };
    'quest.begin': { quest: string };
    'quest.pin': { quest: string };
    /** Hand over anything a finished quest gives now that it did not give when it was finished. */
    'quest.catch-up': Record<string, never>;
    'quest.answer': { quest: string; answer: string };
    /** The parts of a step's effects that change the save, all at once. `key` stops gifts being given twice. */
    'quest.apply': { quest: string; key: string; effects: Effect[] };
    'quest.finish': { quest: string };
  }
}
