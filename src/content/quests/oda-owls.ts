import type { Game } from '@/core/game';
import type { GameState, House, PlacedItem, Room } from '@/core/types';
import { itemBox } from '@/build/layout';
import { items, rooms } from '@/data/defs';
import { quests } from '@/quests/contracts';
import { answerOf, checklist, colourWord, freshItems, freshRooms, isA, lightness, near, nearWindow, noteItems, noteRooms, onTopOf, openTool, placeOf, setFacts, setVars, thank, varsOf } from '@/quests/goals';
import { habits, smallTalk } from '@/quests/legacy';

const ID = 'oda-owls', HOUSE = 'oda-house';
const oda = (s: Readonly<GameState>): House => s.houses[HOUSE];
const DARK = 0.45, REACH = 1.7;
/** A long flat top. A shelf on the wall, a cabinet or a table would all do for an owl. */
const perch = (i: PlacedItem) => { const d = items.get(i.def); return (d.top !== undefined && isA(i, 'tables', 'storage', 'walls')) || (isA(i, 'storage') && /shelf|book/.test(i.def)); };
const roomy = (h: House, i: PlacedItem) => itemBox(h, i).w >= 0.8;
const leafy = (h: House, i: PlacedItem) => [...onTopOf(h, i), ...near(h, i, 1.8)].some((o) => isA(o, 'plants'));
const perches = (s: Readonly<GameState>) => {
  const h = oda(s), score = (i: PlacedItem) => Number(roomy(h, i)) * 2 + Number(leafy(h, i));
  return freshItems(s, ID, h, 'owls').filter((i) => perch(i) && nearWindow(h, i, REACH)).sort((a, b) => score(b) - score(a));
};
const dens = (s: Readonly<GameState>): Room[] => freshRooms(s, ID, oda(s)).filter((r) => lightness(r.wall.c[0]) < DARK);
const moonlit = (s: Readonly<GameState>, r: Room) => freshItems(s, ID, oda(s), 'owls').some((i) => isA(i, 'lights') && placeOf(i) === r.id);
const ended = (how: string) => (s: GameState) => s.facts[`${ID}.end`] === how;

