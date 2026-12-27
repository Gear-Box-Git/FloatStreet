export type SoundId =
  | 'tap' | 'select' | 'back' | 'confirm' | 'error' | 'pickup' | 'place' | 'rotate' | 'paint' | 'crane' | 'crane-drop' | 'splash' | 'door' | 'step-wood' | 'wheel' | 'chime'
  | 'quest-start' | 'quest-step' | 'quest-done' | 'shells' | 'meow' | 'gull' | 'sizzle' | 'bell' | 'lantern' | 'cheer' | 'camera'
  | 'pack' | 'hammer' | 'cast-off' | 'tow' | 'knock' | 'creak' | 'flag-sun' | 'flag-heart' | 'flag-waves' | 'flag-lightning' | 'purr'
  | 'tap-water' | 'keys' | 'page' | 'cup' | 'cloth' | 'snip' | 'dig' | 'rigging' | 'buoy' | 'horn' | 'fish' | 'thunder' | 'thunder-near';
export type Track = 'day' | 'evening' | 'night' | 'build' | 'dress' | 'quest' | 'lantern' | 'title';
export interface AudioService {
  /**
   * volume 1 and pitch 1 are normal (pitch 2 is an octave up); pan runs -1 left to 1 right.
   * Many sounds already happen by themselves. src/audio/README.md lists them.
   */
  play(id: SoundId, opts?: { volume?: number; pitch?: number; pan?: number }): void;
  /** Made-up speech in one of the voices. Returns seconds. A new line cuts off the last; empty text just stops it. */
  speak(voice: string, pitch: number, text: string, mood?: string): number;
  /** Ask for a track. The music already follows the mode and the time of day, so this is only for scenes. null hands it back. */
  music(track: Track | null): void;
  /** Phones only allow sound after a touch. Audio also listens for the first touch itself. */
  unlock(): void;
}
declare module '@/core/services' { interface ServiceMap { audio: AudioService } }
