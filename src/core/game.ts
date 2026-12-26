import type { Bus } from './events';
import type { Store } from './store';
import type { Id } from './types';

/** Where someone is this frame. Not saved every frame; the sim copies it into `resident.spot` now and then. */
export interface Actor {
  id: Id;
  house: Id | null;            // null = harbour (world space)
  x: number; y: number; z: number; heading: number;
  anim: string;                // see characters/contracts ANIMS
  /** Item being used, if any. */
  using: { item: Id; use: string } | null;
  /** What they are up to, in words, for the HUD. */
  doing: string;
  speed: number;
  /** Set while a cutscene or conversation drives them, so autonomy keeps its hands off. */
  held: string | null;
}

export interface System {
  id: string;
  init?(game: Game): void | Promise<void>;
  /** dt in real seconds, already clamped to 0.1. */
  update?(dt: number, game: Game): void;
  dispose?(): void;
}

export type ModeId = 'live' | 'build' | 'decorate' | 'dress' | 'talk' | 'harbour' | 'create' | 'lantern' | 'title';
export interface ModeState { id: ModeId; /** For example { house, room } or { resident, quest }. */ args: Record<string, string> }

/** Handed to every system. Services that need a screen are filled in by the view and absent in tests. */
export interface Game {
  store: Store;
  bus: Bus;
  actors: Map<Id, Actor>;
  mode: ModeState;
  setMode(id: ModeId, args?: Record<string, string>): void;
  systems: Map<string, System>;
  /** Typed lookup of another area's public object. See core/services.ts. */
  services: import('./services').Services;
}
