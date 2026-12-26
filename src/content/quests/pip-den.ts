import type { Game } from '@/core/game';
import type { GameState, House, PlacedItem } from '@/core/types';
import { itemBox } from '@/build/layout';
import { rooms } from '@/data/defs';
import { look } from '@/data/palette';
import { quests } from '@/quests/contracts';
import { all, answerOf, apart, canSit, checklist, colourWord, freshItems, homeOf, isA, near, noteItems, openTool, placeOf, setFacts, setVars, thank, varsOf } from '@/quests/goals';
import { habits, smallTalk } from '@/quests/legacy';

const ID = 'pip-den';
/** Seats a ten-year-old would call hers. */
const small = (i: PlacedItem) => canSit(i) && isA(i, 'seating', 'outdoor') && !/sofa|dining|desk|bench/.test(i.def);
interface Den { rug: PlacedItem; seats: number; lit: boolean }
/** Rugs indoors, the best equipped first. Only seats the player has put there since she asked are counted. */
const dens = (s: Readonly<GameState>): Den[] => {
  const h = homeOf(s), fresh = freshItems(s, ID, h);
  return all(h).filter((i) => isA(i, 'rugs') && i.at.kind === 'room').map((rug) => {
    const seats = fresh.filter((i) => small(i) && placeOf(i) === placeOf(rug) && apart(h, i, rug) < 1.8);
    return { rug, seats: Math.max(0, ...seats.map((a) => seats.filter((b) => apart(h, a, b) < 1.9).length)), lit: near(h, rug, 2.3).some((i) => isA(i, 'lights')) };
  }).sort((a, b) => Math.min(b.seats, 2) * 2 + Number(b.lit) - Math.min(a.seats, 2) * 2 - Number(a.lit));
};
const edge = (h: House, i: PlacedItem) => { const b = itemBox(h, i); return Math.min(b.x, b.z, h.raft.w - b.x, h.raft.d - b.z); };
const posts = (s: Readonly<GameState>) => {
  const h = homeOf(s), hidden = (i: PlacedItem) => near(h, i, 1.7).some((o) => isA(o, 'plants')), lit = (i: PlacedItem) => near(h, i, 2.2).some((o) => isA(o, 'lights'));
  return freshItems(s, ID, h).filter((i) => i.at.kind === 'deck' && canSit(i) && edge(h, i) < 1.5).map((seat) => ({ seat, hidden: hidden(seat), lit: lit(seat) })).sort((a, b) => Number(b.hidden) + Number(b.lit) - Number(a.hidden) - Number(a.lit));
};
const ended = (...how: string[]) => (s: GameState) => how.includes(String(s.facts[`${ID}.end`]));

