import type { Game } from '@/core/game';
import type { GameState, House, PlacedItem } from '@/core/types';
import { items } from '@/data/defs';
import { quests } from '@/quests/contracts';
import { all, answerOf, checklist, colourWord, freshItems, isA, near, noteItems, openTool, placeOf, seatCount, setFacts, setVars, thank, varsOf } from '@/quests/goals';
import { habits, smallTalk } from '@/quests/legacy';

const ID = 'oda-nine', END = `${ID}.end`, HOUSE = 'oda-house', GUESTS = 9, SAY = ['nobody', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
const odas = (s: Readonly<GameState>): House => s.houses[HOUSE];
const topOf = (i: PlacedItem) => items.get(i.def).top ?? 0;
/** Seats indoors with somewhere to put a cup down. */
const places = (h: House): PlacedItem[] => all(h).filter((i) => isA(i, 'seating') && i.at.kind === 'room' && near(h, i, 1.9).some((t) => topOf(t) > 0.3 && !isA(t, 'kitchen', 'bathroom')));
const picnic = (s: Readonly<GameState>) => {
  const h = odas(s), out = freshItems(s, ID, h).filter((i) => placeOf(i) === 'deck'), rugs = out.filter((i) => isA(i, 'rugs'));
  return { rugs, low: out.some((i) => topOf(i) > 0 && topOf(i) < 0.6), tree: out.some((i) => isA(i, 'plants') && items.get(i.def).size.h > 1.2), porch: h.exterior.porch !== 'porch-none' };
};

quests.add({
  id: ID, title: 'Nine to tea', kind: 'favour', giver: 'oda', order: 19,
  summary: 'Oda has been counting her chairs, twice',
  when: (s) => s.facts['oda.home'] === true && !!odas(s),
  answers: [
    { id: 'inside', label: 'Seats for nine', designed: true, legacy: 'Oda has people to tea every Thursday.' },
    { id: 'picnic', label: 'A picnic on her deck', designed: true, legacy: 'Oda has people to tea every Thursday.' },
    { id: 'sittings', label: 'Two sittings', designed: false, legacy: 'Oda owns three whistles.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Oda about her chairs', talk: { with: 'oda', start: 'hello' }, marker: () => ({ house: HOUSE, resident: 'oda' }) },
    {
      id: 'inside', phase: 1, task: 'Seat nine at Oda’s, all within reach of a table', talk: { with: 'oda', start: 'again' }, tool: () => ({ mode: 'decorate', args: { house: HOUSE } }),
      goal: (game) => {
        const s = game.store.state, h = odas(s), n = seatCount(places(h)), any = seatCount(all(h).filter((i) => isA(i, 'seating') && i.at.kind === 'room'));
        return checklist([[freshItems(s, ID, h).some((i) => isA(i, 'seating')), 'Add or move some seats indoors. At Oda’s it’s all free, and a bench seats two.'], [any >= GUESTS, `Seats for ${any} so far. She has asked nine.`], [n >= GUESTS, `Only ${n} of them can reach a table. Move the others closer, or add a small table.`]]);
      },
      then: [{ do: 'run', fn: (g) => { const p = places(odas(g.store.state)); setVars(g, ID, { mixed: new Set(p.map((i) => `${i.def}/${i.look.c[0]}`)).size > 2 }); } }, { do: 'step', step: 'end' }],
      marker: () => ({ house: HOUSE }),
    },
    {
      id: 'picnic', phase: 1, task: 'Lay a picnic out on Oda’s deck', talk: { with: 'oda', start: 'again' }, tool: () => ({ mode: 'decorate', args: { house: HOUSE } }),
      goal: (game) => { const p = picnic(game.store.state); return checklist([[p.rugs.length >= 2, `Two rugs for people to sit on. ${p.rugs.length} so far.`], [p.low, 'Something low to stand the teapot on, such as a coffee table.'], [p.tree || p.porch, 'Some shade: a tree or a tall plant, or a porch from the Build screen.']]); },
      then: [{ do: 'run', fn: (g) => { const p = picnic(g.store.state); setVars(g, ID, { colour: colourWord(p.rugs[0]?.look.c[0] ?? 'cream'), porch: !p.tree }); } }, { do: 'step', step: 'end' }],
      marker: () => ({ house: HOUSE }),
    },
    { id: 'whistle', phase: 1, task: 'Ask Mara if she owns a whistle', talk: { with: 'mara', start: 'whistle' }, marker: () => ({ resident: 'mara' }) },
    { id: 'end', phase: 2, task: 'Hear how the tea went', talk: { with: 'oda', start: 'end' }, marker: () => ({ house: HOUSE, resident: 'oda' }) },
  ],
  talk: [
    {
      id: 'hello', to: 'count', effects: [noteItems(ID, odas), { do: 'run', fn: (g) => setVars(g, ID, { chairs: SAY[seatCount(all(odas(g.store.state)).filter((i) => isA(i, 'seating')))] ?? 'eight, at a squeeze' }) }], lines: [
        { who: 'oda', text: 'I’ve asked nine people to tea on Thursday.' },
        { who: 'player', text: 'That’s lovely.' },
        { who: 'oda', text: 'It’s a catastrophe. I asked nine so that four would come. They’ve all said yes.', mood: 'tired' },
      ],
    },
    {
      id: 'count', lines: [{ who: 'oda', text: 'I’ve chairs for {chairs}. I bring my own, which helps, but only me.' }],
      choices: [
        { id: 'inside', text: 'We’ll find you seats for nine', icon: 'armchair', tone: 'primary', answer: 'inside', to: 'inside' },
        { id: 'picnic', text: 'Call it a picnic. Nobody needs a chair', icon: 'rug', tone: 'warm', answer: 'picnic', to: 'picnic' },
        { id: 'sittings', text: 'Two sittings, like a railway', icon: 'flag', tone: 'plain', answer: 'sittings', to: 'sittings' },
      ],
    },
    { id: 'inside', effects: [{ do: 'lend', house: HOUSE, on: true }, { do: 'step', step: 'inside' }, openTool], lines: [{ who: 'oda', text: 'All of them sitting, and all of them able to reach a table. A person left holding a saucer goes home early.' }] },
    { id: 'picnic', effects: [{ do: 'lend', house: HOUSE, on: true }, { do: 'step', step: 'picnic' }, openTool], lines: [{ who: 'oda', text: 'Rugs, something low for the pot, and a bit of shade. I’ll sit at the edge, above it all, like a lifeguard.', mood: 'happy' }] },
    { id: 'sittings', effects: [{ do: 'step', step: 'whistle' }], lines: [
      { who: 'player', text: 'First sitting at three. Second sitting at four.' },
      { who: 'oda', text: 'And if they won’t go?' },
      { who: 'player', text: 'Somebody blows a whistle.' },
      { who: 'oda', text: 'I’ve never wanted anything so much in my life. Find me a whistle.', mood: 'happy' },
    ] },
    { id: 'again', lines: [{ who: 'oda', text: 'Two of them have asked if they can bring anything. One of them meant a husband.' }], choices: [
      { id: 'on', text: 'There’ll be space for him', icon: 'tick', tone: 'primary', effects: [openTool] },
      { id: 'inside', text: 'Let’s seat them all indoors', icon: 'armchair', tone: 'warm', when: (s) => answerOf(s, ID) !== 'inside', answer: 'inside', to: 'inside' },
      { id: 'picnic', text: 'Let’s make it a picnic', icon: 'rug', tone: 'warm', when: (s) => answerOf(s, ID) !== 'picnic', answer: 'picnic', to: 'picnic' },
      { id: 'sittings', text: 'Two sittings. And a whistle', icon: 'flag', tone: 'plain', answer: 'sittings', to: 'sittings' },
    ] },
    { id: 'whistle', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'player', text: 'Have you got a whistle, Mara?' },
      { who: 'mara', text: 'Three. There’s loud, there’s very loud, and there’s one that only upsets the heron.' },
      { who: 'player', text: 'It’s for Oda.' },
      { who: 'mara', text: 'Oh. She’d better have all three, then.', mood: 'happy' },
    ] },
    { id: 'end', lines: [], go: (s) => { const v = varsOf(s, ID), a = answerOf(s, ID) ?? 'sittings'; return a === 'inside' ? (v.mixed ? 'inside-mixed' : 'inside-match') : a === 'picnic' ? 'end-picnic' : 'end-sittings'; } },
    { id: 'inside-match', to: 'bye', lines: [{ who: 'oda', text: 'Nine places, and all of them on speaking terms. It looked so well organised that Finn wiped his feet.', mood: 'happy' }] },
    { id: 'inside-mixed', to: 'bye', lines: [{ who: 'oda', text: 'Nine places, and hardly two of them related. It looked like an argument. It was a splendid tea.', mood: 'happy' }] },
    { id: 'end-picnic', lines: [{ who: 'oda', text: 'Finn lay down on the {colour} rug to look at the weather. He’s still there. We’ve been putting cups on him.', mood: 'happy' }], go: (s) => (varsOf(s, ID).porch ? 'picnic-porch' : 'picnic-tree') },
    { id: 'picnic-tree', to: 'bye', lines: [{ who: 'oda', text: 'Theo sat in the shade and thanked it. Out loud. By name.' }] },
    { id: 'picnic-porch', to: 'bye', lines: [{ who: 'oda', text: 'And a porch over us, in case of rain. It didn’t dare.' }] },
    { id: 'end-sittings', to: 'bye', lines: [{ who: 'oda', text: 'The first sitting wouldn’t leave, so the second sitting sat on them. I blew all three. The heron’s gone to live behind the ferry.', mood: 'happy' }] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, ID, { [END]: answerOf(g.store.state, ID) ?? 'inside' }) }, thank(ID, 'oda', 12)], lines: [
      { who: 'oda', text: 'Eleven came, in the end. You can’t rely on people. It’s what I like about them.' },
      { who: 'oda', text: 'This was the paper on my old landing. I kept a roll by, in case I ever met somebody who needed it.' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 110 }, { do: 'unlock', key: 'wallStyle:scallop' }],
  rewardText: 'Oda’s scallop wallpaper, off a landing of some history. 110 shells.',
});

smallTalk(
  { id: `${ID}.thursday`, who: 'oda', lines: ['You’ll come on Thursday?', 'How many will there be?', 'I’ve stopped asking. It only encourages them.'], when: (s) => typeof s.facts[END] === 'string' },
  { id: `${ID}.whistle`, who: 'finn', lines: ['Oda blew a whistle at me.', 'Were you in her chair?', 'I was in the second sitting. I’m not a natural second sitting.'], when: (s) => s.facts[END] === 'sittings' },
);
habits({ id: `${ID}.thursday`, who: ['theo', 'wren'], act: 'tea', from: 900, to: 980, house: () => HOUSE, when: (s) => typeof s.facts[END] === 'string', minutes: 70, days: (d) => d % 7 === 3 });
