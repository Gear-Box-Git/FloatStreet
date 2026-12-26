import type { System } from '@/core/game';
import { gangwayEdges } from '@/build/access';
import { BERTHS } from './berths';
import { thumbStyles } from './contracts';
import { styleSample, type StyleKind } from './house';
import { WorldView } from './view';

export { BERTHS, JETTY_Y, WALKWAYS, berthOrigin, mooring } from './berths';

let view: WorldView | null = null;
export const worldSystem: System = {
  id: 'world',
  init(game) {
    // Railings and walkers both need to know which side each berth's gangway is on.
    for (const b of Object.values(BERTHS)) gangwayEdges.set(b.id, b.edge);
    // Rules and quests run in tests with no screen at all.
    const el = typeof document === 'undefined' ? null : document.getElementById('view');
    if (!el) return;
    const frozen = new URLSearchParams(location.search).has('freeze');
    view = new WorldView(el, game, frozen);
    game.services.provide('world', view);
    for (const kind of ['roof', 'porch', 'siding', 'deck', 'railing', 'hull', 'wall', 'floor', 'access'] as StyleKind[])
      thumbStyles.set(kind, (def, look) => styleSample(kind, def, look, game));
    // Later systems add people and furniture during start-up; draw once they have.
    if (frozen) requestAnimationFrame(() => view?.renderOnce());
  },
  update(dt) { view?.update(dt); },
  dispose() { view?.dispose(); view = null; },
};
