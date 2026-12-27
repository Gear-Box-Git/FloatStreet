import type { Game } from '@/core/game';
import type { GameState, House, PlacedItem, Room } from '@/core/types';
import { clothing, items, prints } from '@/data/defs';
import { quests } from '@/quests/contracts';
import { habits, smallTalk } from '@/quests/legacy';
import {
  all, answerOf, canSit, checklist, colourWord, dressFor, family, freshItems, freshPieces, freshRooms, homeOf, instead, isA, isDone, isBright, near, noteItems, noteOutfit, noteRooms, onTopOf,
  openTool, outfitOf, placeOf, rested, setFacts, setVars, tally, thank, varsOf,
} from '@/quests/goals';

/** Noor is offered somebody else's oven. Facts: oven.interview, oven.trial, oven.whose, noor.job. */
const series = (part: number) => ({ id: 'other-oven', title: 'The other oven', part, of: 3 });
const bright = (c: string): boolean => isBright({ c: [c, c, c], print: null, shape: {} });
const cookers = (h: House): PlacedItem[] => all(h).filter((i) => i.def.includes('cooker') && i.at.kind === 'room');
const listOf = (words: string[]): string => words.join(', ').replace(/, ([^,]*)$/, ' or $1');

/* ---------- 1. Head of Buns ---------- */
const ONE = 'other-oven-1';
/** The kitchen that has come furthest: is it repainted, and how many of its fittings go together? */
function kitchens(s: Readonly<GameState>): { room: Room; painted: boolean; colour: string; count: number }[] {
  const h = homeOf(s), done = new Set(freshRooms(s, ONE, h).map((r) => r.id)), fresh = new Set(freshItems(s, ONE, h).map((i) => i.id));
  return [...new Set(cookers(h).map(placeOf))].map((id) => {
    const fit = all(h).filter((i) => placeOf(i) === id && isA(i, 'kitchen')), sets = [...new Set(fit.map((i) => i.look.c[0]))].map((c) => { const same = fit.filter((i) => i.look.c[0] === c); return { c, n: same.length, new: same.some((i) => fresh.has(i.id)) }; });
    const best = sets.sort((a, b) => Number(b.new) - Number(a.new) || b.n - a.n)[0];
    return { room: h.rooms[id], painted: done.has(id), colour: best.c, count: best.new ? best.n : Math.min(best.n, 2) };
  }).sort((a, b) => Number(b.painted) + b.count - Number(a.painted) - a.count);
}
/** Two new pieces that go together, by colour or by print. */
function pair(list: ReturnType<typeof freshPieces>) {
  for (const a of list) for (const b of list) if (a !== b && (a.look.c[0] === b.look.c[0] || (a.look.print && a.look.print === b.look.print))) return a;
}

