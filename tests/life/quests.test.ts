/**
 * Every favour again, played through with work, hobbies and growing up switched on, to be sure
 * nobody a quest needs is ever off at the bakery.
 */
import { expect, it, vi } from 'vitest';
vi.mock('@/sim', async (original) => {
  const real = await original<typeof import('@/sim')>(), { part: work } = await import('@/life/work'), { part: ages } = await import('@/life/ages');
  return { ...real, simSystem: { ...real.simSystem, init: async (g: never) => { await real.simSystem.init!(g); await work.init!(g); await ages.init!(g); }, update: (dt: number, g: never) => { real.simSystem.update!(dt, g); work.update!(dt, g); }, dispose: () => { ages.dispose!(); work.dispose!(); real.simSystem.dispose!(); } } };
});
await import('../quests.test');
const { play } = await import('../support/play');
it('really has work switched on in this file', async () => { const p = await play(); expect(p.game.services.find('work')?.job('ellis')?.id).toBe('librarian'); });
