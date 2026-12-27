import type { Object3D, Vector3 } from 'three';
import type { Body, ClothingLayer, Id, Look, Occasion, Resident, WornPiece } from '@/core/types';

/** Every animation the sim or a quest may ask for. All must exist for standing and, where it makes sense, wheelchair users. */
export const ANIMS = [
  'idle', 'walk', 'sit', 'sit-relax', 'sleep', 'talk', 'talk-big', 'listen', 'laugh', 'wave', 'point', 'cook', 'eat', 'drink',
  'wash', 'type', 'read', 'garden', 'fish', 'dance', 'hug', 'argue', 'sad', 'cheer', 'think', 'carry', 'pet-cat', 'work-hands', 'pose',
  'paint', 'knit', 'tune', 'gaze', 'swim', 'lantern', 'set-down', 'clap', 'make-lantern',
  'sit-doze', 'sit-keys', 'sit-stretch',
] as const;
export type Anim = (typeof ANIMS)[number];
export type Mood = 'neutral' | 'happy' | 'sad' | 'cross' | 'surprised' | 'love' | 'tired';

export interface CharacterView {
  readonly root: Object3D;            // origin at the feet, facing +z
  /** Rebuild only what differs. */
  setResident(r: Resident): void;
  play(anim: Anim | string, fade?: number): void;
  setMood(m: Mood): void;
  /** World point to look at, or null. */
  lookAt(p: Vector3 | null): void;
  /** Mouth flaps while true. */
  setTalking(on: boolean): void;
  /** Metres per second, and radians per second turned to the left, so feet or wheels match the ground. */
  setSpeed(v: number, turn?: number): void;
  update(dt: number): void;
  /** 0 = full detail, 1 = simple. */
  setDetail(level: 0 | 1): void;
  /** Top of the head above the root, sitting down for wheelchair users. */
  readonly headHeight: number;
  dispose(): void;
}
export interface CharacterService {
  create(r: Resident): CharacterView; view(id: string): CharacterView | undefined;
  /** Makes someone on another thread, so that `create` is quick afterwards. */
  prepare(r: Resident): Promise<void>;
  /** Someone who should be in view is still being made. */
  readonly waiting: boolean;
}
declare module '@/core/services' { interface ServiceMap { characters: CharacterService } }

/** Hats that are worn all day, whatever the outfit. */
export const covering = (def?: string): boolean => /hijab|turban|headwrap|headscarf/.test(def ?? '');
/** Most people in one house. */
export const HOUSEFUL = 8;

declare module '@/core/store' {
  interface CommandMap {
    /** Everything they own at once, for a new person who is still being made. */
    'resident.outfits': { resident: Id; outfits: Resident['outfits'] };
    'resident.wear': { resident: Id; occasion: Occasion; layer: ClothingLayer; piece: WornPiece | null };
    'resident.occasion': { resident: Id; occasion: Occasion };
    'resident.hair': { resident: Id; hair?: { def: string; look: Look }; beard?: { def: string; look: Look } | null };
    'resident.body': { resident: Id; patch: Partial<Body> };
    'resident.aid': { resident: Id; aids: { def: string; look: Look }[] };
    /** Someone new comes to live in one of the player's houses. */
    'resident.add': { resident: Resident };
    /** Takes back a `resident.add`. The last person in a house cannot go. */
    'resident.remove': { resident: Id };
    'resident.about': { resident: Id; patch: Partial<Pick<Resident, 'name' | 'pronouns' | 'voice' | 'voicePitch' | 'walk' | 'quirks' | 'tint'>> };
  }
}
/** A place on the face that can be pulled, where it is on the screen now. */
export interface FaceSpot { id: string; name: string; x: number; y: number; /** Screen direction, y up, that raises the value. Shorter when the part is pulled partly towards the eye. */ pull: [number, number] }
/** The dressing room with the mirror. Opens when mode is 'dress' or 'create' ({ resident }) and follows the save while open. */
export interface DressingRoom {
  turn(byRadians: number): void;
  /** 'close' fills the view with the face, for pulling it about. 'scale' never moves in on small people, so height shows. */
  focus(on: 'whole' | 'scale' | 'face' | 'close' | 'top' | 'feet'): void;
  /** Take these off while looking at what is under them. Only the picture changes. */
  bare(layers: ClothingLayer[]): void;
  /** The pullable places that can be seen, and how tall the head is in pixels. */
  face(): { spots: FaceSpot[]; tall: number };
  /** Walk on the spot for a moment, to show how they go about. */
  stroll(seconds: number): void;
  /** Which clothing part is under the finger, so a tap on the dress selects its colours. */
  pick(x: number, y: number): { layer: ClothingLayer | 'hair' | 'beard' | 'skin'; slot: 0 | 1 | 2 } | null;
}
declare module '@/core/services' { interface ServiceMap { dressing: DressingRoom } }
