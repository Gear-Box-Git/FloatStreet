import type { Game } from '@/core/game';
import type { GameState } from '@/core/types';
import { quests } from '@/quests/contracts';
import { all, answerOf, canSit, checklist, colourWord, homeOf, isA, madeFor, noteWardrobes, openTool, outfitOf, placeOf, setFacts, setVars, thank, varsOf } from '@/quests/goals';

const ID = 'wren-party';
const family = (s: Readonly<GameState>) => Object.values(s.residents).filter((r) => r.home === s.player.house);
const MAIN = ['dress', 'coat', 'top', 'legs', 'hat', 'scarf'] as const;
/** The colour that most people at home are wearing somewhere obvious, and how many of them. */
function theme(s: Readonly<GameState>): { colour: string; count: number; made: boolean } {
  const votes = new Map<string, number>(), made = new Set<string>();
  for (const r of family(s)) for (const l of MAIN) { const p = outfitOf(s, r.id)[l]; if (p && madeFor(s, ID, r.id, l, p)) made.add(p.look.c[0]); }
  for (const r of family(s)) for (const c of new Set(MAIN.map((l) => outfitOf(s, r.id)[l]?.look.c[0]).filter((x): x is string => !!x))) votes.set(c, (votes.get(c) ?? 0) + 1);
  // With a full house, two people often match by luck. The one idea has to be the player's.
  const best = [...votes].sort((a, b) => Number(made.has(b[0])) - Number(made.has(a[0])) || b[1] - a[1])[0];
  return best ? { colour: best[0], count: best[1], made: made.has(best[0]) } : { colour: '', count: 0, made: false };
}
const onDeck = (s: Readonly<GameState>) => all(homeOf(s)).filter((i) => placeOf(i) === 'deck');
const seats = (s: Readonly<GameState>) => onDeck(s).filter((i) => canSit(i)).reduce((n, i) => n + (i.def.startsWith('sofa') ? 3 : i.def.startsWith('bench') ? 2 : 1), 0);

