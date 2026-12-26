import type { Id } from '@/core/types';

/** What the tools are doing, for sound and for anyone who likes to watch. */
declare module '@/core/events' {
  interface EventMap {
    'crane.lift': { house: Id; room: Id };
    /** The moment the room touches down. */
    'crane.drop': { house: Id; room: Id };
    /** Let go somewhere it could not stay. */
    'crane.away': { house: Id; room: Id };
    'item.lift': { house: Id; item: Id };
    'item.drop': { house: Id; item: Id; ok: boolean };
    'item.turn': { house: Id; item: Id };
    /** A ramp or hoist handle moved one notch. */
    'access.notch': { house: Id; id: Id };
  }
}
export {};
