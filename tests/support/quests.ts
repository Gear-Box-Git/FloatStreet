/**
 * Plays quests to their end, down every branch, through the real quest runner and the real sim.
 * Each file in src/content/quests has a test in tests/quests with the same name. See docs/QUESTS.md.
 */
import { BERTHS } from '@/world/berths';
import { describe, expect, it } from 'vitest';
import { play, type Play } from './play';
import { newGame } from '@/app/newGame';
import { PEOPLE } from '@/content/people/starters';
import { clothing } from '@/data/defs';
import { look } from '@/data/palette';
import { quests } from '@/quests/contracts';
import type { ClothingLayer, GameState, Look, Occasion } from '@/core/types';

export const deck = { kind: 'deck' } as const;
export const inRoom = (id: string) => ({ kind: 'room', id }) as const;
export const tint = (l: Look, c: string, print: string | null = null): Look => ({ ...l, c: [c, c, c], print });
/** Dress somebody in the first thing on that shelf, in one colour. */
export const wear = (p: Play, who: string, layer: ClothingLayer, c: string, print: string | null = null, when: Occasion = 'everyday', def?: string): void =>
  void p.edit((s) => { const r = s.residents[who], d = def ?? clothing.all().find((q) => q.layer === layer)!.id; (r.outfits[when] ??= { ...r.outfits.everyday })[layer] = { def: d, look: look(c, c, c, print) }; });

/** One way through a quest. */
export interface Way {
  /** Choices, by id, in the order they come up. They carry over from one conversation to the next. */
  say: string[];
  /** The player's own hands, once for each step that opens a tool. Edit the save through `p`. */
  make?: ((p: Play) => void) | ((p: Play) => void)[];
  /** Words that must be heard, to prove the talk noticed what was made. */
  also?: string | string[];
  /** Changes to the save beforehand, such as how an earlier part ended. */
  before?: (s: GameState) => void;
  /** Anything else to check at the end. */
  then?: (p: Play) => void;
}
export type Ways = Record<string, Way[]>;

// The harbour is getting these four berths. The projects' tests need not wait for them.
for (const p of ['p1', 'p2', 'p3', 'p4']) BERTHS[p] ??= { ...BERTHS.b5, id: p };

/** The street once every other quest is done, with this one up next. A Saturday, some weeks in. */
export function readyFor(quest: string): GameState {
  const s = newGame(), q = quests.get(quest);
  s.clock.day = 33;
  if (quest !== 'oda-front-step') {
    s.houses['oda-house'].access = { up: { id: 'up', kind: 'ramp', look: look('coral'), x: 5.8, z: 7, dir: 's', width: 1, legs: [{ length: 1.2, turn: 0 }, { length: 4.4, turn: -1 }] } };
    delete s.houses['oda-house'].items['oda-house.d1'];
    s.facts = { 'oda.fix': 'ramp', 'oda.home': true, 'lend.oda-house': true };
    for (const id of Object.keys(PEOPLE)) s.residents[id] ??= { ...structuredClone(PEOPLE[id]), spot: { house: '', x: 0, z: -54, y: 0.62, heading: 0 } };
  }
  for (const o of quests.all()) {
    const later = q.series && o.series?.id === q.series.id && o.series.part > q.series.part;
    if (o.id !== quest && !later && quest !== 'oda-front-step') s.quests[o.id] = { status: 'done', step: o.steps.at(-1)!.id, answer: o.answers[0].id, vars: {}, startedDay: 3, doneDay: 3 };
  }
  return s;
}

/** Presents from earlier quests that this way makes use of. */
export const owns = (...keys: string[]) => (s: GameState): void => { for (const k of keys) s.unlocks[k] = true; };

