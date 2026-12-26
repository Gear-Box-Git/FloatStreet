import type { Game } from '@/core/game';
import type { GameState, House, PlacedItem } from '@/core/types';
import { items, prints, rooms } from '@/data/defs';
import { look } from '@/data/palette';
import { quests } from '@/quests/contracts';
import { habits, smallTalk } from '@/quests/legacy';
import {
  all, answerOf, apart, canSit, checklist, colourWord, dressFor, freshItems, freshPieces, hasTag, homeOf, inPlace, instead, isA, isBright, near, nearWindow, noteItems, noteOutfit, onTopOf,
  openTool, outfitFor, placeOf, rested, seatCount, setFacts, setVars, tally, thank, varsOf,
} from '@/quests/goals';
import { shortName } from '@/sim/words';
import { odaCanGetHome } from './oda-front-step';

/** Ellis writes a book about somewhere else. Facts: page.where, page.owls, page.end. */
const HOUSE = 'oda-house', series = (part: number) => ({ id: 'page-300', title: 'Page three hundred', part, of: 3 });
const odas = (s: Readonly<GameState>): House | undefined => s.houses[HOUSE];
const atHome = (s: Readonly<GameState>): boolean => s.residents.ellis?.home === s.player.house;
const listOf = (words: string[]): string => words.join(', ').replace(/, ([^,]*)$/, ' or $1');

/* ---------- 1. Not about anybody ---------- */
const ONE = 'page-300-1';
interface Desk { it: PlacedItem; seats: number; window: boolean; pictures: boolean }
/** New or moved desks, best first. The best has one seat and nothing at all to look at. */
function desks(s: Readonly<GameState>): Desk[] {
  const h = homeOf(s), bad = (d: Desk) => Number(d.seats !== 1) + Number(d.window) + Number(d.pictures);
  return freshItems(s, ONE, h).filter((i) => i.at.kind === 'room' && isA(i, 'tables') && (items.get(i.def).top ?? 0) > 0.6).map((it) => ({
    it, seats: all(h).filter((c) => canSit(c) && placeOf(c) === placeOf(it) && apart(h, c, it) < 1.2).length,
    window: nearWindow(h, it, 1.9), pictures: near(h, it, 1.6).some((i) => /picture|mirror|tv$/.test(i.def)),
  })).sort((a, b) => bad(a) - bad(b));
}
const isHat = (p: { layer: string; def: string }): boolean => p.layer === 'hat' && p.def !== 'hat-hijab';

