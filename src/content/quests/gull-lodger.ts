import type { Game } from '@/core/game';
import type { GameState, PlacedItem } from '@/core/types';
import { items } from '@/data/defs';
import { quests, type Effect } from '@/quests/contracts';
import { answerOf, checklist, colourWord, freshItems, homeOf, isA, isLoud, livesHere, lookSign, noteItems, onTopOf, openTool, placeOf, near, remember, setFacts, setVars, thank, varsOf } from '@/quests/goals';
import { smallTalk } from '@/quests/legacy';
import { shortName } from '@/sim/words';

const ID = 'gull-lodger', END = `${ID}.end`, CLAUSE = `${ID}.clause`;
const roof = (s: Readonly<GameState>) => homeOf(s).exterior.roofLook;
/** Flat places to land on deck, and what a gull would think of them. The most desirable first. */
const perches = (s: Readonly<GameState>) => {
  const h = homeOf(s), { w, d } = h.raft;
  return freshItems(s, ID, h).filter((i) => placeOf(i) === 'deck' && (items.get(i.def).top ?? 0) > 0.3).map((it: PlacedItem) => {
    const on = onTopOf(h, it);
    return { it, water: Math.min(it.x, it.z, w - it.x, d - it.z) < 1.6, on: on.length, lamp: [...on, ...near(h, it, 1.8)].some((i) => isA(i, 'lights')) };
  }).sort((a, b) => Number(b.water) * 2 + Math.min(b.on, 1) - Number(a.water) * 2 - Math.min(a.on, 1));
};
const clause = (value: string): Effect[] => [{ do: 'set', key: 'clause', value }, { do: 'fact', key: CLAUSE, value }, { do: 'step', step: 'witness' }];

