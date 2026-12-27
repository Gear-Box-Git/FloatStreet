/** The house rules for quests, and every quest played to its end down every branch. */
import { describe, expect, it } from 'vitest';
import { play, type Play } from './support/play';
import { newGame } from '@/app/newGame';
import { PEOPLE } from '@/content/people/starters';
import { clothing, items, prints, roofs } from '@/data/defs';
import { look, PALETTE } from '@/data/palette';
import { quests, scenes, type Effect } from '@/quests/contracts';
import type { Access, Look } from '@/core/types';

/** Rewards that belong to other areas. They work as soon as something with that id says it is locked. */
const PENDING = new Set(['roof:roof-barrel', 'clothing:dress-tiered', 'paint:lagoon', 'print:waves', 'print:knots', 'print:stars', 'print:terrazzo', 'print:tartan', 'print:lemons', 'print:fish', 'item:kettle']);
const ICONS = new Set('hammer armchair tee map undo brush box tick chat walk person home roof window door wall floor plant bed table lamp rug pot bath shelf picture mug ramp hoist steps wheelchair heart star flag book hat shoe glasses scarf hair'.split(' '));
const all = quests.all(), effectsIn = (q: (typeof all)[number]): Effect[] => [...q.rewards, ...q.steps.flatMap((s) => s.then ?? []), ...q.talk.flatMap((n) => [...(n.effects ?? []), ...(n.choices ?? []).flatMap((c) => c.effects ?? [])])];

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
      for (const s of q.steps) { if (s.talk) { expect(nodes.has(s.talk.start), s.talk.start).toBe(true); expect(PEOPLE[s.talk.with]).toBeTruthy(); } expect(s.talk ?? s.goal, s.id).toBeTruthy(); }
      for (const e of effectsIn(q)) {
        if (e.do === 'step') expect(steps.has(e.step), e.step).toBe(true);
        if (e.do === 'scene') expect(scenes.has(e.scene)).toBe(true);
        if (e.do === 'give') expect(items.has(e.def) || PENDING.has(`item:${e.def}`), e.def).toBe(true);
        if (e.do === 'unlock') { const [kind, id] = e.key.split(':'), real = { roof: roofs, print: prints, clothing }[kind]?.has(id) || (kind === 'paint' && PALETTE.some((p) => p.id === id)); expect(real || PENDING.has(e.key), e.key).toBe(true); }
      }
    });
    it('is written to fit', () => {
      for (const n of q.talk) {
        for (const l of n.lines) { expect(l.text.length, l.text).toBeLessThanOrEqual(135); expect(l.text, l.text).not.toMatch(/['"]|!!/); expect(l.who === 'player' || !!PEOPLE[l.who]).toBe(true); }
        for (const c of n.choices ?? []) { expect(c.text.length, c.text).toBeLessThanOrEqual(42); expect(ICONS.has(c.icon ?? 'chat'), c.icon).toBe(true); }
      }
      expect(q.summary.length).toBeLessThanOrEqual(62); expect(q.rewardText).not.toMatch(/!/);
    });
  });
});

