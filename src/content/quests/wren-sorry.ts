import type { Game } from '@/core/game';
import type { ClothingLayer, GameState, PlacedItem } from '@/core/types';
import { clothing, items } from '@/data/defs';
import { quests } from '@/quests/contracts';
import { all, answerOf, canSit, checklist, colourWord, faces, freshItems, homeOf, isA, isLoud, lightness, near, noteItems, onTopOf, openTool, setFacts, setVars, thank, varsOf, outfitOf } from '@/quests/goals';
import { habits, smallTalk } from '@/quests/legacy';

const ID = 'wren-sorry';
interface Setting { table: PlacedItem; pair: boolean; between?: PlacedItem }
/** New or moved tables, best laid first. Two seats count when each is turned to the table and to the other. */
const settings = (s: Readonly<GameState>): Setting[] => {
  const h = homeOf(s), fresh = new Set(freshItems(s, ID, h).map((i) => i.id));
  return all(h).filter((t) => fresh.has(t.id) && isA(t, 'tables', 'fun') && items.get(t.def).top !== undefined).map((table) => {
    const seats = near(h, table, 1.8).filter((c) => fresh.has(c.id) && canSit(c) && !isA(c, 'bathroom') && faces(h, c, table));
    return { table, pair: seats.some((a) => seats.some((b) => a.id !== b.id && faces(h, a, b) && faces(h, b, a))), between: onTopOf(h, table)[0] };
  }).sort((a, b) => Number(b.pair) * 2 + Number(!!b.between) - Number(a.pair) * 2 - Number(!!a.between));
};
/** The first thing Wren has on that would interrupt. */
const outspoken = (s: Readonly<GameState>) => { const o = outfitOf(s, 'wren'); return (['dress', 'coat', 'top', 'legs', 'hat', 'scarf', 'shoes', 'glasses'] as ClothingLayer[]).map((l) => o[l]).find((p) => p && (p.look.print || p.look.c.slice(0, 2).some(isLoud))); };
const main = (s: Readonly<GameState>) => { const o = outfitOf(s, 'wren'); return o.coat ?? o.dress ?? o.top; };
const nameOf = (def?: string) => (clothing.find(def ?? '')?.name ?? 'outfit').toLowerCase();
const ended = (...how: string[]) => (s: GameState) => how.includes(String(s.facts[`${ID}.end`]));

