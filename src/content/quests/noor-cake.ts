import type { Game } from '@/core/game';
import type { ClothingLayer, GameState } from '@/core/types';
import { quests } from '@/quests/contracts';
import { all, answerOf, checklist, colourWord, freshItems, homeOf, isA, lookSign, noteItems, onTopOf, openTool, outfitFor, placeOf, remember, setFacts, setVars, thank, theme, varsOf } from '@/quests/goals';
import { smallTalk } from '@/quests/legacy';

const ID = 'noor-cake', END = `${ID}.end`, SHOWN: ClothingLayer[] = ['dress', 'coat', 'top', 'scarf', 'hat', 'legs', 'shoes', 'glasses'];
/** Tables with something on, and the colour most of it shares. The best disguised first. */
const spreads = (s: Readonly<GameState>) => {
  const h = homeOf(s), now = new Set(freshItems(s, ID, h).map((i) => i.id));
  return all(h).filter((t) => isA(t, 'tables')).map((t) => { const on = onTopOf(h, t); return { t, on, alike: theme(on.map((i) => i.look)), fresh: on.some((i) => now.has(i.id)) }; })
    .filter((q) => q.fresh).sort((a, b) => Math.min(b.on.length, 3) + b.alike.count / 9 - Math.min(a.on.length, 3) - a.alike.count / 9);
};
/** What she has laid out for parties that is not what she bakes in, the most noticeable first. */
const finery = (s: Readonly<GameState>): ClothingLayer[] => {
  const p = outfitFor(s, 'noor', 'party'), e = outfitFor(s, 'noor', 'everyday'), was = String(varsOf(s, ID).party ?? '').split('|');
  return SHOWN.filter((l) => { const q = p?.[l], d = e?.[l]; return !!q && !was.includes(partSign(l, q)) && (!d || partSign(l, q) !== partSign(l, d)); });
};
const partSign = (l: ClothingLayer, p: { def: string; look: Parameters<typeof lookSign>[0] }) => `${l}=${p.def}/${lookSign(p.look)}`;

