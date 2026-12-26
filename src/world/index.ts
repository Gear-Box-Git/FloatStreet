import type { System } from '@/core/game';
import { WorldView } from './view';

export { BERTHS, JETTY_Y, WALKWAYS, berthOrigin, mooring } from './berths';

let view: WorldView | null = null;
export const worldSystem: System = {
  id: 'world',
  init(game) {
    // Rules and quests run in tests with no screen at all.
    const el = typeof document === 'undefined' ? null : document.getElementById('view');
    if (!el) return;
    const frozen = new URLSearchParams(location.search).has('freeze');
    view = new WorldView(el, game, frozen);
    game.services.provide('world', view);
    // Later systems add people and furniture during start-up; draw once they have.
    if (frozen) requestAnimationFrame(() => view?.renderOnce());
  },
  update(dt) { view?.update(dt); },
  dispose() { view?.dispose(); view = null; },
};
