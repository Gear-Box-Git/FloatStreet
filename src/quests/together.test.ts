/** Things that only go wrong when life goes on around a quest: other quests, other tools, older saves. */
import { describe, expect, it } from 'vitest';
import '@/characters/commands';
import { newGame } from '@/app/newGame';
import { play } from '../../tests/support/play';
import { readyFor } from '../../tests/support/quests';

const begun = async (quest: string, step?: string) => {
  const p = await play(readyFor(quest)), q = p.game.services.get('quests');
  p.edit((s) => { s.clock.minute = 600; });
  q.offer(quest); q.begin(quest);
  if (step) p.game.store.dispatch('quest.apply', { quest, key: 'go', effects: [{ do: 'step', step }] });
  return { p, q };
};
describe('quests among everything else', () => {
  it('gives an old save whatever its finished quests give now', async () => {
    const s = newGame(); s.quests['oda-front-step'] = { status: 'done', step: 'home', answer: 'ramp', vars: {}, startedDay: 0, doneDay: 1 }; s.unlocks = {};
    const p = await play(s); await p.run(1);
    expect(p.s.unlocks['roof:roof-curve']).toBe(true);
  });
  it('shows a scene as the thing going on, whatever was being followed', async () => {
    const { p, q } = await begun('small-boat-3', 'wed');
    p.edit((s) => { delete s.quests['mara-bench']; });
    q.offer('mara-bench'); q.pin('mara-bench'); expect(q.pinned()!.id).toBe('mara-bench');
    p.game.store.dispatch('quest.apply', { quest: 'small-boat-3', key: 'wed', effects: [{ do: 'scene', scene: 'small-boat-wedding' }] });
    await p.run(1); expect(q.pinned()).toMatchObject({ id: 'small-boat-3', acting: true });
    expect(p.s.residents.finn.wearing).toBe('party'); expect([...p.game.actors.values()].filter((a) => a.held === 'scene').length).toBeGreaterThan(5);
    q.follow(); await p.run(1); expect(p.s.residents.finn.wearing).toBe('everyday'); expect(q.pinned()!.id).not.toBe('small-boat-3');
  });
  it('drops a walk to a talk when a tool is picked up instead', async () => {
    const { p, q } = await begun('finn-scarf');
    q.follow(); await p.run(0.2); p.game.setMode('build'); await p.run(60);
    expect(p.game.mode.id).toBe('build'); expect(q.talk()).toBeNull();
  });
  it('lets somebody who lives here get on with their day while they wait to ask', async () => {
    const { p } = await begun('boathouse-1'); let waiting = 0;
    for (let i = 0; i < 40; i++) { await p.run(5); if (p.game.actors.get('mara')?.doing === 'Hoping for a word') waiting++; }
    expect(waiting).toBe(0);
  });
});
