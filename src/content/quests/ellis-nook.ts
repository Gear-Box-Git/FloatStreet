import type { Game } from '@/core/game';
import type { GameState, House, PlacedItem } from '@/core/types';
import { items } from '@/data/defs';
import { quests, type GoalStatus } from '@/quests/contracts';
import { all, answerOf, apart, canSit, checklist, colourWord, homeOf, isA, openTool, placeOf, remember, setFacts, setVars, thank, varsOf } from '@/quests/goals';
import { shortName } from '@/sim/words';

const ID = 'ellis-nook', REACH = 2.3;
type Where = 'indoors' | 'deck';
interface Nook { seat: PlacedItem; light: boolean; friend: boolean; plant: boolean }
const worth = (n: Nook) => Number(n.light) * 2 + Number(n.friend);
/** Every seat, and whether it has a light to hand and something good beside it. Best first. */
function nooks(h: House, where: Where): Nook[] {
  const list = all(h);
  return list.filter((i) => canSit(i) && (placeOf(i) === 'deck') === (where === 'deck')).map((seat) => {
    const by = list.filter((i) => i !== seat && placeOf(i) === placeOf(seat) && apart(h, i, seat) < REACH), plant = by.some((i) => isA(i, 'plants'));
    return { seat, plant, light: by.some((i) => isA(i, 'lights')), friend: plant || by.some((i) => items.get(i.def).tags?.includes('books') || i.def.includes('book')) };
  }).sort((a, b) => worth(b) - worth(a) || Number(isA(b.seat, 'seating')) - Number(isA(a.seat, 'seating')));
}
const sign = (n: Nook) => `${n.seat.id}@${placeOf(n.seat)}:${n.seat.x},${n.seat.z}:${n.seat.look.c[0]}`;
/** The corner has to be new: the ones Ellis already has are the ones with the hammering in them. */
const fresh = (s: Readonly<GameState>, where: Where): Nook[] => { const was = String(varsOf(s, ID).seats ?? '').split('|'); return nooks(homeOf(s), where).filter((n) => !was.includes(sign(n))); };
const goal = (where: Where) => (game: Game): GoalStatus => {
  const s = game.store.state, n = fresh(s, where)[0];
  return checklist([
    [!!n, where === 'deck' ? 'Start with something to sit on, out on the deck.' : 'Start with a seat: a new one, or one you have moved or recoloured.'],
    [!!n?.light, 'Put a lamp within arm’s reach of it.'],
    [!!n?.friend, 'Add a plant or a shelf of books beside it.'],
  ]);
};
const settle = (where: Where) => (game: Game): void => {
  const n = fresh(game.store.state, where)[0];
  if (n) setVars(game, ID, { seat: `${colourWord(n.seat.look.c[0])} ${shortName(n.seat.def)}`.trim(), item: n.seat.id, plant: n.plant });
};