quests.add({
  id: ONE, title: 'Not about anybody', kind: 'story', giver: 'ellis', order: 41, series: series(1),
  summary: 'Ellis stops writing whenever you come in',
  when: (s) => s.facts['oda.home'] === true && tally(s) >= 13 && atHome(s),
  answers: [
    { id: 'study', label: 'A desk with nothing to look at', designed: true, legacy: 'There is a wall in Ellis’s book.' },
    { id: 'coat', label: 'Dress him as the detective', designed: true, legacy: 'People tell Ellis things.' },
    { id: 'ferry', label: 'Write on the ferry', designed: false, legacy: 'The captain is careful round Ellis.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Ellis what he’s writing', talk: { with: 'ellis', start: 'hello' }, marker: () => ({ resident: 'ellis' }) },
    {
      id: 'study', phase: 1, task: 'Give Ellis a desk with nothing to look at', talk: { with: 'ellis', start: 'again' }, tool: () => ({ mode: 'decorate' }),
      goal: (game) => {
        const d = desks(game.store.state)[0];
        return checklist([
          [!!d, 'A desk or a proper table, indoors: a new one, or one you have moved or repainted.'], [d?.seats === 1, d && d.seats > 1 ? 'Only one seat at it. Two is an audience.' : 'One seat, pulled up to it.'],
          [!!d && !d.window, 'Further from the window. He can see people through it.'], [!!d && !d.pictures, 'Nothing on show near it: no pictures, no mirror, no telly.'],
        ]);
      },
      then: [{ do: 'run', fn: (g) => { const s = g.store.state, d = desks(s)[0], r = d && homeOf(s).rooms[placeOf(d.it)]; if (r) setVars(g, ONE, { colour: colourWord(r.wall.c[0]), study: rooms.find(r.def)?.kind === 'study' }); } }, { do: 'step', step: 'end' }],
    },
    {
      id: 'coat', phase: 1, task: 'Dress Ellis as a detective', talk: { with: 'ellis', start: 'again' }, tool: () => ({ mode: 'dress', args: { resident: 'ellis' } }),
      goal: (game) => {
        const s = game.store.state, n = freshPieces(s, ONE, 'ellis', 'cold');
        return checklist([[s.residents.ellis?.wearing === 'cold', 'Choose Cold days at the top of his wardrobe. Detectives stand about.'], [n.some((p) => p.layer === 'coat'), 'A coat, with a collar he can turn up.'], [n.some(isHat), 'And a hat, to look out from under.']]);
      },
      then: [{ do: 'run', fn: (g) => { const c = freshPieces(g.store.state, ONE, 'ellis', 'cold').find((p) => p.layer === 'coat'); if (c) setVars(g, ONE, { colour: colourWord(c.look.c[0]), loud: !!c.look.print || isBright({ ...c.look, c: [c.look.c[0], c.look.c[0], c.look.c[0]] }) }); } }, { do: 'step', step: 'end' }],
      marker: () => ({ resident: 'ellis' }),
    },
    { id: 'end', phase: 2, task: 'See how the book is getting on', talk: { with: 'ellis', start: 'end' }, marker: () => ({ resident: 'ellis' }) },
  ],
  talk: [
    { id: 'hello', effects: [noteItems(ONE), noteOutfit(ONE, 'ellis', 'cold')], lines: [
      { who: 'ellis', text: 'I’m writing a novel. It’s about a harbour. It isn’t this harbour.' },
      { who: 'player', text: 'Which harbour is it?' },
      { who: 'ellis', text: 'Another one. There’s an old man in it who exaggerates about fish. You wouldn’t know him.' },
      { who: 'ellis', text: 'It’s a mystery. Somebody has stolen the tide, and on page three hundred you find out who. I’m on page four.' },
      { who: 'ellis', text: 'I just need to write somewhere I can’t see anybody it isn’t about.', mood: 'tired' },
    ], choices: [
      { id: 'study', text: 'A desk, then, facing nothing', icon: 'shelf', tone: 'primary', answer: 'study', to: 'study' },
      { id: 'coat', text: 'Dress as the detective. Try it on', icon: 'hat', tone: 'warm', answer: 'coat', to: 'coat' },
      { id: 'ferry', text: 'Write on the ferry, there and back', icon: 'flag', tone: 'plain', answer: 'ferry', to: 'ferry' },
    ] },
    { id: 'study', effects: [{ do: 'step', step: 'study' }, openTool], lines: [{ who: 'ellis', text: 'One chair. No window. Nothing on the wall with a face. I once lost a whole afternoon to a jug.', mood: 'happy' }] },
    { id: 'coat', effects: [dressFor('ellis', 'cold'), { do: 'step', step: 'coat' }, openTool], lines: [{ who: 'ellis', text: 'To see if he fits? I’ve been wondering what he does with his hands. If there were pockets, I’d know.', mood: 'happy' }] },
    { id: 'ferry', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'ellis', text: 'There are people on the ferry.' },
      { who: 'player', text: 'They all get off, though.' },
      { who: 'ellis', text: '…Strangers. You can put a stranger in a book, and they never write to you about it.', mood: 'happy' },
    ] },
    { id: 'again', lines: [{ who: 'ellis', text: 'I’ve crossed out “the”. I may put it back. How are you getting on?' }], choices: [
      { id: 'on', text: 'Nearly there', icon: 'book', tone: 'primary', effects: [openTool] },
      instead(ONE, 'study', 'Let’s find you a desk instead', 'shelf'), instead(ONE, 'coat', 'Let’s dress you as the detective', 'hat'),
      instead(ONE, 'ferry', 'You could write on the ferry', 'flag', 'plain'),
    ] },
    { id: 'end', lines: [], go: (s) => { const v = varsOf(s, ONE), a = answerOf(s, ONE); return a === 'study' ? (v.study ? 'study-room' : 'study-wall') : a === 'coat' ? (v.loud ? 'coat-loud' : 'coat-quiet') : 'end-ferry'; } },
    { id: 'study-room', to: 'bye', lines: [{ who: 'ellis', text: 'A study. I went in, shut the door and wrote “Chapter One”. Then I had to come out and tell somebody.', mood: 'happy' }] },
    { id: 'study-wall', to: 'bye', lines: [{ who: 'ellis', text: 'I looked at that wall for three hours. It’s {colour}. It’s very good. There’s a wall in the book now.', mood: 'happy' }] },
    { id: 'coat-loud', to: 'bye', lines: [{ who: 'ellis', text: 'You can’t follow anybody in that {colour}. So I stood still, and they all came up and told me things. It’s much quicker.', mood: 'happy' }] },
    { id: 'coat-quiet', to: 'bye', lines: [{ who: 'ellis', text: 'I followed a man for an hour in that {colour} coat. It was Finn. He bought some string, and then he bought me a tea.', mood: 'happy' }] },
    { id: 'end-ferry', to: 'bye', lines: [{ who: 'ellis', text: 'Four times there and back. I asked the captain how you’d get something enormous off a ferry unseen. There was quite a long pause.', mood: 'happy' }] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, ONE, { 'page.where': answerOf(g.store.state, ONE) ?? 'ferry' }) }, dressFor('ellis', 'everyday'), thank(ONE, 'ellis', 10)], lines: [
      { who: 'ellis', text: 'So that’s forty pages. There’s a woman in it with owls. She isn’t anybody.' },
      { who: 'player', text: 'How many owls?' },
      { who: 'ellis', text: '…Eleven. It’s all right. Nobody’s going to read it.' },
      { who: 'ellis', text: 'Although I did have forty-one pages when I went round to Oda’s.', mood: 'surprised' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 120 }, { do: 'recipe', id: 'gift.page-300-1', name: 'First draft', maker: 'Ellis', look: look('cream', 'ink', 'brick', 'stripe-pin') }],
  rewardText: 'First draft, the colours of Ellis’s paper, to use on anything. 120 shells.',
});

