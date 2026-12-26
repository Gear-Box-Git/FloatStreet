/** The whole harbour, first quest to last: everything is offered, nothing gets stuck, and there is always something to do. */
import { describe, expect, it } from 'vitest';
import { readyFor } from './support/quests';
import { play } from './support/play';
import { quests, type Effect } from '@/quests/contracts';
import { effectsOf, hasBerth } from '@/quests/locks';
import { BERTHS } from '@/world/berths';

const LASTING = new Set<Effect['do']>(['fact', 'site', 'moveIn', 'about']);
// The harbour is getting these four. A test of the quests need not wait for it.
const before = ['boathouse-1', 'light-1', 'landing-1', 'book-barge-1'].map((id) => [id, () => hasBerth(quests.get(id))] as const);
describe('a whole save', () => {
  it('starts no project the harbour has no room for', () => {
    const kept = { ...BERTHS };
    for (const p of ['p1', 'p2', 'p3', 'p4']) delete BERTHS[p];
    for (const [id, ready] of before) expect(ready(), id).toBe(false);
    for (const p of ['p1', 'p2', 'p3', 'p4']) BERTHS[p] = kept[p] ?? { ...kept.b5, id: p };
    for (const [id, ready] of before) expect(ready(), id).toBe(true);
  });
  it('offers every quest, in good time, with other things to do between the parts of a story', async () => {
    const start = readyFor('finn-scarf'); start.quests = { 'oda-front-step': start.quests['oda-front-step'] }; start.clock.day = 5;
    // Everyone but the household starts as a stranger.
    for (const id of Object.keys(start.residents)) if (!['mara', 'ellis', 'oda'].includes(id)) delete start.residents[id];
    const p = await play(start), left = new Set(quests.all().map((q) => q.id)), order: [string, number][] = []; left.delete('oda-front-step');
    for (let i = 0; i < 400 && left.size; i++) {
      // A morning, a noon and a teatime each day. The hours between are skipped.
      p.edit((s) => { const at = [500, 760, 1020]; s.clock.minute = at[i % 3]; if (i % 3 === 0) s.clock.day++; });
      await p.run(i ? 1 : 7);
      const open = Object.entries(p.s.quests).filter(([, q]) => q.status !== 'done');
      expect(open.length).toBeLessThanOrEqual(3);
      const kinds = open.map(([id]) => quests.get(id).kind); expect(new Set(kinds).size, kinds.join()).toBe(kinds.length);
      // Deal with the oldest one, as if somebody had an evening for it.
      const [id] = open[0] ?? [];
      if (!id) continue;
      const def = quests.get(id), once = new Map<string, Effect>();
      for (const e of effectsOf(def)) if (LASTING.has(e.do)) { const k = e.do === 'fact' ? e.key : e.do === 'moveIn' ? e.resident : e.do; if (!once.has(k)) once.set(k, e); }
      p.game.store.dispatch('quest.answer', { quest: id, answer: def.answers[0].id });
      p.game.store.dispatch('quest.apply', { quest: id, key: 'played', effects: [...once.values()] });
      p.game.store.dispatch('quest.finish', { quest: id });
      left.delete(id); order.push([id, p.s.clock.day]);
    }
    if (process.env.SHOW) console.log(order.map(([id, d]) => `${d - 5} ${id}`).join('\n'));
    expect([...left]).toEqual([]);
    expect(p.s.houses.home.raft).toMatchObject({ w: 16, d: 14, maxRooms: 12 });
    for (const m of ['boathouse-side', 'light-side', 'landing-side', 'barge-side']) expect(p.s.unlocks[`berth:${m}`]).toBe(true);
    // Never more than a day with nothing new.
    for (const [i, [, day]] of order.entries()) if (i) expect(day - order[i - 1][1], order[i][0]).toBeLessThanOrEqual(2);
  }, 60000);
});
