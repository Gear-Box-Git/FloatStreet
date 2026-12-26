import type { Game } from '@/core/game';
import type { GameState, PlacedItem } from '@/core/types';
import { items } from '@/data/defs';
import { quests } from '@/quests/contracts';
import { all, answerOf, checklist, colourWord, homeOf, isA, openTool, outfitOf, remember, setFacts, setVars, thank, varsOf } from '@/quests/goals';

const ID = 'pip-museum';
const holds = (i: PlacedItem) => isA(i, 'storage') || /shelf|cabinet|bookcase/.test(`${i.def} ${items.get(i.def).name.toLowerCase()}`);
const shelves = (s: Readonly<GameState>) => all(homeOf(s)).filter(holds);
const sign = (i: PlacedItem) => `${i.id}/${i.look.c.join()}/${i.look.print}`;
/** Shelves that are new, or newly painted. The museum may not look like a cupboard. */
const museums = (s: Readonly<GameState>) => { const was = String(varsOf(s, ID).shelves ?? '').split('|'); return shelves(s).filter((i) => !was.includes(sign(i))); };
const painted = (i: PlacedItem) => { const d = items.get(i.def).look; return i.look.c.some((c, k) => c !== d.c[k]) || i.look.print !== d.print; };
const dressed = (s: Readonly<GameState>) => { const o = outfitOf(s, 'pip'); return JSON.stringify([o.hat, o.scarf, o.coat, o.glasses]); };