quests.add({
  id: ONE, title: 'Head of Buns', kind: 'story', giver: 'noor', order: 21, series: series(1), visitors: ['noor'],
  summary: 'Noor is on your deck, reading a letter at arm’s length',
  when: (s) => s.facts['oda.home'] === true && tally(s) >= 7 && isDone(s, 'noor-crumbs', 'noor-dawn') && cookers(homeOf(s)).length > 0,
  answers: [
    { id: 'dress', label: 'Dress her for the interview', designed: true, legacy: 'Noor has something to wear to things.' },
    { id: 'kitchen', label: 'Practise in a grander kitchen', designed: true, legacy: 'Noor tells people about your kitchen.' },
    { id: 'miss', label: 'Ask what she would miss', designed: false, legacy: 'Noor knows which book it is.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Noor about the letter', talk: { with: 'noor', start: 'hello' }, marker: () => ({ resident: 'noor' }) },
    {
      id: 'dress', phase: 1, task: 'Dress Noor for an interview', talk: { with: 'noor', start: 'again' }, tool: () => ({ mode: 'dress', args: { resident: 'noor' } }),
      goal: (game) => {
        const s = game.store.state, n = freshPieces(s, ONE, 'noor', 'work');
        return checklist([[s.residents.noor?.wearing === 'work', 'Choose Work at the top of her wardrobe.'], [n.length >= 2, `Two new things for her to wear. ${n.length} so far.`], [!!pair(n), 'Make two of the new things go together: the same colour, or the same print.']]);
      },
      then: [{ do: 'run', fn: (g) => { const p = pair(freshPieces(g.store.state, ONE, 'noor', 'work')), c = p?.look.c[0] ?? 'navy'; setVars(g, ONE, { colour: colourWord(c), bright: bright(c) }); } }, { do: 'step', step: 'end' }],
      marker: () => ({ resident: 'noor' }),
    },
    {
      id: 'kitchen', phase: 1, task: 'Repaint your kitchen, and match three things', talk: { with: 'noor', start: 'again' }, tool: (s) => ({ mode: 'decorate', args: { room: placeOf(cookers(homeOf(s))[0] ?? { at: { kind: 'deck' } } as PlacedItem) } }),
      goal: (game) => {
        const k = kitchens(game.store.state)[0];
        return checklist([[!!k, 'A kitchen needs a cooker in it.'], [!!k?.painted, 'Change the walls or the floor round the cooker.'], [(k?.count ?? 0) >= 3, `Three kitchen fittings in one colour. ${k?.count ?? 0} so far.`]]);
      },
      then: [{ do: 'run', fn: (g) => { const k = kitchens(g.store.state)[0]; if (k) setVars(g, ONE, { colour: colourWord(k.colour) }); } }, { do: 'step', step: 'end' }],
    },
    { id: 'end', phase: 2, task: 'Ask Noor how it went', talk: { with: 'noor', start: 'end' }, marker: () => ({ resident: 'noor' }) },
  ],
  talk: [
    { id: 'hello', effects: [noteItems(ONE), noteRooms(ONE), noteOutfit(ONE, 'noor', 'work')], lines: [
      { who: 'noor', text: 'The ferry line has a kitchen in the city. A big one. They’ve seen my buns. They want to see me.' },
      { who: 'noor', text: 'It says Head of Buns. On headed paper.' },
      { who: 'player', text: 'Noor, that’s wonderful.', mood: 'happy' },
      { who: 'noor', text: 'Is it? There’s an interview. What if they ask me something?', mood: 'tired' },
      { who: 'player', text: 'They’ll ask you about buns.' },
      { who: 'noor', text: 'I only know about mine.' },
    ], choices: [
      { id: 'dress', text: 'Let’s find you something to wear', icon: 'tee', tone: 'primary', answer: 'dress', to: 'dress' },
      { id: 'kitchen', text: 'Practise here. We’ll make it grander', icon: 'pot', tone: 'warm', answer: 'kitchen', to: 'kitchen' },
      { id: 'miss', text: 'What would you miss, if you went?', icon: 'chat', tone: 'plain', answer: 'miss', to: 'miss' },
    ] },
    { id: 'dress', effects: [dressFor('noor', 'work'), { do: 'step', step: 'dress' }, openTool], lines: [{ who: 'noor', text: 'I’ve got flour on everything. I’ve got flour on the clothes I keep for not having flour on.' }] },
    { id: 'kitchen', effects: [{ do: 'step', step: 'kitchen' }, openTool], lines: [{ who: 'noor', text: 'Everything matches, in the photograph. Even the fridge. I think they buy it all on the same day. Can you do that?' }] },
    { id: 'miss', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'noor', text: 'Nothing. The horn. Finn paying in fish. Oda sending back the ones with too much middle.' },
      { who: 'noor', text: 'My oven leans. There’s a book under one corner. I know exactly which book.' },
      { who: 'player', text: 'That’s quite a long nothing.' },
      { who: 'noor', text: '…It is, isn’t it?', mood: 'surprised' },
    ] },
    { id: 'again', lines: [{ who: 'noor', text: 'I practised a firm handshake on a loaf. How are we doing?' }], choices: [
      { id: 'on', text: 'Nearly there', icon: 'star', tone: 'primary', effects: [openTool] },
      instead(ONE, 'dress', 'Let’s find you something to wear', 'tee'), instead(ONE, 'kitchen', 'Let’s practise in the kitchen instead', 'pot'),
      instead(ONE, 'miss', 'Tell me what you’d miss', 'chat', 'plain'),
    ] },
    { id: 'end', lines: [], go: (s) => { const a = answerOf(s, ONE); return a === 'dress' ? (varsOf(s, ONE).bright ? 'dress-bright' : 'dress-quiet') : a === 'kitchen' ? 'end-kitchen' : 'end-miss'; } },
    { id: 'dress-bright', to: 'bye', lines: [{ who: 'noor', text: 'There were nine of us in the corridor. Eight in grey, and me in {colour}. They said, “You’ll be the buns.”', mood: 'happy' }] },
    { id: 'dress-quiet', to: 'bye', lines: [{ who: 'noor', text: 'I looked so official in the {colour} that they put me on the panel. I’d interviewed two people before I dared say anything.', mood: 'happy' }] },
    { id: 'end-kitchen', to: 'bye', lines: [{ who: 'noor', text: 'I shut my eyes and told myself all their ovens were {colour}, like yours. I only burned the tray that was being watched.', mood: 'happy' }] },
    { id: 'end-miss', to: 'bye', lines: [
      { who: 'noor', text: 'They asked why I wanted to leave. I said I didn’t, and I told them about the oven. It went very quiet.' },
      { who: 'noor', text: 'Then somebody at the end of the table said, “Which book?”', mood: 'happy' },
    ] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => { const s = g.store.state; setFacts(g, ONE, { 'oven.interview': answerOf(s, ONE) ?? 'miss', 'oven.colour': String(varsOf(s, ONE).colour ?? '') }); } }, dressFor('noor', 'everyday'), thank(ONE, 'noor', 12)], lines: [
      { who: 'noor', text: 'I’ve got a week’s trial. Eleven ovens. I start on Monday.' },
      { who: 'player', text: 'Who’ll do the ferry’s buns?' },
      { who: 'noor', text: 'Ellis has offered. He was very kind about it.' },
      { who: 'noor', text: 'He asked me which end of an oven is the front.', mood: 'surprised' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 120 }, { do: 'unlock', key: 'print:chequer' }],
  rewardText: 'The Chequerboard print, off the city kitchen’s best tea towel. 120 shells.',
});

