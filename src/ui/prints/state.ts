import { signal } from '@preact/signals';
import type { GameState, Id } from '@/core/types';
import { MOST, ownPrintIds } from '@/art/drawn/commands';
import { state, tap, toast } from '../ctx';
import type { Subject } from '../customiser';

/** The print table, when it is open: what the print is for, and which one is being redrawn. */
export interface Job { s: Subject; redraw?: Id }
export const studio = signal<Job | null>(null);
export function openStudio(s: Subject, redraw?: Id): void {
  // Better to hear it now than after half an hour of drawing.
  if (!redraw && ownPrintIds(state.value).length >= MOST) { tap('error'); toast('The print drawer is full. Throw one away first.', 'pencil'); return; }
  studio.value = { s, redraw };
}

/** Prints in our own drawer, oldest first. */
export const ownPrints = (s: Readonly<GameState>): { id: Id; name: string }[] =>
  ownPrintIds(s).map((id) => ({ id, name: s.prints[id].name ?? 'My print' }));

/** What was on the table when the app was put away, in case it does not come back. */
export interface Draft { data: string; repeat: number; drop: boolean; name: string }
const KEPT = 'float-street.half-drawn';
export function keepDraft(d: Draft | null): void { try { if (d) localStorage.setItem(KEPT, JSON.stringify(d)); else localStorage.removeItem(KEPT); } catch { /* no room, or not allowed: it is only a spare */ } }
export function findDraft(): Draft | null {
  try {
    const d = JSON.parse(localStorage.getItem(KEPT) ?? 'null') as Draft | null;
    return d && typeof d.data === 'string' && typeof d.name === 'string' && Number.isFinite(d.repeat) ? d : null;
  } catch { return null; }
}
