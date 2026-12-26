import type { Game } from '@/core/game';
import type { LifePart } from '@/life';
import './commands';
import { drawPrints } from '@/art/prints';
import { Evening } from './evening';
import { People } from './people';
import { Scene } from './scene';

let evening: Evening | null = null, people: People | null = null, scene: Scene | null = null, off: (() => void) | null = null, prints: (() => void) | null = null;
/** Lantern Night. The rules run anywhere; the picture only where there is a world to draw it in. */
export const part: LifePart = {
  id: 'lantern-night', order: 70,
  init(game: Game) {
    const ev = (evening = new Evening(game)), crowd = (people = new People(game, ev));
    game.services.provide('evening', ev);
    // Places first, then the picture, so the first frame has everyone in it.
    let was = 'away'; off = game.bus.on('evening.phase', ({ phase }) => { if (was === 'away') crowd.arrive(); if (phase === 'away') crowd.leave(); was = phase; });
    const world = game.services.find('world'); scene = world && typeof document !== 'undefined' ? new Scene(game, world, ev, crowd) : null;
    // Prints drawn at home can go on a lantern, a sofa or a flag, here and in friends' houses.
    if (scene) { drawPrints(game.store.state.prints); prints = game.store.watch((s) => s.prints, (p) => { for (const id of drawPrints(p)) scene?.reprint(id); }); }
    if (scene) game.services.provide('eveningView', { whereIs: (id) => scene?.whereIs(id) ?? null });
  },
  update(dt) { evening?.update(dt); people?.update(dt); scene?.update(dt); },
  dispose() { off?.(); prints?.(); scene?.dispose(); evening?.dispose(); scene = null; people = null; evening = null; },
};