quests.add({
  id: ID, title: 'Headquarters', kind: 'favour', giver: 'pip', order: 11, visitors: ['pip'],
  summary: 'Pip is on your deck, looking underneath things',
  when: (s) => s.facts['oda.home'] === true,
  answers: [
    { id: 'den', label: 'A den indoors', designed: true, legacy: 'Pip runs headquarters from your rug.' },
    { id: 'lookout', label: 'A lookout on deck', designed: true, legacy: 'Pip writes down the ferry.' },
    { id: 'table', label: 'Under the table', designed: false, legacy: 'The underneath of your table is not yours.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Pip what she is looking for', talk: { with: 'pip', start: 'hello' }, marker: () => ({ resident: 'pip' }) },
    {
      id: 'den', phase: 1, task: 'Make Pip a den: a rug, a light and two small seats', talk: { with: 'pip', start: 'again' }, tool: () => ({ mode: 'decorate' }),
      goal: (game) => {
        const d = dens(game.store.state)[0], n = d?.seats ?? 0;
        return checklist([[!!d, 'Start with a rug, indoors.'], [n >= 2, `Put two small seats on a rug, close enough to whisper. Stools or armchairs, not dining chairs. ${n} so far.`], [!!d?.lit, 'A light right beside the rug, for reading secret things.']]);
      },
      then: [{ do: 'run', fn: (g) => { const s = g.store.state, d = dens(s)[0], r = d && homeOf(s).rooms[placeOf(d.rug)]; if (r) setVars(g, ID, { colour: colourWord(d.rug.look.c[0]), room: rooms.get(r.def).kind }); } }, { do: 'step', step: 'end' }],
    },
    {
      id: 'lookout', phase: 1, task: 'Make Pip a lookout at the edge of the deck', talk: { with: 'pip', start: 'again' }, tool: () => ({ mode: 'decorate' }),
      goal: (game) => {
        const p = posts(game.store.state)[0];
        return checklist([[!!p, 'A seat out on the deck, right by the edge. New, or moved.'], [!!p?.hidden, 'Something leafy next to the seat, to be behind.'], [!!p?.lit, 'A light close by, for signals.']]);
      },
      then: [{ do: 'run', fn: (g) => { const s = g.store.state, h = homeOf(s), p = posts(s)[0]; if (p) setVars(g, ID, { front: h.raft.d - itemBox(h, p.seat).z < 1.8 }); } }, { do: 'step', step: 'end' }],
    },
    { id: 'end', phase: 2, task: 'Report to headquarters', talk: { with: 'pip', start: 'end' }, marker: () => ({ resident: 'pip' }) },
  ],
  talk: [
    {
      id: 'hello', effects: [noteItems(ID)], lines: [
        { who: 'pip', text: 'I need new headquarters. The old one was under Theo’s bed, and he hoovered it.' },
        { who: 'player', text: 'Headquarters of what?' },
        { who: 'pip', text: 'I had it written down. That got hoovered too.', mood: 'tired' },
      ],
      choices: [
        { id: 'den', text: 'A den, indoors, with soft bits', icon: 'rug', tone: 'primary', answer: 'den', to: 'den' },
        { id: 'lookout', text: 'A lookout, at the edge of the deck', icon: 'flag', tone: 'warm', answer: 'lookout', to: 'lookout' },
        { id: 'table', text: 'There’s always under the table', icon: 'table', tone: 'plain', answer: 'table', to: 'table' },
      ],
    },
    { id: 'den', effects: [{ do: 'step', step: 'den' }, openTool], lines: [
      { who: 'pip', text: 'It needs a rug, so nobody hears us coming. And a light. And two seats.' },
      { who: 'player', text: 'Who’s the other seat for?' },
      { who: 'pip', text: 'Whoever we catch.', mood: 'happy' },
    ] },
    { id: 'lookout', effects: [{ do: 'step', step: 'lookout' }, openTool], lines: [{ who: 'pip', text: 'So I can write down the ferry. Every time. Then if it ever does something, I’ll have proof.', mood: 'happy' }, { who: 'pip', text: 'I need a plant to be behind. And a light, for signals. I only know one signal. It’s “hello”.' }] },
    { id: 'table', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'pip', text: 'Under. The. Table.', mood: 'surprised' },
      { who: 'player', text: 'It’s got a roof and four ways out.' },
      { who: 'pip', text: 'And food falls into it. Everybody sit down. On the floor. I’m going to read out the rules.', mood: 'happy' },
    ] },
    { id: 'again', lines: [{ who: 'pip', text: 'I’ve been running it from inside my coat. It’s bad for morale, and I can’t see. Is it ready?' }], choices: [
      { id: 'on', text: 'Nearly. Look away', icon: 'lamp', tone: 'primary', effects: [openTool] },
      { id: 'den', text: 'Let’s make a den indoors instead', icon: 'rug', tone: 'warm', when: (s) => answerOf(s, ID) !== 'den', answer: 'den', to: 'den' },
      { id: 'lookout', text: 'Let’s make a lookout instead', icon: 'flag', tone: 'warm', when: (s) => answerOf(s, ID) !== 'lookout', answer: 'lookout', to: 'lookout' },
      { id: 'table', text: 'How about under the table?', icon: 'table', tone: 'plain', answer: 'table', to: 'table' },
    ] },
    { id: 'end', lines: [], go: (s) => `end-${answerOf(s, ID) ?? 'table'}` },
    { id: 'end-den', lines: [{ who: 'pip', text: 'It’s perfect. If you’re on the {colour} bit you’re in, and if you’re not on it you’re a suspect.', mood: 'happy' }], go: (s) => { const r = varsOf(s, ID).room; return r === 'kitchen' ? 'den-kitchen' : r === 'bedroom' ? 'den-bedroom' : 'den-room'; } },
    { id: 'den-kitchen', to: 'bye', lines: [{ who: 'pip', text: 'And it’s next to the fridge, so we can hold out for weeks. I’ve checked. You need more jam.' }] },
    { id: 'den-bedroom', to: 'bye', lines: [{ who: 'pip', text: 'And it’s where you sleep. If you say anything in the night, it’s going in the file.' }] },
    { id: 'den-room', to: 'bye', lines: [{ who: 'pip', text: 'And I can see who comes in. You’ve come in four times. I haven’t said anything. I’m saying it now.' }] },
    { id: 'end-lookout', lines: [{ who: 'pip', text: 'Eleven o’clock, ferry. Half past eleven, ferry, going the other way. I knew it.', mood: 'happy' }], go: (s) => (varsOf(s, ID).front ? 'lookout-front' : 'lookout-side') },
    { id: 'lookout-front', to: 'bye', lines: [{ who: 'pip', text: 'And everybody who comes aboard has to go past me. I’ve searched Wren twice. They asked for the second one.' }] },
    { id: 'lookout-side', to: 'bye', lines: [{ who: 'pip', text: 'And nobody knows I’m there. Finn said good morning to the plant. I said it back. He’s told everyone.' }] },
    { id: 'end-table', to: 'bye', lines: [
      { who: 'pip', text: 'Rule one, no grown-ups. Rule two, grown-ups can come in if they bring something. Rule three is secret.' },
      { who: 'pip', text: 'Rule four is no hoovers. That’s the main one.', mood: 'happy' },
    ] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, ID, { [`${ID}.end`]: answerOf(g.store.state, ID) ?? 'table' }) }, thank(ID, 'pip', 12)], lines: [
      { who: 'pip', text: 'Theo can come on Sundays, if he takes his shoes off and doesn’t look at anything.' },
      { who: 'pip', text: 'These are our official colours. Say you mixed them yourself. And this is the helmet. It’s a saucepan if you turn it over.' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 80 }, { do: 'recipe', id: 'gift.pip', name: 'Official colours', maker: 'Pip', look: look('violet', 'lemon', 'red', 'zigzag') }, { do: 'give', def: 'cooking-pot' }],
  rewardText: 'Headquarters’ official colours, and a helmet you can cook in. 80 shells.',
});

smallTalk(
  { id: 'den-password', who: 'pip', lines: ['What’s the password?', 'I live here.', 'That was last week’s.'], when: (s, _a, b) => ended('den')(s) && b.home === s.player.house },
  { id: 'den-lookout', who: 'pip', lines: ['The ferry was two minutes late.', 'Is that bad?', 'It’s the ninth thing on the list.'], when: ended('lookout') },
  { id: 'den-table', who: 'pip', lines: ['You can’t come under there.', 'It’s our table.', 'The top is. We’ve discussed it.'], when: (s, _a, b) => ended('table')(s) && b.home === s.player.house },
);
habits({ id: 'headquarters', who: ['pip'], act: 'tea', from: 910, to: 980, house: (s) => s.player.house, when: ended('den', 'lookout', 'table'), minutes: 50, days: (d) => d % 4 === 1 });
