/** Plays the harbour with work, hobbies and growing up switched on, still without a screen. */
import './furnish';
import { createGame } from '@/app/createGame';
import { newGame } from '@/app/newGame';
import type { GameState } from '@/core/types';
import { part as ages } from '@/life/ages';
import { part as work } from '@/life/work';
import { questsSystem } from '@/quests';
import { simSystem } from '@/sim';

export async function live(state: GameState = newGame()) {
  const game = await createGame(state, [simSystem, work, ages, questsSystem]);
  const homes: { resident: string; job: string; pay: number; tale: string }[] = [], ranks: { resident: string; id: string; title: string; gift: string | null }[] = [], born: { resident: string; years: number; grew: string | null }[] = [];
  game.bus.on('work.home', (e) => homes.push(e)); game.bus.on('craft.rank', (e) => ranks.push(e)); game.bus.on('birthday', (e) => born.push(e));
  const edit = (apply: (s: GameState) => void) => game.store.dispatch('sim.write', { apply });
  const stamp = () => game.store.state.clock.day * 1440 + game.store.state.clock.minute;
  /** Run for some minutes of harbour time, or until something is so. */
  const minutes = (n: number, each?: () => boolean | void) => { const end = stamp() + n; while (stamp() < end) { const was = stamp(); game.tick(0.1); if (stamp() !== was && each?.()) return true; } return false; };
  const reload = async () => { const copy = JSON.parse(JSON.stringify(game.store.state)) as GameState; game.dispose(); const g = await live(copy); g.game.bus.emit('game.loaded', { fresh: false }); return g; };
  return { game, homes, ranks, born, edit, stamp, minutes, reload, sim: game.services.get('sim'), work: game.services.get('work'), get s() { return game.store.state; } };
}
export type Live = Awaited<ReturnType<typeof live>>;