quests.add({
  id: ID, title: 'Page nine', kind: 'favour', giver: 'ellis', order: 2,
  summary: 'Ellis has been on the same page since breakfast',
  when: (s) => s.facts['oda.home'] === true && s.residents.ellis?.home === s.player.house && s.residents.mara?.home === s.player.house,
  answers: [
    { id: 'corner', label: 'Make a reading corner', designed: true, legacy: 'Ellis reads there most evenings.' },
    { id: 'deck', label: 'Give Ellis the deck', designed: true, legacy: 'Ellis reads outside, near the gulls.' },
    { id: 'truce', label: 'Settle it with Mara', designed: false, legacy: 'Mara owns a rubber hammer.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Ellis about the book', talk: { with: 'ellis', start: 'hello' }, marker: () => ({ resident: 'ellis' }) },
    { id: 'corner', phase: 1, task: 'Make Ellis somewhere to read', talk: { with: 'ellis', start: 'again' }, tool: () => ({ mode: 'decorate' }), goal: goal('indoors'), then: [{ do: 'run', fn: settle('indoors') }, { do: 'step', step: 'end' }] },
    { id: 'deck', phase: 1, task: 'Make a reading spot out on the deck', talk: { with: 'ellis', start: 'again' }, tool: () => ({ mode: 'decorate' }), goal: goal('deck'), then: [{ do: 'run', fn: settle('deck') }, { do: 'step', step: 'end' }] },
    { id: 'truce', phase: 1, task: 'Talk to Mara about the hammering', talk: { with: 'mara', start: 'mara' }, marker: () => ({ resident: 'mara' }) },
    { id: 'end', phase: 2, task: 'See how Ellis is getting on', talk: { with: 'ellis', start: 'end' }, marker: () => ({ resident: 'ellis' }) },
  ],
  talk: [
    {
      id: 'hello', effects: [remember(ID, 'seats', (s) => (['indoors', 'deck'] as const).flatMap((w) => nooks(homeOf(s), w)).map(sign).join('|'))], lines: [
        { who: 'ellis', text: 'I’ve read page nine eleven times. It isn’t even a good page.' },
        { who: 'ellis', text: 'Every time I get to the lighthouse, somebody hits something with a hammer. I’m not naming names. There are only two of us.' },
      ],
      choices: [
        { id: 'corner', text: 'Let’s make you a corner of your own', icon: 'armchair', tone: 'primary', answer: 'corner', to: 'corner' },
        { id: 'deck', text: 'Read outside. It’s quieter', icon: 'plant', tone: 'warm', answer: 'deck', to: 'deck' },
        { id: 'truce', text: 'Mara could hammer more softly', icon: 'hammer', tone: 'plain', answer: 'truce', to: 'truce' },
      ],
    },
    { id: 'corner', effects: [{ do: 'step', step: 'corner' }, openTool], lines: [{ who: 'ellis', text: 'A corner. With a chair that lets go of you slowly, and a lamp, and something leafy that doesn’t talk.', mood: 'happy' }] },
    { id: 'deck', effects: [{ do: 'step', step: 'deck' }, openTool], lines: [{ who: 'ellis', text: 'With the gulls? Well. They’ve no hammers, I suppose. I’d want a proper seat, and a light for the last chapter.' }] },
    { id: 'truce', effects: [{ do: 'step', step: 'truce' }], lines: [{ who: 'ellis', text: 'You could ask. I tried to bring it up at supper and she fixed the table while I was talking.' }] },
    { id: 'again', lines: [{ who: 'ellis', text: 'Still page nine. No rush. I’m starting to know the comma personally.' }], choices: [
      { id: 'on', text: 'I’m on it', icon: 'armchair', tone: 'primary', effects: [openTool] },
      { id: 'corner', text: 'What about a corner indoors?', icon: 'home', tone: 'warm', when: (s) => answerOf(s, ID) !== 'corner', answer: 'corner', to: 'corner' },
      { id: 'deck', text: 'What about out on the deck?', icon: 'plant', tone: 'warm', when: (s) => answerOf(s, ID) !== 'deck', answer: 'deck', to: 'deck' },
      { id: 'truce', text: 'I’ll have a word with Mara', icon: 'chat', tone: 'plain', answer: 'truce', to: 'truce' },
    ] },
    { id: 'mara', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'player', text: 'About the hammering, Mara.' },
      { who: 'mara', text: 'The shelf needed it.' },
      { who: 'player', text: 'The shelf’s been up since June.' },
      { who: 'mara', text: 'There’s a rubber hammer. It’s much worse at hammering.' },
      { who: 'mara', text: 'Oh. That’s what’s good about it, isn’t it? Tell Ellis: evenings are rubber.', mood: 'happy' },
    ] },
    { id: 'end', lines: [], go: (s) => (answerOf(s, ID) === 'truce' ? 'end-truce' : 'end-nook') },
    { id: 'end-nook', lines: [{ who: 'ellis', text: 'Page ten. And eleven. And then it was dark, and I hadn’t noticed, because of the lamp.', mood: 'happy' }], go: (s) => (varsOf(s, ID).plant ? 'nook-plant' : 'nook-books') },
    { id: 'nook-plant', to: 'nook-last', lines: [{ who: 'ellis', text: 'The plant and I have an understanding. It leans in at the good bits.' }] },
    { id: 'nook-books', to: 'nook-last', lines: [{ who: 'ellis', text: 'With the next book right there. That’s dangerous. That’s how you lose a Thursday.' }] },
    { id: 'nook-last', effects: finish(), lines: [{ who: 'ellis', text: 'A {seat} of my own. I look like somebody with opinions. It was the lighthouse keeper, by the way. It always is.' }] },
    { id: 'end-truce', effects: finish(), lines: [
      { who: 'ellis', text: 'I heard a sort of… flump. All evening. Flump, flump. It was heaven.', mood: 'happy' },
      { who: 'ellis', text: 'I’ve finished it. It was the lighthouse keeper. Mara has bent four nails and says it was worth it.' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 60 }, { do: 'unlock', key: 'print:stars' }, { do: 'give', def: 'book-mug' }],
  rewardText: 'Ellis’s Night watch print and a spare mug, with the book. 60 shells.',
});
function finish() {
  return [{ do: 'run' as const, fn: (g: Game) => { const s: Readonly<GameState> = g.store.state; setFacts(g, ID, { 'nook.end': answerOf(s, ID) ?? 'corner', 'nook.item': String(varsOf(s, ID).item ?? '') }); } }, thank(ID, 'ellis', 10)];
}
