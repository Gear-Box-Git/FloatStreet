/** The house rules for quests, and every quest played to its end down every branch. */
import { describe, expect, it } from 'vitest';
import { play } from './support/play';
import { readyFor } from './support/quests';
import { PEOPLE } from '@/content/people/starters';
import { items } from '@/data/defs';
import { quests, scenes, sites } from '@/quests/contracts';
import { effectsOf, rewardDef } from '@/quests/locks';

/** Presents that another area is still making, as kind:id. They work as soon as something has that id. Empty this before a release. */
const PENDING = new Set<string>([]);
const ICONS = new Set('hammer armchair tee map undo brush box tick chat walk person home roof window door wall floor plant bed table lamp rug pot bath shelf picture mug ramp hoist steps wheelchair heart star flag book hat shoe glasses scarf hair'.split(' '));
const all = quests.all();
const AT_HOME = ['mara', 'ellis', 'oda'];

describe('house rules', () => {
  it('has Oda’s story and at least six favours', () => { expect(all.filter((q) => q.kind === 'favour').length).toBeGreaterThanOrEqual(6); expect(quests.has('oda-front-step')).toBe(true); });
  for (const q of all) describe(q.title, () => {
    it('has two or more answers, and one the player designs', () => {
      expect(q.answers.length).toBeGreaterThanOrEqual(2); expect(q.answers.some((a) => a.designed)).toBe(true);
      expect(q.answers.every((a) => a.legacy.length > 5)).toBe(true); expect(q.rewards.length).toBeGreaterThan(0);
      for (const a of q.answers) expect(q.talk.some((n) => n.choices?.some((c) => c.answer === a.id)), a.id).toBe(true);
    });
    it('has no loose ends', () => {
      const nodes = new Map(q.talk.map((n) => [n.id, n])), steps = new Set(q.steps.map((s) => s.id));
      expect(nodes.size).toBe(q.talk.length); expect(steps.size).toBe(q.steps.length);
      expect(nodes.has(q.start)).toBe(true); expect(PEOPLE[q.giver]).toBeTruthy();
      for (const n of q.talk) {
        for (const to of [n.to, ...(n.choices ?? []).map((c) => c.to)]) if (to) expect(nodes.has(to), `${n.id} → ${to}`).toBe(true);
        if (n.choices) { expect(n.choices.filter((c) => !c.when).length, n.id).toBeGreaterThan(0); expect(new Set(n.choices.map((c) => c.id)).size).toBe(n.choices.length); expect(n.to ?? n.go).toBeUndefined(); }
        if (!n.lines.length) expect(n.go ?? n.to ?? n.choices, n.id).toBeTruthy();
      }
      for (const s of q.steps) { if (s.talk) { expect(nodes.has(s.talk.start), s.talk.start).toBe(true); expect(PEOPLE[s.talk.with]).toBeTruthy(); expect([...AT_HOME, ...(q.visitors ?? [])], `${s.talk.with} may not be about, so make them a visitor`).toContain(s.talk.with); } expect(s.talk ?? s.goal, s.id).toBeTruthy(); }
      for (const e of effectsOf(q)) {
        if (e.do === 'step') expect(steps.has(e.step), e.step).toBe(true);
        if (e.do === 'scene') expect(scenes.has(e.scene)).toBe(true);
        if (e.do === 'give') expect(items.has(e.def) || PENDING.has(`item:${e.def}`), e.def).toBe(true);
        if (e.do === 'unlock') expect(e.key.startsWith('berth:') || !!rewardDef(e.key) || PENDING.has(e.key), e.key).toBe(true);
        if (e.do === 'site') expect(sites.has(e.site), e.site).toBe(true);
        if (e.do === 'gather') for (const who of e.who) expect(q.visitors, `${who} has to be a visitor`).toContain(who);
      }
    });
    it('is written to fit', () => {
      for (const n of q.talk) {
        for (const l of n.lines) { expect(l.text.length, l.text).toBeLessThanOrEqual(135); expect(l.text, l.text).not.toMatch(/['"]|!!/); expect(l.who === 'player' || !!PEOPLE[l.who]).toBe(true); }
        for (const c of n.choices ?? []) { expect(c.text.length, c.text).toBeLessThanOrEqual(42); expect(ICONS.has(c.icon ?? 'chat'), c.icon).toBe(true); }
      }
      expect(q.summary.length).toBeLessThanOrEqual(62); expect(q.rewardText).not.toMatch(/['"!]/); expect(q.title.length).toBeLessThanOrEqual(30); expect(q.summary).not.toMatch(/['"!]/);
      for (const s of q.steps) if (typeof s.task === 'string') { expect(s.task.length, s.task).toBeLessThanOrEqual(70); expect(s.task).not.toMatch(/['"!]/); }
    });
  });
});

describe('all of them together', () => {
  it('has a test that plays each one', () => {
    const played = Object.values(import.meta.glob('./quests/*.test.ts', { eager: true, query: '?raw', import: 'default' })).join('\n');
    expect(all.filter((q) => !played.includes(`'${q.id}'`)).map((q) => q.id)).toEqual([]);
  });
  it('gives each present once, and each kind its own order', () => {
    const keys = all.flatMap((q) => [...new Set(q.rewards.flatMap((e) => (e.do === 'unlock' ? [e.key] : [])))]);
    expect(keys.filter((k, i) => keys.indexOf(k) !== i)).toEqual([]);
    for (const kind of ['favour', 'story', 'project']) { const n = all.filter((q) => q.kind === kind).map((q) => q.order); expect(n.every((o) => typeof o === 'number'), kind).toBe(true); expect(new Set(n).size, kind).toBe(n.length); }
  });
  it('tells every series from its first part to its last', () => {
    for (const id of new Set(all.flatMap((q) => q.series?.id ?? []))) {
      const parts = all.flatMap((q) => (q.series?.id === id ? [q.series] : [])).sort((a, b) => a.part - b.part);
      expect(parts.map((x) => x.part), id).toEqual(Array.from({ length: parts[0].of }, (_, i) => i + 1));
      expect(new Set(parts.map((x) => x.title)).size, id).toBe(1);
    }
  });
  it('offers the first favours one at a time, with a rest between', async () => {
    const start = readyFor('finn-scarf'); start.quests = { 'oda-front-step': start.quests['oda-front-step'] };
    const p = await play(start), order: string[] = []; p.game.store.dispatch('clock.speed', { speed: 3 });
    for (let i = 0; i < 6; i++) {
      expect(await p.run(900, () => Object.values(p.s.quests).some((q) => q.status === 'offered'))).toBe(true);
      const open = Object.entries(p.s.quests).filter(([, q]) => q.status !== 'done'); expect(open.length).toBe(1);
      order.push(open[0][0]); p.game.store.dispatch('quest.finish', { quest: open[0][0] }); await p.run(3);
    }
    expect(new Set(order).size).toBe(6); expect(order[0]).toBe('finn-scarf');
  }, 60000);
});