/* ---------- 2. The woman with the owls ---------- */
const TWO = 'page-300-2';
interface Audience { place: string; seats: number; lamp?: PlacedItem }
/** Where at Oda's people have been put to listen. Her kitchen chairs count once somebody has moved them. */
function audiences(s: Readonly<GameState>): Audience[] {
  const h = odas(s); if (!h) return [];
  const fresh = freshItems(s, TWO, h);
  return [...new Set(fresh.map(placeOf))].map((place) => { const here = fresh.filter((i) => placeOf(i) === place); return { place, seats: seatCount(here), lamp: here.find((i) => isA(i, 'lights')) }; })
    .sort((a, b) => Math.min(b.seats, 3) + Number(!!b.lamp) - Math.min(a.seats, 3) - Number(!!a.lamp));
}
const usual = (s: Readonly<GameState>): Set<string> => new Set(Object.values(outfitFor(s, 'oda', 'everyday') ?? {}).flatMap((p) => (p ? [p.look.c[0]] : [])));

quests.add({
  id: TWO, title: 'The woman with the owls', kind: 'story', giver: 'oda', order: 42, series: series(2), visitors: ['oda'],
  summary: 'Oda is on your deck with a page in her lap',
  when: (s) => rested(s, ONE, 2) && atHome(s) && !!odas(s),
  answers: [
    { id: 'reading', label: 'A proper reading at Oda’s', designed: true, legacy: 'Ellis does the voices.' },
    { id: 'disguise', label: 'Make her somebody else', designed: true, legacy: 'Oda goes out as other people.' },
    { id: 'owls', label: 'More owls', designed: false, legacy: 'There are nineteen owls.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Oda what she’s reading', talk: { with: 'oda', start: 'hello' }, marker: () => ({ resident: 'oda' }) },
    {
      id: 'reading', phase: 1, task: 'Set out Oda’s place for a reading', talk: { with: 'oda', start: 'again' }, tool: () => ({ mode: 'decorate', args: { house: HOUSE } }),
      goal: (game) => {
        const a = audiences(game.store.state)[0], way = odaCanGetHome(game);
        return checklist([[(a?.seats ?? 0) >= 3, `Three seats together at Oda’s, in a room or on the deck. New ones, or hers moved. ${a?.seats ?? 0} so far.`], [!!a?.lamp, 'A lamp with them, to read by.'], [way.done, way.hint ?? 'Leave Oda a way through.']]);
      },
      then: [{ do: 'run', fn: (g) => { const a = audiences(g.store.state)[0]; if (a) setVars(g, TWO, { colour: colourWord(a.lamp?.look.c[0] ?? 'cream'), deck: a.place === 'deck' }); } }, { do: 'step', step: 'end' }],
      marker: () => ({ house: HOUSE }),
    },
    {
      id: 'disguise', phase: 1, task: 'Dress Oda as somebody else entirely', talk: { with: 'oda', start: 'again' }, tool: () => ({ mode: 'dress', args: { resident: 'oda' } }),
      goal: (game) => {
        const s = game.store.state, n = freshPieces(s, TWO, 'oda', 'work'), mine = usual(s);
        return checklist([
          [s.residents.oda?.wearing === 'work', 'Choose Work at the top of her wardrobe.'], [n.some(isHat), 'A hat, to start with. The right hat is half of it.'], [n.length >= 3, `Three new things in all, or somebody will wave. ${n.length} so far.`],
          [n.length > 0 && !n.some((p) => mine.has(p.look.c[0])), `None of them in ${listOf([...new Set([...mine].map(colourWord))])}. That’s how people know it’s her.`],
        ]);
      },
      then: [{ do: 'run', fn: (g) => setVars(g, TWO, { colour: colourWord(freshPieces(g.store.state, TWO, 'oda', 'work').find(isHat)?.look.c[0] ?? 'cream') }) }, { do: 'step', step: 'end' }],
      marker: () => ({ resident: 'oda' }),
    },
    { id: 'owls', phase: 1, task: 'Break it to Ellis', talk: { with: 'ellis', start: 'note' }, marker: () => ({ resident: 'ellis' }) },
    { id: 'end', phase: 2, task: 'Ask Oda if she’s happier with her part', talk: { with: 'oda', start: 'end' }, marker: () => ({ resident: 'oda' }) },
  ],
  talk: [
    { id: 'hello', lines: [], effects: [noteItems(TWO, odas), noteOutfit(TWO, 'oda', 'work')], go: (s) => `hello-${['study', 'coat'].includes(String(s.facts['page.where'])) ? s.facts['page.where'] : 'ferry'}` },
    { id: 'hello-study', to: 'notes', lines: [{ who: 'oda', text: '“She was like a good wall. One leaned on her, and thought of other things.” That’s me. I’m the wall.' }] },
    { id: 'hello-coat', to: 'notes', lines: [{ who: 'oda', text: '“She missed nothing. She had the look of a gull near a sandwich.” That’s me. He wrote it down in front of me, in that coat.' }] },
    { id: 'hello-ferry', to: 'notes', lines: [{ who: 'oda', text: '“She sat like a ferry that has stopped, and will not say why.” That’s me. And I did say why. I said I’d finished.' }] },
    { id: 'notes', lines: [
      { who: 'player', text: 'Are you cross?' },
      { who: 'oda', text: 'I’m not cross. I’m on one page. I say “perhaps” twice, and then I look out to sea.' },
      { who: 'ellis', text: 'It isn’t you. She’s called Ada.', mood: 'surprised' },
      { who: 'oda', text: 'I have never said “perhaps” in my life. I don’t want an apology, {me}. I want more lines.' },
    ], choices: [
      { id: 'reading', text: 'He should read it aloud, at your place', icon: 'book', tone: 'primary', answer: 'reading', to: 'reading' },
      { id: 'disguise', text: 'Then let’s make you somebody else', icon: 'hat', tone: 'warm', answer: 'disguise', to: 'disguise' },
      { id: 'owls', text: 'It needs more owls', icon: 'chat', tone: 'plain', answer: 'owls', to: 'owls' },
    ] },
    { id: 'reading', effects: [{ do: 'lend', house: HOUSE, on: true }, { do: 'step', step: 'reading' }, openTool], lines: [
      { who: 'oda', text: 'At mine, with people in. You can’t tell what a story’s worth till you’ve watched somebody’s face stop chewing.', mood: 'happy' },
      { who: 'ellis', text: 'People? How many people?', mood: 'surprised' },
    ] },
    { id: 'disguise', effects: [dressFor('oda', 'work'), { do: 'step', step: 'disguise' }, openTool], lines: [
      { who: 'oda', text: 'Out and about, as Ada? To see what he’s missed?', mood: 'surprised' },
      { who: 'oda', text: 'I’ve still got clothes for work somewhere. I was a professional. Make me nobody I’d recognise.', mood: 'happy' },
    ] },
    { id: 'owls', effects: [{ do: 'step', step: 'owls' }], lines: [{ who: 'oda', text: 'That’s the first sensible thing anybody’s said about it. You tell him. I’ll look out to sea.', mood: 'happy' }] },
    { id: 'again', lines: [{ who: 'oda', text: 'I’ve corrected his spelling while I waited. And his weather. How far have you got?' }], choices: [
      { id: 'on', text: 'Nearly there', icon: 'star', tone: 'primary', effects: [openTool] },
      instead(TWO, 'reading', 'Let’s have a proper reading instead', 'book'), instead(TWO, 'disguise', 'Let’s make you somebody else', 'hat'),
      instead(TWO, 'owls', 'I think it just needs more owls', 'chat', 'plain'),
    ] },
    { id: 'note', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'player', text: 'Oda’s got a note about the book.' },
      { who: 'ellis', text: 'Oh no. Is it long?', mood: 'surprised' },
      { who: 'player', text: 'It’s “more owls”.' },
      { who: 'ellis', text: '…That’s good. That’s really annoyingly good.' },
    ] },
    { id: 'end', lines: [], go: (s) => { const a = answerOf(s, TWO); return a === 'reading' ? (varsOf(s, TWO).deck ? 'reading-deck' : 'reading-in') : a === 'disguise' ? 'end-disguise' : 'end-owls'; } },
    { id: 'reading-deck', to: 'voices', lines: [{ who: 'oda', text: 'He read it out on my deck, by that {colour} lamp. Two boats stopped. One of them asked him to speak up.', mood: 'happy' }] },
    { id: 'reading-in', to: 'voices', lines: [{ who: 'oda', text: 'He started by that {colour} lamp with the paper shaking. By page six it had stopped, and so had the chewing.', mood: 'happy' }] },
    { id: 'voices', to: 'bye', lines: [
      { who: 'ellis', text: 'Somebody laughed. At a bit where I’d meant it.', mood: 'happy' },
      { who: 'oda', text: 'He does me in a voice. I said, I don’t sound like that. And they all said, “Yes, you do.”' },
    ] },
    { id: 'end-disguise', to: 'bye', lines: [
      { who: 'oda', text: 'A whole afternoon in that {colour} hat, and nobody knew me. Finn stopped to tell me about a woman with eleven owls.', mood: 'happy' },
      { who: 'oda', text: 'He went on for some time. He asked if I’d like to meet her. I said, “Perhaps.”', mood: 'love' },
      { who: 'ellis', text: 'I’m putting that in.' },
    ] },
    { id: 'end-owls', to: 'bye', lines: [{ who: 'oda', text: 'There are nineteen now. They come in at the bad bits and look at people. And I’ve a whole page of saying no to a duke.', mood: 'happy' }] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, TWO, { 'page.owls': answerOf(g.store.state, TWO) ?? 'owls' }) }, dressFor('oda', 'everyday'), thank(TWO, 'oda', 10), thank(TWO, 'ellis', 6)], lines: [
      { who: 'oda', text: 'There’s one thing he won’t tell me. Who took the tide?' },
      { who: 'ellis', text: 'I know who took it. It’s on page three hundred.' },
      { who: 'oda', text: 'Ellis. I told stories for forty years. I know what a blank page looks like from the back.' },
      { who: 'ellis', text: '…I’ve got until page three hundred.', mood: 'sad' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 140 }, { do: 'unlock', key: 'wallStyle:panel' }],
  rewardText: 'Half panelling, for rooms where people are read to. 140 shells.',
});