/* ---------- 2. Trial week ---------- */
const TWO = 'other-oven-2';
interface Post { oven: PlacedItem; plain: boolean; light: boolean; seat: boolean }
/** An oven Ellis could manage: one that is nothing like the fridge, with a light and a seat to watch it from. */
function posts(s: Readonly<GameState>): Post[] {
  const h = homeOf(s), fresh = new Set(freshItems(s, TWO, h).map((i) => i.id)), cold = new Set(all(h).filter((i) => i.def.includes('fridge')).map((i) => i.look.c[0]));
  return cookers(h).map((oven) => { const by = near(h, oven, 2.4).filter((i) => fresh.has(i.id)); return { oven, plain: fresh.has(oven.id) && !cold.has(oven.look.c[0]), light: by.some((i) => isA(i, 'lights')), seat: by.some(canSit) }; })
    .sort((a, b) => Number(b.plain) + Number(b.light) + Number(b.seat) - Number(a.plain) - Number(a.light) - Number(a.seat));
}
/** Colours people at home are known for, and whose they are. */
const homeColours = (s: Readonly<GameState>) => family(s).flatMap((r) => { const o = outfitOf(s, r.id); return (['dress', 'coat', 'top', 'scarf', 'hat', 'legs'] as const).flatMap((l) => (o[l] ? [{ id: r.id, name: r.name, colour: o[l].look.c[0] }] : [])); });
const token = (s: Readonly<GameState>) => { const there = homeColours(s); for (const p of freshPieces(s, TWO, 'noor', 'work')) { const from = there.find((q) => q.colour === p.look.c[0]); if (from) return from; } };
const examples = (s: Readonly<GameState>) => listOf(family(s).slice(0, 3).flatMap((r) => { const q = homeColours(s).find((x) => x.id === r.id); return q ? [`${r.name}’s ${colourWord(q.colour)}`] : []; }));

