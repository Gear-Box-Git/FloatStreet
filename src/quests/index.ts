import type { System } from '@/core/game';
import './commands';
import { lockRewards } from './locks';
import { Runner } from './runner';

export const questsSystem: System = {
  id: 'quests',
  init(game) { lockRewards(); game.services.provide('quests', new Runner(game)); },
  update(dt, game) { (game.services.find('quests') as Runner | undefined)?.update(dt); },
};
