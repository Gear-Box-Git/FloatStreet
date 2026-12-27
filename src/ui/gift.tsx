import { signal } from '@preact/signals';
import type { Id } from '@/core/types';
import { Btn, Portrait } from './bits';
import { game, state } from './ctx';
import { Icon } from './icons';

/** What a neighbour has just handed over. It waits to be looked at, unlike a toast. */
export const gift = signal<{ from: Id; text: string } | null>(null);
export const listenForGifts = (): (() => void) => {
  const off = [game.bus.on('quest.gift', (g) => { gift.value = g; }), game.bus.on('game.loaded', () => { gift.value = null; })];
  return () => off.forEach((f) => f());
};
export function Gift() {
  const g = gift.value, r = g && state.value.residents[g.from];
  if (!g || !r) return null;
  return <section class="guide gift card" aria-label={`A thank you from ${r.name}`} aria-live="polite">
    <Portrait r={r} />
    <div class="grow"><h2><Icon name="star" size={24} class="coral" />{`A thank you from ${r.name}`}</h2><p>{g.text}</p>
      <div class="line"><span class="grow" /><Btn class="chip coral" sound="confirm" onClick={() => { gift.value = null; }}>Lovely</Btn></div></div>
  </section>;
}
