import type { Access, Exterior, Id, Look, OpeningChoice, PlacedItem, Recipe, Side, Turn } from '@/core/types';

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

/* ---------- Commands. The build area implements them; anyone may dispatch them. ---------- */
export interface RoomSpot { x: number; z: number; rot: Turn; level: 0 | 1; raised: boolean }
declare module '@/core/store' {
  interface CommandMap {
    'room.add': { house: Id; def: string; furnished: boolean; id?: Id } & RoomSpot;
    'room.move': { house: Id; room: Id } & RoomSpot;
    /** keep = pack the furniture into storage. */
    'room.remove': { house: Id; room: Id; keep: boolean };
    'room.style': { house: Id; room: Id; part: 'wall' | 'floor'; look?: Look; style?: string };
    /** null takes it out. */
    'opening.set': { house: Id; room: Id; id: Id; opening: (OpeningChoice & { side: Side }) | null };
    /** Buys it, or takes it from storage when `stored` is set. */
    'item.add': { house: Id; item: PlacedItem; stored?: Id };
    'item.move': { house: Id; item: Id } & Pick<PlacedItem, 'at' | 'x' | 'y' | 'z' | 'rot' | 'on' | 'wall'>;
    'item.look': { house: Id; item: Id; look: Look };
    /** Pack away. Anything standing on it goes too. */
    'item.store': { house: Id; item: Id };
    'item.remove': { house: Id; item: Id };
    'exterior.set': { house: Id; patch: Partial<Exterior> };
    'access.set': { house: Id; access: Access };
    'access.remove': { house: Id; id: Id };
    'recipe.save': { recipe: Recipe };
    'recipe.remove': { id: Id };
    /** Put a room, every room joined to it and whatever stands above them on the plinth, or down on the deck. */
    'room.raise': { house: Id; room: Id; raised: boolean };
  }
}
/** What `room.*`, `opening.set` and `item.look` return in `value`: anything else that had to change, in words. */
export interface BuildOutcome { notes: string[]; /** Items packed into storage. */ stored: Id[]; /** Items moved aside. */ moved: Id[]; /** Steps, ramps or hoists that led nowhere any more. */ removed: Id[] }

/* ---------- The hands-on tools. They own dragging, snapping, the crane and the ghosts. ---------- */
export type Selection =
  | { kind: 'item'; house: Id; id: Id }
  | { kind: 'room'; house: Id; id: Id }
  | { kind: 'wall' | 'floor'; house: Id; id: Id }          // id = room
  | { kind: 'opening'; house: Id; room: Id; id: Id }
  | { kind: 'access'; house: Id; id: Id }
  | { kind: 'exterior'; house: Id; part: keyof Exterior };
export interface DragLabel { title: string; text: string; ok: boolean; x: number; y: number }
/** Something pulled out of the tray. */
export type TrayPiece = { kind: 'room'; def: string; furnished: boolean } | { kind: 'item'; def: string; look?: Look; stored?: Id } | { kind: 'opening'; def: string; look?: Look };
export interface BuildService {
  selection(): Selection | null;
  select(s: Selection | null): void;
  /** The selected thing's box on screen, for the corner brackets and floating toolbar. */
  selectionBox(): { x: number; y: number; w: number; h: number } | null;
  /** The interface calls this when a finger pulls a tile out of the tray. The tool follows that finger from here. */
  dragFromTray(what: TrayPiece, clientX: number, clientY: number, pointerId: number): void;
  /** Tap a tile instead of dragging: put it in the first good place, selected. With `room`, furniture goes there or nowhere. */
  placeForMe(what: TrayPiece, room?: Id): boolean;
  /** Speech card beside the thing in hand, for example "Bathroom block / Let go to drop it in". */
  dragLabel(): DragLabel | null;
  rotate(): void; duplicate(): void; store(): void;
  /** Start designing a way up to a raised door. Shows handles on the ramp or hoist. */
  designAccess(house: Id, kind: 'ramp' | 'hoist'): void;
  /** Ramp tool: add or drop a leg, turn the last one, change the width. */
  ramp(action: 'longer' | 'shorter' | 'turn' | 'add-leg' | 'drop-leg' | 'wider' | 'narrower' | 'rail' | 'left' | 'right'): void;
  /** Does the current way up work for a wheelchair, and if not, why? */
  accessReport(house: Id): { ok: boolean; text: string; slope?: number };   // slope is rise over run: 0.1 is 1 in 10
  /** Lower the selected room, and those joined to it, to the deck, or raise them on the plinth. Null when nothing suitable is selected. */
  raised?(): boolean | null;
  setRaised?(raised: boolean): void;
  onChange(fn: () => void): () => void;
}
declare module '@/core/services' { interface ServiceMap { build: BuildService } }
