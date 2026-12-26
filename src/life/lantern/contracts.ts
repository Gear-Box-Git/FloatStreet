import type { BufferGeometry } from 'three';
import { Registry } from '@/core/registry';
import type { GameState, Id, Look } from '@/core/types';
import type { Customisable } from '@/data/defs';

/**
 * Lantern Night, as the rest of the game sees it. `src/net` keeps the count and says where each
 * lantern drifts; this part gathers the street, runs the evening and hands the interface one
 * service, `evening`. Everything but the drawing works with no screen.
 */

/** What a lantern is made of. `paper` glows in the first colour, `trim` glows fainter in the print's colour, `frame` is solid. */
export type Role = 'paper' | 'trim' | 'frame';
/** Metres, sitting on the water at y = 0, front towards +z. `wrap` lays the print round the outside instead of straight on. */
export interface Pen { add(role: Role, g: BufferGeometry, wrap?: boolean): Pen }
export interface LanternDef extends Customisable {
  /** A few words for its tile's label. */
  about: string;
  /** Height at the middle of the slider, for hanging it up. */
  tall: number;
  draw(p: Pen): void;
}
/** Shapes live in `src/content/lanterns`. */
export const lanternShapes = new Registry<LanternDef>('lanternShapes');

export interface Draft { maker: Id; style: string; look: Look; wish: string }
/** away = not on the quay; quay = the gathering; making = at the workshop table; floating = setting one down; goal = the harbour's moment. */
export type Phase = 'away' | 'quay' | 'making' | 'floating' | 'goal';
export type Gift = { kind: 'keepsake' | 'shape' | 'print'; id: string; name: string };
export interface Invite {
  /** gathering = Saturday dusk, nothing begun; opened = a friend has begun; on = begun, and we have been. */
  kind: 'gathering' | 'opened' | 'on'; title: string; text: string; go: string; /** Changes when there is something new to say. */ key: string;
}
export interface Label { id: Id; title: string; text: string; wish?: string }

/** Somebody of ours setting a lantern down, from picking it up to walking back. Seconds. */
export interface Act {
  maker: Id; lantern: Id; t: number;
  /** World metres, first point to last. The last is the edge of the landing. */
  path: { x: number; z: number }[];
  /** When they reach the edge, when paper meets water, and when it is over. */
  edge: number; touch: number; end: number;
  /** It is on the water. */
  down?: boolean;
}
export interface EveningService {
  /** The lantern being set down now. */
  readonly act: Act | null;
  /** Seconds into the harbour's moment, or 0. */
  readonly moment: number;
  /** Somebody is talking to us; the evening waits. */
  readonly paused: boolean;
  readonly phase: Phase;
  /** The harbour has had its moment tonight. */
  readonly lit: boolean;
  invite(): Invite | null;
  /** Take the household down to the quay, opening the night if need be. */
  go(): void;
  leave(): void;
  /** Would leaving now end it for friends who are still there? */
  endsForOthers(): boolean;

  /** Who may make one: our own people. */
  makers(): Id[];
  readonly draft: Draft | null;
  /** Sit down at the table. Starts from the colours the maker is wearing. */
  make(): void;
  change(patch: Partial<Draft>): void;
  surprise(random?: () => number): void;
  /** Back from the table with nothing made. The draft is kept for next time. */
  putDown(): void;
  /** Finished: light it and take it out to the quay. */
  finish(): { ok: true; id: Id } | { ok: false; reason: string };

  /** Our lanterns still in somebody's hands, oldest first. */
  inHand(): Id[];
  /** How much paper is left. */
  left(): number;
  float(): boolean;
  /** Cut to the end of what is playing. */
  skip(): void;

  /** Faces for the corner: friends' people when moored, otherwise neighbours. */
  visiting(): Id[];
  /** Who made a lantern, and what they wished if it is ours. */
  label(lantern: Id): Label | null;
  /** The lantern the player asked about. */
  readonly asked: Label | null;
  ask(lantern: Id | null): void;
  /** What tonight brought, until it has been shown. */
  readonly gift: Gift | null;
  tookGift(): void;
  onChange(fn: () => void): () => void;
}
declare module '@/core/services' { interface ServiceMap { evening: EveningService; /** Only where there is a screen. World metres. */ eveningView: { whereIs(lantern: Id): import('three').Vector3 | null } } }
declare module '@/core/store' {
  interface CommandMap {
    /** Bring in anyone from the street who is not in the save yet. */
    'lantern.gather': Record<string, never>;
    /** The first of ours went on the water: everyone is the better for it. Once a night, however often it is asked. */
    'lantern.joined': { night: Id; mine: Id[]; street: Id[]; style: string; look: Look };
    /** What can be seen on the water for the rest of the night. */
    'lantern.glow': { glow: Glow };
    'lantern.wish': { lantern: Id; wish: string };
    /** Home late. Never turns the clock back. */
    'lantern.home': { minute: number };
  }
}
declare module '@/core/events' {
  interface EventMap {
    'evening.phase': { phase: Phase };
    'evening.gift': Gift;
  }
}
/** Enough to draw tonight's water again after the app was closed. Kept in one fact, as text. */
export interface Glow { night: Id; day: number; neighbours: number; /** The harbour reached its goal, so its stars are up. */ lit?: boolean; ours: { id: Id; maker: string; style: string; look: Look; lane: number }[] }
export type S = Readonly<GameState>;
