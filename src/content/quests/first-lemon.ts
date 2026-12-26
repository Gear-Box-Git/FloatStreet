import type { Game } from '@/core/game';
import type { ClothingLayer, GameState, Id, PlacedItem } from '@/core/types';
import { look } from '@/data/palette';
import { quests } from '@/quests/contracts';
import { all, answerOf, apart, changedClothes, checklist, chosenColours, colourWord, freshItems, homeOf, isA, isBright, isDone, near, noteClothes, noteItems, onTopOf, openTool, outfitOf, placeOf, placeWord, canSit, rested, seatCount, setFacts, setVars, tally, thank, varsOf } from '@/quests/goals';
import { habits, smallTalk } from '@/quests/legacy';

const SERIES = { id: 'first-lemon', title: 'The first lemon', of: 3 };
const odas = (s: Readonly<GameState>) => s.facts['lemon.end'] === 'oda';

const bright = (c: string) => isBright(look(c));

/* ---------- 1. A flower ---------- */
const ONE = 'first-lemon-1';
const flowers = (s: Readonly<GameState>) => freshItems(s, ONE, homeOf(s)).filter((i) => isA(i, 'plants') && placeOf(i) === 'deck');
const beeWear = (s: Readonly<GameState>) => Object.entries(outfitOf(s, 'theo')).flatMap(([layer, p]) => (p && layer !== 'shoes' && layer !== 'glasses' ? [p] : []));
quests.add({
  id: ONE, title: 'A flower', kind: 'story', giver: 'theo', order: 61, series: { ...SERIES, part: 1 }, visitors: ['theo'],
  summary: 'Theo is on your deck, humming one note',
  when: (s) => s.facts['oda.home'] === true && isDone(s, 'theo-lemon') && tally(s) >= 12,
  answers: [
    { id: 'deck', label: 'A deck in flower', designed: true, legacy: 'The bee still comes past to check.' },
    { id: 'bee', label: 'Dress Theo for a bee', designed: true, legacy: 'Theo is known to at least one bee.' },
    { id: 'brush', label: 'A paintbrush, and dignity', designed: false, legacy: 'Theo and the lemon don’t discuss it.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Theo about the humming', talk: { with: 'theo', start: 'hello' }, marker: () => ({ resident: 'theo' }) },
    {
      id: 'deck', phase: 1, task: 'Make your deck worth a bee’s while', talk: { with: 'theo', start: 'again' }, tool: () => ({ mode: 'decorate' }),
      goal: (game) => { const f = flowers(game.store.state); return checklist([[f.length >= 3, `Three plants, new or moved, out on the deck. ${f.length} so far.`], [f.some((i) => chosenColours(i).length > 0), 'Give one a colour of your own. Bees steer by colour.']]); },
      then: [{ do: 'run', fn: (g) => { const cs = flowers(g.store.state).flatMap(chosenColours), c = cs.find(bright) ?? cs[0]; setVars(g, ONE, { colour: colourWord(c) }); } }, { do: 'step', step: 'end' }],
    },
    {
      id: 'bee', phase: 1, task: 'Dress Theo as something a bee would visit', talk: { with: 'theo', start: 'again' }, tool: () => ({ mode: 'dress', args: { resident: 'theo' } }), marker: () => ({ resident: 'theo' }),
      goal: (game) => { const s = game.store.state, w = beeWear(s); return checklist([[!!outfitOf(s, 'theo').hat, 'Flowers have a top. Find him a hat.'], [w.some((p) => p.look.print), 'A pattern on something. Flowers have them, so bees know where to land.'], [w.filter((p) => isBright(p.look)).length >= 3, 'Three bright things on him at once. He should be visible from the allotments.'], [changedClothes(s, ONE, 'theo'), 'Change something. The bee has seen him as he is.']]); },
      then: [{ do: 'run', fn: (g) => { const s = g.store.state; setVars(g, ONE, { colour: colourWord(outfitOf(s, 'theo').hat?.look.c[0] ?? 'sun'), stripes: beeWear(s).some((p) => /^stripe/.test(p.look.print ?? '')) }); } }, { do: 'step', step: 'end' }],
    },
    { id: 'end', phase: 2, task: 'Ask Theo whether it worked', talk: { with: 'theo', start: 'end' }, marker: () => ({ resident: 'theo' }) },
  ],
  talk: [
    { id: 'hello', lines: [], effects: [noteItems(ONE), noteClothes(ONE, 'theo')], go: (s) => `hello-${s.facts['lemon.end'] ?? 'window'}` },
    { id: 'hello-window', to: 'ask', lines: [{ who: 'theo', text: 'The lemon’s got a flower. One. It’s facing out of your window, so it can see who’s coming.', mood: 'happy' }] },
    { id: 'hello-deck', to: 'ask', lines: [{ who: 'theo', text: 'The lemon’s got a flower. One. The other plants are being very decent about it.', mood: 'happy' }] },
    { id: 'hello-oda', to: 'ask', lines: [{ who: 'theo', text: 'The lemon’s got a flower. One. Oda got to the end of the Odyssey, and it just… opened.', mood: 'happy' }] },
    {
      id: 'ask', lines: [
        { who: 'theo', text: 'It needs a bee now. I’ve been humming, so they know it’s friendly.' },
        { who: 'player', text: 'Has one come?' },
        { who: 'theo', text: 'One came to the end of the jetty, looked at me, and went back to the allotments. How do you interest a bee?', mood: 'tired' },
      ],
      choices: [
        { id: 'deck', text: 'Make our deck worth the trip', icon: 'plant', tone: 'primary', answer: 'deck', to: 'deck' },
        { id: 'bee', text: 'Dress you as something it would visit', icon: 'hat', tone: 'warm', answer: 'bee', to: 'bee' },
        { id: 'brush', text: 'A paintbrush. And dignity', icon: 'brush', tone: 'plain', answer: 'brush', to: 'brush' },
      ],
    },
    { id: 'deck', effects: [{ do: 'step', step: 'deck' }, openTool], lines: [{ who: 'theo', text: 'A whole deck in flower. Then it can do the lemon on the way home. People will do anything if it’s on the way home.', mood: 'happy' }] },
    { id: 'bee', effects: [{ do: 'step', step: 'bee' }, openTool], lines: [{ who: 'theo', text: 'Me? As a flower? I’m quite tall for one. No, all right. I’ll stand near the lemon and look open.', mood: 'surprised' }] },
    { id: 'brush', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'theo', text: 'You just… dab?' },
      { who: 'player', text: 'Gently. And look at something else.' },
      { who: 'theo', text: 'I’ll put a clean shirt on.', mood: 'surprised' },
    ] },
    { id: 'again', lines: [{ who: 'theo', text: 'There was a wasp. I was polite, but I made it clear it wasn’t what we’re looking for. How’s it coming on?' }], choices: [
      { id: 'on', text: 'Coming into bloom', icon: 'plant', tone: 'primary', effects: [openTool] },
      { id: 'deck', text: 'Let’s fill the deck with flowers', icon: 'plant', tone: 'warm', when: (s) => answerOf(s, ONE) !== 'deck', answer: 'deck', to: 'deck' },
      { id: 'bee', text: 'Let’s dress you up instead', icon: 'hat', tone: 'warm', when: (s) => answerOf(s, ONE) !== 'bee', answer: 'bee', to: 'bee' },
      { id: 'brush', text: 'There’s always the paintbrush', icon: 'brush', tone: 'plain', answer: 'brush', to: 'brush' },
    ] },
    { id: 'end', lines: [], go: (s) => { const a = answerOf(s, ONE); return a === 'bee' ? (varsOf(s, ONE).stripes ? 'bee-stripes' : 'bee-plain') : a === 'brush' ? 'end-brush' : 'end-deck'; } },
    { id: 'end-deck', to: 'bye', lines: [{ who: 'theo', text: 'It came. It went straight to the {colour}, then round everything else like it was shopping, and did the lemon last.', mood: 'happy' }] },
    { id: 'bee-stripes', to: 'bye', lines: [{ who: 'theo', text: 'It landed on my stripes and waited. I think it thought I was in charge. So I walked it over to the lemon.', mood: 'happy' }] },
    { id: 'bee-plain', to: 'bye', lines: [{ who: 'theo', text: 'It sat on my {colour} hat for ten minutes. I walked to the lemon very slowly. I’ve never felt so chosen.', mood: 'happy' }] },
    { id: 'end-brush', to: 'bye', lines: [{ who: 'theo', text: 'I dabbed. We both looked at the horizon. Afterwards I said thank you. I think that was right.' }] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, ONE, { 'lemon.flower': answerOf(g.store.state, ONE) ?? 'deck' }) }, thank(ONE, 'theo', 12)], lines: [
      { who: 'theo', text: 'Then all the petals fell off, and I had a bad night.' },
      { who: 'theo', text: 'But there’s something left behind. It’s green. It’s the size of a pea. I’ve not told anybody.', mood: 'surprised' },
      { who: 'player', text: 'Nobody at all?' },
      { who: 'theo', text: 'Forty-six people. You’re the forty-seventh. I may have offered some of them a slice.' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 120 }, { do: 'give', def: 'potting-table' }],
  rewardText: 'Theo’s second-best potting table. 120 shells.',
});