quests.add({
  id: TWO, title: 'Trial week', kind: 'story', giver: 'noor', order: 22, series: series(2), visitors: ['noor'],
  summary: 'Noor is off the last boat, looking at a bun',
  when: (s) => rested(s, ONE, 2) && cookers(homeOf(s)).length > 0 && s.residents.ellis?.home === s.player.house,
  answers: [
    { id: 'kitchen', label: 'A kitchen Ellis can cope in', designed: true, legacy: 'Ellis can make one kind of bun.' },
    { id: 'colours', label: 'Something of home to wear', designed: true, legacy: 'Noor says hello to the ovens.' },
    { id: 'truth', label: 'Tell the ferry about the buns', designed: false, legacy: 'The ferry sits very level.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Noor about her week', talk: { with: 'noor', start: 'hello' }, marker: () => ({ resident: 'noor' }) },
    {
      id: 'kitchen', phase: 1, task: 'Set up a kitchen that Ellis can cope in', talk: { with: 'noor', start: 'again' }, tool: (s) => ({ mode: 'decorate', args: { room: placeOf(cookers(homeOf(s))[0] ?? { at: { kind: 'deck' } } as PlacedItem) } }),
      goal: (game) => {
        const p = posts(game.store.state)[0];
        return checklist([[!!p, 'He will need a cooker.'], [!!p?.plain, 'Paint the cooker, in a colour that isn’t the fridge’s.'], [!!p?.light, 'A new lamp close by, so he can see what he has done.'], [!!p?.seat, 'A seat beside it, new or moved, so he stays and watches.']]);
      },
      then: [{ do: 'run', fn: (g) => { const p = posts(g.store.state)[0]; if (p) setVars(g, TWO, { colour: colourWord(p.oven.look.c[0]) }); } }, { do: 'step', step: 'taste' }],
    },
    {
      id: 'colours', phase: 1, task: 'Give Noor a bit of home to wear to work', talk: { with: 'noor', start: 'again' }, tool: () => ({ mode: 'dress', args: { resident: 'noor' } }),
      goal: (game) => {
        const s = game.store.state;
        return checklist([[s.residents.noor?.wearing === 'work', 'Choose Work at the top of her wardrobe.'], [freshPieces(s, TWO, 'noor', 'work').length > 0, 'Something new for her to wear, over the white.'], [!!token(s), `In a colour somebody at your house wears: ${examples(s)}, perhaps.`]]);
      },
      then: [{ do: 'run', fn: (g) => { const s = g.store.state, t = token(s); setVars(g, TWO, { whose: t ? `${t.id === s.player.active ? 'your' : `${t.name}’s`} ${colourWord(t.colour)}` : 'your colours' }); } }, { do: 'step', step: 'end' }],
      marker: () => ({ resident: 'noor' }),
    },
    { id: 'taste', phase: 1, task: 'Try one of Ellis’s buns', talk: { with: 'ellis', start: 'taste' }, marker: () => ({ resident: 'ellis' }) },
    { id: 'truth', phase: 1, task: 'Warn Ellis about the ferry', talk: { with: 'ellis', start: 'ballast' }, marker: () => ({ resident: 'ellis' }) },
    { id: 'end', phase: 2, task: 'Meet Noor off the last boat', talk: { with: 'noor', start: 'end' }, marker: () => ({ resident: 'noor' }) },
  ],
  talk: [
    { id: 'hello', lines: [], effects: [noteItems(TWO), noteOutfit(TWO, 'noor', 'work')], go: (s) => `hello-${['dress', 'kitchen'].includes(String(s.facts['oven.interview'])) ? s.facts['oven.interview'] : 'miss'}` },
    { id: 'hello-dress', to: 'week', lines: [{ who: 'noor', text: 'I wore the {oven.colour} for my first day. They’ve given me a hook for it, with my name on. It says Nora.' }] },
    { id: 'hello-kitchen', to: 'week', lines: [{ who: 'noor', text: 'I told them yours was the best kitchen I’d ever worked in. Now they’d like a photograph. I’ve said you’re very private.' }] },
    { id: 'hello-miss', to: 'week', lines: [{ who: 'noor', text: 'They put a book under one of the ovens, to be kind. It hadn’t been leaning. It is now.' }] },
    { id: 'week', lines: [
      { who: 'noor', text: 'It’s all white. White walls, white coats. By four o’clock I can’t tell which one is me.', mood: 'tired' },
      { who: 'noor', text: 'And I come home on the last boat, and there are Ellis’s buns. A gull tried to carry one off at lunch. It’s still there.' },
      { who: 'player', text: 'The bun?' },
      { who: 'noor', text: 'The gull. It won’t let go, and it can’t take off.' },
    ], choices: [
      { id: 'kitchen', text: 'Ellis needs a kitchen he can cope in', icon: 'pot', tone: 'primary', answer: 'kitchen', to: 'kitchen' },
      { id: 'colours', text: 'You need a bit of home to wear', icon: 'scarf', tone: 'warm', answer: 'colours', to: 'colours' },
      { id: 'truth', text: 'Somebody should tell the ferry', icon: 'flag', tone: 'plain', answer: 'truth', to: 'truth' },
    ] },
    { id: 'kitchen', effects: [{ do: 'step', step: 'kitchen' }, openTool], lines: [
      { who: 'noor', text: 'He put the second batch in the fridge. He said they had similar doors.' },
      { who: 'noor', text: 'He wants a light, and a seat so he doesn’t wander off to a book, and an oven he couldn’t mistake for anything.' },
    ] },
    { id: 'colours', effects: [dressFor('noor', 'work'), { do: 'step', step: 'colours' }, openTool], lines: [{ who: 'noor', text: 'Like a flag? So I’d know whose side I was on? …Something of one of yours. Then I’d have you with me on the bus.', mood: 'happy' }] },
    { id: 'truth', effects: [{ do: 'step', step: 'truth' }], lines: [{ who: 'noor', text: 'You can’t just tell them. He’s so proud. He’s given one of them a name. Talk to Ellis first.' }] },
    { id: 'again', lines: [{ who: 'noor', text: 'They let me go early. I’d cleaned an oven that wasn’t dirty and then I did it again. How’s it going?' }], choices: [
      { id: 'on', text: 'Nearly done', icon: 'star', tone: 'primary', effects: [openTool] },
      instead(TWO, 'kitchen', 'Let’s sort out Ellis’s kitchen', 'pot'), instead(TWO, 'colours', 'Let’s find you a bit of home to wear', 'scarf'),
      instead(TWO, 'truth', 'I think the ferry should be told', 'flag', 'plain'),
    ] },
    { id: 'taste', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'ellis', text: 'I sat there and watched them through the glass. I didn’t read. I didn’t even bring a book.' },
      { who: 'ellis', text: 'And I used the {colour} one. That turns out to have been most of it.' },
      { who: 'player', text: 'Ellis. This is a bun.', mood: 'surprised' },
      { who: 'ellis', text: 'It is, isn’t it? It’s got a middle.', mood: 'happy' },
    ] },
    { id: 'ballast', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'player', text: 'I’ve got to talk to the ferry about your buns.' },
      { who: 'ellis', text: 'They’ve already written. They want forty more.' },
      { who: 'player', text: 'To eat?', mood: 'surprised' },
      { who: 'ellis', text: 'They didn’t say. They said she used to lean to the left.' },
    ] },
    { id: 'end', lines: [], go: (s) => `end-${answerOf(s, TWO) ?? 'truth'}` },
    { id: 'end-kitchen', to: 'bye', lines: [{ who: 'noor', text: 'I had one on the boat. I thought, who made this? And then I remembered, and I had to go and stand outside for a bit.', mood: 'happy' }] },
    { id: 'end-colours', to: 'bye', lines: [{ who: 'noor', text: 'I saw myself in an oven door. There was {whose}. So I said hello. There are eleven ovens. I said it eleven times.', mood: 'happy' }] },
    { id: 'end-truth', to: 'bye', lines: [{ who: 'noor', text: 'The captain says the boat’s never sat so level. They’ve had the buns varnished. Ellis thinks it’s a glaze.', mood: 'happy' }] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => { const s = g.store.state; setFacts(g, TWO, { 'oven.trial': answerOf(s, TWO) ?? 'truth', 'oven.whose': String(varsOf(s, TWO).whose ?? '') }); } }, dressFor('noor', 'everyday'), thank(TWO, 'noor', 12)], lines: [
      { who: 'noor', text: 'They’ve asked me to stay. For good. All eleven.' },
      { who: 'player', text: 'What did you say?' },
      { who: 'noor', text: 'I said thank you. Then I said I had a boat to catch, and I ran.' },
      { who: 'noor', text: 'I’ve never had to want anything before, {me}. It’s always just been Tuesday.', mood: 'sad' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 140 }, { do: 'unlock', key: 'deck:deck-parquet' }],
  rewardText: 'Parquet decking, left over from the ferry’s saloon. 140 shells.',
});