quests.add({
  id: ID, title: 'The lodger on the roof', kind: 'favour', giver: 'ellis', order: 26,
  summary: 'Ellis is holding a spoon that isn’t ours',
  when: (s) => s.facts['oda.home'] === true && livesHere(s, 'ellis') && livesHere(s, 'mara'),
  answers: [
    { id: 'roof', label: 'An embarrassing roof', designed: true, legacy: 'The gull looks past the house now.' },
    { id: 'deck', label: 'A better address', designed: true, legacy: 'The gull lives on deck, and entertains.' },
    { id: 'terms', label: 'Agree terms', designed: false, legacy: 'The gull is a lodger, in writing.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Ellis about the spoon', talk: { with: 'ellis', start: 'hello' }, marker: () => ({ resident: 'ellis' }) },
    {
      id: 'roof', phase: 1, task: 'Give the roof colours a gull would avoid', talk: { with: 'ellis', start: 'again' }, tool: () => ({ mode: 'build' }),
      goal: (game) => { const s = game.store.state, l = roof(s); return checklist([[lookSign(l) !== varsOf(s, ID).roof, 'Under Roofs, repaint the roof.'], [isLoud(l.c[0]) || !!l.print, 'Bolder. A bright colour or a print, so it can’t blend in up there.']]); },
      then: [{ do: 'run', fn: (g) => { const l = roof(g.store.state); setVars(g, ID, { colour: colourWord(l.c[0]), print: !!l.print }); } }, { do: 'step', step: 'end' }],
      marker: (s) => ({ house: s.player.house }),
    },
    {
      id: 'deck', phase: 1, task: 'Set up a better address, down on the deck', talk: { with: 'ellis', start: 'again' }, tool: () => ({ mode: 'decorate' }),
      goal: (game) => { const p = perches(game.store.state)[0]; return checklist([[!!p, 'Something flat to land on, out on the deck. Any new table will do, or an old one moved.'], [!!p?.water, 'Closer to the water. A gull likes to see what it owns.'], [(p?.on ?? 0) > 0, 'Stand something on it. It’s a collector.']]); },
      then: [{ do: 'run', fn: (g) => { const p = perches(g.store.state)[0]; if (p) setVars(g, ID, { colour: colourWord(p.it.look.c[0]), thing: shortName(p.it.def), lamp: p.lamp }); } }, { do: 'step', step: 'end' }],
    },
    { id: 'witness', phase: 1, task: 'Get Mara to witness a gull', talk: { with: 'mara', start: 'witness' }, marker: () => ({ resident: 'mara' }) },
    { id: 'end', phase: 2, task: 'Ask Ellis how it took the news', talk: { with: 'ellis', start: 'end' }, marker: () => ({ resident: 'ellis' }) },
  ],
  talk: [
    {
      id: 'hello', effects: [noteItems(ID), remember(ID, 'roof', (s) => lookSign(roof(s)))], lines: [
        { who: 'ellis', text: 'You know that gull? It’s moved in. On our roof. It’s brought things.' },
        { who: 'player', text: 'What things?' },
        { who: 'ellis', text: 'Half a map, one glove and this spoon. I think the spoon’s a deposit.' },
        { who: 'ellis', text: 'It watched me tie my shoes this morning. I did them up wrong. I’ve been doing it for years.', mood: 'tired' },
      ],
      choices: [
        { id: 'roof', text: 'A roof no gull would be seen dead on', icon: 'roof', tone: 'primary', answer: 'roof', to: 'roof' },
        { id: 'deck', text: 'Offer it a better address', icon: 'table', tone: 'warm', answer: 'deck', to: 'deck' },
        { id: 'terms', text: 'Agree terms', icon: 'book', tone: 'plain', answer: 'terms', to: 'terms' },
      ],
    },
    { id: 'roof', effects: [{ do: 'step', step: 'roof' }, openTool], lines: [{ who: 'ellis', text: 'They dress to match a roof. Grey, black, a bit of white. Give it one it would have to explain to its mother.' }] },
    { id: 'deck', effects: [{ do: 'step', step: 'deck' }, openTool], lines: [{ who: 'ellis', text: 'Down here, then. Flat, near the water, and already furnished. I’d move, for that.' }] },
    { id: 'terms', lines: [
      { who: 'ellis', text: 'In writing?' },
      { who: 'player', text: 'It paid a deposit. It must be expecting something.' },
      { who: 'ellis', text: 'I’ll get my good pen. What’s clause one?', mood: 'happy' },
    ], choices: [
      { id: 'quiet', text: 'No shouting before six', icon: 'bed', tone: 'primary', effects: clause('quiet') },
      { id: 'rent', text: 'Rent. One spoon a week', icon: 'box', tone: 'warm', effects: clause('rent') },
      { id: 'look', text: 'It has to stop doing the look', icon: 'glasses', tone: 'plain', effects: clause('look') },
    ] },
    { id: 'again', lines: [{ who: 'ellis', text: 'It’s brought a second spoon. I think it’s furnishing.' }], choices: [
      { id: 'on', text: 'Leave it to me', icon: 'tick', tone: 'primary', effects: [openTool] },
      { id: 'roof', text: 'Let’s embarrass it off the roof', icon: 'roof', tone: 'warm', when: (s) => answerOf(s, ID) !== 'roof', answer: 'roof', to: 'roof' },
      { id: 'deck', text: 'Let’s offer it the deck', icon: 'table', tone: 'warm', when: (s) => answerOf(s, ID) !== 'deck', answer: 'deck', to: 'deck' },
      { id: 'terms', text: 'Let’s just agree terms', icon: 'book', tone: 'plain', answer: 'terms', to: 'terms' },
    ] },
    { id: 'witness', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'player', text: 'We need somebody to witness a gull.' },
      { who: 'mara', text: 'Has it read it?' },
      { who: 'player', text: 'It’s eaten page two.' },
      { who: 'mara', text: 'That’ll be the small print. Where do I sign?', mood: 'happy' },
    ] },
    { id: 'end', lines: [], go: (s) => { const v = varsOf(s, ID), a = answerOf(s, ID) ?? 'terms'; return a === 'roof' ? (v.print ? 'roof-print' : 'roof-plain') : a === 'deck' ? (v.lamp ? 'deck-lamp' : 'deck-plain') : `terms-${v.clause ?? 'quiet'}`; } },
    { id: 'roof-plain', to: 'bye', lines: [{ who: 'ellis', text: 'It took one look at all that {colour} and pretended it had been on its way somewhere else. I do that at parties.', mood: 'happy' }] },
    { id: 'roof-print', to: 'bye', lines: [{ who: 'ellis', text: 'It landed, saw what it was standing on, and left sideways. It took the spoon. I’m to forward the glove, I think.', mood: 'happy' }] },
    { id: 'deck-plain', to: 'bye', lines: [{ who: 'ellis', text: 'It’s moved in. It’s laid out the spoons in order of size. That {colour} {thing} has never looked so cared for.', mood: 'happy' }] },
    { id: 'deck-lamp', to: 'bye', lines: [{ who: 'ellis', text: 'It’s moved in. It’s got a sea view, a {colour} {thing} and its own lamp. I had to ask for my lamp.', mood: 'happy' }] },
    { id: 'terms-quiet', to: 'bye', lines: [{ who: 'ellis', text: 'It signed with a foot. Not a sound till six. Then it’s six o’clock, and it’s all been building up.', mood: 'happy' }] },
    { id: 'terms-rent', to: 'bye', lines: [{ who: 'ellis', text: 'It signed with a foot. It’s paid three weeks ahead. I’ve started to wonder whose spoons they are.', mood: 'happy' }] },
    { id: 'terms-look', to: 'bye', lines: [{ who: 'ellis', text: 'It signed with a foot. It’s stopped doing the look. It does a new one now, where it’s very disappointed. I miss the look.' }] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, ID, { [END]: answerOf(g.store.state, ID) ?? 'roof' }) }, thank(ID, 'ellis', 12)], lines: [
      { who: 'ellis', text: 'It walked across my notebook with wet feet. I was cross for a whole page. Then I thought, no, that’s wallpaper.' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 90 }, { do: 'unlock', key: 'print:gulls' }],
  rewardText: 'The Gulls print, from a wet original. 90 shells.',
});

smallTalk(
  { id: `${ID}.past`, who: 'ellis', lines: ['I saw the gull today.', 'How did it look?', 'Past me.'], when: (s) => s.facts[END] === 'roof' },
  { id: `${ID}.fork`, lines: ['The gull’s had visitors.', 'Did they stay long?', 'They brought a fork.'], when: (s, a) => s.facts[END] === 'deck' && a.home === s.player.house },
  { id: `${ID}.rent`, lines: ['The gull’s paid the rent.', 'What is it this week?', 'A ladle. I think that’s for two weeks.'], when: (s, a) => s.facts[CLAUSE] === 'rent' && a.home === s.player.house },
  { id: `${ID}.terms`, who: 'ellis', lines: ['The gull wants to look at the contract.', 'Which part?', 'It’s circling the bit about toast.'], when: (s) => s.facts[END] === 'terms' && s.facts[CLAUSE] !== 'rent' },
);
