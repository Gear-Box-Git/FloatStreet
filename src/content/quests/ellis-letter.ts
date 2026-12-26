import type { Game } from '@/core/game';
import type { ClothingLayer, GameState, PlacedItem } from '@/core/types';
import { items } from '@/data/defs';
import { quests, type Effect } from '@/quests/contracts';
import { answerOf, checklist, colourWord, freshItems, homeOf, isA, livesHere, lookSign, near, nearWindow, noteItems, onTopOf, openTool, outfitOf, remember, setFacts, setVars, shares, thank, varsOf } from '@/quests/goals';
import { smallTalk } from '@/quests/legacy';

const ID = 'ellis-letter', EXTRA = ['coat', 'hat', 'scarf'] as const;
const isDesk = (i: PlacedItem) => (isA(i, 'tables') || i.def === 'workbench') && (items.get(i.def).top ?? 0) > 0.6;
/** Desks that are new, moved or painted, the most finished first. */
const desks = (s: Readonly<GameState>) => {
  const h = homeOf(s);
  return freshItems(s, ID, h).filter(isDesk).map((desk) => {
    const by = [...near(h, desk, 1.7), ...onTopOf(h, desk)];
    return { desk, view: nearWindow(h, desk, 1.8), seat: by.some((i) => isA(i, 'seating')), light: by.some((i) => isA(i, 'lights')), things: onTopOf(h, desk).filter((i) => !isA(i, 'lights')).length };
  }).sort((a, b) => Number(b.view) * 4 + Number(b.seat) + Number(b.light) - Number(a.view) * 4 - Number(a.seat) - Number(a.light));
};
const extras = (s: Readonly<GameState>) => EXTRA.map((l) => { const p = outfitOf(s, 'ellis')[l]; return p ? `${l}=${p.def}/${lookSign(p.look)}` : ''; }).filter(Boolean);
/** Something he was not wearing before, of the sort that writers keep on indoors. */
const flourish = (s: Readonly<GameState>): (typeof EXTRA)[number] | undefined => { const was = String(varsOf(s, ID).extras ?? '').split('|'); return extras(s).find((x) => !was.includes(x))?.split('=')[0] as (typeof EXTRA)[number] | undefined; };
const goesWith = (s: Readonly<GameState>, l?: ClothingLayer): boolean => { const o = outfitOf(s, 'ellis'), mine = l && o[l]; return !!mine && Object.entries(o).some(([k, p]) => k !== l && !!p && !!shares(p.look, mine.look)); };
const signed = (how: string): Effect[] => [{ do: 'set', key: 'signed', value: how }];

