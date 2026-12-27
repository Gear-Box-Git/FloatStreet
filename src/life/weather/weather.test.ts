import { afterEach, describe, expect, it } from 'vitest';
import '../../../tests/support/furnish';
import { createGame } from '@/app/createGame';
import { newGame } from '@/app/newGame';
import { navOf } from '@/sim/nav';
import { simSystem } from '@/sim';
import { pretend } from '@/sim/weather';
import { part as cats } from '../cats';
import { part as weather } from '.';

const start = async (minute = 660) => { const s = newGame(); s.clock.minute = minute; const game = await createGame(s, [simSystem, weather, cats]); return { game, run: (seconds: number) => { for (let t = 0; t < seconds; t += 0.1) game.tick(0.1); } }; };
type G = Awaited<ReturnType<typeof start>>['game'];
const outside = (game: G, id: string): boolean => { const a = game.actors.get(id)!, h = a.house ? game.store.state.houses[a.house] : null; if (!h) return true; const nav = navOf(h); return !nav.roomAt(a.x, a.z, nav.levelOf(a.y)); };

describe('getting wet', () => {
  afterEach(() => pretend(null));
  it('brings the household in off the deck, and keeps them in', async () => {
    const { game, run } = await start(), sim = game.services.get('sim');
    sim.place('mara', 'home', { x: 6, y: 0, z: 10.4 }); sim.place('ellis', 'home', { x: 3, y: 0, z: 10.4 }); run(1);
    expect(outside(game, 'mara') && outside(game, 'ellis')).toBe(true);
    pretend('rain'); run(60);
    let out = 0, n = 0; for (let i = 0; i < 120; i++) { run(1); for (const id of ['mara', 'ellis']) { n++; if (outside(game, id)) out++; } }
    // They may cross the deck from one room to another, but nobody stands about in it.
    expect(out / n).toBeLessThan(0.15);
    game.dispose();
  }, 60000);
  it('leaves people the player has sent out where they were sent', async () => {
    pretend('rain');
    const { game, run } = await start(), sim = game.services.get('sim'), done = sim.goTo('mara', 'home', { x: 6, y: 0, z: 10.4 }); run(40);
    expect(await done).toBe(true);
    game.dispose();
  }, 60000);
  it('sends strollers home from the jetty, and nobody new sets out', async () => {
    pretend('storm');
    const { game, run } = await start(560); run(150);
    const doing = [...game.actors.values()].filter((a) => a.house === null).map((a) => a.doing);
    for (const d of doing) expect(d).not.toMatch(/Fishing|stroll|bench|view|natter/i);
    game.dispose();
  }, 60000);
  it('sends lightning now and then, never close enough together to flicker', async () => {
    pretend('storm');
    const { game, run } = await start(), times: number[] = []; let t = 0; game.bus.on('weather.lightning', () => times.push(t));
    for (; t < 200; t++) run(1);
    expect(times.length).toBeGreaterThan(5); for (let i = 1; i < times.length; i++) expect(times[i] - times[i - 1]).toBeGreaterThan(6);
    game.dispose();
  }, 60000);
});
