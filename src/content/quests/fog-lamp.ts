import type { Game } from '@/core/game';
import type { GameState, PlacedItem } from '@/core/types';
import { quests } from '@/quests/contracts';
import { answerOf, apart, checklist, colourWord, freshItems, homeOf, isA, isDone, isLoud, livesHere, lookSign, noteItems, openTool, placeOf, remember, setFacts, setVars, thank, varsOf } from '@/quests/goals';
import { habits, smallTalk } from '@/quests/legacy';
import { junoAshore } from '@/sim/street';

const ID = 'fog-lamp', END = `${ID}.end`, MANY = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
const lamps = (s: Readonly<GameState>): PlacedItem[] => freshItems(s, ID, homeOf(s)).filter((i) => placeOf(i) === 'deck' && isA(i, 'lights'));
const spread = (s: Readonly<GameState>): number => { const h = homeOf(s), l = lamps(s); return Math.max(0, ...l.flatMap((a) => l.map((b) => apart(h, a, b)))); };
const front = (s: Readonly<GameState>) => homeOf(s).exterior.sidingLook;

quests.add({
  id: ID, title: 'Thick as soup', kind: 'favour', giver: 'juno', order: 18, visitors: ['juno'],
  summary: 'Juno is on your deck, listening to the fog',
  when: (s) => s.facts['oda.home'] === true && isDone(s, 'lost-luggage'),
  answers: [
    { id: 'lights', label: 'Lamps along the deck', designed: true, legacy: 'The captain blows kisses at your lamps.' },
    { id: 'front', label: 'A front that shouts', designed: true, legacy: 'Your house is on the chart, as “Loud”.' },
    { id: 'pots', label: 'Bang a pot', designed: false, legacy: 'Oda keeps the jam pan polished.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Juno where the ferry is', talk: { with: 'juno', start: 'hello' }, marker: () => ({ resident: 'juno' }) },
    {
      id: 'lights', phase: 1, task: 'Put three lamps out along your deck', talk: { with: 'juno', start: 'again' }, tool: () => ({ mode: 'decorate' }),
      goal: (game) => { const s = game.store.state, n = lamps(s).length; return checklist([[n >= 3, `Three lamps or more, new or moved, out on the deck. ${n} so far.`], [spread(s) >= 3, 'Spread them out, so it doesn’t look like one big lamp.']]); },
      then: [{ do: 'run', fn: (g) => { const l = lamps(g.store.state), c = colourWord(l[0]?.look.c[0] ?? 'cream'); setVars(g, ID, { count: MANY[l.length] ?? 'Dozens of', colour: c, alike: l.every((i) => colourWord(i.look.c[0]) === c) }); } }, { do: 'step', step: 'end' }],
    },
    {
      id: 'front', phase: 1, task: 'Paint the front so it shows through fog', talk: { with: 'juno', start: 'again' }, tool: () => ({ mode: 'build' }),
      goal: (game) => { const s = game.store.state, l = front(s); return checklist([[lookSign(l) !== varsOf(s, ID).front, 'Under Walls, choose the outside and give it a new colour.'], [isLoud(l.c[0]), 'Louder. Fog has plenty of white and grey already.']]); },
      then: [{ do: 'run', fn: (g) => { const l = front(g.store.state); setVars(g, ID, { colour: colourWord(l.c[0]), print: !!l.print }); } }, { do: 'step', step: 'end' }],
      marker: (s) => ({ house: s.player.house }),
    },
    { id: 'pots', phase: 1, task: 'Ask Oda about her loudest pot', talk: { with: 'oda', start: 'oda' }, marker: () => ({ house: 'oda-house', resident: 'oda' }) },
    { id: 'end', phase: 2, task: 'See if Juno has got her ferry back', talk: { with: 'juno', start: 'end' }, marker: () => ({ resident: 'juno' }) },
  ],
  talk: [
    {
      id: 'hello', effects: [noteItems(ID), remember(ID, 'front', (s) => lookSign(front(s)))], lines: [
        { who: 'player', text: 'Was that the ferry’s horn?' },
        { who: 'juno', text: 'Depends. Which way did it come from?' },
        { who: 'player', text: 'Sort of… all of them.' },
        { who: 'juno', text: 'That’s her. We’ve asked the same buoy for directions three times. It’s started to sound tired.' },
        { who: 'juno', text: 'I’ve rowed ahead to find the harbour. Now they want something to aim at that isn’t a cloud.' },
      ],
      choices: [
        { id: 'lights', text: 'Lamps, all along our deck', icon: 'lamp', tone: 'primary', answer: 'lights', to: 'lights' },
        { id: 'front', text: 'Paint our front something very loud', icon: 'brush', tone: 'warm', answer: 'front', to: 'front' },
        { id: 'pots', text: 'Everybody bang a pot', icon: 'pot', tone: 'plain', answer: 'pots', to: 'pots' },
      ],
    },
    { id: 'lights', effects: [{ do: 'step', step: 'lights' }, openTool], lines: [{ who: 'juno', text: 'Three at least, and spread out. One lamp’s a star. Two’s another boat. Three’s somebody’s house.', mood: 'happy' }] },
    { id: 'front', effects: [{ do: 'step', step: 'front' }, openTool], lines: [{ who: 'juno', text: 'Go for something fog hasn’t got. It’s got white. It’s got every grey there is. It’s never once been orange.', mood: 'happy' }] },
    { id: 'pots', effects: [{ do: 'step', step: 'pots' }], lines: [
      { who: 'juno', text: 'Noise. Good. I’ve a whistle, but I’ve run out of puff. Who’s got the loudest pot?' },
      { who: 'player', text: 'Oda. It won’t even be close.' },
    ] },
    { id: 'again', lines: [{ who: 'juno', text: 'She’s just gone past again. I heard the captain say sorry to the buoy.' }], choices: [
      { id: 'on', text: 'Tell her to hang on', icon: 'tick', tone: 'primary', effects: [openTool] },
      { id: 'lights', text: 'Let’s try lamps instead', icon: 'lamp', tone: 'warm', when: (s) => answerOf(s, ID) !== 'lights', answer: 'lights', to: 'lights' },
      { id: 'front', text: 'Let’s paint the front instead', icon: 'brush', tone: 'warm', when: (s) => answerOf(s, ID) !== 'front', answer: 'front', to: 'front' },
      { id: 'pots', text: 'Never mind that. Bang a pot', icon: 'pot', tone: 'plain', answer: 'pots', to: 'pots' },
    ] },
    { id: 'oda', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'player', text: 'The ferry’s lost in the fog. We need you to bang a pot.' },
      { who: 'oda', text: 'Which pot?' },
      { who: 'player', text: 'The loudest.' },
      { who: 'oda', text: 'That’s the jam pan. It was my mother’s. She could call my father in from Iceland with it.' },
      { who: 'oda', text: 'Stand back. No, dear. Outside.', mood: 'happy' },
    ] },
    { id: 'end', lines: [], go: (s) => { const v = varsOf(s, ID), a = answerOf(s, ID) ?? 'pots'; return a === 'lights' ? (v.alike ? 'lights-alike' : 'lights-mixed') : a === 'front' ? (v.print ? 'front-print' : 'front-plain') : 'end-pots'; } },
    { id: 'lights-alike', to: 'bye', lines: [{ who: 'juno', text: '{count} lamps, all {colour}. Captain said, “That’s no star. That’s somebody who’s thought about it.”', mood: 'happy' }] },
    { id: 'lights-mixed', to: 'bye', lines: [{ who: 'juno', text: 'All different colours! Captain took it for a party and sped up.', mood: 'happy' }] },
    { id: 'front-plain', to: 'bye', lines: [{ who: 'juno', text: 'Captain said the fog had turned {colour}. I said that’s a house. Aim near it.', mood: 'happy' }] },
    { id: 'front-print', to: 'bye', lines: [{ who: 'juno', text: 'Captain said, “I’ve never met a fog with a pattern on it,” and turned left. That’s navigation, that is.', mood: 'happy' }] },
    { id: 'end-pots', to: 'bye', lines: [{ who: 'juno', text: 'They steered for the jam pan. Captain says it’s the first time a ferry’s been called in for its tea.', mood: 'happy' }] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, ID, { [END]: answerOf(g.store.state, ID) ?? 'lights' }) }, thank(ID, 'juno', 12)], lines: [
      { who: 'juno', text: 'Then the fog lifted, and she was four feet from the jetty. Had been since lunch.' },
      { who: 'juno', text: 'Captain would like that kept between us and the buoy. Have a porthole. Then you can tell us when we’ve arrived.' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 100 }, { do: 'unlock', key: 'opening:win-round' }],
  rewardText: 'A round window off the old ferry, for seeing who’s lost. 100 shells.',
});

smallTalk(
  { id: `${ID}.kiss`, who: 'juno', lines: ['Captain blew a kiss at your deck last night.', 'At me?', 'At the lamps. You were in the way.'], when: (s, _a, b) => s.facts[END] === 'lights' && b.home === s.player.house },
  { id: `${ID}.loud`, who: 'juno', lines: ['They’ve put your house on the chart.', 'What does it say?', '“Loud.” With a little anchor.'], when: (s, _a, b) => s.facts[END] === 'front' && b.home === s.player.house },
  { id: `${ID}.pan`, who: 'oda', lines: ['I’ve polished the jam pan.', 'Is there fog coming?', 'There’s always fog coming, dear. Somewhere.'], when: (s) => s.facts[END] === 'pots' },
);
habits({ id: `${ID}.call`, who: ['juno'], act: 'tea', from: 980, to: 1060, house: (s) => s.player.house, when: (s) => typeof s.facts[END] === 'string' && !livesHere(s, 'juno') && junoAshore(s), minutes: 45, days: (d) => d % 4 === 0 });