/* ---------- 3. The end, or near it ---------- */
const THREE = 'page-300-3', BOOK = 'Some Other Harbour';
interface Launch { book: boolean; lamp: boolean }
/** Tables on the deck that somebody could read from. */
function lecterns(s: Readonly<GameState>): Launch[] {
  const h = homeOf(s), fresh = new Set(freshItems(s, THREE, h).map((i) => i.id));
  return inPlace(h, 'deck').filter((i) => items.get(i.def).top !== undefined && !i.on).map((t) => ({ book: onTopOf(h, t).some((i) => fresh.has(i.id) && hasTag(i, 'books')), lamp: [...onTopOf(h, t), ...near(h, t, 2.3)].some((i) => isA(i, 'lights')) }))
    .sort((a, b) => Number(b.book) * 2 + Number(b.lamp) - Number(a.book) * 2 - Number(a.lamp));
}
/** Printed things indoors, new or repainted. Best is one in colours it did not come in. */
function covers(s: Readonly<GameState>): { it: PlacedItem; own: boolean }[] {
  return freshItems(s, THREE, homeOf(s)).filter((i) => i.at.kind === 'room' && i.look.print).map((it) => ({ it, own: it.look.c[0] !== items.get(it.def).look.c[0] && it.look.c[0] !== it.look.c[1] })).sort((a, b) => Number(b.own) - Number(a.own));
}