/* ---------- 3. What Noor wants ---------- */
const THREE = 'other-oven-3';
interface Stall { it: PlacedItem; fresh: boolean; bright: boolean; wares: number; lit: boolean }
function stalls(s: Readonly<GameState>): Stall[] {
  const h = homeOf(s), fresh = new Set(freshItems(s, THREE, h).map((i) => i.id));
  return all(h).filter((i) => placeOf(i) === 'deck' && !i.on && (items.get(i.def).top ?? 0) > 0.5).map((it) => {
    const on = onTopOf(h, it);
    return { it, fresh: fresh.has(it.id), bright: bright(it.look.c[0]), wares: on.filter((i) => !isA(i, 'lights')).length, lit: [...on, ...near(h, it, 1.8)].some((i) => isA(i, 'lights')) };
  }).sort((a, b) => worth(b) - worth(a));
}
const worth = (t: Stall): number => Number(t.fresh) * 2 + Number(t.bright) + Math.min(t.wares, 2);
const warm = (p: { def: string }): boolean => (clothing.find(p.def)?.warmth ?? 0) > 0;
const JOBS: Record<string, string> = { bakery: 'Runs the smallest bakery in the harbour', city: 'Head of Buns, home at weekends', both: 'Bakes in two places, slightly late for each' };

