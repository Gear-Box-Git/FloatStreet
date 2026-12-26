import type { Game } from '@/core/game';
import type { GameState } from '@/core/types';
import { quests } from '@/quests/contracts';
import { all, answerOf, apart, canSit, checklist, colourWord, homeOf, isA, openTool, placeOf, remember, roomOfKind, setFacts, setVars, thank, varsOf } from '@/quests/goals';

const ID = 'noor-crumbs';
const kitchen = (s: Readonly<GameState>) => { const h = homeOf(s); return h.rooms[roomOfKind(h, 'kitchen') ?? roomOfKind(h, 'dining') ?? Object.keys(h.rooms)[0]]; };
const floorOf = (s: Readonly<GameState>) => { const r = kitchen(s); return r ? `${r.floorStyle}/${r.floor.c.join()}/${r.floor.print}` : ''; };
/** Laid tables: how many things are on each, and how many seats are round it. */
const tables = (s: Readonly<GameState>) => {
  const h = homeOf(s), list = all(h);
  return list.filter((t) => isA(t, 'tables')).map((t) => ({ on: list.filter((i) => i.on === t.id).length, seats: list.filter((c) => canSit(c) && placeOf(c) === placeOf(t) && apart(h, c, t) < 1.7).length }))
    .sort((a, b) => b.on + Math.min(b.seats, 2) * 2 - a.on - Math.min(a.seats, 2) * 2);
};