quests.add({
  id: THREE, title: 'The end, or near it', kind: 'story', giver: 'ellis', order: 43, series: series(3), visitors: ['oda'],
  summary: 'Ellis is holding a very large pile of paper, carefully',
  when: (s) => rested(s, TWO, 2) && atHome(s),
  answers: [
    { id: 'launch', label: 'A launch on your deck', designed: true, legacy: 'Finn recommends the book, for the fish.' },
    { id: 'cover', label: 'Print a cover', designed: true, legacy: 'The book matches the furniture.' },
    { id: 'shelf', label: 'One copy, for the shelf', designed: false, legacy: 'There is one copy. Somebody has turned down a corner.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Ellis about the pile', talk: { with: 'ellis', start: 'hello' }, marker: () => ({ resident: 'ellis' }) },
    {
      id: 'launch', phase: 1, task: 'Set out your deck for a book launch', talk: { with: 'ellis', start: 'again' }, tool: () => ({ mode: 'decorate' }),
      goal: (game) => {
        const s = game.store.state, l = lecterns(s)[0], n = seatCount(inPlace(homeOf(s), 'deck'));
        return checklist([[!!l?.book, 'A table on the deck with a new book on it. Any book. It’s standing in.'], [!!l?.lamp, 'A lamp on the table, or close by, for reading from.'], [n >= 4, `Seats for four. ${n} so far. A bench takes two.`]]);
      },
      then: [{ do: 'step', step: 'end' }],
    },
    {
      id: 'cover', phase: 1, task: 'Design a cover: try it on something in the house', talk: { with: 'ellis', start: 'again' }, tool: () => ({ mode: 'decorate' }),
      goal: (game) => {
        const c = covers(game.store.state)[0];
        return checklist([[!!c, 'Put a print on something indoors: a rug, an armchair, the curtains.'], [!!c?.own, 'Now choose its colours yourself. Two different ones, and not the ones it came in.']]);
      },
      then: [{ do: 'run', fn: (g) => {
        const c = covers(g.store.state)[0]; if (!c) return;
        setVars(g, THREE, { thing: shortName(c.it.def), colour: colourWord(c.it.look.c[0]), print: prints.find(c.it.look.print!)?.name ?? 'Plain' });
        // The player's own cover is the present, in place of the one Ellis would have chosen.
        g.store.dispatch('quest.apply', { quest: THREE, key: 'cover', effects: [{ do: 'recipe', id: 'gift.page-300', name: BOOK, maker: 'Ellis', look: { ...c.it.look, shape: {} } }] });
      } }, { do: 'step', step: 'end' }],
    },
    { id: 'end', phase: 2, task: 'Ask Ellis how it ends', talk: { with: 'ellis', start: 'end' }, marker: () => ({ resident: 'ellis' }) },
  ],
  talk: [
    { id: 'hello', lines: [], effects: [noteItems(THREE)], go: (s) => `hello-${['reading', 'disguise'].includes(String(s.facts['page.owls'])) ? s.facts['page.owls'] : 'owls'}` },
    { id: 'hello-reading', to: 'blank', lines: [{ who: 'ellis', text: 'I hear everybody’s voices now when I write. Mostly Oda’s. She says “no” a lot, and she’s usually right.' }] },
    { id: 'hello-disguise', to: 'blank', lines: [{ who: 'ellis', text: 'Ada’s been in disguise since page ninety. I’ve lost track of which one she is. I think that might be good.' }] },
    { id: 'hello-owls', to: 'blank', lines: [{ who: 'ellis', text: 'I’ve had to take out an owl. It was giving too much away.' }] },
    { id: 'blank', lines: [
      { who: 'ellis', text: 'It’s finished. Two hundred and ninety-nine pages.' },
      { who: 'player', text: 'What about page three hundred?' },
      { who: 'ellis', text: 'It’s this one.' },
      { who: 'player', text: 'There’s nothing on it.' },
      { who: 'ellis', text: 'No. It’s very good up to there, though.', mood: 'tired' },
    ], choices: [
      { id: 'launch', text: 'Launch it anyway. Out on the deck', icon: 'star', tone: 'primary', answer: 'launch', to: 'launch' },
      { id: 'cover', text: 'Every book needs a cover. Start there', icon: 'brush', tone: 'warm', answer: 'cover', to: 'cover' },
      { id: 'shelf', text: 'Make one copy, for our shelf', icon: 'shelf', tone: 'plain', answer: 'shelf', to: 'shelf' },
    ] },
    { id: 'launch', effects: [{ do: 'step', step: 'launch' }, openTool], lines: [
      { who: 'ellis', text: 'With people? And I’d get to page two hundred and ninety-nine, and then what?', mood: 'surprised' },
      { who: 'oda', text: 'And then you’ll look up. That’s how it’s done. Get him a table and a lamp, and somewhere to put the rest of us.' },
    ] },
    { id: 'cover', effects: [{ do: 'step', step: 'cover' }, openTool], lines: [{ who: 'ellis', text: 'I’ve only got the title. It’s called “Some Other Harbour”. Try things on the furniture, and I’ll say when I feel sick.', mood: 'happy' }] },
    { id: 'shelf', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'ellis', text: 'Just one?' },
      { who: 'player', text: 'You’d always know where it was.' },
      { who: 'ellis', text: '…That’s the nicest thing anybody’s ever said about publishing.', mood: 'happy' },
    ] },
    { id: 'again', lines: [{ who: 'ellis', text: 'I’ve put a page number on it. That’s something. It says three hundred. How are you getting on?' }], choices: [
      { id: 'on', text: 'Nearly ready', icon: 'book', tone: 'primary', effects: [openTool] },
      instead(THREE, 'launch', 'Let’s have a launch on the deck', 'star'), instead(THREE, 'cover', 'Let’s design a cover instead', 'brush'),
      instead(THREE, 'shelf', 'One copy, for the shelf', 'shelf', 'plain'),
    ] },
    { id: 'end', lines: [], go: (s) => `end-${answerOf(s, THREE) ?? 'shelf'}` },
    { id: 'end-launch', to: 'tide', lines: [
      { who: 'ellis', text: 'I got to the end of what there was, and I looked up. And there you all were. So I said what I saw.', mood: 'happy' },
      { who: 'oda', text: 'Finn’s telling everybody it’s the best book about fish he’s ever heard.' },
      { who: 'ellis', text: 'It isn’t about fish.' },
    ] },
    { id: 'end-cover', to: 'tide', lines: [
      { who: 'ellis', text: '“{print}”, in {colour}. I put the book down on the {thing} and it took me an hour to find it again.', mood: 'happy' },
      { who: 'ellis', text: 'I was so pleased with the outside that I went in and finished the inside.' },
    ] },
    { id: 'end-shelf', to: 'tide', lines: [
      { who: 'ellis', text: 'It’s between the tide tables and the one about knots. I’ve walked past it nine times. It’s always there.', mood: 'happy' },
      { who: 'ellis', text: 'On the tenth I took it down and wrote the last page in, by hand.' },
    ] },
    { id: 'tide', lines: [
      { who: 'oda', text: 'So. Who took the tide?' },
      { who: 'ellis', text: 'Nobody. It went out. They were all so busy watching each other that nobody saw it come back.' },
      { who: 'oda', text: 'That’s not a mystery.' },
      { who: 'ellis', text: 'No. And it’s not some other harbour, either.' },
      { who: 'oda', text: 'We know, dear. We’ve all been holding still for you since page four.', mood: 'love' },
    ], go: (s) => `to-${['study', 'coat'].includes(String(s.facts['page.where'])) ? s.facts['page.where'] : 'ferry'}` },
    { id: 'to-study', to: 'bye', lines: [{ who: 'ellis', text: 'I’ve dedicated it to a wall. It gave me a great deal of support.' }] },
    { id: 'to-coat', to: 'bye', lines: [{ who: 'ellis', text: 'I’ve dedicated it to a coat. It did most of the listening.' }] },
    { id: 'to-ferry', to: 'bye', lines: [{ who: 'ellis', text: 'I’ve dedicated it to the four-fifteen. It was late once, and that’s chapter nine.' }] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, THREE, { 'page.end': answerOf(g.store.state, THREE) ?? 'shelf' }) }, thank(THREE, 'ellis', 16), thank(THREE, 'oda', 8)], lines: [
      { who: 'ellis', text: 'You’re in it, you know. You’re not called {me}.' },
      { who: 'player', text: 'Which page?' },
      { who: 'ellis', text: 'Well. All of them.', mood: 'happy' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 240 }, { do: 'recipe', id: 'gift.page-300', name: BOOK, maker: 'Ellis', look: look('harbour', 'cream', 'brick', 'waves') }],
  rewardText: 'The cover of Some Other Harbour, to use on anything. 240 shells.',
});