quests.add({
  id: THREE, title: 'What Noor wants', kind: 'story', giver: 'noor', order: 23, series: series(3), visitors: ['noor'],
  summary: 'Noor is on your deck with a form and no pen',
  when: (s) => rested(s, TWO, 2),
  answers: [
    { id: 'bakery', label: 'A stall of her own', designed: true, legacy: 'Noor runs the smallest bakery in the harbour.' },
    { id: 'city', label: 'A proper send-off', designed: true, legacy: 'Noor is Head of Buns, and home at weekends.' },
    { id: 'both', label: 'Both, badly', designed: false, legacy: 'Noor is slightly late for two jobs.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Noor about the form', talk: { with: 'noor', start: 'hello' }, marker: () => ({ resident: 'noor' }) },
    {
      id: 'bakery', phase: 1, task: 'Set up a bun stall on your deck', talk: { with: 'noor', start: 'again' }, tool: () => ({ mode: 'decorate' }),
      goal: (game) => {
        const t = stalls(game.store.state)[0];
        return checklist([
          [!!t?.fresh, 'Stand a table or a counter out on the deck, high enough to sell over.'], [!!t?.bright, 'Paint it something a ferry can’t miss: red, yellow, a loud blue.'],
          [(t?.wares ?? 0) >= 2, `Two things on top, so it looks open: a pot, some flowers, a kettle. ${t?.wares ?? 0} so far.`],
        ]);
      },
      then: [{ do: 'run', fn: (g) => { const t = stalls(g.store.state)[0]; if (t) setVars(g, THREE, { colour: colourWord(t.it.look.c[0]), lit: t.lit }); } }, { do: 'step', step: 'end' }],
    },
    {
      id: 'city', phase: 1, task: 'Dress Noor warmly, for the early boat', talk: { with: 'noor', start: 'again' }, tool: () => ({ mode: 'dress', args: { resident: 'noor' } }),
      goal: (game) => {
        const s = game.store.state, n = freshPieces(s, THREE, 'noor', 'cold');
        return checklist([[s.residents.noor?.wearing === 'cold', 'Choose Cold days at the top of her wardrobe.'], [n.some(warm), 'Something warm for five in the morning: a coat, a scarf, boots.'], [n.length >= 2, 'And one thing more, so the city can tell she came from somewhere.']]);
      },
      then: [{ do: 'run', fn: (g) => {
        const n = freshPieces(g.store.state, THREE, 'noor', 'cold'), p = n.find((q) => q.look.print), best = p ?? n.find(warm) ?? n[0];
        setVars(g, THREE, { colour: colourWord(best?.look.c[0] ?? 'navy'), print: p ? prints.find(p.look.print!)?.name ?? '' : '' });
      } }, { do: 'step', step: 'end' }],
      marker: () => ({ resident: 'noor' }),
    },
    { id: 'end', phase: 2, task: 'Hear what Noor decided', talk: { with: 'noor', start: 'end' }, marker: () => ({ resident: 'noor' }) },
  ],
  talk: [
    { id: 'hello', lines: [], effects: [noteItems(THREE), noteOutfit(THREE, 'noor', 'cold')], go: (s) => `hello-${['kitchen', 'colours'].includes(String(s.facts['oven.trial'])) ? s.facts['oven.trial'] : 'truth'}` },
    { id: 'hello-kitchen', to: 'form', lines: [{ who: 'noor', text: 'Ellis made a plait yesterday. Out of bread. He’s fine here without me. He said so, very nicely, and I went and sat in a cupboard.' }] },
    { id: 'hello-colours', to: 'form', lines: [{ who: 'noor', text: 'I’ve worn {oven.whose} all week. Somebody asked me if it was a uniform. I said yes.' }] },
    { id: 'hello-truth', to: 'form', lines: [{ who: 'noor', text: 'Ellis has a contract with the ferry now. For ballast. He thinks the word is a sort of loaf.' }] },
    { id: 'form', lines: [
      { who: 'noor', text: 'I have to tell the city by tonight. I made two lists. I kept adding to the short one, so it wouldn’t feel bad.' },
      { who: 'player', text: 'Which one was the short one?' },
      { who: 'noor', text: 'It kept changing.' },
      { who: 'noor', text: 'There’s a form. There’s a box on it for Reasons. It’s a very big box.', mood: 'tired' },
    ], choices: [
      { id: 'bakery', text: 'Try a stall of your own. Start here', icon: 'home', tone: 'primary', answer: 'bakery', to: 'bakery' },
      { id: 'city', text: 'Go. And let us see you off properly', icon: 'flag', tone: 'warm', answer: 'city', to: 'city' },
      { id: 'both', text: 'Do both, badly, until you know', icon: 'undo', tone: 'plain', answer: 'both', to: 'both' },
    ] },
    { id: 'bakery', effects: [{ do: 'step', step: 'bakery' }, openTool], lines: [
      { who: 'noor', text: 'A stall. It’d be so small. I could see all of it at once.', mood: 'happy' },
      { who: 'noor', text: 'A counter, then, and a thing or two on top so it looks open. And bright. People on ferries are still mostly asleep.' },
    ] },
    { id: 'city', effects: [dressFor('noor', 'cold'), { do: 'step', step: 'city' }, openTool], lines: [
      { who: 'noor', text: 'You think I should? …You do. You’ve gone all encouraging.', mood: 'surprised' },
      { who: 'noor', text: 'It’s the five o’clock boat. I’ll want something warm, and something so I don’t get mixed up with everybody.' },
    ] },
    { id: 'both', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'noor', text: 'Badly?', mood: 'surprised' },
      { who: 'player', text: 'On purpose. Then you can’t get it wrong.' },
      { who: 'noor', text: 'I’ve never done anything badly on purpose. I’d want to be really good at it.' },
    ] },
    { id: 'again', lines: [{ who: 'noor', text: 'I’ve written my name on the form. It took both sides. How are you getting on?' }], choices: [
      { id: 'on', text: 'Nearly ready', icon: 'star', tone: 'primary', effects: [openTool] },
      instead(THREE, 'bakery', 'Let’s try a stall instead', 'home'), instead(THREE, 'city', 'Let’s get you ready for the city', 'flag'),
      instead(THREE, 'both', 'You could do both, badly', 'undo', 'plain'),
    ] },
    { id: 'end', lines: [], go: (s) => { const v = varsOf(s, THREE), a = answerOf(s, THREE); return a === 'bakery' ? (v.lit ? 'stall-lit' : 'stall-day') : a === 'city' ? (v.print ? 'city-print' : 'city-plain') : 'end-both'; } },
    { id: 'stall-lit', to: 'end-bakery', lines: [{ who: 'noor', text: 'I opened at six. It was pitch dark, and there was my light, and my {colour} counter, and a queue. In slippers.', mood: 'happy' }] },
    { id: 'stall-day', to: 'end-bakery', lines: [{ who: 'noor', text: 'You can see that {colour} from the second buoy. The ferry slowed down to read it, and there isn’t any writing on it.', mood: 'happy' }] },
    { id: 'end-bakery', to: 'first', lines: [
      { who: 'noor', text: 'I made twenty buns and I sold twenty buns. It’s the best sum I’ve ever done.' },
      { who: 'noor', text: 'So I filled in the box. Reasons: I can see all of it at once.' },
    ] },
    { id: 'city-print', to: 'end-city', lines: [{ who: 'noor', text: 'A man on the boat asked what the pattern was. I said, “{print}.” He asked if that was abroad. I said no, it’s from home.', mood: 'happy' }] },
    { id: 'city-plain', to: 'end-city', lines: [{ who: 'noor', text: 'They gave me a white coat. I’ve hung it on my hook, underneath my {colour}. So mine’s the one you see.', mood: 'happy' }] },
    { id: 'end-city', to: 'first', lines: [
      { who: 'noor', text: 'Home every weekend, I said. They said that wasn’t usual. I said it out loud, {me}, and nobody fell over.' },
      { who: 'noor', text: 'I put, Reasons: to see if I can. Ellis is keeping the ferry. He’s bought an apron with a pocket for a book.' },
    ] },
    { id: 'end-both', to: 'first', lines: [
      { who: 'noor', text: 'On Monday I was late for the city. On Tuesday I was late for here. On Wednesday I got them mixed up, and everybody had buns anyway.', mood: 'happy' },
      { who: 'noor', text: 'I left the box empty. I just put, “Ask me in the spring.” They said that was fine. You’re allowed to put that.' },
    ] },
    { id: 'first', effects: [{ do: 'run', fn: settled }, dressFor('noor', 'everyday'), thank(THREE, 'noor', 16)], lines: [
      { who: 'noor', text: 'Here. First one of the batch. The first one’s always wrong.' },
      { who: 'player', text: 'It’s perfect.', mood: 'happy' },
      { who: 'noor', text: 'I know. I don’t know what to do about it.', mood: 'happy' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 240 }, { do: 'unlock', key: 'floorStyle:terrazzo' }],
  rewardText: 'A terrazzo floor. Noor says it’s the only one that understands crumbs. 240 shells.',
});
function settled(g: Game): void {
  const job = answerOf(g.store.state, THREE) ?? 'both';
  g.store.dispatch('quest.apply', { quest: THREE, key: 'job', effects: [{ do: 'fact', key: 'noor.job', value: job }, { do: 'about', resident: 'noor', job: JOBS[job] }] });
}

