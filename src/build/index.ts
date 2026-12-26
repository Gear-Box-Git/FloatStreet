import './commands';
import './events';
import type { System } from '@/core/game';
import { BuildTools } from './tools/service';

let tools: BuildTools | null = null;
export const buildSystem: System = {
  id: 'build',
  init(game) { tools = new BuildTools(game); game.services.provide('build', tools); },
  update(dt) { tools?.update(dt); },
  dispose() { tools?.dispose(); tools = null; },
};