/* ---------- What it leaves behind ---------- */
const is = (key: string, value?: string) => (s: Readonly<GameState>) => (value ? s.facts[key] === value : typeof s.facts[key] === 'string');
smallTalk(
  { id: 'page-anybody', who: 'ellis', lines: ['It isn’t about anybody.', 'Am I in it?', 'Page twelve. You’re very brave.'], when: (s) => is('page.where')(s) && !is('page.end')(s) },
  { id: 'page-oda', who: 'oda', lines: ['I’m in a book, you know.', 'Which one are you?', 'The one who’s right.'], when: is('page.owls'), mood: 'happy' },
  { id: 'page-ada', who: 'oda', lines: ['I went out as Ada again.', 'Did anybody notice?', 'Finn did. He’s too polite to say.'], when: is('page.owls', 'disguise'), mood: 'happy' },
  { id: 'page-finn', who: 'finn', lines: ['I’ve read Ellis’s book.', 'What did you think?', 'Could have done with more haddock.'], when: is('page.end') },
  { id: 'page-corner', who: 'ellis', lines: ['Somebody’s turned down a corner in my book.', 'That’s bad, isn’t it?', 'It means they stopped, and meant to come back.'], when: is('page.end'), mood: 'happy' },
);
habits(
  { id: 'page-notes', who: ['ellis'], act: 'tea', from: 870, to: 930, house: () => HOUSE, when: is('page.owls'), minutes: 60, days: (d) => d % 4 === 3 },
  { id: 'page-readers', who: ['finn', 'oda'], act: 'tea', from: 900, to: 960, house: (s) => s.player.house, when: is('page.end'), minutes: 60, days: (d) => d % 7 === 6 },
);
