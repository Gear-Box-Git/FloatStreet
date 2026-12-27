import type { Game } from '@/core/game';
import type { Ctx } from '@/sim/mind';
import { DRY, pretend, weatherAt, type SkyKind, type Weather } from '@/sim/weather';
import type { LifePart } from '..';
import type { WeatherService } from './contracts';
import './contracts';
import { remark } from './habits';

/** Metres sound covers in a second. */
export const SOUND = 340;
/** Seconds between flashes when a storm is right overhead. Never close enough together to flicker. */
const GAP: [number, number] = [9, 24];
let next = 6, say: { at: number } | null = null;

const now = (game: Game): Weather => (game.mode.id === 'lantern' ? DRY : weatherAt(game.store.state));
/** Cloud, rain and thunder over the whole harbour. The sky itself is worked out in `sim/weather.ts`. */
export const part: LifePart = {
  id: 'weather', order: 8,
  init(game) {
    next = 6; say = null;
    // `/?weather=storm` holds one kind of weather still, for pictures and play scripts.
    const asked = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('weather');
    if (asked && ['dry', 'rain', 'storm'].includes(asked)) pretend(asked as SkyKind);
    const service: WeatherService = { now: () => now(game) };
    game.services.provide('weather', service);
  },
  update(dt, game) {
    const { storm } = now(game);
    if (say && (say.at -= dt) <= 0) { say = null; const sim = game.services.find('sim'); if (sim) remark(sim as unknown as Ctx); }
    if (storm < 0.25 || game.store.state.clock.speed === 0) { next = Math.max(next, 3); return; }
    if ((next -= dt * (0.4 + 0.6 * storm)) > 0) return;
    next = GAP[0] + Math.random() * (GAP[1] - GAP[0]);
    const far = 350 + Math.random() * (1500 + 2500 * (1 - storm));
    game.bus.emit('weather.lightning', { far });
    say = { at: far / SOUND + 1.6 };
  },
  dispose() { say = null; },
};