/* ---------- 2. Forty-seven first slices ---------- */
const TWO = 'first-lemon-2';
/** Tables with a crowd round them, best first. At least some of it has to be new. */
const claims = (s: Readonly<GameState>) => {
  const h = homeOf(s), fresh = freshItems(s, TWO, h);
  return all(h).filter((i) => isA(i, 'tables') || i.def === 'games-table').map((t) => { const seats = all(h).filter((c) => canSit(c) && c.id !== t.id && placeOf(c) === placeOf(t) && apart(h, c, t) < 2.3); return { t, n: seatCount(seats), moved: seats.some((c) => fresh.includes(c)), laid: onTopOf(h, t).some((c) => fresh.includes(c)) }; })
    .sort((a, b) => Math.min(b.n, 6) + Number(b.laid) + Number(b.moved) - Math.min(a.n, 6) - Number(a.laid) - Number(a.moved));
};
const STERN = new Set(['black', 'dark', 'navy', 'plum', 'wine-red', 'walnut', 'brown', 'dark green', 'grey', 'violet']);
const robe = (s: Readonly<GameState>) => { const o = outfitOf(s, 'oda'); return o.coat ?? o.dress; };
quests.add({
  id: TWO, title: 'Forty-seven first slices', kind: 'story', giver: 'theo', order: 62, series: { ...SERIES, part: 2 }, visitors: ['theo', 'noor'],
  summary: 'Theo is on your deck with a very long list',
  when: (s) => rested(s, ONE, 2),
  answers: [
    { id: 'table', label: 'A table for the whole claim', designed: true, legacy: 'Forty-seven people have held the lemon.' },
    { id: 'judge', label: 'Dress a judge', designed: true, legacy: 'Oda’s ruling still stands.' },
    { id: 'truth', label: 'Tell them all at once', designed: false, legacy: 'Finn owes eleven people a whale.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Theo about the list', talk: { with: 'theo', start: 'hello' }, marker: () => ({ resident: 'theo' }) },
    {
      id: 'table', phase: 1, task: 'Set a table for forty-seven, six at a time', talk: { with: 'theo', start: 'again' }, tool: () => ({ mode: 'decorate' }),
      goal: (game) => { const c = claims(game.store.state)[0]; return checklist([[!!c, 'It starts with a table.'], [(c?.n ?? 0) >= 6, `Seats for six round one table. ${c?.n ?? 0} so far.`], [!!c?.moved, 'Pull up at least one seat that wasn’t there before.'], [!!c?.laid, 'Put something new on the table, so the lemon isn’t up there by itself.']]); },
      then: [{ do: 'run', fn: (g) => { const s = g.store.state, c = claims(s)[0]; if (c) setVars(g, TWO, { room: placeWord(homeOf(s), placeOf(c.t)) }); } }, { do: 'step', step: 'end' }],
    },
    {
      id: 'judge', phase: 1, task: 'Dress Oda as a judge', talk: { with: 'theo', start: 'again' }, tool: () => ({ mode: 'dress', args: { resident: 'oda' } }), marker: () => ({ house: 'oda-house', resident: 'oda' }),
      goal: (game) => { const s = game.store.state, o = outfitOf(s, 'oda'); return checklist([[!!robe(s), 'A judge has robes. A coat or a dress will do.'], [!!(o.hat || o.scarf), 'Something official on top: a hat for a wig, or a stern scarf.'], [changedClothes(s, TWO, 'oda'), 'Change something. They all know her in this one.']]); },
      then: [{ do: 'run', fn: (g) => { const c = colourWord(robe(g.store.state)?.look.c[0] ?? 'soot'); setVars(g, TWO, { colour: c, stern: STERN.has(c) }); } }, { do: 'step', step: 'end' }],
    },
    { id: 'end', phase: 2, task: 'Hear what became of the claims', talk: { with: 'theo', start: 'end' }, marker: () => ({ resident: 'theo' }) },
  ],
  talk: [
    { id: 'hello', lines: [], effects: [noteItems(TWO), noteClothes(TWO, 'oda')], go: (s) => `hello-${s.facts['lemon.flower'] ?? 'deck'}` },
    { id: 'hello-deck', to: 'ask', lines: [{ who: 'theo', text: 'It’s a lemon! It’s gone yellow. That bee’s been back twice to look at it, like an aunt.', mood: 'happy' }] },
    { id: 'hello-bee', to: 'ask', lines: [{ who: 'theo', text: 'It’s a lemon! It’s gone yellow. I put the hat back on to go and see it. I felt it should know who I was.', mood: 'happy' }] },
    { id: 'hello-brush', to: 'ask', lines: [{ who: 'theo', text: 'It’s a lemon! It’s gone yellow. I think it’s got my chin. That’ll be the paintbrush.', mood: 'happy' }] },
    {
      id: 'ask', lines: [
        { who: 'theo', text: 'Only, I’ve promised the first slice to forty-seven people. One at a time. I meant it every time.', mood: 'tired' },
        { who: 'player', text: 'Who did you promise first?' },
        { who: 'theo', text: 'Noor. Before there was even a tree. She said she’d never had the first of anything, only the ends. She won’t remember.' },
      ],
      choices: [
        { id: 'hers', text: 'She’ll remember. It’s hers', icon: 'heart', tone: 'primary', effects: [{ do: 'set', key: 'noor', value: 'kind' }], to: 'hers' },
        { id: 'fair', text: 'Then she’s one of forty-seven', icon: 'person', tone: 'plain', effects: [{ do: 'set', key: 'noor', value: 'fair' }], to: 'fair' },
      ],
    },
    { id: 'hers', to: 'plan', lines: [{ who: 'theo', text: 'I could say it was a small one. So it didn’t look like anything.' }, { who: 'player', text: 'It’ll look like something.' }, { who: 'theo', text: 'Yes. Good. That still leaves forty-six.', mood: 'love' }] },
    { id: 'fair', to: 'plan', lines: [{ who: 'theo', text: 'That’s what she’d say. She’s very fair. I’ll keep her under N.' }] },
    { id: 'plan', lines: [{ who: 'theo', text: 'They’re all coming. Today. They’re bringing their own plates. What do we do?', mood: 'surprised' }], choices: [
      { id: 'table', text: 'Seat them all, six at a time', icon: 'table', tone: 'primary', answer: 'table', to: 'table' },
      { id: 'judge', text: 'It needs a judge. It needs Oda', icon: 'tee', tone: 'warm', answer: 'judge', to: 'judge' },
      { id: 'truth', text: 'Tell them the truth, all at once', icon: 'chat', tone: 'plain', answer: 'truth', to: 'truth' },
    ] },
    { id: 'table', effects: [{ do: 'step', step: 'table' }, openTool], lines: [{ who: 'theo', text: 'Six at a time. Like lifeboats. I’ll do the calling out. I’ve got the list, and some of it’s even in order.', mood: 'happy' }] },
    { id: 'judge', effects: [{ do: 'step', step: 'judge' }, openTool], lines: [{ who: 'theo', text: 'Oda says she’ll do it if she’s dressed for it. She says justice is nine parts sleeve.', mood: 'happy' }] },
    { id: 'truth', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'theo', text: 'All of them? With their plates?' },
      { who: 'player', text: 'It saves doing it forty-seven times.' },
      { who: 'theo', text: 'Will you stand next to me? You needn’t say anything. Just be tall.', mood: 'tired' },
    ] },
    { id: 'again', lines: [{ who: 'theo', text: 'There’s a queue. Somebody’s brought a chair. Somebody’s brought cream. How are we doing?', mood: 'tired' }], choices: [
      { id: 'on', text: 'Tell them five minutes', icon: 'walk', tone: 'primary', effects: [openTool] },
      { id: 'table', text: 'Let’s sit them down instead', icon: 'table', tone: 'warm', when: (s) => answerOf(s, TWO) !== 'table', answer: 'table', to: 'table' },
      { id: 'judge', text: 'Let’s have Oda judge it instead', icon: 'tee', tone: 'warm', when: (s) => answerOf(s, TWO) !== 'judge', answer: 'judge', to: 'judge' },
      { id: 'truth', text: 'Let’s just tell them', icon: 'chat', tone: 'plain', answer: 'truth', to: 'truth' },
    ] },
    { id: 'end', lines: [], go: (s) => { const v = varsOf(s, TWO), a = answerOf(s, TWO); return a === 'judge' ? (v.stern ? 'judge-stern' : 'judge-bright') : a === 'truth' ? 'end-truth' : v.room === 'deck' ? 'table-deck' : 'table-in'; } },
    { id: 'table-deck', to: 'noor', lines: [{ who: 'theo', text: 'Six at a time, out on the deck. The lemon went round, and everybody held it. Then nobody could bring themselves to say “cut”.', mood: 'happy' }] },
    { id: 'table-in', to: 'noor', lines: [{ who: 'theo', text: 'They filed through the {room} six at a time, and each of them held it. After that, nobody could bring themselves to say “cut”.', mood: 'happy' }] },
    { id: 'judge-stern', to: 'ruling', lines: [{ who: 'theo', text: 'She came in all that {colour}, and forty-seven people stood up. She hasn’t told them they can sit down.', mood: 'surprised' }] },
    { id: 'judge-bright', to: 'ruling', lines: [{ who: 'theo', text: 'She came in {colour}. She said justice had been drab for long enough, and that Finn was to take his elbows off it.', mood: 'happy' }] },
    { id: 'ruling', to: 'noor', lines: [{ who: 'theo', text: 'She ruled that the first slice belongs to whoever can wait the longest. So they’ve all gone home to wait.', mood: 'happy' }] },
    { id: 'end-truth', to: 'noor', lines: [{ who: 'theo', text: 'I said it. It went very quiet. Then Finn said he’d once promised eleven people the same whale, and they all put their plates down.', mood: 'happy' }] },
    { id: 'noor', lines: [], go: (s) => (varsOf(s, TWO).noor === 'kind' ? 'noor-kind' : 'noor-fair') },
    { id: 'noor-kind', to: 'bye', lines: [{ who: 'noor', text: 'He says it’s got my name on. I thought that was just an expression. It’s in pencil. He’s done the double O like two lemons.', mood: 'love' }] },
    { id: 'noor-fair', to: 'bye', lines: [{ who: 'noor', text: 'I looked at the list. I’m under N. It’s a very tidy list. I’d have put the N a bit nearer the top, but I’m not a list person.' }] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => { const s = g.store.state; setFacts(g, TWO, { 'lemon.slices': answerOf(s, TWO) ?? 'table', 'lemon.noor': String(varsOf(s, TWO).noor ?? 'fair') }); } }, thank(TWO, 'theo', 12)], lines: [
      { who: 'theo', text: 'So it’s still whole. It’s still on the branch. And now everybody’s stopped asking when, and started asking what it’s for.' },
      { who: 'theo', text: 'I’d only ever planned as far as “lemon”.', mood: 'surprised' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 140 }, { do: 'unlock', key: 'wallStyle:stripe' }],
  rewardText: 'Striped walls, like a proper tea tent. 140 shells.',
});

