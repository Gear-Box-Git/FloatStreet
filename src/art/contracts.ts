/**
 * Geometry side of the content registries. A builder draws one def for one look by adding tagged
 * primitives to a Kit. The Kit merges everything into one mesh per surface, with colours stored in
 * vertices, so a whole room full of furniture costs a handful of draw calls.
 */
import type { BufferGeometry, Material, Matrix4, Object3D } from 'three';
import type { Look } from '@/core/types';
import { Registry } from '@/core/registry';

/** Physical feel of a surface. Each has one shared material with its own texture detail. */
export type Surface = 'paint' | 'wood' | 'fabric' | 'metal' | 'chrome' | 'ceramic' | 'plastic' | 'glass' | 'leaf' | 'brick' | 'tile' | 'plank' | 'siding' | 'shingle' | 'rubber' | 'glow' | 'screen' | 'paper' | 'water' | 'skin' | 'hair';

export interface PartOptions {
  surface: Surface;
  /** A colour slot of the look (0, 1, 2) or a fixed colour (palette id or hex). */
  colour: 0 | 1 | 2 | string;
  /** Lighten or darken the colour, -1..1. */
  shade?: number;
  /** Apply the look's print here. */
  print?: boolean;
  /** Corner rounding in metres where the primitive supports it. */
  round?: number;
  /** Extra transform applied last. */
  matrix?: Matrix4;
  rot?: [number, number, number];
}

/** Primitives sit on their own centre. Positions and sizes are in metres. */
export interface Kit {
  readonly look: Look;
  /** Slider value 0..1, or its default. */
  s(id: string): number;
  box(size: [number, number, number], at: [number, number, number], o: PartOptions): Kit;
  /** A pillow-like rounded block. `puff` 0..1 swells the faces. */
  cushion(size: [number, number, number], at: [number, number, number], puff: number, o: PartOptions): Kit;
  cylinder(rTop: number, rBottom: number, h: number, at: [number, number, number], o: PartOptions & { sides?: number; open?: boolean }): Kit;
  sphere(r: number, at: [number, number, number], o: PartOptions & { squash?: [number, number, number] }): Kit;
  /** Spin a profile of [radius, height] points around y. */
  lathe(profile: [number, number][], at: [number, number, number], o: PartOptions & { sides?: number }): Kit;
  /** Round tube through points. */
  tube(points: [number, number, number][], r: number, o: PartOptions & { sides?: number }): Kit;
  /** Flat shape in xy, extruded along z and centred on it. */
  extrude(outline: [number, number][], depth: number, at: [number, number, number], o: PartOptions & { holes?: [number, number][][] }): Kit;
  /** Any geometry you made yourself; needs position, normal and uv. */
  geometry(g: BufferGeometry, o: PartOptions): Kit;
  /** Named attachment point, for example a lamp's light or a seat. */
  anchor(name: string, at: [number, number, number], data?: Record<string, number | string>): Kit;
}

export interface Drawer { id: string; draw(kit: Kit): void }
/** Same ids as the `items` registry. */
export const itemDrawers = new Registry<Drawer>('itemDrawers');

/** `at` is where to stand the opening: origin at bottom centre of the hole, +z faces outside. */
export interface OpeningDrawer { id: string; draw(kit: Kit, size: { w: number; h: number; wall: number; lit: number }): void }
export const openingDrawers = new Registry<OpeningDrawer>('openingDrawers');

/** One mesh-ready result. */
export interface Drawn { surface: Surface; print: string | null; geometry: BufferGeometry }
export interface Anchor { name: string; at: [number, number, number]; data: Record<string, number | string> }

export interface ArtService {
  /** Raw merged geometry per surface, cached by def and look. Used for batching a room. */
  drawItem(def: string, look: Look): { parts: Drawn[]; anchors: Anchor[] };
  drawOpening(def: string, look: Look, wall: number, lit: number): { parts: Drawn[]; anchors: Anchor[] };
  /** Ready-to-add object with shadows on. Used for things being dragged and for thumbnails. */
  itemObject(def: string, look: Look): Object3D;
  /** Meshes for parts that were drawn or batched elsewhere. */
  toObject(parts: Drawn[]): Object3D;
  /** Kit for one-off drawing (houses, rafts, jetties). Call `finish()` for its parts. */
  kit(look: Look, defaults?: Record<string, number>): Kit & { finish(): { parts: Drawn[]; anchors: Anchor[] } };
  /**
   * Shared material. Base colour comes from the `color` attribute and print ink from the `ink`
   * attribute, so differently coloured things still batch together. Never edit a returned material.
   */
  material(surface: Surface, print?: string | null): Material;
  /** A print as an image, for swatches. */
  printImage(print: string, ground: string, ink: string, size?: number): string;
}
declare module '@/core/services' { interface ServiceMap { art: ArtService } }
