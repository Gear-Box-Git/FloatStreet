import type { Id, Look, Side } from '@/core/types';

export const STOREY = 2.8;      // floor to floor
export const WALL_H = 2.6;
export const WALL_T = 0.12;
export const RISER = 0.18;
export const PLINTH = RISER * 3; // a raised room is three steps up
export const DECK_H = 0.62;      // deck above water

export interface WallOpening {
  id: Id; kind: 'window' | 'door';
  /** Key in the `openings` registry; 'arch' for a plain joining doorway without a leaf. */
  def: string; look: Look;
  /** Centre along the segment from (x0,z0), and size. */
  t: number; w: number; h: number; sill: number;
  /** Made by the layout, not chosen by the player. */
  auto: boolean;
  room: Id;
}
/** One straight stretch of wall, in house space. n/s walls run +x; e/w walls run +z. */
export interface WallSegment {
  id: Id; level: 0 | 1; y: number;
  x0: number; z0: number; x1: number; z1: number; length: number;
  room: Id; side: Side;          // side as seen from `room`, after rotation (house directions)
  other: Id | null;              // room across the wall, or null for outside
  kind: 'wall' | 'open';
  openings: WallOpening[];
}
export interface FloorPatch { room: Id; level: 0 | 1; x: number; z: number; w: number; d: number; y: number }
/** Climbs in `dir` from (x,z), its bottom-centre. */
export interface Stair { id: Id; from: Id; to: Id; x: number; z: number; y: number; dir: Side; width: number; run: number; rise: number }
export interface HouseLayout { walls: WallSegment[]; floors: FloorPatch[]; stairs: Stair[] }
