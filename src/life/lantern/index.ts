import type { Game } from '@/core/game';
import type { LifePart } from '@/life';
import './commands';
import { drawPrints } from '@/art/prints';
import { Evening } from './evening';
import { People } from './people';
import { Scene } from './scene';

/** Lantern Night. The rules run anywhere; the picture only where there is a world to draw it in. */
export function createLanternNight(): LifePart {
  let evening: Evening | null = null, people: People | null = null, scene: Scene | null = null; const offs: (() => void)[] = [];
  return {
    id: 'lantern-night', order: 70,
    init(game: Game) {
      const ev = (evening = new Evening(game)), crowd = (people = new People(game, ev));
      game.services.provide('evening', ev);
      // Places first, then the picture, so the first frame has everyone in it.
      let was = 'away'; offs.push(game.bus.on('evening.phase', ({ phase }) => { if (was === 'away') crowd.arrive(); if (phase === 'away') crowd.leave(); was = phase; }));
      const world = game.services.find('world'); if (!world || typeof document === 'undefined') return;
      scene = new Scene(game, world, ev, crowd); game.services.provide('eveningView', { whereIs: (id) => scene?.whereIs(id) ?? null });
      // Prints drawn at home can go on a lantern, a sofa or a flag, here and in friends' houses.
      drawPrints(game.store.state.prints); offs.push(game.store.watch((s) => s.prints, (p) => { for (const id of drawPrints(p)) scene?.reprint(id); }));
    },
    update(dt) { evening?.update(dt); people?.update(dt); scene?.update(dt); },
    dispose() { for (const f of offs) f(); scene?.dispose(); evening?.dispose(); scene = null; people = null; evening = null; },
  };
}
export const part: LifePart = createLanternNight();
