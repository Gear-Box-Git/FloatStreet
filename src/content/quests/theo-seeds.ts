import type { Game } from '@/core/game';
import type { GameState, PlacedItem } from '@/core/types';
import { items } from '@/data/defs';
import { quests, type Effect } from '@/quests/contracts';
import { answerOf, checklist, colourWord, freshItems, homeOf, isA, livesHere, near, noteItems, openTool, placeOf, setFacts, setVars, thank, varsOf } from '@/quests/goals';
import { habits, smallTalk } from '@/quests/legacy';
import { shortName } from '@/sim/words';

const ID = 'theo-seeds', END = `${ID}.end`;
const young = (s: Readonly<GameState>, out: boolean): PlacedItem[] => freshItems(s, ID, homeOf(s)).filter((i) => isA(i, 'plants') && (placeOf(i) === 'deck') === out);
const roomsUsed = (list: PlacedItem[]) => new Set(list.map(placeOf)).size;
/** The longest straight row of new plants on the deck. */
const row = (s: Readonly<GameState>): PlacedItem[] => { const p = young(s, true); return p.flatMap((a) => (['x', 'z'] as const).map((k) => p.filter((b) => Math.abs(b[k] - a[k]) < 0.35))).sort((a, b) => b.length - a.length)[0] ?? []; };
const perch = (s: Readonly<GameState>) => row(s).flatMap((p) => near(homeOf(s), p, 2.4)).find((i) => isA(i, 'seating'));
/** Theo brings some with him. They go in the chest once for each plan. */
const bring = (def: string, n: number): Effect => ({ do: 'run', fn: (g) => {
  if (varsOf(g.store.state, ID)[`brought.${def}`]) return;
  setVars(g, ID, { [`brought.${def}`]: true });
  g.store.dispatch('sim.write', { apply: (s) => { for (let i = 0; i < n; i++) s.storage[`${ID}.${def}.${i}`] = { def, look: structuredClone(items.get(def).look) }; } });
} });

