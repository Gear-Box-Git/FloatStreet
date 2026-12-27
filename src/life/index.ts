import type { Game, System } from '@/core/game';
import './contracts';

/**
 * Every `src/life/<part>/index.ts` exports `part`: a system of its own. They run in the order of
 * `order`, after the sim. One part failing to start must not stop the harbour, so it is only logged.
 */
export interface LifePart extends System { order?: number }
const found = import.meta.glob<{ part: LifePart }>('./*/index.ts', { eager: true });
const parts = Object.values(found).map((m) => m.part).sort((a, b) => (a.order ?? 50) - (b.order ?? 50));

export const lifeSystem: System = {
  id: 'life',
  async init(game: Game) { for (const p of parts) await p.init?.(game); },
  update(dt, game) { for (const p of parts) p.update?.(dt, game); },
  dispose() { for (const p of [...parts].reverse()) p.dispose?.(); },
};
