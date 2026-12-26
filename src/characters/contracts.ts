import type { Object3D, Vector3 } from 'three';
import type { Resident } from '@/core/types';

/** Every animation the sim or a quest may ask for. All must exist for standing and, where it makes sense, wheelchair users. */
export const ANIMS = [
  'idle', 'walk', 'sit', 'sit-relax', 'sleep', 'talk', 'talk-big', 'listen', 'laugh', 'wave', 'point', 'cook', 'eat', 'drink',
  'wash', 'type', 'read', 'garden', 'fish', 'dance', 'hug', 'argue', 'sad', 'cheer', 'think', 'carry', 'pet-cat', 'work-hands', 'pose',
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
  /** Metres per second, so feet or wheels match the ground. */
  setSpeed(v: number): void;
  update(dt: number): void;
  /** 0 = full detail, 1 = simple. */
  setDetail(level: 0 | 1): void;
  readonly headHeight: number;
  dispose(): void;
}
export interface CharacterService { create(r: Resident): CharacterView; view(id: string): CharacterView | undefined }
declare module '@/core/services' { interface ServiceMap { characters: CharacterService } }
