import type { Game } from '@/core/game';
import type { GameState, House, PlacedItem, WornPiece } from '@/core/types';
import { itemBox } from '@/build/layout';
import { quests } from '@/quests/contracts';
import { all, answerOf, changedClothes, checklist, colourWord, dressFor, freshItems, homeOf, isA, isDone, isLoud, lightness, noteClothes, noteItems, openTool, setFacts, setVars, thank, varsOf, outfitOf } from '@/quests/goals';
import { habits, smallTalk } from '@/quests/legacy';
import { noorAbout } from '@/sim/street';

const ID = 'noor-dawn';
const RUN = 5;
const glows = (p?: WornPiece): boolean => !!p && (isLoud(p.look.c[0]) || lightness(p.look.c[0]) >= 0.6);
const biggest = (s: Readonly<GameState>) => { const o = outfitOf(s, 'noor'); return o.coat ?? o.dress ?? o.top; };
const shining = (s: Readonly<GameState>) => Object.values(outfitOf(s, 'noor')).filter((p) => glows(p)).length;
const lamps = (s: Readonly<GameState>): PlacedItem[] => all(homeOf(s)).filter((i) => isA(i, 'lights') && i.at.kind === 'deck');
/** Metres from the first light to the last. */
const reach = (h: House, l: PlacedItem[]) => { const b = l.map((i) => itemBox(h, i)); return Math.max(0, ...b.flatMap((p) => b.map((q) => Math.hypot(p.x - q.x, p.z - q.z)))); };
const lit = (s: Readonly<GameState>) => { const fresh = new Set(freshItems(s, ID, homeOf(s)).map((i) => i.id)); return lamps(s).filter((i) => fresh.has(i.id)).length; };
const ended = (...how: string[]) => (s: GameState) => how.includes(String(s.facts[`${ID}.end`]));

