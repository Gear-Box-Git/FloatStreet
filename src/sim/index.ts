import type { System } from '@/core/game';
import type { Id } from '@/core/types';
import './commands';
import { Sim } from './sim';

/** The platform is drawn with the house. Fetched on the first ride, so the simulation itself never needs three.js. */
const houseView = import.meta.glob<{ setHoist?: (house: Id, height: number) => void }>('../world/house/index.ts');
let setHoist: ((house: Id, height: number) => void) | undefined, asked = false;
function moveHoist({ house, height }: { house: Id; height: number }): void {
  if (!asked && typeof document !== 'undefined') { asked = true; void Object.values(houseView)[0]?.().then((m) => { setHoist = m.setHoist; }); }
  setHoist?.(house, height);
}

let offRide: (() => void) | undefined;
const running = new Set<Sim>();
const onHide = () => running.forEach((s) => s.saveSpots());

export const simSystem: System = {
  id: 'sim',
  init(game) {
    const sim = new Sim(game);
    running.add(sim);
    game.services.provide('sim', sim);
    offRide = game.bus.on('hoist.ride', moveHoist);
    if (typeof window !== 'undefined') { window.addEventListener('pagehide', onHide); document.addEventListener('visibilitychange', onHide); }
  },
  update(dt, game) { (game.services.find('sim') as Sim | undefined)?.update(dt); },
  dispose() {
    offRide?.();
    if (typeof window !== 'undefined') { window.removeEventListener('pagehide', onHide); document.removeEventListener('visibilitychange', onHide); }
    running.forEach((s) => s.dispose()); running.clear();
  },
};