/* ---------- 3. Lemon ---------- */
const THREE = 'first-lemon-3';
const SHOWS: ClothingLayer[] = ['hat', 'scarf', 'top', 'coat', 'dress', 'legs'];
const seen = (s: Readonly<GameState>, who: Id): string[] => { const o = outfitOf(s, who); return SHOWS.map((l) => o[l]?.look.c[0]).filter((c): c is string => !!c); };
const together = (s: Readonly<GameState>) => seen(s, 'theo').find((c) => seen(s, 'noor').includes(c));
/** Three plants near one another in the same colour, picked by the player. */
const family = (s: Readonly<GameState>): { colour: string; list: PlacedItem[] } => {
  const h = homeOf(s), fresh = freshItems(s, THREE, h).filter((i) => isA(i, 'plants')), found = new Map<string, PlacedItem[]>();
  for (const i of fresh) for (const c of new Set(chosenColours(i))) { const k = `${placeOf(i)}|${c}`; found.set(k, [...(found.get(k) ?? []), i]); }
  const best = [...found].sort((a, b) => b[1].length - a[1].length || Number(bright(b[0].split('|')[1])) - Number(bright(a[0].split('|')[1])))[0];
  return best ? { colour: best[0].split('|')[1], list: best[1] } : { colour: '', list: [] };
};
quests.add({
  id: THREE, title: 'Lemon', kind: 'story', giver: 'theo', order: 63, series: { ...SERIES, part: 3 }, visitors: ['theo', 'noor'],
  summary: 'Theo and Noor are both looking at one lemon',
  when: (s) => rested(s, TWO, 2),
  answers: [
    { id: 'tart', label: 'One tart, for everybody', designed: true, legacy: 'Forty-seven people remember a forkful.' },
    { id: 'plant', label: 'Plant it', designed: true, legacy: 'There are eleven small lemons coming, eventually.' },
    { id: 'leave', label: 'Don’t pick it', designed: false, legacy: 'The first lemon is still the first lemon.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'See what Theo and Noor are looking at', talk: { with: 'theo', start: 'hello' }, marker: () => ({ resident: 'theo' }) },
    {
      id: 'tart', phase: 1, task: 'Dress Theo and Noor to carry in a very small tart', talk: { with: 'theo', start: 'again' },
      tool: (s) => ({ mode: 'dress', args: { resident: changedClothes(s, THREE, 'theo') ? 'noor' : 'theo' } }), marker: () => ({ resident: 'theo' }),
      goal: (game) => { const s = game.store.state; return checklist([[changedClothes(s, THREE, 'theo'), 'Find Theo something to carry a tart in.'], [changedClothes(s, THREE, 'noor'), 'Now Noor. Tap the tick, then the quest card, to dress her.'], [!!together(s), 'Give them one main colour in common, so it’s clear who is with the tart.']]); },
      then: [{ do: 'run', fn: (g) => { const c = together(g.store.state); if (c) setVars(g, THREE, { colour: colourWord(c) }); } }, { do: 'step', step: 'end' }],
    },
    {
      id: 'plant', phase: 1, task: 'Make a home for the lemon’s children', talk: { with: 'theo', start: 'again' }, tool: () => ({ mode: 'decorate' }),
      goal: (game) => {
        const s = game.store.state, h = homeOf(s), f = family(s), any = freshItems(s, THREE, h).filter((i) => isA(i, 'plants')).length;
        return checklist([[any >= 3, `Three new plants, to keep the pips company. ${any} so far.`], [f.list.length >= 3, 'Together, with one colour of yours on all three, so they know they’re family.'], [f.list.some((i) => near(h, i, 2.6).some(canSit)), 'A seat beside them. It takes about five years.']]);
      },
      then: [{ do: 'run', fn: (g) => { const s = g.store.state, f = family(s); if (f.list[0]) setVars(g, THREE, { colour: colourWord(f.colour), room: placeWord(homeOf(s), placeOf(f.list[0])) }); } }, { do: 'step', step: 'end' }],
    },
    { id: 'end', phase: 2, task: 'Find out what it was for', talk: { with: 'theo', start: 'end' }, marker: () => ({ resident: 'theo' }) },
  ],
  talk: [
    { id: 'hello', lines: [], effects: [noteItems(THREE), noteClothes(THREE, 'theo'), noteClothes(THREE, 'noor')], go: (s) => (s.facts['lemon.noor'] === 'kind' ? 'hello-kind' : 'hello-fair') },
    { id: 'hello-kind', to: 'slices', lines: [{ who: 'noor', text: 'I’ve told him he can have it back. It’s his lemon.' }, { who: 'theo', text: 'It’s got your name on.' }, { who: 'noor', text: 'It’s pencil, Theo.', mood: 'happy' }] },
    { id: 'hello-fair', to: 'slices', lines: [{ who: 'theo', text: 'It’s ready. It nearly came off in my hand. So I took my hand away.' }, { who: 'noor', text: 'I was only passing. I happened to have a cake tin. And a zester.' }] },
    { id: 'slices', lines: [], go: (s) => `slices-${s.facts['lemon.slices'] ?? 'table'}` },
    { id: 'slices-table', to: 'ask', lines: [{ who: 'theo', text: 'People keep asking after it by weight. That’s what comes of letting everybody hold it.' }] },
    { id: 'slices-judge', to: 'ask', lines: [{ who: 'theo', text: 'They’re all still waiting, by the way. Finn says he can do it till March. Oda’s keeping a chart.' }] },
    { id: 'slices-truth', to: 'ask', lines: [{ who: 'theo', text: 'Nobody’s pushing, since I told them. That’s worse, in a way. They just nod at me.' }] },
    {
      id: 'ask', lines: [{ who: 'theo', text: 'You only get to do the first one once. What’s it for?' }],
      choices: [
        { id: 'tart', text: 'Noor makes one thing. We all eat it', icon: 'star', tone: 'primary', answer: 'tart', to: 'tart' },
        { id: 'plant', text: 'It’s for more lemons. Plant it', icon: 'plant', tone: 'warm', answer: 'plant', to: 'plant' },
        { id: 'leave', text: 'It isn’t for anything. Leave it be', icon: 'tick', tone: 'plain', answer: 'leave', to: 'leave' },
      ],
    },
    { id: 'tart', effects: [{ do: 'step', step: 'tart' }, openTool], lines: [{ who: 'noor', text: 'It’ll be four inches across. For forty-seven. It’ll need carrying in as if it’s much bigger. We should look like we’re with it.', mood: 'surprised' }] },
    { id: 'plant', effects: [{ do: 'step', step: 'plant' }, openTool], lines: [{ who: 'theo', text: 'Eleven pips. I counted through the skin. They’ll want somewhere to be small, and somebody sitting with them.', mood: 'happy' }] },
    { id: 'leave', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'theo', text: 'Not pick it? What would I tell people?' },
      { who: 'player', text: 'That it’s still the first one.' },
      { who: 'theo', text: 'It could be the first one for ages.', mood: 'happy' },
    ] },
    { id: 'again', lines: [{ who: 'theo', text: 'It’s just hanging there, being ready. I’ve told it there’s no hurry. I was mostly telling me.' }], choices: [
      { id: 'on', text: 'Nearly there', icon: 'star', tone: 'primary', effects: [openTool] },
      { id: 'tart', text: 'Let Noor make something of it', icon: 'star', tone: 'warm', when: (s) => answerOf(s, THREE) !== 'tart', answer: 'tart', to: 'tart' },
      { id: 'plant', text: 'Let’s plant it instead', icon: 'plant', tone: 'warm', when: (s) => answerOf(s, THREE) !== 'plant', answer: 'plant', to: 'plant' },
      { id: 'leave', text: 'Let’s leave it on the tree', icon: 'tick', tone: 'plain', answer: 'leave', to: 'leave' },
    ] },
    { id: 'end', lines: [], go: (s) => { const a = answerOf(s, THREE); return a === 'plant' ? (varsOf(s, THREE).room === 'deck' ? 'plant-deck' : 'plant-in') : `end-${a ?? 'leave'}`; } },
    { id: 'end-tart', to: 'us', lines: [{ who: 'theo', text: 'We carried it in, both in {colour}. It was four inches across. Everybody stood up.', mood: 'happy' }, { who: 'noor', text: 'I cut it with a ruler. Forty-seven forkfuls. There weren’t any crumbs. Not one. They ate the crumbs.', mood: 'happy' }] },
    { id: 'plant-deck', to: 'us', lines: [{ who: 'theo', text: 'Eleven pips, out on the deck, among the {colour}. They know they’re family. One of them’s already sulking.', mood: 'happy' }, { who: 'noor', text: 'I got the peel. It made exactly one bun. We had half each.' }] },
    { id: 'plant-in', to: 'us', lines: [{ who: 'theo', text: 'Eleven pips, in the {room}, all in {colour} so they know they’re family. I’ve promised nobody anything. It’s been hard.', mood: 'happy' }, { who: 'noor', text: 'I got the peel. It made exactly one bun. We had half each.' }] },
    { id: 'end-leave', to: 'us', lines: [{ who: 'theo', text: 'It’s still up there. People come and look at it, and go home quieter. Pip saluted it.', mood: 'happy' }, { who: 'noor', text: 'I bring a bun over and we sit underneath. It smells better than anything I’ve made. I’m trying to be glad for it.' }] },
    { id: 'us', lines: [], go: (s) => (s.facts['lemon.noor'] === 'kind' ? 'sweet' : 'friends') },
    // Said for each of them, so that both of them know.
    { id: 'sweet', to: 'bye', effects: [{ do: 'bond', a: 'theo', b: 'noor', like: 40, love: 55 }, { do: 'bond', a: 'noor', b: 'theo', like: 40, love: 55 }, { do: 'fact', key: 'lemon.sweet', value: true }], lines: [
      { who: 'theo', text: 'Then she asked if I’d had any supper, and I hadn’t, so we did. And it got dark, and neither of us noticed.', mood: 'love' },
      { who: 'noor', text: 'I noticed.', mood: 'love' },
    ] },
    { id: 'friends', to: 'bye', effects: [{ do: 'bond', a: 'theo', b: 'noor', like: 25 }, { do: 'bond', a: 'noor', b: 'theo', like: 25 }], lines: [
      { who: 'theo', text: 'Noor’s given me a good knife, for next time. She says every lemon’s the first one to somebody.', mood: 'happy' },
      { who: 'noor', text: 'I said don’t cut towards yourself.' },
    ] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, THREE, { 'lemon.fate': answerOf(g.store.state, THREE) ?? 'leave' }) }, thank(THREE, 'theo', 15), thank(THREE, 'noor', 8)], lines: [
      { who: 'theo', text: 'I promised you the first slice before it was even a flower. So here’s the yellow. I wrote it down the day it turned.' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 240 }, { do: 'recipe', id: 'gift.first-lemon', name: 'The day it turned', maker: 'Theo', look: look('lemon', 'marigold', 'fern', 'lemons') }],
  rewardText: 'A finish from Theo, called The day it turned. 240 shells.',
  after: { title: 'The day it turned', task: 'Theo’s yellow is with your finishes. It goes on anything' },
});

