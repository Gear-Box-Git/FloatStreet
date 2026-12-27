import type { Actor, Game } from '@/core/game';
import type { House, Id, NeedId, Resident } from '@/core/types';
import { effectsOf, type QuirkEffect } from './quirks';
import { navOf, type Crowd, type HouseNav } from './nav';
import type { NavPoint } from './contracts';

/**
 * What someone is doing, as a generator that is handed the seconds since its last turn. Returning
 * true means it worked. Ending one early runs its `finally`, which is how seats are given back.
 */
export type Script = Generator<void, boolean, number>;

export interface Chat { a: Id; b: Id; speaker: Id | null; over: boolean }

/** The part of a person that is not saved: today's thoughts, and what their hands are doing. */
export interface Mind {
  id: Id; actor: Actor; wheels: boolean; fx: QuirkEffect[];
  script: Script | null;
  /** A wave or the like, played over the top; the script waits and then carries on. */
  aside: Script | null; kind: 'auto' | 'order';
  settle: ((ok: boolean) => void) | null;
  /** Needs gained per game hour, by what they are doing and by any chat going on over the top. */
  gain: Partial<Record<NeedId, number>>; chatGain: number;
  /** Where to step back to from a seat or bed. */
  perch: NavPoint | null;
  /** Floor they are heading for or standing on, so nobody else picks it. */
  claim: { x: number; z: number } | null;
  chat: Chat | null;
  /** Happy to be drawn into a chat or a wave. */
  light: boolean; asleep: boolean;
  /** Seconds before the next thought. */
  pause: number;
  /** Day each daily thing was last done. */
  done: Record<string, number>;
  /** When they last did each thing, so they do not do it twice running. */
  recent: Map<string, number>;
  /** Out visiting: where, and until when. */
  visit: { house: Id; until: number; act?: string } | null;
  /** When they last waved to each person. */
  greeted: Map<Id, number>;
  /** Speed, and whether they are on their way somewhere even if stopped to let someone by. */
  v: number; moving: boolean;
  /** How fast they were going when told to go somewhere else, and when, so that they can walk on without stopping first. */
  coast: { v: number; at: number } | null;
  /** What they were sitting or lying on when called away, until they get up from it. */
  rest: { using: NonNullable<Actor['using']>; anim: Actor['anim'] } | null;
  /** Walking animation, 'carry' when their hands are full. */
  gait: string;
  /** Has gone off the edge of the map and should be taken away. */
  gone: boolean;
  nav: HouseNav | null; stuck: number;
}

export const isWheels = (r: Resident): boolean => r.aids.some((a) => a.def.includes('wheelchair'));
export function newMind(r: Resident, actor: Actor): Mind {
  return {
    id: r.id, actor, wheels: isWheels(r), fx: effectsOf(r.quirks), script: null, aside: null, kind: 'auto', settle: null, gain: {}, chatGain: 0, perch: null, claim: null, chat: null,
    light: true, asleep: false, pause: 0.5, done: {}, recent: new Map(), visit: null, greeted: new Map(), v: 0, moving: false, coast: null, rest: null, gait: 'walk', gone: false, nav: null, stuck: 0,
  };
}

/** What the scripts can see and touch. */
export interface Ctx {
  game: Game;
  minds: Map<Id, Mind>;
  /** `item:use` → who has it. */
  slots: Map<string, Id>;
  rand(): number;
  /** A clock for how long things take. It runs on while the harbour's own clock is stopped for building. */
  now(): number;
  minute(): number;
  says(id: Id, text: string, mood?: string): void;
  interrupt(m: Mind): void;
  start(m: Mind, script: Script, kind?: Mind['kind']): void;
  /** Bring someone onto the map at a point on the jetty. */
  appear(id: Id, at: NavPoint): Mind | null;
  /**
   * Take someone who has walked to the edge of the map off it until a moment (day * 1440 + minute).
   * They come back by themselves, at `back` or the end of the quay.
   */
  sendAway(id: Id, until: number, doing: string, back?: NavPoint): void;
  /** Set while someone is away. `release` forgets they went, for those who come home their own way. */
  absent(id: Id): { doing: string; until: number } | null;
  release(id: Id): void;
}
export const houseOf = (c: Ctx, id: Id | null): House | undefined => (id ? c.game.store.state.houses[id] : undefined);
export const resident = (c: Ctx, id: Id): Resident | undefined => c.game.store.state.residents[id];
export const navFor = (c: Ctx, m: Mind): HouseNav | null => { const h = houseOf(c, m.actor.house); return h ? navOf(h) : null; };

/** Other people as things to walk round. */
export function crowdOf(c: Ctx, m: Mind): Crowd {
  const out: Crowd = [];
  for (const o of c.minds.values()) if (o !== m && o.actor.house === m.actor.house) {
    out.push({ x: o.actor.x, z: o.actor.z, r: o.wheels ? 0.6 : 0.45 });
    if (o.claim) out.push({ ...o.claim, r: o.wheels ? 0.6 : 0.45 });
  }
  return out;
}
export const roomFor = (c: Ctx, m: Mind) => { const crowd = crowdOf(c, m), more = m.wheels ? 0.25 : 0.12; return (x: number, z: number) => !crowd.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + more); };
export const angleTo = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.atan2(b.x - a.x, b.z - a.z);
export const turnGap = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));
