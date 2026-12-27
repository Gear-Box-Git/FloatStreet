import type { Id } from '@/core/types';

/** Someone at their work right now. */
export interface Working { resident: Id; job: string; doing: string; where: 'away' | 'quay' | 'home'; /** day * 1440 + minute. */ until: number; /** "back by high tide" */ back: string }
/** The harbour launch, while it is about. World metres; `on` is who is aboard. */
export interface Launch { x: number; z: number; heading: number; speed: number; on: Id | null }

declare module '@/life/contracts' {
  interface WorkService {
    /** Null when they are not at work. */
    working(resident: Id): Working | null;
    /** Everyone who is out at work, home workers included. */
    atWork(): Working[];
    /** Hobbies, and what is in the way of any. */
    pastimes(resident: Id): { id: string; why?: string }[];
    /** Why this would suit them, or null. */
    suits(resident: Id, kind: 'job' | 'hobby', id: string): string | null;
    launch(): Launch | null;
  }
}
declare module '@/core/events' {
  interface EventMap {
    /** The lemon got further along: 1 blossom, 2 a green bead, 3 a green lemon, 4 a lemon. */
    'lemon.grew': { stage: number; text: string };
  }
}
