import { h, render } from 'preact';
import type { System } from '@/core/game';
import { App } from './app';
import { connect, mode, questTick, tick } from './ctx';
import { followShows, followTrips, layout, layoutFor } from './stage';
import { listenForGifts } from './gift';
import { listenForSpeech } from './screens/live';
import { listenForToasts } from './toasts';
import { goBack } from './ctx';
import './style.css';

export { goBack } from './ctx';

let off: (() => void)[] = [];
export const uiSystem: System = {
  id: 'ui',
  init(game) {
    const root = typeof document === 'undefined' ? null : document.getElementById('ui');
    if (!root) return;
    off = [connect(game), listenForToasts(), listenForSpeech(), followTrips(), followShows(), listenForGifts()];
    const size = () => { layout.value = layoutFor(innerWidth, innerHeight); };
    // An open dialog hears Escape itself; everything else goes through the same stack as Android's back button. The key is used up, or a dialog it has just opened would hear it too and close.
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('dialog[open]')) { if (goBack()) e.preventDefault(); } };
    size(); addEventListener('resize', size); addEventListener('keydown', key);
    // When the last line has been said and nothing else took over, go back to living.
    const over = questTick.subscribe(() => queueMicrotask(() => { if (mode.value.id === 'talk' && game.services.find('quests') && !game.services.get('quests').talk()) game.setMode('live'); }));
    off.push(over, () => { removeEventListener('resize', size); removeEventListener('keydown', key); render(null, root); });
    render(h(App, null), root);
  },
  update: tick,
  dispose() { off.forEach((f) => f()); off = []; },
};
