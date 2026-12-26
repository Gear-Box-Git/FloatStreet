import type { GameState } from '@/core/types';
export interface SaveSlot { id: string; name: string; day: number; savedAt: number }
export interface SaveService {
  list(): Promise<SaveSlot[]>;
  load(id: string): Promise<GameState | null>;
  save(id?: string): Promise<void>;
  remove(id: string): Promise<void>;
  /** The save as a file the player can keep or move to another device. */
  exportFile(): Promise<Blob>;
  importFile(f: Blob): Promise<GameState>;
}
declare module '@/core/services' { interface ServiceMap { save: SaveService } }