quests.add({
  id: ID, title: 'Twenty-two eyes', kind: 'favour', giver: 'oda', order: 9,
  summary: 'Oda would like you to come and be looked at',
  when: (s) => s.facts['oda.home'] === true && !!oda(s),
  answers: [
    { id: 'window', label: 'A shelf with a view', designed: true, legacy: 'The owls keep an eye on the ferry.' },
    { id: 'dark', label: 'A room painted for owls', designed: true, legacy: 'Oda sits in the dark with the owls. Pip visits.' },
    { id: 'give', label: 'One for each neighbour', designed: false, legacy: 'There is an owl in every house, looking.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Go and see Oda about the owls', talk: { with: 'oda', start: 'hello' }, marker: () => ({ house: HOUSE, resident: 'oda' }) },
    {
      id: 'window', phase: 1, task: 'Give the owls a shelf by one of Oda’s windows', talk: { with: 'oda', start: 'again' }, tool: () => ({ mode: 'decorate', args: { house: HOUSE } }),
      goal: (game) => {
        const s = game.store.state, h = oda(s), p = perches(s)[0];
        return checklist([[!!p, 'A shelf, a cabinet or a table, right beside a window at Oda’s. New, or moved.'], [!!p && roomy(h, p), 'Something longer. That holds four owls, and the other seven would notice.'], [!!p && leafy(h, p), 'A plant beside it, or on it. They’re owls. They’d like a tree.']]);
      },
      then: [{ do: 'run', fn: (g) => { const s = g.store.state, p = perches(s)[0], r = p && oda(s).rooms[placeOf(p)]; if (r) setVars(g, ID, { room: rooms.get(r.def).kind }); } }, { do: 'step', step: 'end' }],
      marker: () => ({ house: HOUSE }),
    },
    {
      id: 'dark', phase: 1, task: 'Paint one of Oda’s rooms for owls', talk: { with: 'oda', start: 'again' }, tool: () => ({ mode: 'decorate', args: { house: HOUSE } }),
      goal: (game) => {
        const s = game.store.state, d = dens(s);
        return checklist([[d.length > 0, 'Paint the walls of a room at Oda’s dark. Navy, bottle, wine: the colours of two in the morning.'], [d.some((r) => moonlit(s, r)), 'Owls need a moon. Add a lamp in there, or give the one it has a new colour.']]);
      },
      then: [{ do: 'run', fn: (g) => { const s = g.store.state, r = dens(s).find((q) => moonlit(s, q)); if (r) setVars(g, ID, { colour: colourWord(r.wall.c[0]), pattern: !!r.wall.print || /stripe|sprig|scallop/.test(r.wallStyle) }); } }, { do: 'step', step: 'end' }],
      marker: () => ({ house: HOUSE }),
    },
    { id: 'give', phase: 1, task: 'Deliver the first owl, to Ellis', talk: { with: 'ellis', start: 'ellis' }, marker: () => ({ resident: 'ellis' }) },
    { id: 'end', phase: 2, task: 'Ask Oda whether she is still being judged', talk: { with: 'oda', start: 'end' }, marker: () => ({ house: HOUSE, resident: 'oda' }) },
  ],
  talk: [
    {
      id: 'hello', effects: [noteItems(ID, oda, 'owls'), noteRooms(ID, oda)], lines: [
        { who: 'oda', text: 'I have eleven china owls. When my house was put right, somebody dusted them, and put them all back facing the wall.' },
        { who: 'player', text: 'Couldn’t you turn them round?' },
        { who: 'oda', text: 'I did. Now they’re facing me. I preferred their backs.', mood: 'tired' },
        { who: 'oda', text: 'Twenty-two eyes. I had a second slice of cake on Sunday, and I explained myself.' },
      ],
      choices: [
        { id: 'window', text: 'Let’s give them something else to look at', icon: 'window', tone: 'primary', answer: 'window', to: 'window' },
        { id: 'dark', text: 'They’d be happier in the dark', icon: 'brush', tone: 'warm', answer: 'dark', to: 'dark' },
        { id: 'give', text: 'Give them away, one each', icon: 'heart', tone: 'plain', answer: 'give', to: 'give' },
      ],
    },
    { id: 'window', effects: [{ do: 'lend', house: HOUSE, on: true }, { do: 'step', step: 'window' }, openTool], lines: [
      { who: 'oda', text: 'A window. Yes. Let them judge the ferry. The ferry can take it.', mood: 'happy' },
      { who: 'oda', text: 'All eleven together, mind. I split them up once, and the tall one threw itself off a bookcase.' },
    ] },
    { id: 'dark', effects: [{ do: 'lend', house: HOUSE, on: true }, { do: 'step', step: 'dark' }, openTool], lines: [{ who: 'oda', text: 'Paint a room dark, for owls. People will say I’ve gone peculiar. People are forty years late with that.', mood: 'happy' }] },
    { id: 'give', effects: [{ do: 'step', step: 'give' }], lines: [
      { who: 'oda', text: 'One each. All those new people to look at. They’d never be bored again.' },
      { who: 'oda', text: 'Start with Ellis. He’s used to being stared at by things he hasn’t finished.' },
    ] },
    { id: 'again', lines: [{ who: 'oda', text: 'I’ve put a tea towel over them. I can feel them listening. How is it coming along?' }], choices: [
      { id: 'on', text: 'They’ll like it', icon: 'shelf', tone: 'primary', effects: [openTool] },
      { id: 'window', text: 'Let’s find them a window instead', icon: 'window', tone: 'warm', when: (s) => answerOf(s, ID) !== 'window', answer: 'window', to: 'window' },
      { id: 'dark', text: 'Let’s paint them a dark room instead', icon: 'brush', tone: 'warm', when: (s) => answerOf(s, ID) !== 'dark', answer: 'dark', to: 'dark' },
      { id: 'give', text: 'Let’s just give them away', icon: 'heart', tone: 'plain', answer: 'give', to: 'give' },
    ] },
    { id: 'ellis', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'player', text: 'Oda’s sent you an owl.' },
      { who: 'ellis', text: 'Oh. Does it always look like that?', mood: 'surprised' },
      { who: 'player', text: 'I think it’s pleased to see you.' },
      { who: 'ellis', text: 'It looks as if I’ve brought it back late. …I’ll put it by the dictionary. It’ll want to check things.' },
    ] },
    { id: 'end', lines: [], go: (s) => { const v = varsOf(s, ID), a = answerOf(s, ID) ?? 'give'; return a === 'window' ? (v.room === 'bedroom' ? 'window-bed' : 'window-day') : a === 'dark' ? 'end-dark' : 'end-give'; } },
    { id: 'window-day', to: 'end-window', lines: [{ who: 'oda', text: 'They watched the ferry come in. All eleven. It backed out and did it again, properly.', mood: 'happy' }] },
    { id: 'window-bed', to: 'end-window', lines: [{ who: 'oda', text: 'They look out to sea all night while I sleep. I’ve never had staff before.', mood: 'happy' }] },
    { id: 'end-window', to: 'bye', lines: [{ who: 'oda', text: 'The small one has got in behind the plant. It thinks it’s in the wild. I’ve stopped talking near it.' }] },
    { id: 'end-dark', lines: [{ who: 'oda', text: 'It’s so {colour} in there that I went in for my glasses and came out with a teapot.', mood: 'happy' }], go: (s) => (varsOf(s, ID).pattern ? 'dark-pattern' : 'dark-plain') },
    { id: 'dark-pattern', to: 'dark-last', lines: [{ who: 'oda', text: 'The owls like the pattern. They’ve all night to count it.' }] },
    { id: 'dark-plain', to: 'dark-last', lines: [{ who: 'oda', text: 'No pattern, I’m glad to say. They’d only have counted it, and then told me.' }] },
    { id: 'dark-last', to: 'bye', lines: [{ who: 'oda', text: 'They look wise. I look mysterious. Finn wished me good evening at ten in the morning.' }] },
    { id: 'end-give', to: 'bye', lines: [
      { who: 'oda', text: 'Gone by lunch. Noor’s is guarding the flour. Theo’s is frightening all the wrong birds.', mood: 'happy' },
      { who: 'oda', text: 'I kept the small one. It turns out it was never looking at me. It has a squint.' },
    ] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, ID, { [`${ID}.end`]: answerOf(g.store.state, ID) ?? 'give' }) }, thank(ID, 'oda', 12)], lines: [
      { who: 'oda', text: 'Now. This is my old cottage window. Little panes. Everybody who walks past it looks like a saint with a shopping bag.' },
      { who: 'oda', text: 'You have it. I kept it for spying. There’s no call for it now. They all just come in and tell me.' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 80 }, { do: 'unlock', key: 'opening:win-lattice' }],
  rewardText: 'Oda’s cottage window, with the little panes. 80 shells.',
});

smallTalk(
  { id: 'owls-window', who: 'oda', lines: ['The owls didn’t think much of the four o’clock.', 'What was wrong with it?', 'Crooked. All eleven noticed.'], when: ended('window') },
  { id: 'owls-dark', who: 'oda', lines: ['I’ve been sitting with the owls.', 'In the dark?', 'It’s only dark if you’re not an owl.'], when: ended('dark') },
  { id: 'owls-give', who: 'ellis', lines: ['The owl’s reading over my shoulder.', 'Do you mind?', 'It sighs when I skip a bit.'], when: ended('give') },
);
habits({ id: 'owl-visits', who: ['pip'], act: 'tea', from: 940, to: 1020, house: () => HOUSE, when: ended('dark'), minutes: 45, days: (d) => d % 5 === 3 });