const fate = (s: Readonly<GameState>, ...how: string[]) => how.includes(String(s.facts['lemon.fate']));
smallTalk(
  { id: 'first-lemon-pea', who: 'theo', lines: ['It was bigger this morning.', 'The lemon?', 'I’ve started measuring it in peas.'], when: (s) => typeof s.facts['lemon.flower'] === 'string' && !s.facts['lemon.slices'] },
  { id: 'first-lemon-whale', who: 'finn', lines: ['I had my hands on that lemon.', 'And?', 'Lighter than a whale.'], when: (s) => s.facts['lemon.slices'] === 'table' },
  { id: 'first-lemon-court', who: 'oda', lines: ['Are you still waiting?', 'For the lemon? Yes.', 'Good. The court is watching.'], when: (s) => s.facts['lemon.slices'] === 'judge' && !fate(s, 'tart') },
  { id: 'first-lemon-truth', who: 'theo', lines: ['I told somebody the truth again.', 'How was it?', 'Quicker.'], when: (s) => s.facts['lemon.slices'] === 'truth' },
  { id: 'first-lemon-tart', lines: ['Did you get a forkful?', 'Of the lemon? I had crumb thirty-one.', 'Thirty-one was a good crumb.'], when: (s) => fate(s, 'tart') },
  { id: 'first-lemon-pips', who: 'theo', lines: ['Nine of the pips are up.', 'And the other two?', 'Thinking.'], when: (s) => fate(s, 'plant') },
  { id: 'first-lemon-still', lines: ['Is it still on the tree?', 'Still on the tree.', 'Good for it.'], when: (s) => fate(s, 'leave') },
  { id: 'first-lemon-sweet', who: 'noor', to: 'theo', lines: ['You’ve got flour on your ear.', 'I haven’t been near the flour.', 'No. I have.'], when: (s) => s.facts['lemon.sweet'] === true, mood: 'love' },
);
/** Wherever the lemon lives is where they go. */
const lemons = (s: Readonly<GameState>) => (odas(s) ? 'oda-house' : s.player.house);
habits(
  { id: 'first-lemon-two', who: ['theo', 'noor'], act: 'tea', from: 1020, to: 1080, house: lemons, when: (s) => s.facts['lemon.sweet'] === true, minutes: 80, days: (d) => d % 3 === 2 },
  { id: 'first-lemon-noor', who: ['noor'], act: 'tea', from: 1020, to: 1080, house: lemons, when: (s) => fate(s, 'tart', 'plant', 'leave') && s.facts['lemon.sweet'] !== true, minutes: 45, days: (d) => d % 4 === 2 },
);
