import '@/audio/contracts';
import '@/build/contracts';
import '@/build/events';
import '@/quests/contracts';
import type { System } from '@/core/game';

/** Joins areas that should not know about each other: the tools and conversations make things happen, and this lets you hear them. */
const stops: (() => void)[] = [];
export const soundCuesSystem: System = {
  id: 'cues',
  init(game) {
    const { bus, services, store } = game, play = (...a: Parameters<import('@/audio/contracts').AudioService['play']>) => services.find('audio')?.play(...a);
    stops.push(
      bus.on('crane.lift', () => play('crane')), bus.on('crane.drop', () => play('crane-drop')), bus.on('crane.away', () => play('back')),
      bus.on('item.lift', () => play('pickup')), bus.on('item.drop', (e) => play(e.ok ? 'place' : 'error')), bus.on('item.turn', () => play('rotate')), bus.on('access.notch', () => play('rotate', { volume: 0.6 })),
    );
    const quests = services.find('quests');
    let said = '';
    if (quests) stops.push(quests.onChange(() => {
      const t = quests.talk(), key = t ? `${t.quest}|${t.with}|${t.line.who}|${t.line.text}` : '';
      if (key === said) return;
      said = key;
      const who = t && store.state.residents[t.line.who === 'player' ? store.state.player.active : t.line.who];
      if (t && who) services.find('audio')?.speak(who.voice, who.voicePitch, t.line.text, t.line.mood);
    }));
  },
  dispose() { for (const s of stops.splice(0)) s(); },
};
