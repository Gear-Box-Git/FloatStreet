import { signal } from '@preact/signals';
import type { GameState, Id } from '@/core/types';
import { isDrawnId } from '@/art/drawn/commands';
import type { Subject } from '../customiser';

/** The print table, when it is open: what the print is for, and which one is being redrawn. */
export interface Job { s: Subject; redraw?: Id }
export const studio = signal<Job | null>(null);
export const openStudio = (s: Subject, redraw?: Id): void => { studio.value = { s, redraw }; };

/** Prints in our own drawer, oldest first. A friend's stay out of it until we have been given one. */
export const ownPrints = (s: Readonly<GameState>): { id: Id; name: string }[] =>
  Object.entries(s.prints).filter(([id]) => isDrawnId(id) && !s.facts[`net.print.${id}`]).map(([id, p]) => ({ id, name: p.name ?? 'My print' }));
