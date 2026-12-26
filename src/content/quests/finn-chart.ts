import type { Game } from '@/core/game';
import type { GameState, PlacedItem, Room } from '@/core/types';
import { quests } from '@/quests/contracts';
import { answerOf, checklist, colourWord, freshItems, homeOf, inPlace, isA, livesHere, lookSign, near, noteItems, onTopOf, openTool, remember, seatCount, setFacts, setVars, thank, varsOf } from '@/quests/goals';
import { smallTalk } from '@/quests/legacy';

const ID = 'finn-chart', END = `${ID}.end`;
/** Every colour a sea has been, by the word people would use for it. */
const DEEP = new Set(['teal', 'navy', 'blue', 'dark green']), SHALLOW = new Set(['green', 'mint', 'turquoise', 'sky-blue', 'grey']);
const wallSign = (r: Room) => `${r.id}:${r.wallStyle}/${lookSign(r.wall)}`;
const seaRooms = (s: Readonly<GameState>): Room[] => { const was = String(varsOf(s, ID).walls ?? '').split('|'); return Object.values(homeOf(s).rooms).filter((r) => { const c = colourWord(r.wall.c[0]); return !was.includes(wallSign(r)) && (DEEP.has(c) || SHALLOW.has(c)); }); };
const hung = (s: Readonly<GameState>, r: Room): PlacedItem | undefined => { const now = freshItems(s, ID, homeOf(s)); return inPlace(homeOf(s), r.id).find((i) => isA(i, 'walls') && !/curtain|hooks/.test(i.def) && now.some((n) => n.id === i.id)); };
/** Tables for working things out at: new, moved or painted, with what is round them. */
const tables = (s: Readonly<GameState>) => { const h = homeOf(s); return freshItems(s, ID, h).filter((i) => isA(i, 'tables')).map((t) => { const by = near(h, t, 2); return { t, light: [...by, ...onTopOf(h, t)].some((i) => isA(i, 'lights')), seats: seatCount(by.filter((i) => isA(i, 'seating'))) }; }).sort((a, b) => Number(b.light) + Math.min(b.seats, 2) - Number(a.light) - Math.min(a.seats, 2)); };

