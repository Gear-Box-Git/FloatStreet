import { enablePatches, produceWithPatches, applyPatches, type Patch } from 'immer';
import type { GameState } from './types';
import type { Bus } from './events';

enablePatches();

/**
 * Every change to the save goes through a command. That is what makes undo, autosave and
 * multiplayer work for free. An area declares its commands by declaration merging:
 *
 *   declare module '@/core/store' { interface CommandMap { 'room.move': { house: Id; room: Id; x: number; z: number } } }
 *   defineCommand('room.move', { undo: true }, (s, a) => { ... return reject('That spot is taken') });
 */
export interface CommandMap {
  /** Escape hatch for sim bookkeeping (needs, clock, spots). Not undoable. Never call it from UI. */
  'sim.write': { apply: (s: GameState) => void };
}
export type CommandType = keyof CommandMap;
export type Result = { ok: true; value?: unknown } | { ok: false; reason: string };

export class Rejection { constructor(readonly reason: string) {} }
/** Return this from a handler to refuse a command. The state is left untouched. */
export const reject = (reason: string) => new Rejection(reason);

type Handler<A> = (s: GameState, args: A) => unknown;
interface Definition { undo: boolean; run: Handler<never> }
const definitions = new Map<string, Definition>();

export function defineCommand<K extends CommandType>(type: K, opts: { undo?: boolean }, run: Handler<CommandMap[K]>): void {
  definitions.set(type, { undo: opts.undo ?? false, run: run as Handler<never> });
}

/** Run one command's handler inside another, on the same draft. For wrappers such as a friend's help. */
export function runWithin<K extends CommandType>(s: GameState, type: K, args: CommandMap[K]): unknown {
  const def = definitions.get(type);
  return def ? (def.run as Handler<CommandMap[K]>)(s, args) : reject('That cannot be done here.');
}

defineCommand('sim.write', {}, (s, a) => a.apply(s));

export interface Change { type: string; patches: Patch[]; /** For undo and redo: which step. */ step?: number }
/** Money is kept as a difference, because friends and quests may spend some between a step and its undo. */
interface Step { id: number; type: string; redo: Patch[]; undo: Patch[]; shells: number; merge?: string; at: number }
/** A say in what the store does, for a house that is not only ours. */
export interface Guard {
  /** Why this may not run, or null. Asked before anything changes. */
  before(type: string, args: unknown): string | null;
  /** May an undo or redo end up here? If not, the step is dropped. */
  after(next: GameState): boolean;
}
/** Counts on from the time, so steps from before a restart are never mistaken for new ones. */
let steps = Date.now();

export class Store {
  private current: GameState;
  private listeners = new Set<(s: GameState, change: Change) => void>();
  private past: Step[] = [];
  private future: Step[] = [];
  guard: Guard | null = null;

  constructor(initial: GameState, private bus?: Bus) { this.current = initial; }

  get state(): Readonly<GameState> { return this.current; }

  /**
   * Run a command. Pass `merge` for drags and sliders: consecutive commands with the same
   * merge key collapse into one undo step.
   */
  dispatch<K extends CommandType>(type: K, args: CommandMap[K], opts: { merge?: string } = {}): Result {
    const def = definitions.get(type);
    if (!def) throw new Error(`Unknown command ${type}`);
    const no = this.guard?.before(type, args);
    if (no) return { ok: false, reason: no };
    let value: unknown, step: number | undefined;
    let refused: string | null = null;
    const [next, patches, inverse] = produceWithPatches(this.current, (draft) => {
      const out = (def.run as Handler<CommandMap[K]>)(draft as GameState, args);
      if (out instanceof Rejection) refused = out.reason; else value = out;
    });
    if (refused !== null) return { ok: false, reason: refused };
    if (patches.length) {
      const shells = (next as GameState).shells - this.current.shells;
      this.current = next as GameState;
      if (def.undo) step = this.remember({ id: ++steps, type, redo: patches, undo: inverse, shells, merge: opts.merge, at: Date.now() });
      this.notify({ type, patches });
    }
    if (type !== 'sim.write') this.bus?.emit('command', { type, args, ...(step ? { step } : {}) });
    return { ok: true, value };
  }

  private remember(step: Step): number {
    const last = this.past.at(-1);
    if (step.merge && last?.merge === step.merge && !this.future.length) {
      last.redo = [...last.redo, ...step.redo];
      last.undo = [...step.undo, ...last.undo];
      last.shells += step.shells;
      last.at = step.at;
    } else {
      this.past.push(step);
      if (this.past.length > 200) this.past.shift();
    }
    this.future = [];
    return this.past.at(-1)!.id;
  }

  get canUndo(): boolean { return this.past.length > 0; }
  get canRedo(): boolean { return this.future.length > 0; }
  undo(): boolean { return this.travel(this.past, this.future, 'undo'); }
  redo(): boolean { return this.travel(this.future, this.past, 'redo'); }
  /** Forget history, for example when leaving an edit mode. */
  clearHistory(): void { this.past = []; this.future = []; this.notify({ type: 'history', patches: [] }); }

  private travel(from: Step[], to: Step[], way: 'undo' | 'redo'): boolean {
    const step = from.pop();
    if (!step) return false;
    // A friend or a quest may have taken away, or built on, what this step touched. Then there is no way back.
    let next: GameState | null = null;
    try { next = applyPatches(this.current, step[way]) as GameState; } catch { /* dropped below */ }
    const shells = this.current.shells + (way === 'undo' ? -step.shells : step.shells);
    if (next && shells < 0) { from.push(step); this.bus?.emit('toast', { text: 'You need a few more shells.' }); return false; }
    if (next) next = { ...next, shells };
    if (!next || this.guard?.after(next) === false) { this.notify({ type: 'history', patches: [] }); return false; }
    this.current = next;
    to.push(step);
    this.notify({ type: way, patches: step[way], step: step.id });
    return true;
  }

  /** Replace everything, for example after loading a save. */
  replace(next: GameState): void {
    this.current = next; this.past = []; this.future = [];
    this.notify({ type: 'replace', patches: [] });
  }

  /** Called after every change. */
  subscribe(fn: (s: GameState, change: Change) => void): () => void {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  }

  /** Called only when the selected value changes identity. Runs once immediately. */
  watch<T>(select: (s: GameState) => T, fn: (value: T, previous: T | undefined) => void): () => void {
    let last = select(this.current);
    fn(last, undefined);
    return this.subscribe((s) => {
      const value = select(s);
      if (value !== last) { const prev = last; last = value; fn(value, prev); }
    });
  }

  private notify(change: Change): void {
    for (const fn of [...this.listeners]) fn(this.current, change);
  }
}
