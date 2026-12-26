import type { Game } from '@/core/game';
import type { Result } from '@/core/store';
import type { House, Id } from '@/core/types';
import type { WorldService } from '@/world/contracts';
import { sightFrom, type Sight } from '../aim';
import type { BuildOutcome, DragLabel, Selection } from '../contracts';

/** What every tool needs from the service that owns it. */
export interface Bench {
  readonly game: Game;
  readonly world: WorldService | undefined;
  readonly house: House;
  /** Storey being worked on. */
  level: 0 | 1;
  sight(x: number, y: number): Sight | null;
  select(s: Selection | null): void;
  changed(): void;
  /** Keep calling this each frame until it returns false. */
  animate(step: (dt: number) => boolean): void;
  say(text: string): void;
  hide(ids: Id[], hidden: boolean): void;
}
export interface Drag {
  move(x: number, y: number, free: boolean): void;
  drop(): void;
  cancel(): void;
  frame(dt: number): void;
  label(): DragLabel | null;
  rotate?(): void;
}
export const sightOf = (world: WorldService | undefined, house: Id, x: number, y: number): Sight | null => (world ? sightFrom((h) => world.planePoint(x, y, house, h)) : null);

/** Say what else had to change, once, in one breath. */
export function report(bench: Bench, r: Result): boolean {
  if (!r.ok) { bench.say(r.reason); bench.game.bus.emit('ui.tap', { kind: 'error' }); return false; }
  const notes = (r.value as BuildOutcome | undefined)?.notes ?? [];
  if (notes.length) bench.say(notes.length > 2 ? `${notes[0]} ${notes.length - 1} other things made way.` : notes.join(' '));
  return true;
}
/** Smooth approach that does not depend on the frame rate. */
export const ease = (from: number, to: number, dt: number, speed = 14): number => from + (to - from) * (1 - Math.exp(-speed * dt));
