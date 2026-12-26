import type { Game } from '@/core/game';
import type { Exterior, GameState, Look } from '@/core/types';
import { items } from '@/data/defs';
import { quests } from '@/quests/contracts';
import { all, answerOf, checklist, colourWord, freshItems, homeOf, isA, isLoud, lookSign, noteItems, openTool, placeOf, remember, setFacts, setVars, thank, varsOf } from '@/quests/goals';
import { habits, smallTalk } from '@/quests/legacy';

const ID = 'ferry-postcard';
/** What a camera on a boat would see, biggest first. A porch or railing that isn't there can't be admired. */
const PARTS: [string, (e: Exterior) => string][] = ([['roof', 'roof'], ['hull', null], ['porch', 'porch'], ['deck', 'deck'], ['railing', 'railing'], ['flag', null]] as [string, 'roof' | 'porch' | 'deck' | 'railing' | null][])
  .map(([name, style]) => [name, (e) => (style && /-none$/.test(e[style]) ? 'none' : `${style ? e[style] : ''}/${lookSign(e[`${name}Look` as 'roofLook'] as Look)}`)]);
const walls = (e: Exterior) => `${e.siding}/${lookSign(e.sidingLook)}`;
const outside = (s: Readonly<GameState>) => { const e = homeOf(s).exterior; return [walls(e), ...PARTS.map(([, sign]) => sign(e))].join('|'); };
const changed = (s: Readonly<GameState>) => { const was = String(varsOf(s, ID).outside ?? '').split('|'), now = outside(s).split('|'); return { walls: now[0] !== was[0], other: PARTS.find((_, i) => now[i + 1] !== was[i + 1] && now[i + 1] !== 'none')?.[0] }; };
const leaves = (s: Readonly<GameState>) => all(homeOf(s)).filter((i) => isA(i, 'plants') && placeOf(i) === 'deck');
const planted = (s: Readonly<GameState>) => { const fresh = freshItems(s, ID, homeOf(s)).map((i) => i.id); return leaves(s).filter((i) => fresh.includes(i.id)).length; };
const ended = (...how: string[]) => (s: GameState) => how.includes(String(s.facts[`${ID}.end`]));
const more = (n: number) => (n === 1 ? 'One more plant' : `${n} more plants`);