/* ---------- Playing them ---------- */
const deck = { kind: 'deck' } as const;
const tint = (l: Look, c: string, print: string | null = null): Look => ({ ...l, c: [c, c, c], print });
const wear = (p: Play, who: string, layer: 'hat' | 'scarf' | 'top' | 'coat' | 'dress' | 'glasses', c: string, print: string | null = null) => p.edit((s) => { const r = s.residents[who], def = clothing.all().find((d) => d.layer === layer)!; (r.outfits.everyday ??= {})[layer] = { def: def.id, look: look(c, c, c, print) }; });
const up = (o: Partial<Access>): Access => ({ id: 'up', kind: 'ramp', look: look('coral'), x: 5.8, z: 7, dir: 's', width: 1, ...o });
const access = (o: Partial<Access>) => (p: Play) => p.house('oda-house', (h) => { h.access = { up: up(o) }; delete h.items['oda-house.d1']; });
const lower = (c?: string) => (p: Play) => p.house('oda-house', (h) => { h.access = {}; for (const r of Object.values(h.rooms)) { r.raised = false; if (c) r.wall.c = [c, c, c]; else r.wall.c = ['white', 'white', 'white']; } });
const lemonDef = () => (items.has('tree-pot') ? 'tree-pot' : items.all().find((d) => d.category === 'plants' && d.mount === 'floor')!.id);
const shelf = (c: string) => (p: Play) => p.put('museum', 'home', 'bookshelf', { kind: 'room', id: 'home.living' }, 4.3, 2.6, { look: tint(items.get('bookshelf').look, c) });
/** For each answer: what to say, what to make, and any other words worth hearing. */
type Way = { say: string[]; make?: (p: Play) => void; also?: string };
const WAYS: Record<string, Record<string, Way[]>> = {
  'oda-front-step': {
    ramp: [
      { say: ['ramp'], make: access({ legs: [{ length: 1.2, turn: 0 }, { length: 4.4, turn: -1 }], rail: true }), also: 'corner' },
      { say: ['ramp'], make: access({ look: look('oak'), legs: [{ length: 1.7, turn: 0 }, { length: 4.4, turn: -1 }] }), also: 'gentle' },
      { say: ['ramp'], make: (p) => { p.house('oda-house', (h) => { h.raft.d = 15; }); access({ look: look('oak'), legs: [{ length: 5.4, turn: 0 }] })(p); }, also: 'no nonsense' },
    ],
    hoist: [{ say: ['hoist'], make: access({ kind: 'hoist', width: 1.3 }), also: 'launched' }, { say: ['hoist'], make: access({ kind: 'hoist', width: 1, look: look('oak') }), also: 'husbands' }],
    move: [{ say: ['move'], make: lower('coral'), also: 'coral walls' }, { say: ['move'], make: lower(), also: 'owls' }],
  },
  'finn-scarf': {
    hat: [{ say: ['hat'], make: (p) => wear(p, 'finn', 'hat', 'orange'), also: 'Like bookends' }, { say: ['hat'], make: (p) => wear(p, 'finn', 'hat', 'lilac', 'dots'), also: 'pattern' }],
    swap: [{ say: ['swap'], make: (p) => wear(p, 'mara', 'top', 'orange'), also: 'Mara' }], truth: [{ say: ['truth'], also: 'socks' }],
  },
  'ellis-nook': {
    corner: [
      { say: ['corner'], make: (p) => { p.put('nook', 'home', 'armchair', { kind: 'room', id: 'home.bed' }, 3.3, 3.2, { look: look('coral') }); p.put('lamp', 'home', 'floor-lamp', { kind: 'room', id: 'home.bed' }, 3.7, 2.4); p.put('leaf', 'home', 'plant-spiky', { kind: 'room', id: 'home.bed' }, 2.4, 3.6); }, also: 'coral armchair' },
      { say: ['corner'], make: (p) => { p.put('nook', 'home', 'armchair', { kind: 'room', id: 'home.bed' }, 1.2, 3.3, { look: look('coral') }); p.put('lamp', 'home', 'floor-lamp', { kind: 'room', id: 'home.bed' }, 2.1, 3.6); }, also: 'Thursday' },
    ],
    deck: [{ say: ['deck'], make: (p) => { p.put('nook', 'home', 'armchair', deck, 8, 11, { look: look('teal') }); p.put('lamp', 'home', 'floor-lamp', deck, 9, 11.2); p.put('leaf', 'home', 'plant-spiky', deck, 7, 11.3); }, also: 'teal armchair' }],
    truce: [{ say: ['truce'], also: 'flump' }],
  },
  'noor-crumbs': {
    floor: [
      { say: ['floor'], make: (p) => p.house('home', (h) => { h.rooms['home.kitchen'].floor = look('salmon', 'cream', 'cream', 'dots'); }), also: 'characterful' },
      { say: ['floor'], make: (p) => p.house('home', (h) => { h.rooms['home.kitchen'].floor = look('marigold'); }), also: 'so yellow' },
    ],
    table: [{ say: ['table'], make: (p) => { const t = Object.values(p.s.houses.home.items).find((i) => i.def === 'dining-table')!; for (const [i, d] of ['book-mug', 'cooking-pot', 'flower-pot'].entries()) p.put(`t${i}`, 'home', d, t.at, t.x - 0.4 + i * 0.3, t.z, { on: t.id, y: 0.74 }); }, also: 'their mother' }],
    gulls: [{ say: ['gulls'], also: 'yours' }],
  },
  'wren-party': {
    colour: [{ say: ['colour'], make: (p) => { wear(p, 'mara', 'top', 'coral'); wear(p, 'ellis', 'top', 'coral'); }, also: 'coral' }],
    deck: [
      { say: ['deck'], make: (p) => { p.put('s', 'home', 'sofa-three', deck, 7, 11); p.put('l', 'home', 'floor-lamp', deck, 9, 11); }, also: 'rug' },
      { say: ['deck'], make: (p) => { p.house('home', (h) => { for (const i of Object.values(h.items)) if (i.at.kind === 'deck' && i.def.startsWith('rug')) delete h.items[i.id]; }); p.put('s', 'home', 'sofa-three', deck, 7, 11); p.put('l', 'home', 'floor-lamp', deck, 9, 11); }, also: 'plant led' },
    ],
    shrug: [{ say: ['shrug'], also: 'slippers' }],
  },
  'theo-lemon': {
    window: [{ say: ['window'], make: (p) => { p.put('lemon', 'home', lemonDef(), { kind: 'room', id: 'home.living' }, 0.6, 2.6); p.house('home', (h) => { h.rooms['home.living'].wall = look('lemon'); }); }, also: 'lemon like it’s waiting' }],
    deck: [{ say: ['deck'], make: (p) => { p.put('lemon', 'home', lemonDef(), deck, 10.6, 10); p.put('friend', 'home', 'plant-spiky', deck, 11.4, 10.6); }, also: 'the group' }],
    oda: [{ say: ['oda'], also: 'voices' }],
  },
  'pip-museum': {
    shelf: [{ say: ['shelf'], make: shelf('coral'), also: 'coral' }],
    wear: [{ say: ['wear'], make: (p) => wear(p, 'pip', 'hat', 'red'), also: 'in the hat' }, { say: ['wear'], make: (p) => wear(p, 'pip', 'scarf', 'red'), also: 'saluted' }],
    swap: [{ say: ['swap'], also: 'jar' }],
  },
};

