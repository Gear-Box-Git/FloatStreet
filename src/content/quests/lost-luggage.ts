import { PEOPLE } from '@/content/people/starters';
import type { Game } from '@/core/game';
import type { GameState, Resident } from '@/core/types';
import { clothing } from '@/data/defs';
import { look } from '@/data/palette';
import { quests } from '@/quests/contracts';
import { answerOf, checklist, colourWord, family, isLoud, openTool, putOn, setFacts, setVars, takeOff, thank, varsOf, outfitOf } from '@/quests/goals';
import { habits, smallTalk } from '@/quests/legacy';
import { junoAshore } from '@/sim/street';

const ID = 'lost-luggage';
const ABOVE = ['coat', 'top', 'dress', 'hat', 'scarf'] as const, SHOWN = [...ABOVE, 'legs', 'shoes'] as const;
const warmth = (s: Readonly<GameState>) => Object.values(outfitOf(s, 'juno')).reduce((n, p) => n + (clothing.find(p?.def ?? '')?.warmth ?? 0), 0);
const beacon = (s: Readonly<GameState>) => { const o = outfitOf(s, 'juno'); return ABOVE.map((l) => o[l]).find((p) => p && isLoud(p.look.c[0]))?.look.c[0]; };
const colours = (s: Readonly<GameState>, who: string) => { const o = outfitOf(s, who); return SHOWN.flatMap((l) => (o[l] ? [o[l]!.look.c[0]] : [])); };
/** Whoever at home she looks most like, and how many of her things agree. */
const twin = (s: Readonly<GameState>): { who?: Resident; same: number } => family(s).filter((r) => r.id !== 'juno').map((who) => { const has = colours(s, who.id); return { who, same: colours(s, 'juno').filter((c) => has.includes(c)).length }; }).sort((a, b) => b.same - a.same)[0] ?? { same: 0 };
const shod = (s: Readonly<GameState>) => !!outfitOf(s, 'juno').shoes;
const ended = (how: string) => (s: GameState) => s.facts[`${ID}.end`] === how;