quests.add({
  id: ID, title: 'Four hundred of your house', kind: 'favour', giver: 'wren', order: 10, visitors: ['wren', 'finn'],
  summary: 'Wren is framing your house with their fingers',
  when: (s) => s.facts['oda.home'] === true,
  answers: [
    { id: 'paint', label: 'Repaint the outside', designed: true, legacy: 'People get off the ferry to check it’s real.' },
    { id: 'green', label: 'Fill the deck with green', designed: true, legacy: 'Strangers write in when they find Finn.' },
    { id: 'row', label: 'Stand in a row', designed: false, legacy: 'Ellis has blinked in four hundred homes.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Wren what the fingers are for', talk: { with: 'wren', start: 'hello' }, marker: () => ({ resident: 'wren' }) },
    {
      id: 'paint', phase: 1, task: 'Give the outside new walls, and one more new thing', talk: { with: 'wren', start: 'again' }, tool: () => ({ mode: 'build' }),
      goal: (game) => { const c = changed(game.store.state); return checklist([[c.walls, 'Change the outside walls: a new colour, a print, or new boards.'], [!!c.other, 'Now one more thing that shows. The roof, porch, hull, deck, railing or flag.']]); },
      then: [{ do: 'run', fn: (g) => { const s = g.store.state, e = homeOf(s).exterior; setVars(g, ID, { colour: colourWord(e.sidingLook.c[0]), bold: isLoud(e.sidingLook.c[0]) || !!e.sidingLook.print, thing: changed(s).other ?? 'roof' }); } }, { do: 'step', step: 'end' }],
    },
    {
      id: 'green', phase: 1, task: 'Fill the deck with green', talk: { with: 'wren', start: 'again' }, tool: () => ({ mode: 'decorate' }),
      goal: (game) => {
        const s = game.store.state, n = leaves(s).length, p = planted(s), need = Math.max(7 - n, 3 - p);
        return checklist([[p >= 1, `More green, out on the deck. ${more(Math.max(need, 1))} would do it.`], [need <= 1, `${more(Math.max(need, 1))} on the deck. Small ones count, if they have a table.`], [need <= 0, 'One more plant on the deck. You can still see the house.']]);
      },
      then: [{ do: 'run', fn: (g) => setVars(g, ID, { tree: leaves(g.store.state).some((i) => items.get(i.def).size.h > 1.5) }) }, { do: 'step', step: 'end' }],
    },
    { id: 'end', phase: 2, task: 'See the postcard', talk: { with: 'wren', start: 'end' }, marker: () => ({ resident: 'wren' }) },
  ],
  talk: [
    {
      id: 'hello', effects: [remember(ID, 'outside', outside), noteItems(ID)], lines: [
        { who: 'wren', text: 'Don’t move. No, do move. You’re in front of the house.' },
        { who: 'wren', text: 'The ferry wants a postcard of the prettiest raft in the harbour. I said it was yours. It’s going to be.', anim: 'talk-big' },
        { who: 'finn', text: 'I heard there’d be a photograph. I’ve combed the beard.' },
        { who: 'player', text: 'How many are they printing?' },
        { who: 'wren', text: 'Four hundred. I may have got excited.', mood: 'happy' },
      ],
      choices: [
        { id: 'paint', text: 'We’ll repaint the outside', icon: 'brush', tone: 'primary', answer: 'paint', to: 'paint' },
        { id: 'green', text: 'A deck so green it needs no caption', icon: 'plant', tone: 'warm', answer: 'green', to: 'green' },
        { id: 'row', text: 'Everyone stand in a row and look windswept', icon: 'person', tone: 'plain', answer: 'row', to: 'row' },
      ],
    },
    { id: 'paint', effects: [{ do: 'step', step: 'paint' }, openTool], lines: [{ who: 'wren', text: 'Walls, and one more thing. Roof, hull, porch, I don’t mind. Nobody has ever posted a beige one.', mood: 'happy' }] },
    { id: 'green', effects: [{ do: 'step', step: 'green' }, openTool], lines: [
      { who: 'wren', text: 'Leaves. So many that people turn it over to find out what it’s advertising.', mood: 'happy' },
      { who: 'finn', text: 'Will there be room for me?' },
      { who: 'wren', text: 'You’re a shrub, Finn. Hold still and think of rain.' },
    ] },
    { id: 'row', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'wren', text: 'In a row? That’s not a view. That’s a queue.' },
      { who: 'finn', text: 'Which way’s windswept?' },
      { who: 'wren', text: 'Left, Finn. Everybody left. …Somebody blinked. No, leave it. It’s the best one.', mood: 'happy' },
    ] },
    { id: 'again', lines: [{ who: 'wren', text: 'I’ve written the caption. “Wish you were here.” I’m told it’s been done. How’s the here?' }], choices: [
      { id: 'on', text: 'Getting prettier', icon: 'star', tone: 'primary', effects: [openTool] },
      { id: 'paint', text: 'Let’s repaint the outside instead', icon: 'brush', tone: 'warm', when: (s) => answerOf(s, ID) !== 'paint', answer: 'paint', to: 'paint' },
      { id: 'green', text: 'Let’s fill the deck with green instead', icon: 'plant', tone: 'warm', when: (s) => answerOf(s, ID) !== 'green', answer: 'green', to: 'green' },
      { id: 'row', text: 'Let’s all just stand in a row', icon: 'person', tone: 'plain', answer: 'row', to: 'row' },
    ] },
    { id: 'end', lines: [], go: (s) => `end-${answerOf(s, ID) ?? 'row'}` },
    { id: 'end-paint', lines: [{ who: 'wren', text: 'Look. All that {colour}, and in the corner, very small, a gull being impressed.', mood: 'happy' }], go: (s) => (varsOf(s, ID).bold ? 'paint-bold' : 'paint-soft') },
    { id: 'paint-bold', to: 'bye', lines: [{ who: 'wren', text: 'The printer rang to ask if the {thing} was a mistake as well. I said no, it’s all on purpose. All of it. All of us.' }] },
    { id: 'paint-soft', to: 'bye', lines: [{ who: 'wren', text: 'Somebody on the boat saw the {thing} and asked what we charge per night. I named a figure. They’re thinking about it.' }] },
    { id: 'end-green', lines: [{ who: 'wren', text: 'You can’t see the house. You can’t see the deck. It’s outsold the one with the donkey.', mood: 'happy' }], go: (s) => (varsOf(s, ID).tree ? 'green-tree' : 'green-low') },
    { id: 'green-tree', to: 'bye', lines: [{ who: 'finn', text: 'I’m behind the tree, waving. People have been writing in when they find me.' }] },
    { id: 'green-low', to: 'bye', lines: [{ who: 'finn', text: 'That’s me between the pots. I’m the one that isn’t in a pot. People have been writing in when they find me.' }] },
    { id: 'end-row', to: 'bye', lines: [
      { who: 'wren', text: 'Everybody’s hair is going left except mine, which is going up. It’s a triumph.', mood: 'happy' },
      { who: 'finn', text: 'I sent one to myself. It’s the first post I’ve had this year that didn’t want anything.' },
    ] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, ID, { [`${ID}.end`]: answerOf(g.store.state, ID) ?? 'row' }) }, thank(ID, 'wren', 12), { do: 'bond', a: 'wren', b: 'finn', like: 4 }], lines: [
      { who: 'wren', text: 'I wrote “wish you were here” on one and posted it next door. They came round. It works.' },
      { who: 'wren', text: 'These are for you. Boats, off the back of the card. I drew them where the stamp goes. The post office was very upset.' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 90 }, { do: 'unlock', key: 'print:boats' }],
  rewardText: 'Wren’s little boats print, from where the stamp should go. 90 shells.',
});

smallTalk(
  { id: 'postcard-sold', who: 'wren', lines: ['We’ve sold out of us.', 'All four hundred?', 'Finn bought sixty.'], when: ended('paint', 'green', 'row'), mood: 'happy' },
  { id: 'postcard-paint', who: 'wren', lines: ['A man got off the ferry holding our postcard.', 'What did he want?', 'To hold it up next to the house.'], when: ended('paint') },
  { id: 'postcard-green', who: 'finn', lines: ['Somebody else has found me.', 'Where were you?', 'Behind the same plant. I don’t like to move now.'], when: ended('green') },
  { id: 'postcard-row', who: 'ellis', lines: ['I’m the one who blinked.', 'It makes the picture.', 'I’ve blinked in four hundred homes.'], when: ended('row') },
);
habits({ id: 'postcard-check', who: ['wren'], act: 'tea', from: 1000, to: 1080, house: (s) => s.player.house, when: ended('paint', 'green'), minutes: 45, days: (d) => d % 6 === 2 });
