import type { Camera, Group, Object3D, Scene, Vector3, WebGLRenderer } from 'three';
import type { House, Id, Look, Resident } from '@/core/types';

export type Quality = 'low' | 'medium' | 'high';

/** What the finger is over. `point` is world space; `local` is house space when a house was hit. */
export interface Hit {
  kind: 'item' | 'floor' | 'wall' | 'opening' | 'deck' | 'roof' | 'exterior' | 'actor' | 'cat' | 'water' | 'jetty' | 'access' | 'flag' | 'room' | 'none';
  house?: Id; id?: Id; room?: Id;
  point: Vector3; local?: { x: number; y: number; z: number };
}
/** One-finger gestures offered to handlers before the camera uses them. */
export interface PointerInfo { x: number; y: number; /** Fingers on the screen. */ fingers: number; id: number }
export interface GestureHandler {
  /** Higher runs first. Modes use 10; tools inside a mode use 20. */
  priority: number;
  /** Return true to take this drag; the camera then leaves it alone. */
  down?(p: PointerInfo, hit: Hit): boolean;
  move?(p: PointerInfo): void;
  up?(p: PointerInfo): void;
  cancel?(): void;
  /** Return true if handled. */
  tap?(p: PointerInfo, hit: Hit): boolean;
  hold?(p: PointerInfo, hit: Hit): boolean;
}

export interface CameraShot { target: [number, number, number]; yaw: number; pitch: number; distance: number }
export interface CameraRig {
  camera: Camera;
  /** World-space move with easing. Missing fields stay as they are. Resolves when it arrives. */
  go(shot: Partial<CameraShot>, seconds?: number): Promise<void>;
  /** Frame a box in the part of the screen the interface leaves free. */
  frame(centre: [number, number, number], size: [number, number, number], opts?: { yaw?: number; pitch?: number; seconds?: number }): Promise<void>;
  /** Keep a moving thing framed until the next `go`, `frame` or finger. */
  follow(at: () => [number, number, number] | null, size: [number, number, number], opts?: { yaw?: number; pitch?: number }): void;
  readonly shot: CameraShot;
  /** Pixels covered by panels, so framing keeps the subject visible. */
  setInsets(i: { top: number; right: number; bottom: number; left: number }): void;
  limits: { minDistance: number; maxDistance: number; minPitch: number; maxPitch: number };
  /** Turn player control on or off, for cutscenes. */
  free: boolean;
}

export type CutMode = 'open' | 'closed';
export interface HouseView {
  readonly id: Id;
  readonly group: Group;
  /** Redraw what changed. Cheap when nothing did. */
  sync(house: House): void;
  /** open = roof off, near walls lowered; closed = whole outside. */
  setCut(mode: CutMode, level?: 0 | 1): void;
  /** Called each frame while visible. */
  update(dt: number, camera: Camera, night: number): void;
  /** Hide one item, room or opening while its live copy is being dragged. */
  setHidden(id: Id, hidden: boolean): void;
  dispose(): void;
}

export interface WorldService {
  scene: Scene; renderer: WebGLRenderer; rig: CameraRig;
  quality: Quality;
  /** Hidden rooms for the dressing room, portraits and lantern making. Shows this scene instead of the harbour. */
  showStage(stage: { scene: Scene; camera: Camera; update?(dt: number): void } | null): void;
  house(id: Id): HouseView | undefined;
  toWorld(house: Id, x: number, y: number, z: number): Vector3;
  toHouse(house: Id, p: Vector3): { x: number; y: number; z: number };
  pick(x: number, y: number): Hit;
  /** Where a screen point meets the horizontal plane at house height y. */
  planePoint(x: number, y: number, house: Id, planeY: number): { x: number; z: number } | null;
  /** World point to CSS pixels. `visible` is false behind the camera. */
  toScreen(p: Vector3): { x: number; y: number; visible: boolean };
  addGestures(h: GestureHandler): () => void;
  add(o: Object3D): void; remove(o: Object3D): void;
  /** 0 = noon, 1 = deep night. */
  night: number;
  /** Which house is shown opened up. */
  focus(house: Id | null, cut?: CutMode, level?: 0 | 1): void;
  /**
   * Show a house somewhere other than its berth, for towing. World metres of the raft's middle, and its heading.
   * The save still has it at its berth; pass null to put it back there.
   */
  adrift(house: Id, at: { x: number; z: number; rot: number } | null): void;
  /** Moorings whose gangway and buoys somebody else draws for now. An empty list puts them all back. */
  bare?(berths: readonly Id[]): void;
  /** Light the harbour as if it were this minute of the day, for scenes. null follows the clock again. */
  lightAs(minute: number | null): void;
  /**
   * Light a scene by hand: where the real lamps hang (as many as there are), how far every bulb, window and lamp
   * is turned down (1 = as usual, 0 = out), and things to leave out of the water's mirror. null gives it all back.
   */
  staging(s: { lamps?: { x: number; y: number; z: number }[]; power?: number; dim?: number; unmirrored?: Object3D[] } | null): void;
  /** Draw one frame now; used by tests and screenshots. */
  renderOnce(): void;
}

export interface ThumbService {
  /**
   * Data or blob URLs, cached. Drawn one at a time so scrolling stays smooth. `wanted` is asked when a
   * picture's turn comes: if nobody wants it any more the promise fails and nothing is drawn.
   */
  item(def: string, look: Look, wanted?: () => boolean): Promise<string>;
  room(def: string, wanted?: () => boolean): Promise<string>;
  portrait(r: Resident, wanted?: () => boolean): Promise<string>;
  /** Clothing, hair, roofs, windows and so on. */
  style(kind: string, def: string, look: Look, wanted?: () => boolean): Promise<string>;
}
declare module '@/core/services' { interface ServiceMap { world: WorldService; thumbs: ThumbService } }

/**
 * How to draw a style tile (a roof, a porch, a railing) when the thumbnail service has only a
 * stand-in. Keyed by kind. Return null to fall back to the stand-in.
 */
export const thumbStyles = new Map<string, (def: string, look: Look, art: import('@/art/contracts').ArtService) => Object3D | null>();