/* ---------- What it leaves behind ---------- */
const is = (key: string, value?: string) => (s: Readonly<GameState>) => (value ? s.facts[key] === value : typeof s.facts[key] === 'string');
smallTalk(
  { id: 'oven-eleven-ovens', who: 'noor', lines: ['They’ve got eleven ovens.', 'How many have you got?', 'One. It leans. We’re very close.'], when: (s) => is('oven.interview')(s) && !is('noor.job')(s) },
  { id: 'oven-a-middle', who: 'ellis', lines: ['I made a bun with a middle.', 'Can I see it?', 'I’m keeping it for best.'], when: is('oven.trial', 'kitchen'), mood: 'happy' },
  { id: 'oven-hello-oven', who: 'noor', lines: ['I say hello to the ovens.', 'Do they answer?', 'Number four hums.'], when: (s) => is('oven.trial', 'colours')(s) && !is('noor.job', 'bakery')(s), mood: 'happy' },
  { id: 'oven-ballast', who: 'ellis', lines: ['They’ve varnished my buns.', 'Is that good?', 'They asked first. I was very moved.'], when: is('oven.trial', 'truth') },
  { id: 'oven-smallest', who: 'noor', lines: ['I’ve expanded.', 'The bakery?', 'I’ve got a second tray.'], when: is('noor.job', 'bakery'), mood: 'happy' },
  { id: 'oven-nora', who: 'noor', lines: ['I’m Head of Buns now.', 'What does the head do?', 'Worries. But in a hat.'], when: is('noor.job', 'city'), mood: 'happy' },
  { id: 'oven-late', who: 'noor', lines: ['I’m late.', 'For which one?', 'I’m not sure. I’m enjoying it.'], when: is('noor.job', 'both'), mood: 'happy' },
);
habits(
  { id: 'noor-stall', who: ['noor'], act: 'tea', from: 500, to: 570, house: (s) => s.player.house, when: is('noor.job', 'bakery'), minutes: 90, days: (d) => d % 3 !== 0 },
  { id: 'noor-weekend', who: ['noor'], act: 'tea', from: 580, to: 660, house: (s) => s.player.house, when: is('noor.job', 'city'), minutes: 90, days: (d) => d % 7 >= 5 },
  { id: 'noor-late', who: ['noor'], act: 'tea', from: 640, to: 760, house: (s) => s.player.house, when: is('noor.job', 'both'), minutes: 30, days: (d) => d % 2 === 1 },
);
