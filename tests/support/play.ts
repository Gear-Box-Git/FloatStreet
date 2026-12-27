/** Plays the game without a screen: the real sim and quest runner, and a hand that edits houses. */
import './furnish';
import { createGame } from '@/app/createGame';
import { newGame } from '@/app/newGame';
import type { System } from '@/core/game';
import { defineCommand } from '@/core/store';
import type { GameState, House, Id, PlacedItem } from '@/core/types';
import { cloneLook, items } from '@/data/defs';
import { questsSystem } from '@/quests';
import { simSystem } from '@/sim';

declare module '@/core/store' { interface CommandMap { 'test.edit': { apply: (s: GameState) => void } } }
defineCommand('test.edit', {}, (s, a) => a.apply(s));

export type Play = Awaited<ReturnType<typeof play>>;
/** `life`: parts of harbour life to run between the sim and the quests. */
export async function play(state: GameState = newGame(), life: System[] = []) {
  const game = await createGame(state, [simSystem, ...life, questsSystem]);
  const said: string[] = [], toasts: string[] = [];
  game.bus.on('resident.says', (e) => said.push(`${e.resident}: ${e.text}`)); game.bus.on('toast', (e) => toasts.push(e.text));
  /** Run for some real seconds, letting promises settle as they would between frames. */
  const run = async (seconds: number, until?: () => boolean) => { for (let t = 0; t < seconds; t += 0.1) { game.tick(0.1); await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); if (until?.()) return true; } return !until; };
  const edit = (apply: (s: GameState) => void) => game.store.dispatch('test.edit', { apply });
  const house = (id: Id, fn: (h: House) => void) => edit((s) => fn(s.houses[id]));
  const put = (id: Id, h: Id, def: string, at: PlacedItem['at'], x: number, z: number, more: Partial<PlacedItem> = {}) => house(h, (q) => { const d = items.get(def); q.items[id] = { id, def, look: cloneLook(d.look), at, x, z, y: 0, rot: 0, ...more }; });
  const quests = game.services.get('quests'), sim = game.services.get('sim');
  /** Go through a conversation, picking `picks` in turn. Returns what was said. */
  const converse = async (picks: string[] = []) => {
    const heard: string[] = [];
    if (!(await run(60, () => !!quests.talk()))) throw new Error('nobody started talking');
    for (let i = 0; i < 60 && quests.talk(); i++) {
      const t = quests.talk()!;
      heard.push(t.line.text);
      if (t.choices.length) { const id = picks.shift(); if (!id) throw new Error(`no answer given to: ${t.choices.map((c) => c.id)}`); if (!t.choices.some((c) => c.id === id)) throw new Error(`cannot say ${id}, only ${t.choices.map((c) => c.id)}`); quests.choose(id); } else quests.next();
      if (i % 3 === 0) await run(0.3);
    }
    return heard;
  };
  /** Save, close the game and open it again. */
  const reload = async () => { const copy = JSON.parse(JSON.stringify(game.store.state)) as GameState; game.dispose(); return play(copy, life); };
  return { game, quests, sim, run, edit, house, put, converse, reload, said, toasts, get s() { return game.store.state; } };
}
