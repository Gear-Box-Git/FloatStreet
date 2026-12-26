import type { GameState } from '@/core/types';
export interface SaveSlot { id: string; name: string; day: number; savedAt: number }
export interface SaveService {
  /** Newest first. */
  list(): Promise<SaveSlot[]>;
  /**
   * Reads a slot. Pass the result to `store.replace` to play it; autosave then follows it to that
   * slot. `open` does the same with a clean restart, and is the safer choice from a menu.
   */
  load(id: string): Promise<GameState | null>;
  /** Saves now, to the slot being played or to `id`. */
  save(id?: string): Promise<void>;
  remove(id: string): Promise<void>;
  /** The save as a file the player can keep or move to another device. */
  exportFile(): Promise<Blob>;
  /** Checks a file and keeps it as a new slot. Rejects with a SaveError whose message is for the player. */
  importFile(f: Blob): Promise<GameState>;

  /** The slot being played. */
  readonly active: string;
  /** False when this browser keeps nothing after the page closes. */
  readonly lasting: boolean;
  /** Saves, then restarts the game in this slot. */
  open(id: string): Promise<void>;
  /** Saves, then restarts with a new game in a new slot. */
  startNew(): Promise<void>;
  /** Lets the player put a copy somewhere: `file` asks where to keep it, `share` opens the share sheet. False if they backed out. */
  keepCopy(how?: 'file' | 'share'): Promise<boolean>;
  /** Asks for a file, then imports it. Null if they backed out. */
  pickFile(): Promise<GameState | null>;
}
declare module '@/core/services' { interface ServiceMap { save: SaveService } }
declare module '@/core/events' {
  interface EventMap {
    /** The game is about to be saved because it is closing or going to the background. Copy anything live into the state now. */
    'save.before': Record<string, never>;
    'save.done': { slot: string; day: number };
    'save.failed': { reason: string };
  }
}
