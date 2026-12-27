import type { Id } from '@/core/types';
declare module '@/core/store' {
  interface CommandMap {
    /** What the player said to somebody who talked of a long voyage. Staying is for good. */
    'voyage.answer': { resident: Id; go: boolean };
    /** They have sailed. Leaves the harbour's record of them, and something to remember them by. */
    'voyage.gone': { resident: Id };
    /** Back from it, for good. They live with the player again from the moment the launch sets out to fetch them. */
    'voyage.home': { resident: Id };
  }
}
declare module '@/core/events' {
  interface EventMap {
    /** Somebody would like a word about a long voyage. */
    'voyage.asks': { resident: Id };
    'voyage.left': { resident: Id };
    /** The launch is on its way in with them. */
    'voyage.back': { resident: Id };
    'postcard': { resident: Id; text: string; place: string };
  }
}
