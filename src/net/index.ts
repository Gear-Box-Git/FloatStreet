import type { Game, System } from '@/core/game';
import './commands';
import { Friends } from './friends';
import { LanternNight } from './lantern';
import { appRadio, type Radio } from './radio';

export type * from './contracts';
export { drift } from './lantern';

/** Runs after the sim, so friends' people end each frame where their own device says they are. */
export function createNetSystem(clock?: () => number, radio: () => Radio | null = appRadio): System {
  let friends: Friends | null = null, lanterns: LanternNight | null = null;
  const seen = () => { if (!document.hidden) friends?.woke(); };
  return {
    id: 'net',
    init(game: Game) {
      friends = new Friends(game, clock, radio()); lanterns = new LanternNight(game, friends, clock);
      game.services.provide('friends', friends); game.services.provide('lantern', lanterns);
      if (typeof document !== 'undefined') document.addEventListener('visibilitychange', seen);
    },
    update(dt) { friends?.update(dt); lanterns?.update(); },
    dispose() { friends?.dispose(); if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', seen); friends = lanterns = null; },
  };
}
export const netSystem: System = createNetSystem();
