import '@/content/cats/coats';
import type { LifePart } from '..';
import './commands';
import { useHerd } from './habits';
import { Herd } from './herd';
import { Litter } from './litter';

/** The harbour's cats. Nobody asked for them, and nobody would be without them. */
let herd: Herd | null = null, litter: Litter | null = null;
export const part: LifePart = {
  id: 'cats', order: 60,
  init(game) { herd = new Herd(game); useHerd(herd); litter = new Litter(game, herd); game.services.provide('cats', herd); },
  update(dt, game) { if (herd?.game !== game) return; herd.update(dt); litter?.update(dt); },
  dispose() { litter?.dispose(); herd?.dispose(); useHerd(null); herd = litter = null; },
};
