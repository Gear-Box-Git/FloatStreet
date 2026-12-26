import { describe, expect, it } from 'vitest';
import { play, type Play } from '../../tests/support/play';
import { look } from '@/data/palette';
import type { Access } from '@/core/types';

const Q = 'oda-front-step', H = 'oda-house';
const way = (o: Partial<Access>): Access => ({ id: 'up', kind: 'ramp', look: look('coral', 'white', 'white'), x: 5.8, z: 7, dir: 's', width: 1, ...o });
const RAMP = way({ legs: [{ length: 1.2, turn: 0 }, { length: 4.4, turn: -1 }], rail: true });
const build: Record<string, (p: Play) => void> = {
  ramp: (p) => p.house(H, (h) => { h.access = { up: RAMP }; delete h.items['oda-house.d1']; }),
  hoist: (p) => p.house(H, (h) => { h.access = { up: way({ kind: 'hoist', width: 1.3, look: look('oak') }) }; }),
  move: (p) => p.house(H, (h) => { h.access = {}; for (const r of Object.values(h.rooms)) r.raised = false; }),
};
const met = async () => { const p = await play(); expect(p.sim.flagOf(H)).toBe('waves'); expect(await p.run(12, () => p.quests.pinned() !== null)).toBe(true); return p; };

describe('Oda’s front step', () => {
  it('is noticed from the flag', async () => {
    const p = await met();
    expect(p.quests.pinned()).toMatchObject({ title: 'Oda’s front step', task: 'Oda’s flag has been showing waves', progress: 0, dots: { done: 0, total: 3 } });
    expect(p.sim.flagReason(H)).toMatch(/Oda can’t get up to her own front door/);
  });
  for (const answer of ['ramp', 'hoist', 'move']) it(`can be answered with: ${answer}`, async () => {
    const p = await met();
    expect(p.quests.startTalk('oda')).toBe(true);
    expect(p.quests.talk()).toBe(null);
    const heard = await p.converse([answer]);
    expect(heard[2]).toBe('Three steps to my own front door, so I’ve been sleeping at Finn’s. What would you do?');
    const [me, oda] = ['mara', 'oda'].map((id) => p.game.actors.get(id)!);
    expect(me.house).toBe(H); expect(Math.hypot(me.x - oda.x, me.z - oda.z)).toBeLessThan(2.4);
    expect(p.game.mode).toEqual({ id: 'build', args: { house: H, task: answer } });
    expect(p.s.facts[`lend.${H}`]).toBe(true);
    // It does not count until it works.
    await p.run(2);
    expect(p.quests.pinned()!.hint).toBeTruthy(); expect(p.s.quests[Q].step).toBe('build');
    build[answer](p);
    await p.run(1.5);
    expect(p.s.quests[Q].step).toBe('build'); expect(p.quests.pinned()!.hint).toMatch(/That works/);
    p.game.setMode('live');
    // She makes the journey herself.
    let high = 0, rode = false; const track: number[] = [];
    p.game.bus.on('hoist.ride', (e) => { if (e.resident === 'oda') rode = true; });
    const ok = await p.run(70, () => { const o = p.game.actors.get('oda')!; if (o.house === H) { track.push(o.y); high = Math.max(high, o.y); } return !!p.quests.talk(); });
    expect(ok).toBe(true);
    expect(rode).toBe(answer === 'hoist'); if (answer !== 'move') { expect(high).toBeCloseTo(0.54, 1); expect(track.some((y) => y > 0.1 && y < 0.45)).toBe(true); }
    expect(p.s.quests[Q].step).toBe('home');
    const bye = (await p.converse()).join(' ');
    expect(bye).toMatch({ ramp: /trolley/, hoist: /eleven goes/, move: /tea time/ }[answer]!);
    if (answer === 'ramp') { expect(bye).toMatch(/A rail, too/); expect(bye).toMatch(/that coral/); expect(bye).toMatch(/I like the corner/); }
    expect(p.s.quests[Q]).toMatchObject({ status: 'done', answer });
    expect(p.s.facts['oda.fix']).toBe(answer); expect(p.s.shells).toBe(1240 + 180);
    expect(p.s.unlocks['roof:roof-barrel']).toBe(true); expect(p.s.recipes['gift.oda']).toBeTruthy();
    expect(p.game.mode.id).toBe('live');
    await p.run(2);
    expect(p.sim.flagOf(H)).not.toBe('waves');
    expect(p.quests.pinned()!.title).toBe('Somewhere to call home');
    expect([...p.game.actors.values()].every((a) => !a.held)).toBe(true);
    // From now on she sleeps in her own bed.
    p.game.store.dispatch('clock.speed', { speed: 3 });
    p.edit((s) => { s.clock.minute = 1345; });
    await p.run(60, () => p.game.actors.get('oda')?.anim === 'sleep');
    expect(p.game.actors.get('oda')).toMatchObject({ house: H, anim: 'sleep' });
  }, 30000);

  it('lets the player change their mind, and goes by what they built', async () => {
    const p = await met();
    p.quests.startTalk('oda'); await p.converse(['hoist']);
    p.game.setMode('live');
    expect(p.quests.follow()).toBe(true); expect(p.game.mode.args.task).toBe('hoist');
    p.game.setMode('live');
    p.quests.startTalk('oda'); await p.converse(['finn', 'change', 'move']);
    expect(p.game.mode.args.task).toBe('move'); expect(p.quests.pinned()!.task).toMatch(/down to the deck/);
    build.ramp(p); p.game.setMode('live');
    await p.run(70, () => !!p.quests.talk()); await p.converse();
    expect(p.s.facts['oda.fix']).toBe('ramp');
  }, 30000);

  it('survives being closed at any moment', async () => {
    let p = await met();
    p = await p.reload();
    p.quests.startTalk('oda'); await p.run(60, () => !!p.quests.talk());
    p = await p.reload();                       // in the middle of a conversation
    expect(p.quests.talk()).toBe(null); expect(p.s.quests[Q].status).toBe('active');
    p.quests.startTalk('oda'); await p.converse(['ramp']);
    p = await p.reload();                       // while building
    expect(p.quests.follow()).toBe(true); expect(p.game.mode.id).toBe('build');
    build.ramp(p); p.game.setMode('live');
    await p.run(4); expect(p.s.quests[Q].step).toBe('try');
    p = await p.reload();                       // half way up the ramp
    await p.run(80, () => !!p.quests.talk());
    p = await p.reload();                       // during the goodbye
    await p.converse();
    expect(p.s.shells).toBe(1420); expect(p.s.quests[Q].status).toBe('done');
    p = await p.reload(); await p.run(3);
    expect(p.s.shells).toBe(1420); expect(p.s.facts['oda.fix']).toBe('ramp');
  }, 30000);

  it('goes back to building if the ramp vanishes while she is on it', async () => {
    const p = await met();
    p.quests.startTalk('oda'); await p.converse(['ramp']); build.ramp(p); p.game.setMode('live');
    await p.run(9); p.house(H, (h) => { h.access = {}; });
    await p.run(100, () => p.s.quests[Q].step === 'build');
    expect(p.s.quests[Q].step).toBe('build');
    await p.run(5);
    expect(p.game.actors.get('oda')!.y).toBeLessThan(0.05);
    build.hoist(p); await p.run(90, () => !!p.quests.talk()); await p.converse();
    expect(p.s.facts['oda.fix']).toBe('hoist');
  }, 30000);

  it('can be started at night, when Oda is away at Finn’s', async () => {
    const p = await met();
    p.edit((s) => { s.clock.minute = 1350; }); p.game.store.dispatch('clock.speed', { speed: 3 });
    await p.run(60, () => p.game.actors.get('oda')?.house === 'finn-house');
    expect(p.game.actors.get('oda')?.house).toBe('finn-house');
    p.quests.startTalk('oda'); await p.converse(['hoist']);
    expect(p.s.quests[Q].answer).toBe('hoist');
  }, 30000);
});