quests.add({
  id: ID, title: 'The size of the captain', kind: 'favour', giver: 'noor', order: 23, visitors: ['noor', 'wren'],
  summary: 'Noor is on your deck, standing in front of something',
  when: (s) => s.facts['oda.home'] === true,
  answers: [
    { id: 'table', label: 'A table all one colour', designed: true, legacy: 'There is still some cake.' },
    { id: 'escort', label: 'Noor, in her party best', designed: true, legacy: 'Noor has been clapped, and thinks about it.' },
    { id: 'small', label: 'A very small cake', designed: false, legacy: 'Noor is working on a smaller one.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Noor what’s behind her', talk: { with: 'noor', start: 'hello' }, marker: () => ({ resident: 'noor' }) },
    {
      id: 'table', phase: 1, task: 'Lay a table all in one colour, to hide a cake on', talk: { with: 'noor', start: 'again' }, tool: () => ({ mode: 'decorate' }),
      goal: (game) => { const t = spreads(game.store.state)[0], n = t?.on.length ?? 0, k = t?.alike.count ?? 0; return checklist([[n >= 3, `Put three things or more on one table. ${n} so far.`], [n > 0 && k === n, `Everything on it has to share a colour. ${k} of ${n} do.`]]); },
      then: [{ do: 'run', fn: (g) => { const t = spreads(g.store.state)[0]; if (t) setVars(g, ID, { colour: colourWord(t.alike.colour), deck: placeOf(t.t) === 'deck' }); } }, { do: 'step', step: 'end' }],
    },
    {
      id: 'escort', phase: 1, task: 'Dress Noor for a party', talk: { with: 'noor', start: 'again' }, tool: () => ({ mode: 'dress', args: { resident: 'noor' } }),
      goal: (game) => { const s = game.store.state, n = finery(s).length; return checklist([[!!outfitFor(s, 'noor', 'party'), 'At the top of her wardrobe, change Everyday to Party.'], [n >= 1, 'Pick her something she would never bake in.'], [n >= 2, 'And one more new thing, to finish it off.']]); },
      then: [{ do: 'run', fn: (g) => { const s = g.store.state, l = finery(s)[0], p = l && outfitFor(s, 'noor', 'party')?.[l]; if (p) setVars(g, ID, { colour: colourWord(p.look.c[0]), dress: l === 'dress' }); } }, { do: 'step', step: 'end' }],
      marker: () => ({ resident: 'noor' }),
    },
    { id: 'end', phase: 2, task: 'Hear about the captain’s party', talk: { with: 'noor', start: 'end' }, marker: () => ({ resident: 'noor' }) },
  ],
  talk: [
    {
      id: 'hello', effects: [noteItems(ID), remember(ID, 'party', (s) => { const p = outfitFor(s, 'noor', 'party'); return p ? SHOWN.flatMap((l) => (p[l] ? [partSign(l, p[l]!)] : [])).join('|') : ''; })], lines: [
        { who: 'noor', text: 'Don’t look behind me.' },
        { who: 'player', text: 'Is that a cake?' },
        { who: 'noor', text: 'The ferry captain’s sixty tomorrow. I made a slice for every year. Then I put them together, and it’s the size of the captain.' },
        { who: 'wren', text: 'It’s a surprise. I’ve told everyone.' },
        { who: 'noor', text: 'Where do you hide something the size of a captain, {me}?', mood: 'tired' },
      ],
      choices: [
        { id: 'table', text: 'On a table where everything matches it', icon: 'table', tone: 'primary', answer: 'table', to: 'table' },
        { id: 'escort', text: 'Behind you, dressed to be looked at', icon: 'tee', tone: 'warm', answer: 'escort', to: 'escort' },
        { id: 'small', text: 'What about a very small cake?', icon: 'star', tone: 'plain', answer: 'small', to: 'small' },
      ],
    },
    { id: 'table', effects: [{ do: 'step', step: 'table' }, openTool], lines: [{ who: 'noor', text: 'You do the table, all one colour, and I’ll ice it to match. It’ll just look like more table.', mood: 'happy' }] },
    { id: 'escort', effects: [{ do: 'step', step: 'escort' }, openTool], lines: [
      { who: 'noor', text: 'So I have to dazzle. I’ve never dazzled. I’ve been shiny, near an oven.' },
      { who: 'wren', text: 'Party best. I’ll hold the mirror. I have one on me.', mood: 'happy' },
    ] },
    { id: 'small', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'noor', text: 'How small?' },
      { who: 'player', text: 'One mouthful.' },
      { who: 'noor', text: '…I could put everything I know into one mouthful.', mood: 'surprised' },
    ] },
    { id: 'again', lines: [{ who: 'noor', text: 'The captain walked past. I said it was a wardrobe. The captain said it was a lovely wardrobe.', mood: 'tired' }], choices: [
      { id: 'on', text: 'Keep saying wardrobe. Nearly there', icon: 'tick', tone: 'primary', effects: [openTool] },
      { id: 'table', text: 'Let’s hide it on a matching table', icon: 'table', tone: 'warm', when: (s) => answerOf(s, ID) !== 'table', answer: 'table', to: 'table' },
      { id: 'escort', text: 'Let’s dress you up instead', icon: 'tee', tone: 'warm', when: (s) => answerOf(s, ID) !== 'escort', answer: 'escort', to: 'escort' },
      { id: 'small', text: 'Or start again. Very small', icon: 'star', tone: 'plain', answer: 'small', to: 'small' },
    ] },
    { id: 'end', lines: [], go: (s) => { const v = varsOf(s, ID), a = answerOf(s, ID) ?? 'small'; return a === 'table' ? (v.deck ? 'table-deck' : 'table-in') : a === 'escort' ? (v.dress ? 'escort-dress' : 'escort-other') : 'end-small'; } },
    { id: 'table-in', to: 'bye', lines: [{ who: 'noor', text: 'The captain put a cup down on it. On the cake. Said, “What a lot of {colour},” and then everybody jumped out.', mood: 'happy' }] },
    { id: 'table-deck', to: 'bye', lines: [{ who: 'noor', text: 'The captain saw all that {colour} from the wheelhouse, and came over to ask where you got such a big table.', mood: 'happy' }] },
    { id: 'escort-dress', to: 'bye', lines: [{ who: 'noor', text: 'I came in wearing the {colour} dress and the captain stood up. Nobody saw the cake. I had to point at it.', mood: 'happy' }] },
    { id: 'escort-other', to: 'bye', lines: [{ who: 'noor', text: 'I came in, all {colour}, and somebody clapped. I looked behind me. There was only cake.', mood: 'happy' }] },
    { id: 'end-small', to: 'bye', lines: [{ who: 'noor', text: 'The captain ate it, stood still for two minutes, and turned the ferry round to come and tell me. Everybody was late.', mood: 'happy' }] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, ID, { [END]: answerOf(g.store.state, ID) ?? 'table' }) }, thank(ID, 'noor', 12)], lines: [
      { who: 'wren', text: 'Nobody told the captain. I asked everybody, twice, in front of the captain.' },
      { who: 'noor', text: 'There’s plenty of the big one left. Take a tier. And take the bakery’s old floor. It’s very good about icing.' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 100 }, { do: 'unlock', key: 'floorStyle:check' }],
  rewardText: 'Noor’s chequerboard floor, which is very good about icing. 100 shells.',
});

smallTalk(
  { id: `${ID}.tier`, lines: ['I’ve found another tier.', 'Of the captain’s cake?', 'It was behind the first four.'], when: (s) => s.facts[END] === 'table' || s.facts[END] === 'escort' },
  { id: `${ID}.clap`, who: 'noor', lines: ['Somebody clapped me once.', 'When you brought the cake in?', 'I’ve worked out it was Finn. I still count it.'], when: (s) => s.facts[END] === 'escort' },
  { id: `${ID}.small`, who: 'noor', lines: ['I’m working on a smaller one.', 'Smaller than a mouthful?', 'It’s more of a thought.'], when: (s) => s.facts[END] === 'small' },
);
