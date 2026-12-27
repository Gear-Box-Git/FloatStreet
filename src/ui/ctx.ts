import { signal } from '@preact/signals';
import type { Game, ModeState } from '@/core/game';
import type { EventMap } from '@/core/events';
import type { CommandMap, CommandType, Result } from '@/core/store';
import type { GameState } from '@/core/types';
import type { Order } from './lib/targets';

/**
 * The bridge between the game and Preact. The store and services are plain objects; these signals
 * change whenever they do, so a component redraws by reading `.value` and nothing else.
 */
export let game: Game;
export const state = signal<Readonly<GameState>>(null as never);
export const mode = signal<ModeState>({ id: 'live', args: {} });
/** Cards that can open over any screen. */
export const overlay = signal<'settings' | 'saves' | 'journal' | null>(null);
/** Bumped by BuildService and QuestService. Read it before asking the service anything. */
export const buildTick = signal(0);
export const questTick = signal(0);
/** Four times a second, for things that live outside the save, such as what people are doing. */
export const slowTick = signal(0);

/** Work that has to follow the picture every frame writes straight to the DOM from here. */
export const onFrame = new Set<() => void>();
let since = 0;
export function tick(dt: number): void {
  since += dt;
  if (since > 0.25) { since = 0; slowTick.value++; }
  for (const fn of onFrame) fn();
}

/** One finger-down is one gesture. Edits made during it share a merge key and undo together. */
let gesture = 0;
/** Focus follows new content only for people using keys, so touch never sees a stray ring. */
export let keys = false;
export const mergeKey = (what: string): string => `${what}:${gesture}`;

export function connect(g: Game): () => void {
  game = g;
  state.value = g.store.state;
  mode.value = g.mode;
  const off = [
    g.store.subscribe((s) => { state.value = s; }),
    g.bus.on('mode.changed', () => { mode.value = g.mode; }),
    g.services.find('build')?.onChange(() => { buildTick.value++; }),
    g.services.find('quests')?.onChange(() => { questTick.value++; }),
  ];
  const next = (e: Event) => { gesture++; keys = e.type === 'keyup'; };
  addEventListener('pointerdown', next, true); addEventListener('keyup', next, true);
  return () => { off.forEach((f) => f?.()); removeEventListener('pointerdown', next, true); removeEventListener('keyup', next, true); };
}

export const tap = (kind: EventMap['ui.tap']['kind'] = 'button'): void => game.bus.emit('ui.tap', { kind });
export const toast = (text: string, icon?: string): void => game.bus.emit('toast', { text, icon });

/** Send a command. A refusal is told to the player in the words the command gave. */
export function act<K extends CommandType>(type: K, args: CommandMap[K], merge?: string): boolean {
  let r: Result;
  try { r = game.store.dispatch(type, args, { merge }); } catch (err) { console.error(err); return false; }
  if (!r.ok) { tap('error'); toast(r.reason); }
  return r.ok;
}
export const send = (o: Order, merge?: string): boolean => act(o.type, o.args as never, merge);

/* ---------- Back ---------- */
const closers: (() => void)[] = [];
export function pushBack(close: () => void): () => void {
  closers.push(close);
  return () => { const i = closers.lastIndexOf(close); if (i >= 0) closers.splice(i, 1); };
}
/** What Escape and Android's back button do. False means nothing was open, so the app may close. */
export function goBack(): boolean {
  const top = closers.at(-1) ?? (['build', 'decorate', 'dress', 'create', 'harbour', 'lantern'].includes(mode.value.id) ? () => game.setMode('live') : null);
  if (!top) return false;
  tap('back'); top();
  return true;
}