quests.add({
  id: ID, title: 'Travelling light', kind: 'favour', giver: 'juno', order: 8, visitors: ['juno'],
  summary: 'Somebody new is dripping on your deck',
  when: (s) => s.facts['oda.home'] === true,
  answers: [
    { id: 'ropes', label: 'Kit her out for the ropes', designed: true, legacy: 'Juno can be seen from the wheelhouse.' },
    { id: 'match', label: 'Dress her as if she’s from here', designed: true, legacy: 'Strangers ask Juno the way.' },
    { id: 'tea', label: 'Tea while it dries', designed: false, legacy: 'There is a damp chair with her name on it.' },
  ],
  start: 'overboard',
  steps: [
    { id: 'ask', phase: 0, task: 'See who is dripping', talk: { with: 'juno', start: 'overboard' }, marker: () => ({ resident: 'juno' }) },
    {
      id: 'ropes', phase: 1, task: 'Dress Juno in something warm and loud', talk: { with: 'juno', start: 'again' }, tool: () => ({ mode: 'dress', args: { resident: 'juno' } }),
      goal: (game) => {
        const s = game.store.state;
        return checklist([[warmth(s) >= 3, 'Warmer than that. A thick coat would do it, or a jumper and something woolly.'], [!!beacon(s), 'Something above the waist in a loud colour, so the wheelhouse can find her.'], [shod(s), 'And something on her feet. Decks have splinters.']]);
      },
      then: [{ do: 'run', fn: (g) => { const s = g.store.state; setVars(g, ID, { colour: colourWord(beacon(s) ?? 'orange'), coat: !!outfitOf(s, 'juno').coat }); } }, { do: 'step', step: 'end' }],
      marker: () => ({ resident: 'juno' }),
    },
    {
      id: 'match', phase: 1, task: 'Dress Juno to match somebody at home', talk: { with: 'juno', start: 'again' }, tool: () => ({ mode: 'dress', args: { resident: 'juno' } }),
      goal: (game) => {
        const s = game.store.state, t = twin(s);
        return checklist([[t.same >= 1, 'See what people at home have on, then give Juno something in the same colour.'], [t.same >= 2, `One more thing in a colour ${t.who?.name ?? 'they'} has on.`], [shod(s), 'And something on her feet. Decks have splinters.']]);
      },
      then: [{ do: 'run', fn: (g) => { const t = twin(g.store.state); setVars(g, ID, { twin: t.who?.name ?? 'Mara', same: t.same }); } }, { do: 'step', step: 'end' }],
      marker: () => ({ resident: 'juno' }),
    },
    { id: 'end', phase: 2, task: 'Find out how Juno’s first shift went', talk: { with: 'juno', start: 'end' }, marker: () => ({ resident: 'juno' }) },
  ],
  talk: [
    // Her everyday clothes are what comes out of the wash. She arrives in what the sea left her.
    { id: 'overboard', lines: [], to: 'hello', effects: [putOn('juno', 'top', 'top-tee', look('pebble')), putOn('juno', 'legs', 'legs-shorts', look('soot')), takeOff('juno', 'shoes')] },
    {
      id: 'hello', lines: [
        { who: 'juno', text: 'Hello. Don’t get up. I’m Juno. I do the ropes on the ferry, as of this morning.' },
        { who: 'juno', text: 'My case went over the side at ten past nine. It’s a good case. It floats. I waved.' },
        { who: 'player', text: 'Was everything you own in it?', mood: 'surprised' },
        { who: 'juno', text: 'Everything except this, and this is wet. What do people wear round here?' },
      ],
      choices: [
        { id: 'ropes', text: 'Something warm that shows up at sea', icon: 'tee', tone: 'primary', answer: 'ropes', to: 'ropes' },
        { id: 'match', text: 'More or less what we’re wearing', icon: 'person', tone: 'warm', answer: 'match', to: 'match' },
        { id: 'tea', text: 'Sit down. We’ll dry what you’ve got', icon: 'mug', tone: 'plain', answer: 'tea', to: 'tea' },
      ],
    },
    { id: 'ropes', effects: [{ do: 'step', step: 'ropes' }, openTool], lines: [{ who: 'juno', text: 'Warm, and loud enough for the wheelhouse. The captain’s eyesight is mostly confidence.', mood: 'happy' }] },
    { id: 'match', effects: [{ do: 'step', step: 'match' }, openTool], lines: [{ who: 'juno', text: 'So I’d look as if I’m from here. I’ve never been from anywhere on purpose.', mood: 'happy' }] },
    { id: 'tea', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'juno', text: 'I can’t sit. I’ll leave a mark.' },
      { who: 'player', text: 'It’s a raft. It’s had marks.' },
      { who: 'juno', text: '…Have you got a towel? Not for me. For the chair.' },
    ] },
    { id: 'again', lines: [{ who: 'juno', text: 'Somebody’s seen my case off the point. Making good time, they said. How are we doing?' }], choices: [
      { id: 'on', text: 'Let’s find you something', icon: 'tee', tone: 'primary', effects: [openTool] },
      { id: 'ropes', text: 'Let’s dress you for the ropes instead', icon: 'tee', tone: 'warm', when: (s) => answerOf(s, ID) !== 'ropes', answer: 'ropes', to: 'ropes' },
      { id: 'match', text: 'Let’s match you to one of us instead', icon: 'person', tone: 'warm', when: (s) => answerOf(s, ID) !== 'match', answer: 'match', to: 'match' },
      { id: 'tea', text: 'Or just sit down while that dries', icon: 'mug', tone: 'plain', answer: 'tea', to: 'tea' },
    ] },
    { id: 'end', lines: [], go: (s) => `end-${answerOf(s, ID) ?? 'tea'}` },
    { id: 'end-ropes', lines: [{ who: 'juno', text: 'The captain saw the {colour} from the wheelhouse and waved. With both hands. We only hit the one buoy.', mood: 'happy' }], go: (s) => (varsOf(s, ID).coat ? 'ropes-coat' : 'ropes-wool') },
    { id: 'ropes-coat', to: 'bye', lines: [{ who: 'juno', text: 'And it’s got pockets. I’ve put some string in one. That’s me unpacked.' }] },
    { id: 'ropes-wool', to: 'bye', lines: [{ who: 'juno', text: 'And I’m warm all the way to the ends. I’d lost touch with my elbows.' }] },
    { id: 'end-match', lines: [{ who: 'juno', text: 'A passenger asked me the way to the post office. I told them. I’ve no idea where it is.', mood: 'happy' }], go: (s) => (Number(varsOf(s, ID).same) > 2 ? 'match-twin' : 'match-cousin') },
    { id: 'match-twin', to: 'bye', lines: [{ who: 'juno', text: 'Then somebody called me {twin} and told me all about their knee. I’m to come back on Thursday and hear how it goes.' }] },
    { id: 'match-cousin', to: 'bye', lines: [{ who: 'juno', text: 'They wanted to know if {twin} and I are cousins. I said on my mother’s side. It just came out.' }] },
    { id: 'end-tea', to: 'bye', effects: [{ do: 'run', fn: ownClothes }], lines: [{ who: 'juno', text: 'Three cups, and it’s nearly dry. I’d offer to pay for the chair, but I think it’s mine now. It’s the same shape as me.', mood: 'happy' }] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, ID, { [`${ID}.end`]: answerOf(g.store.state, ID) ?? 'tea', 'juno.met': true }) }, thank(ID, 'juno', 14)], lines: [
      { who: 'juno', text: 'I’ve taken a room over a shop. There are two parrots in it. Nobody mentioned them until I’d paid.' },
      { who: 'juno', text: 'Here. Rope, for your railing. It’s off the ferry. We weren’t using that side.' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 90 }, { do: 'unlock', key: 'railing:rail-rope' }],
  rewardText: 'Enough of the ferry’s rope for a railing. 90 shells.',
});

function ownClothes(g: Game): void {
  g.store.dispatch('sim.write', { apply: (s) => { const r = s.residents.juno; if (r) { r.outfits.everyday = structuredClone(PEOPLE.juno.outfits.everyday); r.wearing = 'everyday'; } } });
}

smallTalk(
  { id: 'luggage-case', who: 'juno', lines: ['I’ve had a postcard from my case.', 'Your case can write?', 'It’s from whoever found it. It’s having a lovely time.'], when: (s) => s.facts['juno.met'] === true, mood: 'happy' },
  { id: 'luggage-ropes', who: 'juno', lines: ['They can see me from the point now.', 'Who’s at the point?', 'Nobody. But they could.'], when: ended('ropes') },
  { id: 'luggage-match', who: 'juno', lines: ['I got asked the way again.', 'What did you say?', 'Left. It’s usually left.'], when: ended('match') },
  { id: 'luggage-tea', who: 'juno', lines: ['Is my chair free?', 'It’s still damp.', 'It knows me.'], when: ended('tea') },
);
habits({ id: 'juno-stroll', who: ['juno'], act: 'stroll', from: 980, to: 1080, house: (s) => s.player.house, when: (s) => s.facts['juno.met'] === true && s.residents.juno?.home !== s.player.house && junoAshore(s), minutes: 0, days: (d) => d % 2 === 0 });
