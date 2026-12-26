import { Bus } from '@/core/events';
import type { Game, ModeId, System } from '@/core/game';
import { Services } from '@/core/services';
import { Store } from '@/core/store';
import type { GameState } from '@/core/types';

/** Order matters: later systems may use the services of earlier ones in `init`. `onStep` runs before each one starts. */
export async function createGame(state: GameState, systems: System[], onStep?: (s: System, index: number, game: Game) => void | Promise<void>): Promise<Game & { tick(dt: number): void; dispose(): void }> {
  const bus = new Bus();
  const game: Game = {
    store: new Store(state, bus), bus, actors: new Map(), mode: { id: 'live', args: {} }, systems: new Map(systems.map((s) => [s.id, s])), services: new Services(),
    setMode(id: ModeId, args = {}) {
      const from = game.mode.id;
      game.mode = { id, args };
      bus.emit('mode.changed', { from, to: id });
    },
  };
  for (const [i, s] of systems.entries()) { await onStep?.(s, i, game); await s.init?.(game); }
  return Object.assign(game, {
    tick(dt: number) { const d = Math.min(dt, 0.1); for (const s of systems) s.update?.(d, game); },
    dispose() { for (const s of [...systems].reverse()) s.dispose?.(); },
  });
}