/** Plays each way, then checks that every answer was given and that every line somebody wrote can be heard. */
export function playQuest(quest: string, ways: Ways, before?: (s: GameState) => void): void {
  const q = quests.get(quest), seen = new Set<string>();
  describe(q.title, () => {
    for (const a of q.answers) for (const [n, way] of (ways[a.id] ?? []).entries()) it(`${a.label}${n ? ` (${n + 1})` : ''}`, async () => {
      const start = readyFor(quest);
      before?.(start); way.before?.(start);
      let p = await play(start);
      expect(await p.run(14, () => p.quests.pinned()?.id === quest), 'is offered').toBe(true);
      expect(p.quests.pinned()!.task).toBe(q.summary);
      if (q.visitors) expect(await p.run(110, () => q.visitors!.every((v) => p.game.actors.get(v)?.house === 'home')), 'visitors arrive').toBe(true);
      const shells = p.s.shells, heard: string[] = [], picks = [...way.say], makes = [way.make ?? []].flat();
      const now = () => p.s.quests[quest], step = () => q.steps.find((x) => x.id === now().step)!;
      expect(p.quests.follow()).toBe(true);
      heard.push(...await p.converse(picks));
      // Closing the game between one thing and the next loses nothing.
      if (!n) p = await p.reload();
      for (let i = 0; i < 16 && now().status !== 'done'; i++) {
        if (step().goal && step().tool) {
          const at = now().step, make = makes.shift();
          await p.run(1);
          expect(now().step, `${at} is not finished before anything is made`).toBe(at);
          expect(make, `something to make for ${at}`).toBeTruthy();
          const hint = p.quests.pinned()!.hint;
          expect(hint, 'a hint about what to do').toBeTruthy(); expect(hint).not.toMatch(/That works/);
          if (step().talk) { p.game.setMode('live'); p.quests.startTalk(step().talk!.with); heard.push(...await p.converse(['on'])); expect(p.game.mode.id).not.toBe('live'); }
          p.game.setMode('live'); expect(p.quests.follow()).toBe(true); expect(['build', 'decorate', 'dress']).toContain(p.game.mode.id);
          make!(p); await p.run(1);
          expect(p.quests.pinned()!.hint, `${at}: what was made should do`).toMatch(/That works/);
          p.game.setMode('live'); await p.run(1);
          expect(now().step === at && now().status !== 'done', `${at} moves on`).toBe(false);
        } else {
          if (!(await p.run(110, () => now().status === 'done' || !!p.quests.talk() || (!step().goal && p.quests.follow())))) break;
          if (now().status !== 'done') { heard.push(...await p.converse(picks)); await p.run(0.6); }
        }
      }
      heard.forEach((l) => seen.add(l));
      expect(now()).toMatchObject({ status: 'done', answer: a.id });
      expect(picks, 'choices never offered').toEqual([]); expect(makes.length, 'things never needed').toBe(0);
      const pay = q.rewards.reduce((t, e) => t + (e.do === 'shells' ? e.amount : 0), 0);
      expect(p.s.shells - shells).toBeGreaterThanOrEqual(pay); expect(p.s.shells - shells).toBeLessThan(pay + 5);
      for (const words of [way.also ?? []].flat()) expect(heard.join(' ')).toContain(words);
      expect(heard.join(' ')).not.toMatch(/undefined|\{|\}|\bnull\b| {2}| [,.]/);
      for (const v of q.visitors ?? []) expect(p.s.facts[`visit.${v}`]).toBeUndefined();
      expect(p.game.mode.id).toBe('live'); expect([...p.game.actors.values()].every((x) => !x.held)).toBe(true);
      way.then?.(p);
    }, 40000);
    it('gives every answer, and every line can be heard', () => {
      for (const a of q.answers) expect(ways[a.id]?.length ?? 0, `a way to play "${a.id}"`).toBeGreaterThan(0);
      // Asides, reached only from a "how is it going" talk, are marked with a leading "again" or "aside".
      const missed = q.talk.filter((t) => t.lines.length && !/^(again|aside|change|finn$)/.test(t.id)).filter((t) => { const plain = t.lines[0].text.split('{')[0]; return ![...seen].some((l) => l.startsWith(plain)); }).map((t) => t.id);
      expect(missed).toEqual([]);
    });
  });
}