quests.add({
  id: ID, title: 'The matter of the crumbs', kind: 'favour', giver: 'noor', order: 3, visitors: ['noor'],
  summary: 'Noor is on your deck, looking at the floor',
  when: (s) => s.facts['oda.home'] === true && !!kitchen(s),
  answers: [
    { id: 'floor', label: 'A floor that hides crumbs', designed: true, legacy: 'Noor brings the ends of loaves round.' },
    { id: 'table', label: 'A table nobody looks under', designed: true, legacy: 'Noor brings the ends of loaves round.' },
    { id: 'gulls', label: 'Ten minutes of gulls', designed: false, legacy: 'The gulls consider themselves staff.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Noor what’s wrong', talk: { with: 'noor', start: 'hello' }, marker: () => ({ resident: 'noor' }) },
    {
      id: 'floor', phase: 1, task: 'Give the kitchen a floor that hides crumbs', talk: { with: 'noor', start: 'again' }, tool: (s) => ({ mode: 'decorate', args: { room: kitchen(s)?.id ?? '' } }),
      goal: (game) => { const s = game.store.state; return checklist([[floorOf(s) !== varsOf(s, ID).floor, 'Tap the kitchen floor and change its colour, print or boards.']]); },
      then: [{ do: 'run', fn: (g) => { const r = kitchen(g.store.state); setVars(g, ID, { colour: colourWord(r.floor.c[0]), busy: !!r.floor.print || !r.floorStyle.includes('plank') }); } }, { do: 'step', step: 'end' }],
    },
    {
      id: 'table', phase: 1, task: 'Lay a table so good that nobody looks down', talk: { with: 'noor', start: 'again' }, tool: (s) => ({ mode: 'decorate', args: { room: kitchen(s)?.id ?? '' } }),
      goal: (game) => {
        const s = game.store.state, t = tables(s)[0], had = Number(varsOf(s, ID).laid ?? 0);
        return checklist([[!!t, 'Start with a table.'], [(t?.seats ?? 0) >= 2, 'Pull up at least two seats.'], [(t?.on ?? 0) >= Math.max(3, Math.min(had + 1, 5)), `Put a few more things on the table: ${t?.on ?? 0} so far.`]]);
      },
      then: [{ do: 'step', step: 'end' }],
    },
    { id: 'end', phase: 2, task: 'Hear what the inspector said', talk: { with: 'noor', start: 'end' }, marker: () => ({ resident: 'noor' }) },
  ],
  talk: [
    {
      id: 'hello', effects: [remember(ID, 'floor', floorOf), { do: 'run', fn: (g) => { if (varsOf(g.store.state, ID).laid === undefined) setVars(g, ID, { laid: tables(g.store.state)[0]?.on ?? 0 }); } }], lines: [
        { who: 'noor', text: 'The ferry’s baking inspector is coming. Here. To your kitchen.' },
        { who: 'player', text: 'Why our kitchen?', mood: 'surprised' },
        { who: 'noor', text: 'I said I baked in a big one. I panicked. It’s only an hour. But they always look at the floor, and I shed.', mood: 'tired' },
      ],
      choices: [
        { id: 'floor', text: 'A floor that looks like crumbs already', icon: 'floor', tone: 'primary', answer: 'floor', to: 'floor' },
        { id: 'table', text: 'A table so good they never look down', icon: 'table', tone: 'warm', answer: 'table', to: 'table' },
        { id: 'gulls', text: 'Let the gulls in for ten minutes', icon: 'window', tone: 'plain', answer: 'gulls', to: 'gulls' },
      ],
    },
    { id: 'floor', effects: [{ do: 'step', step: 'floor' }, openTool], lines: [{ who: 'noor', text: 'Hide them in plain sight. That’s how I hide the sultanas.', mood: 'happy' }] },
    { id: 'table', effects: [{ do: 'step', step: 'table' }, openTool], lines: [{ who: 'noor', text: 'Something in the middle, something to drink from, and seats close enough that nobody pushes a chair back. Yes.' }] },
    { id: 'gulls', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'noor', text: 'The gulls are a health hazard.' },
      { who: 'player', text: 'They’re very thorough, though.' },
      { who: 'noor', text: '…Open the window. Hide the buns. We never speak of this.', mood: 'surprised' },
    ] },
    { id: 'again', lines: [{ who: 'noor', text: 'I found one behind my ear. A whole crumb. I’ve been outside all day. How are we doing?', mood: 'tired' }], choices: [
      { id: 'on', text: 'Nearly there', icon: 'brush', tone: 'primary', effects: [openTool] },
      { id: 'floor', text: 'Let’s do the floor instead', icon: 'floor', tone: 'warm', when: (s) => answerOf(s, ID) !== 'floor', answer: 'floor', to: 'floor' },
      { id: 'table', text: 'Let’s do the table instead', icon: 'table', tone: 'warm', when: (s) => answerOf(s, ID) !== 'table', answer: 'table', to: 'table' },
      { id: 'gulls', text: 'What about the gulls?', icon: 'window', tone: 'plain', answer: 'gulls', to: 'gulls' },
    ] },
    { id: 'end', lines: [], go: (s) => (answerOf(s, ID) === 'floor' ? (varsOf(s, ID).busy ? 'floor-busy' : 'floor-plain') : `end-${answerOf(s, ID) ?? 'table'}`) },
    { id: 'floor-busy', to: 'bye', lines: [{ who: 'noor', text: 'They looked at that floor for a whole minute. Then they wrote “characterful”. I dropped half a scone and nobody knew.', mood: 'happy' }] },
    { id: 'floor-plain', to: 'bye', lines: [{ who: 'noor', text: 'They said they’d never seen a floor so {colour}. It matched the flapjack exactly. I dropped some to check.', mood: 'happy' }] },
    { id: 'end-table', to: 'bye', lines: [{ who: 'noor', text: 'They sat down and forgot to inspect anything. They had three slices and told me about their mother.', mood: 'happy' }] },
    { id: 'end-gulls', to: 'bye', lines: [{ who: 'noor', text: 'Cleanest floor they’d ever seen. One gull was still under the table. I said it was yours.', mood: 'happy' }] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, ID, { 'crumbs.end': answerOf(g.store.state, ID) ?? 'floor' }) }, thank(ID, 'noor', 12)], lines: [
      { who: 'noor', text: 'I passed. With a star. I don’t know what the star is for, and I’m too frightened to ask.' },
      { who: 'noor', text: 'I’ll bring you the ends of the loaves. They’re the best part, whatever anyone says about middles.' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 80 }, { do: 'unlock', key: 'print:terrazzo' }, { do: 'give', def: 'kettle' }],
  rewardText: 'Noor’s crumb-proof Terrazzo print and a kettle. 80 shells.',
});