quests.add({
  id: ID, title: 'The end of the jetty', kind: 'favour', giver: 'noor', order: 10, visitors: ['noor', 'juno'],
  summary: 'Noor is on your deck, wringing out a sleeve',
  when: (s) => s.facts['oda.home'] === true && isDone(s, 'lost-luggage'),
  answers: [
    { id: 'wear', label: 'Clothes that show in the dark', designed: true, legacy: 'Noor can be seen from the ferry at three in the morning.' },
    { id: 'lights', label: 'Lights along your deck', designed: true, legacy: 'Noor steers home by your deck, and leaves buns.' },
    { id: 'ferry', label: 'Buns at six, not three', designed: false, legacy: 'Noor sleeps until five and doesn’t know what to do about it.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Noor why she’s wet', talk: { with: 'noor', start: 'hello' }, marker: () => ({ resident: 'noor' }) },
    {
      id: 'wear', phase: 1, task: 'Dress Noor to be seen in the dark', talk: { with: 'noor', start: 'again' }, tool: () => ({ mode: 'dress', args: { resident: 'noor' } }),
      goal: (game) => {
        const s = game.store.state, n = shining(s);
        return checklist([[changedClothes(s, ID, 'noor') && n >= 2, `Pale things, or loud ones. Three of them ought to do it. ${n} so far.`], [glows(biggest(s)), 'Start with the biggest thing she has on. That’s most of what there is to see.'], [n >= 3, `One more thing that shows in the dark. ${n} so far.`]]);
      },
      then: [{ do: 'run', fn: (g) => { const p = biggest(g.store.state); if (p) setVars(g, ID, { colour: colourWord(p.look.c[0]), loud: isLoud(p.look.c[0]) }); } }, { do: 'step', step: 'end' }],
      marker: () => ({ resident: 'noor' }),
    },
    {
      id: 'lights', phase: 1, task: 'String three lights out along your deck', talk: { with: 'noor', start: 'again' }, tool: () => ({ mode: 'decorate' }),
      goal: (game) => {
        const s = game.store.state, l = lamps(s), far = reach(homeOf(s), l);
        return checklist([[lit(s) >= 2, `New lights, out on the deck. ${lit(s)} so far.`], [l.length >= 3, `Three lights on the deck, so there’s a line to follow. ${l.length} so far.`], [far >= RUN, 'Spread them out along the deck. At the moment it’s more of a bonfire.']]);
      },
      then: [{ do: 'run', fn: (g) => { const l = lamps(g.store.state).sort((a, b) => b.x - a.x); setVars(g, ID, { colour: colourWord(l[0]?.look.c[0] ?? 'cream'), same: new Set(l.map((i) => i.look.c[0])).size < 2 }); } }, { do: 'step', step: 'end' }],
    },
    { id: 'ferry', phase: 1, task: 'Ask Juno what the ferry really wants', talk: { with: 'juno', start: 'ferry-juno' }, marker: () => ({ resident: 'juno' }) },
    { id: 'end', phase: 2, task: 'See whether Noor is dry', talk: { with: 'noor', start: 'end' }, marker: () => ({ resident: 'noor' }) },
  ],
  talk: [
    {
      id: 'hello', effects: [noteItems(ID), noteClothes(ID, 'noor')], lines: [
        { who: 'noor', text: 'I start at three in the morning. It’s dark at three. The jetty ends slightly before I think it does.' },
        { who: 'player', text: 'You fell in?', mood: 'surprised' },
        { who: 'noor', text: 'I walked in. With eggs. That was Monday. On Tuesday I took more care, and walked in more slowly.', mood: 'tired' },
        { who: 'juno', text: 'I leave a ladder down for her. She says good morning on the way up.' },
      ],
      choices: [
        { id: 'wear', text: 'You need clothes that show in the dark', icon: 'tee', tone: 'primary', answer: 'wear', to: 'wear' },
        { id: 'lights', text: 'We’ll put lights out for you to follow', icon: 'lamp', tone: 'warm', answer: 'lights', to: 'lights' },
        { id: 'ferry', text: 'Does the ferry need buns at three?', icon: 'chat', tone: 'plain', answer: 'ferry', to: 'ferry' },
      ],
    },
    { id: 'wear', effects: [dressFor('noor', 'work'), { do: 'step', step: 'wear' }, openTool], lines: [
      { who: 'noor', text: 'Seen by whom? There’s nobody up.' },
      { who: 'juno', text: 'I’m up. I’ll shout.' },
      { who: 'noor', text: 'Pale, then. Or bright. I spend all day with eggs. I might as well learn from them.' },
    ] },
    { id: 'lights', effects: [{ do: 'run', fn: dayClothes }, { do: 'step', step: 'lights' }, openTool], lines: [{ who: 'noor', text: 'Like a runway? I’d only have to walk in a straight line. I can do that. I do it with trays.', mood: 'happy' }] },
    { id: 'ferry', effects: [{ do: 'step', step: 'ferry' }], lines: [
      { who: 'noor', text: 'I couldn’t ask them that. They might answer.', mood: 'surprised' },
      { who: 'juno', text: 'I’ll ask. Give me five minutes. I’ve got a whistle.' },
    ] },
    { id: 'again', lines: [{ who: 'noor', text: 'I’ve been practising on your deck with my eyes shut. I’ve met the railing. How are we getting on?' }], choices: [
      { id: 'on', text: 'Brighter all the time', icon: 'lamp', tone: 'primary', effects: [openTool] },
      { id: 'wear', text: 'Let’s dress you to be seen instead', icon: 'tee', tone: 'warm', when: (s) => answerOf(s, ID) !== 'wear', answer: 'wear', to: 'wear' },
      { id: 'lights', text: 'Let’s put some lights out instead', icon: 'lamp', tone: 'warm', when: (s) => answerOf(s, ID) !== 'lights', answer: 'lights', to: 'lights' },
      { id: 'ferry', text: 'Has anyone asked the ferry about three?', icon: 'chat', tone: 'plain', answer: 'ferry', to: 'ferry' },
    ] },
    { id: 'ferry-juno', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'juno', text: 'I asked. They thought she liked it.' },
      { who: 'player', text: 'Nobody likes three in the morning.' },
      { who: 'juno', text: 'That’s what I said. They don’t eat the buns till seven. They’ve been keeping them warm on the engine.', mood: 'happy' },
    ] },
    { id: 'end', lines: [], go: (s) => `end-${answerOf(s, ID) ?? 'ferry'}` },
    { id: 'end-wear', lines: [{ who: 'noor', text: 'I walked the whole jetty and stopped at the end. On purpose. I had a look over the edge. We’ve met.', mood: 'happy' }], go: (s) => (varsOf(s, ID).loud ? 'wear-loud' : 'wear-pale') },
    { id: 'wear-loud', to: 'bye', lines: [{ who: 'juno', text: 'We could see that {colour} from half way across. The captain thought it was the harbour, and very nearly docked at her.' }] },
    { id: 'wear-pale', to: 'bye', lines: [{ who: 'juno', text: 'From the boat it’s just something pale going by with a tray. Two passengers have asked if there’s a history.' }] },
    { id: 'end-lights', lines: [{ who: 'noor', text: 'Your whole deck was lit up at three in the morning. I thought it was somebody’s party. It was for me.', mood: 'happy' }], go: (s) => (varsOf(s, ID).same ? 'lights-same' : 'lights-mixed') },
    { id: 'lights-same', to: 'bye', lines: [{ who: 'noor', text: 'All {colour}, all in a line. I came in like a very small aeroplane. I may have put my arms out. There were buns on them.' }] },
    { id: 'lights-mixed', to: 'bye', lines: [{ who: 'noor', text: 'And they’re all different, so I know where I am. When I get to the {colour} one I stop thinking about eggs and start turning.' }] },
    { id: 'end-ferry', to: 'bye', lines: [{ who: 'noor', text: 'I start at six now. I still woke up at three. I lay there and listened to nobody falling in.', mood: 'happy' }] },
    { id: 'bye', effects: [{ do: 'run', fn: dayClothes }, { do: 'run', fn: (g: Game) => setFacts(g, ID, { [`${ID}.end`]: answerOf(g.store.state, ID) ?? 'ferry' }) }, thank(ID, 'noor', 12), { do: 'bond', a: 'noor', b: 'juno', like: 6 }], lines: [
      { who: 'noor', text: 'I’ve brought you a tray, to say thank you. Don’t have the end one. The end one’s been swimming.' },
      { who: 'noor', text: 'And this is the pattern off my good tea towel. Leaves. You can hide nearly anything in leaves. I’ve tested it with jam.' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 90 }, { do: 'unlock', key: 'print:leaves' }],
  rewardText: 'The leaves print, off Noor’s good tea towel. 90 shells.',
});

/** Back into her everyday things, unless the new ones were the answer. She works in those from now on. */
function dayClothes(g: Game): void {
  const s = g.store.state;
  if (answerOf(s, ID) !== 'wear' && s.residents.noor?.wearing === 'work') g.store.dispatch('sim.write', { apply: (d) => { d.residents.noor.wearing = 'everyday'; } });
}

smallTalk(
  { id: 'dawn-wear', who: 'noor', lines: ['A moth followed me to work.', 'Only one?', 'So far.'], when: ended('wear') },
  { id: 'dawn-lights', who: 'noor', lines: ['You’ve left your lights on.', 'They’re for you.', 'I know. I just like saying it.'], when: (s, _a, b) => ended('lights')(s) && b.home === s.player.house, mood: 'happy' },
  { id: 'dawn-ferry', who: 'noor', lines: ['I slept until five.', 'How was it?', 'Bright.'], when: ended('ferry') },
);
habits({ id: 'dawn-buns', who: ['noor'], act: 'tea', from: 470, to: 540, house: (s) => s.player.house, when: (s) => ended('lights')(s) && noorAbout(s), minutes: 35, days: (d) => d % 3 === 1 });
