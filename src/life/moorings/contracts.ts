import type { Id } from '@/core/types';
import type { MooringService } from '../contracts';

export interface Pose { x: number; z: number; rot: number }
/** What a screen needs to know about a tow in progress. */
export interface Towing {
  house: Id; from: Id; to: Id; part: number;
  /** A neighbour changing places, if there is one. */
  swap: Id | null;
  /** 0..1: how far the picture is dipped between the two halves of the trip. */
  veil: number;
  stage: 'off' | 'out' | 'in' | 'tied';
}
/** Everything in the shared contract, and a little more for the map. */
export interface Moorings extends MooringService {
  towing(): Towing | null;
  /** Is this house off its mooring just now? Nobody can step on or off it. */
  loose(house: Id): boolean;
}
export const mooringsOf = (s: { find(id: 'moorings'): MooringService | undefined }): Moorings | undefined => s.find('moorings') as Moorings | undefined;