quests.add({
  id: ID, title: 'It meant forty', kind: 'favour', giver: 'theo', order: 22, visitors: ['theo'],
  summary: 'Theo has a wheelbarrow, and it is full',
  when: (s) => s.facts['oda.home'] === true && livesHere(s, 'mara'),
  answers: [
    { id: 'indoors', label: 'A home for six', designed: true, legacy: 'You live with six marrows.' },
    { id: 'deck', label: 'A nursery on deck', designed: true, legacy: 'Theo comes to count the marrows.' },
    { id: 'each', label: 'One each', designed: false, legacy: 'Everybody in the harbour has a marrow.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Theo about the wheelbarrow', talk: { with: 'theo', start: 'hello' }, marker: () => ({ resident: 'theo' }) },
    {
      id: 'indoors', phase: 1, task: 'Give six of Theo’s seedlings a home indoors', talk: { with: 'theo', start: 'again' }, tool: () => ({ mode: 'decorate' }),
      goal: (game) => { const p = young(game.store.state, false); return checklist([[p.length >= 6, `Six plants indoors, on tables, shelves or the floor. ${p.length} so far. Theo’s are in your chest.`], [roomsUsed(p) >= 2, 'Use two rooms or more. All together, they egg each other on.']]); },
      then: [{ do: 'run', fn: (g) => { const n = roomsUsed(young(g.store.state, false)); setVars(g, ID, { rooms: n }); } }, { do: 'step', step: 'end' }],
    },
    {
      id: 'deck', phase: 1, task: 'Plant a row on deck, with a seat to worry on', talk: { with: 'theo', start: 'again' }, tool: () => ({ mode: 'decorate' }),
      goal: (game) => { const s = game.store.state, n = row(s).length; return checklist([[n >= 3, `Three or more in a straight row, out on the deck. ${n} so far. The boxes are in your chest.`], [!!perch(s), 'Put a seat beside the row, so Theo can keep an eye on them.']]); },
      then: [{ do: 'run', fn: (g) => { const p = perch(g.store.state); if (p) setVars(g, ID, { seat: shortName(p.def), colour: colourWord(p.look.c[0]), two: /bench|sofa/.test(p.def) }); } }, { do: 'step', step: 'end' }],
    },
    { id: 'each', phase: 1, task: 'See if Mara will take one', talk: { with: 'mara', start: 'mara' }, marker: () => ({ resident: 'mara' }) },
    { id: 'end', phase: 2, task: 'Tell Theo they’ve been found homes', talk: { with: 'theo', start: 'end' }, marker: () => ({ resident: 'theo' }) },
  ],
  talk: [
    {
      id: 'hello', effects: [noteItems(ID)], lines: [
        { who: 'theo', text: 'I planted a packet of seeds. It said forty. I thought, well, they won’t all come.' },
        { who: 'player', text: 'And?' },
        { who: 'theo', text: 'They all came. They’re in the bath. One of them’s got my chair, and it looks so settled.', mood: 'tired' },
      ],
      choices: [
        { id: 'indoors', text: 'Six of them can live with us', icon: 'home', tone: 'primary', answer: 'indoors', to: 'indoors' },
        { id: 'deck', text: 'Start a nursery out here on deck', icon: 'plant', tone: 'warm', answer: 'deck', to: 'deck' },
        { id: 'each', text: 'One each, for the whole harbour', icon: 'person', tone: 'plain', answer: 'each', to: 'each' },
      ],
    },
    { id: 'indoors', effects: [bring('flower-pot', 6), { do: 'step', step: 'indoors' }, openTool], lines: [{ who: 'theo', text: 'Six! They’re in your storage chest, with a little water. Not all in one room, if you can. They compare.', mood: 'happy' }] },
    { id: 'deck', effects: [bring('planter-box', 3), { do: 'step', step: 'deck' }, openTool], lines: [{ who: 'theo', text: 'In a row, so I can take the register. And a seat close by. I worry better sitting down. The boxes are in your chest.', mood: 'happy' }] },
    { id: 'each', effects: [{ do: 'step', step: 'each' }], lines: [
      { who: 'theo', text: 'One each. That’s nine. And then I suppose we go round again.' },
      { who: 'theo', text: 'Would you ask at yours first? I did try, but I was holding four at the time, and somebody shut the door.' },
    ] },
    { id: 'again', lines: [{ who: 'theo', text: 'There’s one in my boot now. I’ve put the other boot out, in case it’s lonely.' }], choices: [
      { id: 'on', text: 'Hold on to the boots. Nearly done', icon: 'plant', tone: 'primary', effects: [openTool] },
      { id: 'indoors', text: 'Six of them could live indoors', icon: 'home', tone: 'warm', when: (s) => answerOf(s, ID) !== 'indoors', answer: 'indoors', to: 'indoors' },
      { id: 'deck', text: 'A nursery out on deck, then', icon: 'plant', tone: 'warm', when: (s) => answerOf(s, ID) !== 'deck', answer: 'deck', to: 'deck' },
      { id: 'each', text: 'One each, for everybody', icon: 'person', tone: 'plain', answer: 'each', to: 'each' },
    ] },
    { id: 'mara', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'mara', text: 'What is it?' },
      { who: 'player', text: 'Nobody knows. The label got wet.' },
      { who: 'mara', text: 'I’ll build it something to climb.' },
      { who: 'player', text: 'It’s two inches tall.' },
      { who: 'mara', text: 'Then I’d better start now.', mood: 'happy' },
    ] },
    { id: 'end', lines: [], go: (s) => { const v = varsOf(s, ID), a = answerOf(s, ID) ?? 'each'; return a === 'indoors' ? (Number(v.rooms) > 2 ? 'in-many' : 'in-two') : a === 'deck' ? (v.two ? 'deck-two' : 'deck-one') : 'end-each'; } },
    { id: 'in-many', to: 'bye', lines: [{ who: 'theo', text: 'There’s one in every room I looked in. They’re living better than I am. I did ask if there was a seventh place.', mood: 'happy' }] },
    { id: 'in-two', to: 'bye', lines: [{ who: 'theo', text: 'Two rooms, with a wall between. I’ve told them they can write to each other.', mood: 'happy' }] },
    { id: 'deck-two', to: 'bye', lines: [{ who: 'theo', text: 'A whole {seat}. So there’s space for somebody next to me, when I get to the ones at the back.', mood: 'happy' }] },
    { id: 'deck-one', to: 'bye', lines: [{ who: 'theo', text: 'I sat on that {colour} {seat} all morning and worried from left to right. It’s so much quicker in rows.', mood: 'happy' }] },
    { id: 'end-each', to: 'bye', lines: [{ who: 'theo', text: 'They’ve all gone. Wren’s got theirs in a hat. Finn’s taken his out fishing. Nobody asked for a receipt.', mood: 'happy' }] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, ID, { [END]: answerOf(g.store.state, ID) ?? 'indoors' }) }, thank(ID, 'theo', 12)], lines: [
      { who: 'theo', text: 'The label’s dried out, by the way. They’re marrows.' },
      { who: 'theo', text: 'They climb, it says. I’ve drawn you something for them to climb. I’d put it up by Thursday.' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 100 }, { do: 'unlock', key: 'porch:porch-pergola' }],
  rewardText: 'Theo’s pergola porch, for the marrows. 100 shells.',
});

smallTalk(
  { id: `${ID}.window`, lines: ['Did you open the kitchen window?', 'No.', 'Then I think it was the marrow.'], when: (s, a, b) => s.facts[END] === 'indoors' && a.home === s.player.house && b.home === s.player.house },
  { id: `${ID}.register`, who: 'theo', lines: ['I took the register this morning.', 'Were they all there?', 'There were more than all.'], when: (s) => s.facts[END] === 'deck' },
  { id: `${ID}.each`, lines: ['How’s your marrow?', 'It’s got its own chair now.', 'Mine’s got mine.'], when: (s) => s.facts[END] === 'each' },
);
habits({ id: `${ID}.register`, who: ['theo'], act: 'tea', from: 480, to: 560, house: (s) => s.player.house, when: (s) => s.facts[END] === 'deck', minutes: 40, days: (d) => d % 3 === 2 });