quests.add({
  id: ID, title: 'Stormy, with a crack in it', kind: 'favour', giver: 'wren', order: 16, visitors: ['wren', 'finn'],
  summary: 'Wren is telling Finn it looks like rain',
  when: (s) => s.facts['oda.home'] === true,
  answers: [
    { id: 'seats', label: 'Sit them down, face to face', designed: true, legacy: 'Wren and Finn do the crossword at yours.' },
    { id: 'dress', label: 'Dress for an apology', designed: true, legacy: 'Wren owns one quiet outfit.' },
    { id: 'now', label: 'Just say it', designed: false, legacy: 'Wren now confesses to everything.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Wren about the forecast', talk: { with: 'wren', start: 'hello' }, marker: () => ({ resident: 'wren' }) },
    {
      id: 'seats', phase: 1, task: 'Set two seats face to face, with a table between', talk: { with: 'wren', start: 'again' }, tool: () => ({ mode: 'decorate' }),
      goal: (game) => {
        const t = settings(game.store.state)[0];
        return checklist([[!!t, 'A table, somewhere new. Buy one, or move one you have. The old spot has heard too much.'], [!!t?.pair, 'Two seats, close in, on opposite sides of it, so that they face each other. New or moved.'], [!!t?.between, 'Something on the table, so Wren has somewhere to look.']]);
      },
      then: [{ do: 'run', fn: (g) => { const t = settings(g.store.state)[0]; if (t) setVars(g, ID, { thing: (items.find(t.between?.def ?? '')?.name ?? 'teapot').toLowerCase(), deck: t.table.at.kind === 'deck' }); } }, { do: 'step', step: 'end' }],
    },
    {
      id: 'dress', phase: 1, task: 'Dress Wren no louder than the word sorry', talk: { with: 'wren', start: 'again' }, tool: () => ({ mode: 'dress', args: { resident: 'wren' } }),
      goal: (game) => {
        const s = game.store.state, o = outspoken(s), m = main(s);
        return checklist([[!o, `The ${nameOf(o?.def)} is still talking. Something plain, in a quieter colour.`], [!o && !!m && lightness(m.look.c[0]) > 0.24, 'Not so dark, though. It’s a barometer, not a funeral.']]);
      },
      then: [{ do: 'run', fn: (g) => { const s = g.store.state, m = main(s); setVars(g, ID, { colour: colourWord(m?.look.c[0] ?? 'pebble'), coat: !!outfitOf(s, 'wren').coat }); } }, { do: 'step', step: 'end' }],
      marker: () => ({ resident: 'wren' }),
    },
    { id: 'end', phase: 2, task: 'See how Finn took it', talk: { with: 'wren', start: 'end' }, marker: () => ({ resident: 'wren' }) },
  ],
  talk: [
    {
      id: 'hello', effects: [noteItems(ID)], lines: [
        { who: 'wren', text: 'Keep your voice down. Finn’s over there.' },
        { who: 'wren', text: 'On Sunday I sat on his barometer. Ever since, I’ve gone round every morning and told him the weather myself, so he won’t look.' },
        { who: 'player', text: 'Does he suspect anything?' },
        { who: 'wren', text: 'Yesterday I said “stormy, with a crack in it”. I panicked.', mood: 'tired' },
        { who: 'finn', text: 'Wren says it’ll brighten up by four. They’ve a real gift.' },
      ],
      choices: [
        { id: 'seats', text: 'Sit down with him, face to face', icon: 'armchair', tone: 'primary', answer: 'seats', to: 'seats' },
        { id: 'dress', text: 'You should at least look sorry', icon: 'tee', tone: 'warm', answer: 'dress', to: 'dress' },
        { id: 'now', text: 'Tell him. Now. He’s right there', icon: 'chat', tone: 'plain', answer: 'now', to: 'now' },
      ],
    },
    { id: 'seats', effects: [{ do: 'step', step: 'seats' }, openTool], lines: [{ who: 'wren', text: 'Not at his place. It’s on the wall there, pointing at me. Here. And put something on the table, for me to look at.' }] },
    { id: 'dress', effects: [{ do: 'step', step: 'dress' }, openTool], lines: [{ who: 'wren', text: 'Quiet clothes. Nothing louder than the word. I don’t know that I own any. I don’t know that I’ve ever seen any.', mood: 'surprised' }] },
    { id: 'now', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'wren', text: 'FINN. I sat on your barometer.', anim: 'talk-big' },
      { who: 'finn', text: 'When?' },
      { who: 'wren', text: 'Sunday. I’ve been doing the weather myself.' },
      { who: 'finn', text: 'I thought it had got chattier.', mood: 'happy' },
    ] },
    { id: 'again', lines: [{ who: 'wren', text: 'I’ve just told him light winds. He took his coat off, to be polite. I can’t go on like this. Are we ready?', mood: 'tired' }], choices: [
      { id: 'on', text: 'Nearly. Breathe', icon: 'heart', tone: 'primary', effects: [openTool] },
      { id: 'seats', text: 'Let’s sit you both down instead', icon: 'armchair', tone: 'warm', when: (s) => answerOf(s, ID) !== 'seats', answer: 'seats', to: 'seats' },
      { id: 'dress', text: 'Let’s find you something sorry to wear', icon: 'tee', tone: 'warm', when: (s) => answerOf(s, ID) !== 'dress', answer: 'dress', to: 'dress' },
      { id: 'now', text: 'Wren. Just say it', icon: 'chat', tone: 'plain', answer: 'now', to: 'now' },
    ] },
    { id: 'end', lines: [], go: (s) => `end-${answerOf(s, ID) ?? 'now'}` },
    { id: 'end-seats', lines: [{ who: 'wren', text: 'I apologised to the {thing}. Beautifully. Then I looked up and did it again, to Finn, and it came out much shorter.', mood: 'happy' }], go: (s) => (varsOf(s, ID).deck ? 'seats-deck' : 'seats-in') },
    { id: 'seats-deck', to: 'bye', lines: [{ who: 'finn', text: 'It was good of you to do it out here. There was a breeze. I’d tell you where from, but I’ve nothing to go by.' }] },
    { id: 'seats-in', to: 'bye', lines: [{ who: 'finn', text: 'I had wondered. It said “fair” all week, in Wren’s voice, and I got wet every day.' }] },
    { id: 'end-dress', lines: [{ who: 'wren', text: 'I turned up in {colour}. All plain. Finn asked me who’d died. I said the barometer.', mood: 'happy' }], go: (s) => (varsOf(s, ID).coat ? 'dress-coat' : 'dress-plain') },
    { id: 'dress-coat', to: 'bye', lines: [{ who: 'finn', text: 'They’d done the coat up right to the top. I’d have forgiven them at the second button.' }] },
    { id: 'dress-plain', to: 'bye', lines: [{ who: 'finn', text: 'I didn’t know them. I said good morning, and that I was expecting Wren.' }] },
    { id: 'end-now', to: 'bye', lines: [{ who: 'wren', text: 'He asked me if it’d stay dry for the weekend. I said I didn’t know. I’ve never said that before. It was like taking a hat off.', mood: 'happy' }] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, ID, { [`${ID}.end`]: answerOf(g.store.state, ID) ?? 'now' }) }, thank(ID, 'wren', 12), { do: 'bond', a: 'wren', b: 'finn', like: 10 }], lines: [
      { who: 'finn', text: 'It hasn’t worked since 1991, mind. It’s said “change” every day for years. I only tapped it to be friendly.' },
      { who: 'wren', text: 'So I was better than it. …I’m keeping the job. Tomorrow: bright, with me in it.', mood: 'happy' },
      { who: 'wren', text: 'You get the porch. It’s got a gable. I was saving it for somebody grand, and then you went and were nice.' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 100 }, { do: 'unlock', key: 'porch:porch-gable' }],
  rewardText: 'A gabled porch that Wren was saving for somebody grand. 100 shells.',
});

smallTalk(
  { id: 'sorry-weather', who: 'wren', to: 'finn', lines: ['Dry till four, then dramatic.', 'Is that the forecast?', 'It’s my plans. You may use them.'], when: ended('seats', 'dress', 'now') },
  { id: 'sorry-seats', who: 'finn', lines: ['Wren and I have a sit down on Sundays now.', 'To say sorry?', 'We ran out of sorry. We do the crossword.'], when: ended('seats') },
  { id: 'sorry-dress', who: 'wren', lines: ['I’ve kept the sorry clothes.', 'Planning something?', 'I like to have the option.'], when: ended('dress') },
  { id: 'sorry-now', who: 'wren', lines: ['I sat on something again.', 'What?', 'A cushion. I’ve told everyone anyway.'], when: ended('now') },
);
habits({ id: 'sorry-crossword', who: ['wren', 'finn'], act: 'tea', from: 900, to: 980, house: (s) => s.player.house, when: ended('seats'), minutes: 60, days: (d) => d % 7 === 6 });
