import type { Look } from '@/core/types';
import type { Cells } from './cells';
import type { Mesher, V2 } from './mesher';

/**
 * How each house style is drawn. Names, prices and colours live in `data/defs` registries under the
 * same id. Content files call the add functions, so a new roof or wallpaper is one new file.
 */
export interface WallShape {
  id: string;
  /** Finish for the wall. Colour slot 0 is the ground and slot 1 the ink. */
  finish: string;
  /** Wears whatever print is in the look, in slot 1 or the definition's `printSlot`. Plain until one is picked. */
  print?: boolean;
  /** Different lower part, topped by a rail. It swaps the two colours. */
  wainscot?: { finish: string; height: number };
}
export interface FloorShape { id: string; finish: string; /** As for walls. */ print?: boolean; /** Boards vary towards a darker shade of their own colour. */ boards?: boolean }
export interface SidingShape { id: string; finish: string }
export interface RoofShape {
  id: string; finish: string;
  /** ridge = a profile swept along each wing; hip = slopes on every side; flat = a terrace. */
  kind: 'ridge' | 'hip' | 'flat';
  /** Half the cross-section for a ridge roof, from the ridge [0, height] out to the wall [half, 0]. */
  profile?: (half: number, pitch: number) => V2[];
  /** Round the profile's shading, for curved metal. */
  smooth?: boolean;
  /** What closes the ends of a ridge roof. */
  ends?: 'siding' | 'roof';
}
/** Everything a porch needs to know about the wall it is built on. It always runs along +u with the open air on +v. */
export interface PorchJob {
  m: Mesher; look: Look; s(id: string): number;
  /** Map wall metres (along, up, out) to the house. */
  at(u: number, y: number, out: number): [number, number, number];
  /** Wall run, the front door's centre in it, and the height the roof meets the wall. */
  length: number; door: number; top: number;
  /** How far the deck reaches. */
  room: number;
  /** Stretches (along the wall) that must stay free of posts. */
  clear: [number, number][];
}
export interface PorchShape { id: string; draw(job: PorchJob): void }
/** Draws one straight stretch of railing between two points at deck height. */
export interface RailShape { id: string; draw(m: Mesher, look: Look, a: [number, number, number], b: [number, number, number]): void }

/** Mesh key for a wall or floor: its own finish, or the art area's material once it wears a print. */
export const skin = (shape: { finish: string; print?: boolean }, look: Look): string => (shape.print && look.print ? `a:paint|${look.print}` : `h:${shape.finish}`);

class Table<T extends { id: string }> {
  private map = new Map<string, T>();
  constructor(private fallback: string) {}
  add(...list: T[]): void { for (const t of list) this.map.set(t.id, t); }
  /** An unknown id (from a newer save, say) falls back to the plain choice instead of breaking the house. */
  get(id: string): T { return this.map.get(id) ?? this.map.get(this.fallback)!; }
  ids(): string[] { return [...this.map.keys()]; }
}
export const wallShapes = new Table<WallShape>('paint');
export const floorShapes = new Table<FloorShape>('plank');
export const deckShapes = new Table<FloorShape>('deck-plank');
export const sidingShapes = new Table<SidingShape>('siding-board');
export const roofShapes = new Table<RoofShape>('roof-gable');
export const porchShapes = new Table<PorchShape>('porch-none');
export const railShapes = new Table<RailShape>('rail-cable');

export interface RoofJob { m: Mesher; cells: Cells; /** Taller storey this roof leans on. */ beside?: Cells; y: number; shape: RoofShape; look: Look; s(id: string): number; siding: { finish: string; colour: [number, number, number]; trim: [number, number, number] } }
