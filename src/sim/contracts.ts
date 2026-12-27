import type { FlagId, House, Id } from '@/core/types';

export interface NavProfile { wheels: boolean }
export interface NavPoint { x: number; z: number; y: number }
export interface SimService {
  /** Path in house space or null. Wheels need gentle slopes, no steps, and 0.8 m of clear width. */
  path(house: House, from: NavPoint, to: NavPoint, profile: NavProfile): NavPoint[] | null;
  /** Can this person get from the jetty to the given room? The test for Oda's step. */
  canReach(house: House, room: Id, profile: NavProfile): { ok: boolean; /** Plain words for the player. */ why?: string };
  /** Player orders. Resolve when done, or false if it cannot be done. */
  goTo(resident: Id, house: Id | null, p: NavPoint): Promise<boolean>;
  /** Say which house when it might not be the one they are in: two houses can hold things with the same id. */
  use(resident: Id, item: Id, useId: string, house?: Id): Promise<boolean>;
  talk(resident: Id, other: Id, topic?: string): Promise<boolean>;
  /** Walk over to someone, next door if need be, and stop facing each other, ready for a conversation. */
  meet(resident: Id, other: Id): Promise<boolean>;
  /** Freeze autonomy for a scene; pass null to let go. */
  hold(resident: Id, reason: string | null): void;
  /** Put someone somewhere at once. */
  place(resident: Id, house: Id | null, p: NavPoint, heading?: number): void;
  /** Write everybody’s whereabouts into the save now, rather than at the next ten seconds. */
  saveSpots(): void;
  /** Set when someone has left the harbour for a while: where they are, in words, and when they are due back. */
  absent(id: Id): { doing: string; until: number } | null;
  flagOf(house: Id): FlagId;
  /** Why the flag shows what it shows, for example "Mara wants company". */
  flagReason(house: Id): string;
}
declare module '@/core/services' { interface ServiceMap { sim: SimService } }
declare module '@/core/store' {
  interface CommandMap {
    'clock.speed': { speed: 0 | 1 | 2 | 3 };
    'player.active': { resident: Id };
    'settings.set': { patch: Partial<import('@/core/types').Settings> };
  }
}
