import type { System } from '@/core/game';
import './commands';
import { Sim } from './sim';

const running = new Set<Sim>();
const onHide = () => running.forEach((s) => s.saveSpots());

export const simSystem: System = {
  id: 'sim',
  init(game) {
    const sim = new Sim(game);
    running.add(sim);
    game.services.provide('sim', sim);
    if (typeof window !== 'undefined') { window.addEventListener('pagehide', onHide); document.addEventListener('visibilitychange', onHide); }
  },
  update(dt, game) { (game.services.find('sim') as Sim | undefined)?.update(dt); },
  dispose() {
    if (typeof window !== 'undefined') { window.removeEventListener('pagehide', onHide); document.removeEventListener('visibilitychange', onHide); }
    running.forEach((s) => s.dispose()); running.clear();
  },
};