quests.add({
  id: ID, title: 'An island, seen once', kind: 'favour', giver: 'finn', order: 21, visitors: ['finn'],
  summary: 'Finn is on your deck with something rolled up',
  when: (s) => s.facts['oda.home'] === true && livesHere(s, 'ellis'),
  answers: [
    { id: 'wall', label: 'A wall like that sea', designed: true, legacy: 'Finn comes to look at the colour.' },
    { id: 'table', label: 'Work out where it was', designed: true, legacy: 'Finn knows where his island is.' },
    { id: 'believe', label: 'Believe him', designed: false, legacy: 'You own the north end of an island.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Finn what he’s got there', talk: { with: 'finn', start: 'hello' }, marker: () => ({ resident: 'finn' }) },
    {
      id: 'wall', phase: 1, task: 'Paint a wall like Finn’s sea, and hang something on it', talk: { with: 'finn', start: 'again' }, tool: () => ({ mode: 'decorate' }),
      goal: (game) => { const s = game.store.state, r = seaRooms(s); return checklist([[r.length > 0, 'Repaint a room’s walls in a colour the sea might be: blue, green, grey or anything between.'], [r.some((q) => !!hung(s, q)), 'Now hang something in there: a picture, a mirror or a shelf.']]); },
      then: [{ do: 'run', fn: (g) => { const s = g.store.state, r = seaRooms(s).find((q) => !!hung(s, q)); if (r) setVars(g, ID, { colour: colourWord(r.wall.c[0]), deep: DEEP.has(colourWord(r.wall.c[0])) }); } }, { do: 'step', step: 'end' }],
    },
    {
      id: 'table', phase: 1, task: 'Set up a table and lamp, for looking into it', talk: { with: 'finn', start: 'again' }, tool: () => ({ mode: 'decorate' }),
      goal: (game) => { const t = tables(game.store.state)[0]; return checklist([[!!t, 'Start with a table: a new one, or one you have moved or painted.'], [!!t?.light, 'Put a lamp on it, or right beside it.'], [(t?.seats ?? 0) >= 2, `Seats for two, close to the table. ${t?.seats ?? 0} so far.`]]); },
      then: [{ do: 'run', fn: (g) => setVars(g, ID, { crowd: (tables(g.store.state)[0]?.seats ?? 2) >= 3 }) }, { do: 'step', step: 'ellis' }],
    },
    { id: 'ellis', phase: 1, task: 'Ask Ellis what the old charts say', talk: { with: 'ellis', start: 'ellis' }, marker: () => ({ resident: 'ellis' }) },
    { id: 'end', phase: 2, task: 'Talk to Finn about his island', talk: { with: 'finn', start: 'end' }, marker: () => ({ resident: 'finn' }) },
  ],
  talk: [
    {
      id: 'hello', effects: [noteItems(ID), remember(ID, 'walls', (s) => Object.values(homeOf(s).rooms).map(wallSign).join('|'))], lines: [
        { who: 'finn', text: 'I’ve drawn a chart. It’s of an island I saw once, in 1969.' },
        { who: 'player', text: 'What was it like?' },
        { who: 'finn', text: 'Small. I looked down to see to my sandwich, and when I looked up it had gone.' },
        { who: 'finn', text: 'Everybody’s being very kind about it. That’s how I know.', mood: 'tired' },
      ],
      choices: [
        { id: 'wall', text: 'Hang it on a wall the colour of that sea', icon: 'wall', tone: 'primary', answer: 'wall', to: 'wall' },
        { id: 'table', text: 'Let’s work out where it was', icon: 'map', tone: 'warm', answer: 'table', to: 'table' },
        { id: 'believe', text: 'I believe you', icon: 'heart', tone: 'plain', answer: 'believe', to: 'believe' },
      ],
    },
    { id: 'wall', effects: [{ do: 'step', step: 'wall' }, openTool], lines: [{ who: 'finn', text: 'What colour was it? Well. Sea. But a particular sea. You have a go, and I’ll say “no” until it’s right.' }] },
    { id: 'table', effects: [{ do: 'step', step: 'table' }, openTool], lines: [{ who: 'finn', text: 'A table, then, and a good lamp, and two chairs. One’s for me. One’s for somebody to say “are you sure, Finn?”' }] },
    { id: 'believe', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'finn', text: '…Right.', mood: 'surprised' },
      { who: 'player', text: 'Is that all?' },
      { who: 'finn', text: 'I’d prepared for the other thing. I’d a whole speech. It had a diagram.' },
    ] },
    { id: 'again', lines: [{ who: 'finn', text: 'I’ve added a tree. I’m fairly sure about the tree.' }], choices: [
      { id: 'on', text: 'Good. Nearly there', icon: 'tick', tone: 'primary', effects: [openTool] },
      { id: 'wall', text: 'Let’s give it a proper wall', icon: 'wall', tone: 'warm', when: (s) => answerOf(s, ID) !== 'wall', answer: 'wall', to: 'wall' },
      { id: 'table', text: 'Let’s work out where it was', icon: 'map', tone: 'warm', when: (s) => answerOf(s, ID) !== 'table', answer: 'table', to: 'table' },
      { id: 'believe', text: 'I don’t need proof. I believe you', icon: 'heart', tone: 'plain', answer: 'believe', to: 'believe' },
    ] },
    { id: 'ellis', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'ellis', text: 'I’ve been through every chart we’ve got. There’s nothing out there. It’s just sea.' },
      { who: 'player', text: 'So he made it up?' },
      { who: 'ellis', text: 'That’s what I thought. Then I turned his the other way up.' },
      { who: 'ellis', text: 'It’s here. It’s this harbour, from the back. He rowed right round it and came in at the front, and he’s lived on it ever since.', mood: 'surprised' },
    ] },
    { id: 'end', lines: [], go: (s) => { const a = answerOf(s, ID) ?? 'believe'; return a === 'wall' ? (varsOf(s, ID).deep ? 'wall-deep' : 'wall-shallow') : `end-${a}`; } },
    { id: 'wall-deep', to: 'wall-last', lines: [{ who: 'finn', text: 'No. No. …Yes. That {colour}. That’s the deep part, where I stopped rowing and had a think.', mood: 'happy' }] },
    { id: 'wall-shallow', to: 'wall-last', lines: [{ who: 'finn', text: 'No. No. …Yes. That {colour}’s the shallows. You could see right to the bottom. There was a boot.', mood: 'happy' }] },
    { id: 'wall-last', to: 'bye', lines: [{ who: 'finn', text: 'People stand in front of it and ask me questions. Nobody’s been kind all day.' }] },
    { id: 'end-table', lines: [
      { who: 'finn', text: 'Here? It was here?', mood: 'surprised' },
      { who: 'finn', text: 'Fifty years I’ve been telling people about it. They were stood on it.' },
    ], go: (s) => (varsOf(s, ID).crowd ? 'table-crowd' : 'table-two') },
    { id: 'table-crowd', to: 'bye', lines: [{ who: 'finn', text: 'There were so many round that table, I had to point at it with a spoon. There’s jam on the north coast now.' }] },
    { id: 'table-two', to: 'bye', lines: [{ who: 'finn', text: 'It was only the two of us and a lamp. I’ve been on worse voyages. I’ve been on worse voyages with a crew.' }] },
    { id: 'end-believe', to: 'bye', lines: [{ who: 'finn', text: 'I’ve put you on it. There. {me} Bay. It’s mostly rocks, but it gets the sun.', mood: 'happy' }] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, ID, { [END]: answerOf(g.store.state, ID) ?? 'wall' }) }, thank(ID, 'finn', 12)], lines: [
      { who: 'finn', text: 'This is the floor out of my old wheelhouse. I walked up and down on it for years, wondering. You may as well have the use of it.' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 100 }, { do: 'unlock', key: 'floorStyle:parquet' }],
  rewardText: 'Finn’s parquet, well walked on. 100 shells.',
});

smallTalk(
  { id: `${ID}.sea`, who: 'finn', lines: ['I’ve come to look at the sea.', 'It’s all round us, Finn.', 'Not that one. The one on your wall.'], when: (s, _a, b) => s.facts[END] === 'wall' && b.home === s.player.house },
  { id: `${ID}.found`, who: 'finn', lines: ['I found my island.', 'Where was it?', 'Under me. It’s always the last place.'], when: (s) => s.facts[END] === 'table', mood: 'happy' },
  { id: `${ID}.bay`, who: 'finn', lines: ['Been up to your end of the island?', 'Not lately.', 'Only I’ve added a bench.'], when: (s, _a, b) => s.facts[END] === 'believe' && b.home === s.player.house },
);
