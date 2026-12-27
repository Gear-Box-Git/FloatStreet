import { signal } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import { Registry } from '@/core/registry';
import type { ModeId } from '@/core/game';
import type { Id } from '@/core/types';
import type { Hit } from '@/world/contracts';

/**
 * Lets an area bring its own screens without everybody editing app.tsx. Files in `src/ui/life/*.tsx`
 * are loaded by themselves and add what they have here.
 */
export type View<P = object> = (props: P) => ComponentChildren;
/** A whole screen for a mode. It wins over the built-in one. */
export const screens = new Registry<{ id: ModeId; view: View }>('screens');
/** Cards that open over any screen. Only the one named by `panel` is drawn. */
export const panels = new Registry<{ id: string; view: View<{ args: Record<string, string>; close: () => void }> }>('panels');
export const panel = signal<{ id: string; args: Record<string, string> } | null>(null);
export const openPanel = (id: string, args: Record<string, string> = {}): void => { panel.value = panels.has(id) ? { id, args } : null; };
/**
 * Small things drawn over the main view: a card, a pill, a bubble. `low` ones share the bottom corner
 * and stack there, so two that turn up together never cover each other.
 */
export const hudParts = new Registry<{ id: string; low?: number; view: View }>('hudParts');
/** More rows for the little menu beside a finger. Return null for things you have nothing to say about. */
export const tapRows = new Registry<{ id: string; /** Makes other things worth tapping, by giving the menu their name. */ knows?(hit: Hit): string | null; view: View<{ hit: Hit; me: Id; close: () => void }> }>('tapRows');
