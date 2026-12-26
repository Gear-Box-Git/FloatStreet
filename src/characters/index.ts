import type { System } from '@/core/game';
import './commands';
import { Dressing } from './dressing';
import { Cast } from './service';

let cast: Cast | null = null, dressing: Dressing | null = null;
export const charactersSystem: System = {
  id: 'characters',
  init(game) { cast = new Cast(game); dressing = new Dressing(game); game.services.provide('characters', cast); game.services.provide('dressing', dressing); },
  update(dt) { cast?.update(dt); },
  dispose() { dressing?.dispose(); cast?.dispose(); cast = dressing = null; },
};
