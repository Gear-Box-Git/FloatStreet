import { defineCommand } from '@/core/store';
import type { LifePart } from '..';
import { isSettled, lemonGiven, potCutting, settle } from './settle';
import { LEMON } from '@/content/street/theo';

declare module '@/core/store' { interface CommandMap {
  /** Give every neighbour a house and somebody in it, where there is none yet. */
  'street.settle': object;
  /** The lemon tree has gone to live with somebody else. */
  'street.cutting': object;
} }
defineCommand('street.settle', {}, (s) => settle(s));
defineCommand('street.cutting', {}, (s) => potCutting(s));

let off: (() => void) | null = null;
/** Neighbours live here. Old saves from before they did are filled in as they start. */
export const part: LifePart = {
  id: 'homes', order: 5,
  init(game) {
    const { store } = game, home = () => { if (!isSettled(store.state)) store.dispatch('street.settle', {}); };
    home();
    const again = store.subscribe((_, ch) => { if (ch.type === 'replace') home(); });
    const watch = store.watch((s) => s.quests['theo-lemon'], () => { const it = store.state.houses['theo-house']?.items[LEMON]; if (it && it.look.shape.crown && lemonGiven(store.state)) store.dispatch('street.cutting', {}); });
    off = () => { again(); watch(); };
  },
  dispose() { off?.(); off = null; },
};
