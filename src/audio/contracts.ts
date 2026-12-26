export type SoundId = 'tap' | 'select' | 'back' | 'confirm' | 'error' | 'pickup' | 'place' | 'rotate' | 'paint' | 'crane' | 'crane-drop' | 'splash' | 'door' | 'step-wood' | 'wheel' | 'chime' | 'quest-start' | 'quest-step' | 'quest-done' | 'shells' | 'meow' | 'gull' | 'sizzle' | 'bell' | 'lantern' | 'cheer' | 'camera';
export interface AudioService {
  play(id: SoundId, opts?: { volume?: number; pitch?: number; pan?: number }): void;
  /** Made-up speech in one of the voices. Returns seconds. */
  speak(voice: string, pitch: number, text: string, mood?: string): number;
  music(track: 'day' | 'evening' | 'night' | 'build' | 'dress' | 'quest' | 'lantern' | 'title' | null): void;
  /** Phones only allow sound after a touch. */
  unlock(): void;
}
declare module '@/core/services' { interface ServiceMap { audio: AudioService } }