quests.add({
  id: ID, title: 'A party with one idea', kind: 'favour', giver: 'wren', order: 4, visitors: ['wren'],
  summary: 'Wren is measuring your deck with their feet',
  when: (s) => s.facts['oda.home'] === true && family(s).length >= 2,
  answers: [
    { id: 'colour', label: 'Everyone in one colour', designed: true, legacy: 'Wren throws a party on your deck every Friday.' },
    { id: 'deck', label: 'Dress up the deck', designed: true, legacy: 'Wren throws a party on your deck every Friday.' },
    { id: 'shrug', label: 'Come as you are', designed: false, legacy: 'Wren throws a relaxed party every Friday.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Find out what Wren is up to', talk: { with: 'wren', start: 'hello' }, marker: () => ({ resident: 'wren' }) },
    {
      id: 'colour', phase: 1, task: 'Dress two people at home in one colour', talk: { with: 'wren', start: 'again' }, tool: (s) => ({ mode: 'dress', args: { resident: s.player.active } }),
      goal: (game) => { const s = game.store.state, t = theme(s); return checklist([[t.count >= 2 && t.made, 'Pick one colour, then put it on two people. Tops, coats, dresses and hats all count.']]); },
      then: [{ do: 'run', fn: (g) => setVars(g, ID, { colour: colourWord(theme(g.store.state).colour) }) }, { do: 'step', step: 'end' }],
    },
    {
      id: 'deck', phase: 1, task: 'Get the deck ready for a party', talk: { with: 'wren', start: 'again' }, tool: () => ({ mode: 'decorate' }),
      goal: (game) => { const s = game.store.state, d = onDeck(s); return checklist([[seats(s) >= 3, `Seats for three, out on the deck. ${seats(s)} so far.`], [d.some((i) => isA(i, 'lights')), 'A light, for when it gets dark.'], [d.some((i) => isA(i, 'rugs', 'plants')), 'A rug or a plant, so it looks meant.']]); },
      then: [{ do: 'run', fn: (g) => setVars(g, ID, { rug: onDeck(g.store.state).some((i) => isA(i, 'rugs')) }) }, { do: 'step', step: 'end' }],
    },
    { id: 'end', phase: 2, task: 'Show Wren', talk: { with: 'wren', start: 'end' }, marker: () => ({ resident: 'wren' }) },
  ],
  talk: [
    {
      id: 'hello', effects: [noteWardrobes(ID, family)], lines: [
        { who: 'wren', text: 'I’m having a party.' },
        { who: 'wren', text: 'It’s here. On your deck. I should have led with that.' },
        { who: 'wren', text: 'It needs one idea. One. Everybody else’s parties have four ideas and no chairs.', anim: 'talk-big' },
      ],
      choices: [
        { id: 'colour', text: 'Everyone in the same colour', icon: 'tee', tone: 'primary', answer: 'colour', to: 'colour' },
        { id: 'deck', text: 'Dress up the deck instead', icon: 'lamp', tone: 'warm', answer: 'deck', to: 'deck' },
        { id: 'shrug', text: 'Come as you are', icon: 'person', tone: 'plain', answer: 'shrug', to: 'shrug' },
      ],
    },
    { id: 'colour', effects: [{ do: 'step', step: 'colour' }, openTool], lines: [{ who: 'wren', text: 'One colour. From a boat we’ll look like one enormous person. I love it. You choose, I’ll gasp.', mood: 'happy' }] },
    { id: 'deck', effects: [{ do: 'step', step: 'deck' }, openTool], lines: [{ who: 'wren', text: 'Seats, a light, and something underfoot that isn’t planks. Chairs are an idea. People forget that.', mood: 'happy' }] },
    { id: 'shrug', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'wren', text: 'That’s not an idea. That’s a shrug.' },
      { who: 'player', text: 'It’s a relaxed shrug.' },
      { who: 'wren', text: '…I could do a relaxed shrug. I’d have to practise.', mood: 'surprised' },
    ] },
    { id: 'again', lines: [{ who: 'wren', text: 'I’ve told six people. Fourteen. How’s our idea?' }], choices: [
      { id: 'on', text: 'Coming together', icon: 'star', tone: 'primary', effects: [openTool] },
      { id: 'colour', text: 'Let’s do one colour instead', icon: 'tee', tone: 'warm', when: (s) => answerOf(s, ID) !== 'colour', answer: 'colour', to: 'colour' },
      { id: 'deck', text: 'Let’s dress the deck instead', icon: 'lamp', tone: 'warm', when: (s) => answerOf(s, ID) !== 'deck', answer: 'deck', to: 'deck' },
      { id: 'shrug', text: 'Honestly? Come as you are', icon: 'person', tone: 'plain', answer: 'shrug', to: 'shrug' },
    ] },
    { id: 'end', lines: [], go: (s) => (answerOf(s, ID) === 'deck' ? (varsOf(s, ID).rug ? 'deck-rug' : 'deck-plant') : `end-${answerOf(s, ID) ?? 'shrug'}`) },
    { id: 'end-colour', to: 'bye', lines: [{ who: 'wren', text: 'All that {colour}. I counted you twice. A ferry sounded its horn at us, and I’m choosing to call that applause.', mood: 'happy' }] },
    { id: 'deck-rug', to: 'bye', lines: [{ who: 'wren', text: 'A rug. Outside. You’ve told the whole harbour you’re not afraid of weather.', mood: 'happy' }] },
    { id: 'deck-plant', to: 'bye', lines: [{ who: 'wren', text: 'Somebody danced with the plant. The plant led.', mood: 'happy' }] },
    { id: 'end-shrug', to: 'bye', lines: [{ who: 'wren', text: 'Finn came in his slippers. Oda came in a hat with a bird on. Nobody asked. It was the best one I’ve ever had.', mood: 'happy' }] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, ID, { 'party.end': answerOf(g.store.state, ID) ?? 'shrug' }) }, thank(ID, 'wren', 12)], lines: [
      { who: 'wren', text: 'Fridays, then. I’ve already told people Fridays.' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 90 }, { do: 'unlock', key: 'print:tartan' }, { do: 'unlock', key: 'clothing:dress-tiered' }],
  rewardText: 'Wren’s Ferry tartan print and a dress that arrives before you do. 90 shells.',
});
