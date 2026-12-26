import type { Id } from './types';

/**
 * Things that happened. Fire and forget; nothing here changes the save.
 * An area adds its own events by declaration merging:
 *   declare module '@/core/events' { interface EventMap { 'crane.drop': { house: Id } } }
 */
export interface EventMap {
  /** A command succeeded. */
  'command': { type: string; args: unknown; /** The undo step it belongs to, if it can be undone. */ step?: number };
  'ui.tap': { kind: 'button' | 'select' | 'back' | 'confirm' | 'error' };
  'toast': { text: string; icon?: string };
  'mode.changed': { from: string; to: string };
  'day.started': { day: number };
  'hour.passed': { day: number; hour: number };
  'quest.changed': { quest: string; step: string; status: string };
  'flag.changed': { house: Id; from: string; to: string };
  'resident.says': { resident: Id; text: string; mood?: string };
  'game.loaded': { fresh: boolean };
}

type Handler<K extends keyof EventMap> = (payload: EventMap[K]) => void;

export class Bus {
  private handlers = new Map<string, Set<(p: never) => void>>();
  on<K extends keyof EventMap>(type: K, fn: Handler<K>): () => void {
    let set = this.handlers.get(type);
    if (!set) this.handlers.set(type, (set = new Set()));
    set.add(fn as never);
    return () => void set.delete(fn as never);
  }
  emit<K extends keyof EventMap>(type: K, payload: EventMap[K]): void {
    const set = this.handlers.get(type);
    if (!set) return;
    for (const fn of [...set]) {
      try { (fn as Handler<K>)(payload); } catch (err) { console.error(`handler for ${type} failed`, err); }
    }
  }
}