/** The street as it is once Oda is home, with the favour in question up next. */
function after(quest: string) {
  const s = newGame();
  if (quest === 'oda-front-step') return s;
  s.houses['oda-house'].access = { up: up({ legs: [{ length: 1.2, turn: 0 }, { length: 4.4, turn: -1 }] }) }; delete s.houses['oda-house'].items['oda-house.d1'];
  s.facts = { 'oda.fix': 'ramp', 'oda.home': true, 'lend.oda-house': true };
  for (const q of all) if (q.id !== quest) s.quests[q.id] = { status: 'done', step: q.steps.at(-1)!.id, answer: q.answers[0].id, vars: {}, startedDay: 3, doneDay: 3 };
  return s;
}
const seen = new Map<string, Set<string>>(), hear = (quest: string, lines: string[]) => { const set = seen.get(quest) ?? new Set(); lines.forEach((l) => set.add(l)); seen.set(quest, set); };

describe('every branch, played', () => {
  for (const q of all) for (const a of q.answers) for (const [n, way] of (WAYS[q.id]?.[a.id] ?? []).entries()) it(`${q.title}: ${a.label}${n ? ` (${n + 1})` : ''}`, async () => {
    const p = await play(after(q.id));
    expect(await p.run(14, () => p.quests.pinned()?.id === q.id)).toBe(true);
    expect(p.quests.pinned()!.task).toBe(q.summary);
    if (q.visitors) expect(await p.run(110, () => q.visitors!.every((v) => p.game.actors.get(v)?.house === 'home'))).toBe(true);
    const shells = p.s.shells;
    const heard: string[] = [];
    expect(p.quests.follow()).toBe(true);
    heard.push(...await p.converse([...way.say]));
    expect(p.s.quests[q.id].answer).toBe(a.id);
    if (way.make) {
      expect(['build', 'decorate', 'dress']).toContain(p.game.mode.id);
      await p.run(1); expect(p.quests.pinned()!.hint, 'a hint about what to do').toBeTruthy(); expect(p.quests.pinned()!.hint).not.toMatch(/That works/);
      // Wandering off is fine. The card takes them straight back.
      p.game.setMode('live'); await p.run(1);
      const turn = q.steps.find((s) => s.id === p.s.quests[q.id].step)!;
      expect(turn.goal).toBeTruthy();
      p.quests.startTalk(turn.talk!.with); heard.push(...await p.converse(['on'])); expect(p.game.mode.id).not.toBe('live');
      p.game.setMode('live'); expect(p.quests.follow()).toBe(true);
      way.make(p); await p.run(1); expect(p.quests.pinned()!.hint).toMatch(/That works/);
      p.game.setMode('live'); await p.run(1);
    }
    for (let i = 0; i < 4 && p.s.quests[q.id].status !== 'done'; i++) { if (!(await p.run(60, () => !!p.quests.talk() || p.quests.follow()))) break; heard.push(...await p.converse()); await p.run(0.6); }
    hear(q.id, heard);
    expect(p.s.quests[q.id]).toMatchObject({ status: 'done', answer: a.id });
    const pay = q.rewards.reduce((t, e) => t + (e.do === 'shells' ? e.amount : 0), 0);
    expect(p.s.shells - shells).toBeGreaterThanOrEqual(pay); expect(p.s.shells - shells).toBeLessThan(pay + 5);
    if (way.also) expect(heard.join(' ')).toContain(way.also);
    expect(heard.join(' ')).not.toMatch(/undefined|\{|\}| {2}/);
    for (const v of q.visitors ?? []) expect(p.s.facts[`visit.${v}`]).toBeUndefined();
    expect(p.game.mode.id).toBe('live'); expect([...p.game.actors.values()].every((x) => !x.held)).toBe(true);
    // The guest goes home in their own time.
    if (q.visitors) expect(await p.run(260, () => q.visitors!.every((v) => p.game.actors.get(v)?.house === p.s.residents[v].home))).toBe(true);
  }, 30000);

  it('covered every answer, and every line can be heard', () => {
    for (const q of all) for (const a of q.answers) expect(WAYS[q.id]?.[a.id]?.length, `${q.id} ${a.id}`).toBeGreaterThan(0);
    const missed = all.flatMap((q) => q.talk.filter((n) => n.lines.length && !['again', 'change', 'finn'].includes(n.id)).filter((n) => { const plain = n.lines[0].text.split('{')[0]; return ![...(seen.get(q.id) ?? [])].some((l) => l.startsWith(plain)); }).map((n) => `${q.id}: ${n.id}`));
    expect(missed).toEqual([]);
  });

  it('offers one favour at a time, with a rest between, until there are none', async () => {
    const p = await play(after('none')); p.edit((s) => { for (const q of all) if (q.id !== 'oda-front-step') delete s.quests[q.id]; });
    p.game.store.dispatch('clock.speed', { speed: 3 });
    const order: string[] = [];
    for (let i = 0; i < 6; i++) {
      expect(await p.run(900, () => Object.values(p.s.quests).some((q) => q.status === 'offered'))).toBe(true);
      const open = Object.entries(p.s.quests).filter(([, q]) => q.status !== 'done'); expect(open.length).toBe(1);
      order.push(open[0][0]); p.game.store.dispatch('quest.finish', { quest: open[0][0] }); await p.run(3);
      expect(Object.values(p.s.quests).every((q) => q.status === 'done')).toBe(true);
    }
    expect(order).toEqual(all.filter((q) => q.kind === 'favour').sort((a, b) => a.order! - b.order!).map((q) => q.id));
    await p.run(5);
  }, 60000);
});