quests.add({
  id: ID, title: 'Forty-one things', kind: 'favour', giver: 'pip', order: 6, visitors: ['pip'],
  summary: 'Pip is on your deck with a very full bucket',
  when: (s) => s.facts['oda.home'] === true,
  answers: [
    { id: 'shelf', label: 'Open a museum', designed: true, legacy: 'Pip comes to dust the museum.' },
    { id: 'wear', label: 'Wear the best bit', designed: true, legacy: 'Pip has a signature look.' },
    { id: 'swap', label: 'Swap it on the jetty', designed: false, legacy: 'Pip owns one excellent jar.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Look in Pip’s bucket', talk: { with: 'pip', start: 'hello' }, marker: () => ({ resident: 'pip' }) },
    {
      id: 'shelf', phase: 1, task: 'Give Pip’s collection a shelf, in a colour that isn’t boring', talk: { with: 'pip', start: 'again' }, tool: () => ({ mode: 'decorate' }),
      goal: (game) => { const s = game.store.state, m = museums(s); return checklist([[m.length > 0, 'Add a shelf or a cabinet, or paint one you have.'], [m.some(painted), 'Paint it. Pip says brown is not a museum colour.']]); },
      then: [{ do: 'run', fn: (g) => { const m = museums(g.store.state).find(painted); if (m) setVars(g, ID, { colour: colourWord(m.look.c[0]) }); } }, { do: 'step', step: 'end' }],
    },
    {
      id: 'wear', phase: 1, task: 'Dress Pip like a famous explorer', talk: { with: 'pip', start: 'again' }, tool: () => ({ mode: 'dress', args: { resident: 'pip' } }),
      goal: (game) => { const s = game.store.state, o = outfitOf(s, 'pip'); return checklist([[!!(o.hat || o.scarf || o.coat || o.glasses), 'Explorers have a hat, a scarf, a coat or some glasses.'], [dressed(s) !== varsOf(s, ID).wore, 'Something new, that shows from far away.']]); },
      then: [{ do: 'run', fn: (g) => setVars(g, ID, { hat: !!outfitOf(g.store.state, 'pip').hat }) }, { do: 'step', step: 'end' }],
      marker: () => ({ resident: 'pip' }),
    },
    { id: 'end', phase: 2, task: 'See what Pip thinks', talk: { with: 'pip', start: 'end' }, marker: () => ({ resident: 'pip' }) },
  ],
  talk: [
    {
      id: 'hello', effects: [remember(ID, 'shelves', (s) => shelves(s).map(sign).join('|')), remember(ID, 'wore', dressed)], lines: [
        { who: 'pip', text: 'I’ve got forty-one things. Theo says they have to live somewhere that isn’t his boots.' },
        { who: 'pip', text: 'This one’s glass. This one’s a hinge. This one used to be alive, but it’s fine.', mood: 'happy' },
      ],
      choices: [
        { id: 'shelf', text: 'This should be in a museum', icon: 'shelf', tone: 'primary', answer: 'shelf', to: 'shelf' },
        { id: 'wear', text: 'A collector needs an outfit', icon: 'hat', tone: 'warm', answer: 'wear', to: 'wear' },
        { id: 'swap', text: 'Swap some for something better', icon: 'box', tone: 'plain', answer: 'swap', to: 'swap' },
      ],
    },
    { id: 'shelf', effects: [{ do: 'step', step: 'shelf' }, openTool], lines: [{ who: 'pip', text: 'A museum? In your house? With opening times?', mood: 'surprised' }, { who: 'pip', text: 'It can’t be brown. Boots are brown.' }] },
    { id: 'wear', effects: [{ do: 'step', step: 'wear' }, openTool], lines: [{ who: 'pip', text: 'So people see me coming and go “that’s the one with the hinge”. Yes. Do that.', mood: 'happy' }] },
    { id: 'swap', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'pip', text: 'Swap them? With who?' },
      { who: 'player', text: 'The ferry gets in at four. Sailors have pockets.' },
      { who: 'pip', text: 'POCKETS. Back in a minute.', mood: 'surprised' },
    ] },
    { id: 'again', lines: [{ who: 'pip', text: 'It’s forty-three now. I went for a paddle while you were thinking.' }], choices: [
      { id: 'on', text: 'Nearly ready', icon: 'star', tone: 'primary', effects: [openTool] },
      { id: 'shelf', text: 'Let’s make a museum instead', icon: 'shelf', tone: 'warm', when: (s) => answerOf(s, ID) !== 'shelf', answer: 'shelf', to: 'shelf' },
      { id: 'wear', text: 'Let’s find you an outfit instead', icon: 'hat', tone: 'warm', when: (s) => answerOf(s, ID) !== 'wear', answer: 'wear', to: 'wear' },
      { id: 'swap', text: 'You could swap them for something', icon: 'box', tone: 'plain', answer: 'swap', to: 'swap' },
    ] },
    { id: 'end', lines: [], go: (s) => (answerOf(s, ID) === 'wear' ? (varsOf(s, ID).hat ? 'wear-hat' : 'wear-other') : `end-${answerOf(s, ID) ?? 'shelf'}`) },
    { id: 'end-shelf', to: 'bye', lines: [{ who: 'pip', text: 'It’s so {colour}. The hinge goes at the front. Tickets are one shell, but you live here, so you’re staff.', mood: 'happy' }] },
    { id: 'wear-hat', to: 'bye', lines: [{ who: 'pip', text: 'I put the hinge in the hat. Nobody can see it. That’s how you know it’s valuable.', mood: 'happy' }] },
    { id: 'wear-other', to: 'bye', lines: [{ who: 'pip', text: 'A man on the ferry saluted me. I saluted back and dropped the hinge, but it’s fine, I got it.', mood: 'happy' }] },
    { id: 'end-swap', to: 'bye', lines: [{ who: 'pip', text: 'I swapped forty things for one jar. It’s a really big jar. I kept the hinge, obviously.', mood: 'happy' }] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, ID, { 'museum.end': answerOf(g.store.state, ID) ?? 'shelf' }) }, thank(ID, 'pip', 12)], lines: [
      { who: 'pip', text: 'You can have these. I’ve got loads. I know where they come out.' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 110 }, { do: 'unlock', key: 'print:fish' }],
  rewardText: 'Pip’s Shoal print, and a wet handful of 110 shells.',
});
