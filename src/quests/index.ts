import type { System } from '@/core/game';
import './commands';
import { lockRewards } from './locks';
import { Runner } from './runner';

let runner: Runner | null = null;
export const questsSystem: System = {
  id: 'quests',
  init(game) { lockRewards(); runner = new Runner(game); game.services.provide('quests', runner); },
  dispose() { runner?.dispose(); runner = null; },
  update(dt) { runner?.update(dt); },
};