quests.add({
  id: ID, title: 'Six years late', kind: 'favour', giver: 'ellis', order: 17,
  summary: 'Ellis has a pen, some paper and a hunted look',
  when: (s) => s.facts['oda.home'] === true && livesHere(s, 'ellis'),
  answers: [
    { id: 'desk', label: 'A desk at a window', designed: true, legacy: 'Ellis and his sister write every week.' },
    { id: 'dress', label: 'Dress for the part', designed: true, legacy: 'Ellis and his sister write every week.' },
    { id: 'postcard', label: 'Send a postcard', designed: false, legacy: 'Ellis has bought forty postcards.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Ellis what he’s writing', talk: { with: 'ellis', start: 'hello' }, marker: () => ({ resident: 'ellis' }) },
    {
      id: 'desk', phase: 1, task: 'Find Ellis a desk at a window, with a light', talk: { with: 'ellis', start: 'again' }, tool: () => ({ mode: 'decorate' }),
      goal: (game) => { const d = desks(game.store.state)[0]; return checklist([[!!d, 'Start with a desk or a table: a new one, or one you have moved.'], [!!d?.view, 'Put it right by a window, so he can look up and seem thoughtful.'], [!!d?.seat, 'Pull a seat up to it.'], [!!d?.light, 'Add a lamp, on the desk or beside it.']]); },
      then: [{ do: 'run', fn: (g) => { const d = desks(g.store.state)[0]; if (d) setVars(g, ID, { colour: colourWord(d.desk.look.c[0]), things: d.things }); } }, { do: 'step', step: 'read' }],
    },
    {
      id: 'dress', phase: 1, task: 'Dress Ellis like somebody who writes back', talk: { with: 'ellis', start: 'again' }, tool: () => ({ mode: 'dress', args: { resident: 'ellis' } }),
      goal: (game) => { const s = game.store.state, l = flourish(s); return checklist([[!!l, 'Give him something writers wear indoors: a new coat, hat or scarf.'], [goesWith(s, l), 'Match it to something else he has on, so it looks like a decision.']]); },
      then: [{ do: 'run', fn: (g) => setVars(g, ID, { bit: flourish(g.store.state) ?? 'coat' }) }, { do: 'step', step: 'read' }],
      marker: () => ({ resident: 'ellis' }),
    },
    { id: 'read', phase: 2, task: 'Hear what Ellis has written', talk: { with: 'ellis', start: 'read' }, marker: () => ({ resident: 'ellis' }) },
    { id: 'reply', phase: 2, task: 'Ask Ellis if there’s been an answer', talk: { with: 'ellis', start: 'reply' }, marker: () => ({ resident: 'ellis' }) },
  ],
  talk: [
    {
      id: 'hello', effects: [noteItems(ID), remember(ID, 'extras', (s) => extras(s).join('|'))], lines: [
        { who: 'ellis', text: 'If you were writing to somebody, how would you begin?' },
        { who: 'player', text: '“Dear”, probably.' },
        { who: 'ellis', text: '“Dear.” That’s very good. I’ve been stuck just before that.' },
        { who: 'ellis', text: 'It’s to my sister. I’ve owed her a letter for six years, so by now it has to be a good one. It’s been gathering interest.', mood: 'tired' },
      ],
      choices: [
        { id: 'desk', text: 'You need a proper desk, at a window', icon: 'window', tone: 'primary', answer: 'desk', to: 'desk' },
        { id: 'dress', text: 'Dress like somebody who writes back', icon: 'tee', tone: 'warm', answer: 'dress', to: 'dress' },
        { id: 'postcard', text: 'A postcard. “Sorry. Hello. Love.”', icon: 'picture', tone: 'plain', answer: 'postcard', to: 'postcard' },
      ],
    },
    { id: 'desk', effects: [{ do: 'step', step: 'desk' }, openTool], lines: [{ who: 'ellis', text: 'At a window. So I can look up as if I’m thinking. And a lamp, for when I actually am.', mood: 'happy' }] },
    { id: 'dress', effects: [{ do: 'step', step: 'dress' }, openTool], lines: [{ who: 'ellis', text: 'A writer. They wear a coat indoors, or a scarf, or a hat. As if they’re about to leave, and never do.', mood: 'happy' }] },
    { id: 'postcard', effects: [{ do: 'step', step: 'read' }], lines: [
      { who: 'ellis', text: 'Three words?' },
      { who: 'player', text: 'There isn’t space for a fourth. That’s the beauty of it.' },
      { who: 'ellis', text: 'Six years. And all along it was a question of stationery.', mood: 'surprised' },
    ] },
    { id: 'again', lines: [{ who: 'ellis', text: 'I’ve sharpened nine pencils. I write in pen.' }], choices: [
      { id: 'on', text: 'Put the sharpener down. I’m on it', icon: 'brush', tone: 'primary', effects: [openTool] },
      { id: 'desk', text: 'What about a desk at a window?', icon: 'window', tone: 'warm', when: (s) => answerOf(s, ID) !== 'desk', answer: 'desk', to: 'desk' },
      { id: 'dress', text: 'What about dressing the part?', icon: 'tee', tone: 'warm', when: (s) => answerOf(s, ID) !== 'dress', answer: 'dress', to: 'dress' },
      { id: 'postcard', text: 'Honestly? Send a postcard', icon: 'picture', tone: 'plain', answer: 'postcard', to: 'postcard' },
    ] },
    { id: 'read', lines: [], go: (s) => (answerOf(s, ID) === 'dress' ? `read-${varsOf(s, ID).bit ?? 'coat'}` : `read-${answerOf(s, ID) ?? 'desk'}`) },
    { id: 'read-desk', lines: [{ who: 'ellis', text: '“Dear Clem, I am writing this at a table by a window. It is {colour}.” That took an hour. But every word of it’s true.' }], go: (s) => (varsOf(s, ID).things ? 'desk-things' : 'desk-bare') },
    { id: 'desk-things', to: 'sign', lines: [{ who: 'ellis', text: 'Then I moved everything on it to the left. Then back. I gather that’s most of writing.' }] },
    { id: 'desk-bare', to: 'sign', lines: [{ who: 'ellis', text: 'There was nothing else on it to fiddle with. So I had to write the rest.' }] },
    { id: 'read-coat', to: 'sign', lines: [{ who: 'ellis', text: 'It was the coat. I put my hands in the pockets, and when I took them out again I’d thought of something.', mood: 'happy' }] },
    { id: 'read-hat', to: 'sign', lines: [{ who: 'ellis', text: 'I took the hat off to write “Dear”. It seemed respectful. After that it just went on. The letter, I mean. And the hat.', mood: 'happy' }] },
    { id: 'read-scarf', to: 'sign', lines: [{ who: 'ellis', text: 'I threw the scarf over my shoulder and it went in the ink. She’ll think the blot is feeling. I’ve left it.', mood: 'happy' }] },
    { id: 'read-postcard', to: 'sign', lines: [{ who: 'ellis', text: '“Sorry. Hello. Love.” I did a rough copy first. I took out a comma.' }] },
    { id: 'sign', lines: [{ who: 'ellis', text: 'Now I have to stop. How do people stop?' }], choices: [
      { id: 'love', text: '“Love, Ellis.”', icon: 'heart', tone: 'primary', effects: signed('love'), to: 'post' },
      { id: 'still', text: '“Still your brother, Ellis.”', icon: 'person', tone: 'warm', effects: signed('still'), to: 'post' },
      { id: 'soon', text: '“More soon.” And mean it', icon: 'book', tone: 'plain', effects: signed('soon'), to: 'post' },
    ] },
    { id: 'post', effects: [{ do: 'step', step: 'reply' }], lines: [{ who: 'ellis', text: 'Good. It’s going on the four o’clock boat, before I can improve it.' }] },
    { id: 'reply', lines: [
      { who: 'ellis', text: 'She’s answered. By the same boat. She must have had it ready.', mood: 'surprised' },
      { who: 'ellis', text: 'She thought it was her turn. Six years, {me}. She says she couldn’t think how to begin.' },
    ], go: (s) => `reply-${varsOf(s, ID).signed ?? 'love'}` },
    { id: 'reply-love', to: 'bye', lines: [{ who: 'ellis', text: 'It’s signed “Love, Clem”. And underneath, “obviously”.', mood: 'happy' }] },
    { id: 'reply-still', to: 'bye', lines: [{ who: 'ellis', text: 'It’s signed “Still your sister”. And then, in brackets, “I checked”.', mood: 'happy' }] },
    { id: 'reply-soon', to: 'bye', lines: [{ who: 'ellis', text: 'It’s signed “More sooner”. She always was competitive.', mood: 'happy' }] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, ID, { [`${ID}.end`]: answerOf(g.store.state, ID) ?? 'desk' }) }, thank(ID, 'ellis', 12)], lines: [
      { who: 'ellis', text: 'She’s drawn me her window, with her in it, waving. It’s a tall one. I thought we might have one like it, to wave back from.' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 90 }, { do: 'unlock', key: 'opening:win-tall' }],
  rewardText: 'A tall window, copied from a drawing of Clem’s. 90 shells.',
});

smallTalk(
  { id: `${ID}.turn`, who: 'ellis', lines: ['My sister’s written again.', 'What does she say?', 'That it’s my turn. It’s been a day.'], when: (s) => ['desk', 'dress'].includes(String(s.facts[`${ID}.end`])), mood: 'happy' },
  { id: `${ID}.cards`, who: 'ellis', lines: ['I’ve bought forty postcards.', 'How many sisters have you got?', 'One. But I’ve found my length.'], when: (s) => s.facts[`${ID}.end`] === 'postcard' },
);
