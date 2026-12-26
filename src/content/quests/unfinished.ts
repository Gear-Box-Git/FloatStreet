import type { Game } from '@/core/game';
import type { GameState, House, PlacedItem } from '@/core/types';
import { quests } from '@/quests/contracts';
import { answerOf, changedClothes, checklist, colourWord, freshItems, freshRooms, hasTag, homeOf, inPlace, isA, isBed, lookSign, near, noteClothes, noteItems, noteRooms, onTopOf, openTool, outfitOf, canSit, placeOf, placeWord, remember, rested, setFacts, setVars, shares, tally, thank, varsOf } from '@/quests/goals';
import { habits, smallTalk } from '@/quests/legacy';
import { shortName } from '@/sim/words';

const SERIES = { id: 'unfinished', title: 'The unfinished boat', of: 3 };
const isShelf = (i: PlacedItem) => (isA(i, 'storage') && !hasTag(i, 'clothes')) || /shelf/.test(i.def);
const keeps = (i: PlacedItem) => isShelf(i) || hasTag(i, 'child') || /hooks/.test(i.def);

/* ---------- 1. A crate from Dad ---------- */
const ONE = 'unfinished-1';
const isBench = (i: PlacedItem) => hasTag(i, 'workshop', 'desk') && !isA(i, 'clutter');
const benches = (s: Readonly<GameState>) => {
  const h = homeOf(s), fresh = freshItems(s, ONE, h);
  return fresh.filter(isBench).map((b) => ({ b, lit: near(h, b, 2.4).some((i) => isA(i, 'lights')), kept: inPlace(h, placeOf(b)).some((i) => i !== b && keeps(i) && fresh.includes(i)) }))
    .sort((p, q) => Number(q.lit) + Number(q.kept) - Number(p.lit) - Number(p.kept));
};
/** Rooms with new things on the walls, most first. Curtains are not something to look at. */
const displays = (s: Readonly<GameState>) => {
  const h = homeOf(s), hung = freshItems(s, ONE, h).filter((i) => i.wall && !i.def.startsWith('curtain')), painted = freshRooms(s, ONE, h);
  return Object.values(h.rooms).map((r) => ({ r, n: hung.filter((i) => placeOf(i) === r.id).length, painted: painted.includes(r) })).sort((a, b) => Math.min(b.n, 2) * 2 + Number(b.painted) - Math.min(a.n, 2) * 2 - Number(a.painted));
};
quests.add({
  id: ONE, title: 'A crate from Dad', kind: 'story', giver: 'mara', order: 51, series: { ...SERIES, part: 1 },
  summary: 'Mara is sitting on a crate and not opening it',
  when: (s) => s.facts['oda.home'] === true && tally(s) >= 9,
  answers: [
    { id: 'bench', label: 'Make room for his bench', designed: true, legacy: 'There is a bench with a good light.' },
    { id: 'hang', label: 'Hang his things on show', designed: true, legacy: 'Mara says good morning to a chisel.' },
    { id: 'shut', label: 'Leave it shut until Sunday', designed: false, legacy: 'Mara once waited for something.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Mara what’s in the crate', talk: { with: 'mara', start: 'hello' }, marker: () => ({ resident: 'mara' }) },
    {
      id: 'bench', phase: 1, task: 'Make room for a bench with a good light', talk: { with: 'mara', start: 'again' }, tool: () => ({ mode: 'decorate' }),
      goal: (game) => { const b = benches(game.store.state)[0]; return checklist([[!!b, 'Bring in a workbench, or a desk that can take a knock.'], [!!b?.lit, 'His note says a good light. Stand a lamp beside it.'], [!!b?.kept, 'Somewhere for the tools: a new shelf, hooks or a box in the same place.']]); },
      then: [{ do: 'run', fn: (g) => { const s = g.store.state, b = benches(s)[0]; if (b) setVars(g, ONE, { room: placeWord(homeOf(s), placeOf(b.b)) }); } }, { do: 'step', step: 'end' }],
    },
    {
      id: 'hang', phase: 1, task: 'Hang his things on a wall that sets them off', talk: { with: 'mara', start: 'again' }, tool: () => ({ mode: 'decorate' }),
      goal: (game) => { const d = displays(game.store.state)[0]; return checklist([[(d?.n ?? 0) >= 2, `Hang two new things in one room: hooks, shelves, a picture. ${d?.n ?? 0} so far.`], [!!d?.painted, 'Now paint the wall behind them, so they show up.']]); },
      then: [{ do: 'run', fn: (g) => { const d = displays(g.store.state)[0]; if (d) setVars(g, ONE, { colour: colourWord(d.r.wall.c[0]), many: d.n > 2 }); } }, { do: 'step', step: 'end' }],
    },
    { id: 'end', phase: 2, task: 'See how Mara is getting on', talk: { with: 'mara', start: 'end' }, marker: () => ({ resident: 'mara' }) },
  ],
  talk: [
    {
      id: 'hello', effects: [noteItems(ONE), noteRooms(ONE)], lines: [
        { who: 'mara', text: 'Dad’s moved into a flat. Fourth floor, no water. He says it’s like living in a drawer.' },
        { who: 'mara', text: 'So he’s sent me his tools. And this. It’s half a boat. He started it when I was nine.' },
        { who: 'player', text: 'Which half?' },
        { who: 'mara', text: 'The half he was sure about.' },
        { who: 'mara', text: 'There’s a note. “Bench wants a good light. Boat wants finishing. No hurry. I haven’t been in one.”' },
      ],
      choices: [
        { id: 'bench', text: 'Let’s make room for his bench', icon: 'hammer', tone: 'primary', answer: 'bench', to: 'bench' },
        { id: 'hang', text: 'Hang it all up, where we can see it', icon: 'picture', tone: 'warm', answer: 'hang', to: 'hang' },
        { id: 'shut', text: 'Leave it shut until Sunday', icon: 'box', tone: 'plain', answer: 'shut', to: 'shut' },
      ],
    },
    { id: 'bench', effects: [{ do: 'step', step: 'bench' }, openTool], lines: [{ who: 'mara', text: 'A bench, a light, and a place for everything. He’ll ask me about the light. He won’t ask about anything else.', mood: 'happy' }] },
    { id: 'hang', effects: [{ do: 'step', step: 'hang' }, openTool], lines: [{ who: 'mara', text: 'On the wall? Like art? He’d be mortified. He’d come and look at it every day.', mood: 'happy' }] },
    { id: 'shut', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'mara', text: 'Which Sunday?' },
      { who: 'player', text: 'The next one.' },
      { who: 'mara', text: 'I can do that. I’ll just stay sitting on it. That’s not opening it.', mood: 'tired' },
    ] },
    { id: 'again', lines: [{ who: 'mara', text: 'I’ve looked in. Only at the top layer. It’s all wrapped in the same newspaper. How’s it going?' }], choices: [
      { id: 'on', text: 'Nearly there', icon: 'hammer', tone: 'primary', effects: [openTool] },
      { id: 'bench', text: 'Let’s set up his bench instead', icon: 'hammer', tone: 'warm', when: (s) => answerOf(s, ONE) !== 'bench', answer: 'bench', to: 'bench' },
      { id: 'hang', text: 'Let’s hang it all up instead', icon: 'picture', tone: 'warm', when: (s) => answerOf(s, ONE) !== 'hang', answer: 'hang', to: 'hang' },
      { id: 'shut', text: 'Leave it shut until Sunday', icon: 'box', tone: 'plain', answer: 'shut', to: 'shut' },
    ] },
    { id: 'end', lines: [], go: (s) => { const v = varsOf(s, ONE), a = answerOf(s, ONE); return a === 'bench' ? (v.room === 'deck' ? 'bench-deck' : 'bench-in') : a === 'hang' ? (v.many ? 'hang-many' : 'hang-two') : 'end-shut'; } },
    { id: 'bench-deck', to: 'bye', lines: [{ who: 'mara', text: 'I told him it’s out on the deck. He said, “In weather?” Then he asked which way it faces. Then he said, “Hm.” That’s a good one.', mood: 'happy' }] },
    { id: 'bench-in', to: 'bye', lines: [{ who: 'mara', text: 'I told him the bench is in the {room}. He said, “Is it level?” I said we live on a raft. He had to go and lie down.', mood: 'happy' }] },
    { id: 'hang-many', to: 'bye', lines: [{ who: 'mara', text: 'All that, up on the {colour}. It looks like a museum of a man who won’t throw out a screw.', mood: 'happy' }] },
    { id: 'hang-two', to: 'bye', lines: [{ who: 'mara', text: 'That {colour} makes the chisels look important. I sent Dad a photograph. He wrote back, “Whose are those?”', mood: 'happy' }] },
    { id: 'end-shut', to: 'bye', lines: [{ who: 'mara', text: 'I did it. I waited till Sunday. I opened it at one minute past midnight, which is Sunday. Ask anyone.', mood: 'happy' }] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, ONE, { 'unfinished.crate': answerOf(g.store.state, ONE) ?? 'bench' }) }, thank(ONE, 'mara', 10)], lines: [
      { who: 'mara', text: 'There was a tin of paint right at the bottom. Never opened. The lid says, “For the boat, when she’s decided.”' },
      { who: 'player', text: 'Decided what?' },
      { who: 'mara', text: 'I don’t know. It’s his writing. But I think “she” is me.', mood: 'surprised' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 120 }, { do: 'unlock', key: 'siding:siding-shake' }],
  rewardText: 'Shingle siding, as Mara’s dad would hang it. 120 shells.',
});

/* ---------- 2. What it was going to be ---------- */
const TWO = 'unfinished-2';
const OUTSIDE = ['hullLook', 'sidingLook', 'roofLook', 'porchLook', 'railingLook', 'flagLook', 'deckLook'] as const;
const repainted = (s: Readonly<GameState>) => { const was = String(varsOf(s, TWO).outside ?? '').split('|'), e = homeOf(s).exterior; return OUTSIDE.filter((k) => !was.includes(`${k}:${lookSign(e[k])}`)); };
quests.add({
  id: TWO, title: 'What it was going to be', kind: 'story', giver: 'mara', order: 52, series: { ...SERIES, part: 2 },
  summary: 'Mara is holding half a boat up to the light',
  when: (s) => rested(s, ONE, 2),
  answers: [
    { id: 'hull', label: 'Try the colour full size', designed: true, legacy: 'Your hull is the colour the boat was going to be.' },
    { id: 'dress', label: 'Think like him', designed: true, legacy: 'Mara has a thinking hat.' },
    { id: 'ring', label: 'Ring him about something else', designed: false, legacy: 'Mara rings her dad on Sundays, about the lift.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Mara about the boat', talk: { with: 'mara', start: 'hello' }, marker: () => ({ resident: 'mara' }) },
    {
      id: 'hull', phase: 1, task: 'Paint your hull the colour the little boat should be', talk: { with: 'mara', start: 'again' }, tool: () => ({ mode: 'build' }),
      goal: (game) => { const r = repainted(game.store.state); return checklist([[r.includes('hullLook'), 'Paint the hull. It’s under Deck, in the building tray.'], [r.length >= 2, 'No boat is all one colour. Repaint one more thing outside: rail, roof, flag or walls.']]); },
      then: [{ do: 'run', fn: (g) => { const w = colourWord(homeOf(g.store.state).exterior.hullLook.c[0]); setVars(g, TWO, { colour: w }); setFacts(g, TWO, { 'unfinished.colour': w }); } }, { do: 'step', step: 'end' }],
    },
    {
      id: 'dress', phase: 1, task: 'Dress Mara the way her dad dresses', talk: { with: 'mara', start: 'again' }, tool: () => ({ mode: 'dress', args: { resident: 'mara' } }), marker: () => ({ resident: 'mara' }),
      goal: (game) => { const s = game.store.state, o = outfitOf(s, 'mara'); return checklist([[!!o.coat, 'A coat. He wears one indoors, in case.'], [!!o.hat, 'A hat. He says it does most of the thinking.'], [changedClothes(s, TWO, 'mara'), 'Change something. She has been Mara all morning, and it hasn’t helped.']]); },
      then: [{ do: 'run', fn: (g) => { const o = outfitOf(g.store.state, 'mara'); setVars(g, TWO, { matched: !!(o.coat && o.hat && shares(o.coat.look, o.hat.look)), colour: colourWord(o.hat?.look.c[0] ?? 'navy') }); } }, { do: 'step', step: 'end' }],
    },
    { id: 'end', phase: 2, task: 'Ask Mara if she’s remembered', talk: { with: 'mara', start: 'end' }, marker: () => ({ resident: 'mara' }) },
  ],
  talk: [
    { id: 'hello', lines: [], effects: [remember(TWO, 'outside', (s) => OUTSIDE.map((k) => `${k}:${lookSign(homeOf(s).exterior[k])}`).join('|')), noteClothes(TWO, 'mara')], go: (s) => `hello-${s.facts['unfinished.crate'] ?? 'bench'}` },
    { id: 'hello-bench', to: 'ask', lines: [{ who: 'mara', text: 'I’ve been at Dad’s bench since five. I’ve sharpened everything. I’ve sharpened a spoon.', mood: 'tired' }] },
    { id: 'hello-hang', to: 'ask', lines: [{ who: 'mara', text: 'I look at his tools every time I go past. This morning I said good morning to a chisel.', mood: 'tired' }] },
    { id: 'hello-shut', to: 'ask', lines: [{ who: 'mara', text: 'I’ve been very calm since I opened that crate. I’ve only taken the boat to the shops twice.', mood: 'tired' }] },
    {
      id: 'ask', lines: [
        { who: 'mara', text: 'There aren’t any plans. I asked Dad what it was going to be. He said, “You’d know.” I was nine. What did I know?' },
        { who: 'player', text: 'What about the paint?' },
        { who: 'mara', text: 'Gone solid. It’s the colour of a biscuit. He says it wasn’t that colour. He says I’d know that too.' },
      ],
      choices: [
        { id: 'hull', text: 'Try a colour out, full size, on our hull', icon: 'brush', tone: 'primary', answer: 'hull', to: 'hull' },
        { id: 'dress', text: 'Think like him. Coat, hat, everything', icon: 'hat', tone: 'warm', answer: 'dress', to: 'dress' },
        { id: 'ring', text: 'Ring him. Don’t mention the boat', icon: 'chat', tone: 'plain', answer: 'ring', to: 'ring' },
      ],
    },
    { id: 'hull', effects: [{ do: 'step', step: 'hull' }, openTool], lines: [{ who: 'mara', text: 'So I could see it big. Go on, you pick. If it’s wrong I’ll shout, and then we’ll know something.', mood: 'happy' }] },
    { id: 'dress', effects: [{ do: 'step', step: 'dress' }, openTool], lines: [{ who: 'mara', text: 'He’s got one coat and one hat, and he’s worn them so long they’ve started to look like him.' }] },
    { id: 'ring', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'mara', text: 'What would we talk about?' },
      { who: 'player', text: 'Ask how the lift is.' },
      { who: 'mara', text: 'He does hate that lift. He could be hours. All right. Pass me a chair.', mood: 'happy' },
    ] },
    { id: 'again', lines: [{ who: 'mara', text: 'I thought it might be a trawler. Then I looked at it upside down, and I thought it might be a hat. How are we doing?' }], choices: [
      { id: 'on', text: 'Getting somewhere', icon: 'brush', tone: 'primary', effects: [openTool] },
      { id: 'hull', text: 'Let’s try a colour on our hull', icon: 'brush', tone: 'warm', when: (s) => answerOf(s, TWO) !== 'hull', answer: 'hull', to: 'hull' },
      { id: 'dress', text: 'Let’s dress you like your dad', icon: 'hat', tone: 'warm', when: (s) => answerOf(s, TWO) !== 'dress', answer: 'dress', to: 'dress' },
      { id: 'ring', text: 'Just ring him. Ask about the lift', icon: 'chat', tone: 'plain', answer: 'ring', to: 'ring' },
    ] },
    { id: 'end', lines: [], go: (s) => { const a = answerOf(s, TWO); return a === 'dress' ? (varsOf(s, TWO).matched ? 'dress-match' : 'dress-odd') : a === 'ring' ? 'end-ring' : 'end-hull'; } },
    { id: 'end-hull', to: 'drew', lines: [{ who: 'mara', text: 'I went and squinted at it from the jetty. I didn’t shout. It’s {colour}. It was always going to be {colour}. I had the felt tip.', mood: 'surprised' }] },
    { id: 'dress-match', to: 'drew', lines: [{ who: 'mara', text: 'It all matches. He’d never do it on purpose. But I put my hands in the pockets, and stood how he stands, and I remembered.', mood: 'surprised' }] },
    { id: 'dress-odd', to: 'drew', lines: [{ who: 'mara', text: 'Nothing goes with that {colour} hat. That’s him exactly. I put my hands in the pockets, and looked at a hinge, and I remembered.', mood: 'surprised' }] },
    { id: 'end-ring', to: 'drew', lines: [{ who: 'mara', text: 'Fifty minutes on the lift. Then he said, “It was to have a chimney. You were very firm about the chimney.” And he rang off.', mood: 'surprised' }] },
    { id: 'drew', to: 'bye', lines: [
      { who: 'mara', text: 'I did him a drawing. It was a boat with a house on it. Curtains. Smoke coming out. Everybody waving.' },
      { who: 'player', text: 'That’s just where we live.' },
      { who: 'mara', text: 'I know. He said he’d need a while to think how you’d do it. So I went off and did it. And I thought it was my idea.', mood: 'love' },
    ] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, TWO, { 'unfinished.boat': answerOf(g.store.state, TWO) ?? 'hull' }) }, thank(TWO, 'mara', 12)], lines: [
      { who: 'mara', text: 'He’s coming to see it. On the ferry, with a bag. I told him it isn’t finished. He said, “Good.”' },
      { who: 'mara', text: 'What does he mean, “Good”?' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 140 }, { do: 'give', def: 'stool' }],
  rewardText: 'A stool from Mara’s dad, who says a bench is no good without one. 140 shells.',
});

/* ---------- 3. Finished, or not ---------- */
const THREE = 'unfinished-3';
const toMend = (i: PlacedItem) => hasTag(i, 'workshop', 'desk', 'art', 'games');
const lieDown = (i: PlacedItem) => (isBed(i) && !hasTag(i, 'child')) || /sofa/.test(i.def);
const his = (s: Readonly<GameState>) => {
  const h = homeOf(s), fresh = freshItems(s, THREE, h), painted = freshRooms(s, THREE, h);
  return Object.values(h.rooms).map((r) => { const list = inPlace(h, r.id); return { r, list, bed: list.some((i) => lieDown(i) && fresh.includes(i)), painted: painted.includes(r), job: list.find(toMend) }; })
    .sort((a, b) => [b.bed, b.painted, b.job].filter(Boolean).length - [a.bed, a.painted, a.job].filter(Boolean).length || Number(b.bed) - Number(a.bed));
};
const stands = (s: Readonly<GameState>) => {
  const h: House = homeOf(s);
  return freshItems(s, THREE, h).filter((i) => isShelf(i) || (isA(i, 'tables') && !onTopOf(h, i).some((q) => !isA(q, 'lights')))).map((i) => { const by = near(h, i, 2.4); return { i, lit: [...by, ...onTopOf(h, i)].some((q) => isA(q, 'lights')), seat: by.find((q) => canSit(q) && !isA(q, 'beds')) }; })
    .sort((a, b) => Number(b.lit) + Number(!!b.seat) - Number(a.lit) - Number(!!a.seat));
};
quests.add({
  id: THREE, title: 'Finished, or not', kind: 'story', giver: 'mara', order: 53, series: { ...SERIES, part: 3 },
  summary: 'Mara has cleaned the same window twice',
  when: (s) => rested(s, TWO, 2),
  answers: [
    { id: 'room', label: 'A room that’s his when he visits', designed: true, legacy: 'Mara’s dad has a room, and opinions about the door.' },
    { id: 'shelf', label: 'Leave it unfinished, and light it', designed: true, legacy: 'Half a boat has the best-lit shelf in the harbour.' },
    { id: 'launch', label: 'Launch it as it is', designed: false, legacy: 'Half a boat has been to sea.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Rescue the window from Mara', talk: { with: 'mara', start: 'hello' }, marker: () => ({ resident: 'mara' }) },
    {
      id: 'room', phase: 1, task: 'Make a room that’s his when he visits', talk: { with: 'mara', start: 'again' }, tool: (s) => ({ mode: homeOf(s).raft.maxRooms > Object.keys(homeOf(s).rooms).length ? 'build' : 'decorate' }),
      goal: (game) => { const r = his(game.store.state)[0]; return checklist([[!!r?.bed, 'A bed for him, or a sofa long enough: new, moved or done up. A new room or an old one.'], [!!r?.painted, 'Paint that room’s walls or floor, so it’s his and not just spare.'], [!!r?.job, 'He can’t sit still. Put a workbench, a desk, an easel or a game in there.']]); },
      then: [{ do: 'run', fn: (g) => { const s = g.store.state, r = his(s)[0]; if (r?.job) setVars(g, THREE, { colour: colourWord((r.r.wall.c)[0]), thing: shortName(r.job.def), bench: hasTag(r.job, 'workshop') }); } }, { do: 'step', step: 'end' }],
    },
    {
      id: 'shelf', phase: 1, task: 'Give half a boat a shelf, a light and somebody to look at it', talk: { with: 'mara', start: 'again' }, tool: () => ({ mode: 'decorate' }),
      goal: (game) => { const t = stands(game.store.state)[0]; return checklist([[!!t, 'A new shelf, or an empty table, for the boat to stand on.'], [!!t?.lit, 'Light it. A lamp close by.'], [!!t?.seat, 'And a seat in front. He’ll want to look at it for some time.']]); },
      then: [{ do: 'run', fn: (g) => { const t = stands(g.store.state)[0], c = g.store.state.facts['unfinished.colour']; if (t?.seat) setVars(g, THREE, { colour: colourWord(t.i.look.c[0]), seat: shortName(t.seat.def), stand: shortName(t.i.def), same: colourWord(t.i.look.c[0]) === c }); } }, { do: 'step', step: 'end' }],
    },
    { id: 'end', phase: 2, task: 'Hear how it went with her dad', talk: { with: 'mara', start: 'end' }, marker: () => ({ resident: 'mara' }) },
  ],
  talk: [
    { id: 'hello', lines: [], effects: [noteItems(THREE), noteRooms(THREE)], go: (s) => `hello-${s.facts['unfinished.boat'] ?? 'hull'}` },
    { id: 'hello-hull', to: 'ask', lines: [{ who: 'mara', text: 'Dad’s on tomorrow’s ferry. I told him we painted the hull {unfinished.colour}. He said, “I bought the right tin, then.”' }] },
    { id: 'hello-dress', to: 'ask', lines: [{ who: 'mara', text: 'Dad’s on tomorrow’s ferry. I keep catching myself standing like him. I did it at the shop. They asked me about a boiler.' }] },
    { id: 'hello-ring', to: 'ask', lines: [{ who: 'mara', text: 'Dad’s on tomorrow’s ferry. We’ve done four calls now. I know everything about that lift. I know its name.' }] },
    {
      id: 'ask', lines: [
        { who: 'mara', text: 'And it’s still half a boat. I’ve got the wood. I pick it up, I look at it, I put it down again.' },
        { who: 'player', text: 'What would he say?' },
        { who: 'mara', text: '“It’s your boat.” He’s no help at all. What do we do with it?', mood: 'tired' },
      ],
      choices: [
        { id: 'room', text: 'Finish a room for him instead', icon: 'bed', tone: 'primary', answer: 'room', to: 'room' },
        { id: 'shelf', text: 'Leave it. Put it somewhere good', icon: 'shelf', tone: 'warm', answer: 'shelf', to: 'shelf' },
        { id: 'launch', text: 'Put it in the water', icon: 'flag', tone: 'plain', answer: 'launch', to: 'launch' },
      ],
    },
    { id: 'room', effects: [{ do: 'step', step: 'room' }, openTool], lines: [{ who: 'mara', text: 'His own room? On the water? He’ll say it’s too much trouble. He’ll say it from inside, with the door shut.', mood: 'happy' }] },
    { id: 'shelf', effects: [{ do: 'step', step: 'shelf' }, openTool], lines: [{ who: 'mara', text: 'Not finish it. On purpose. I’ve gone all hot. No, do it. Do it before I find a chisel.', mood: 'surprised' }] },
    { id: 'launch', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'mara', text: 'It’s half a boat.' },
      { who: 'player', text: 'It’s the half he was sure about.' },
      { who: 'mara', text: '…I’ll bring a net. And a towel. And we wait for Dad.', mood: 'surprised' },
    ] },
    { id: 'again', lines: [{ who: 'mara', text: 'He’s rung to ask if the ferry has a lift. How’s it looking?' }], choices: [
      { id: 'on', text: 'Nearly fit for him', icon: 'home', tone: 'primary', effects: [openTool] },
      { id: 'room', text: 'Let’s make him a room instead', icon: 'bed', tone: 'warm', when: (s) => answerOf(s, THREE) !== 'room', answer: 'room', to: 'room' },
      { id: 'shelf', text: 'Let’s put the boat on show instead', icon: 'shelf', tone: 'warm', when: (s) => answerOf(s, THREE) !== 'shelf', answer: 'shelf', to: 'shelf' },
      { id: 'launch', text: 'Let’s just put it in the water', icon: 'flag', tone: 'plain', answer: 'launch', to: 'launch' },
    ] },
    { id: 'end', lines: [], go: (s) => { const v = varsOf(s, THREE), a = answerOf(s, THREE); return a === 'room' ? (v.bench ? 'room-bench' : 'room-other') : a === 'shelf' ? (v.same ? 'shelf-same' : 'shelf-other') : 'end-launch'; } },
    { id: 'room-bench', to: 'crate', lines: [
      { who: 'mara', text: 'He put his bag down in the {colour} room, walked straight past the bed and said, “This {thing}’s out by a hair.” He was so happy.', mood: 'happy' },
      { who: 'mara', text: 'He booked two nights. He stayed five. The {thing}’s perfect now, and so’s the door, and so’s the door next to it.' },
    ] },
    { id: 'room-other', to: 'crate', lines: [
      { who: 'mara', text: 'He stood in the {colour} room and said it was too much trouble. Then he took his shoes off. He never takes his shoes off.', mood: 'happy' },
      { who: 'mara', text: 'He booked two nights. He stayed five. I could hear him in there with the {thing}, telling it what was wrong with it.' },
    ] },
    { id: 'shelf-same', to: 'crate', lines: [
      { who: 'mara', text: 'He saw it was the same {colour} as the hull. He took the {seat}, and he looked at that boat for a quarter of an hour.', mood: 'love' },
      { who: 'mara', text: 'Then he said, “It’s coming on.”', mood: 'happy' },
    ] },
    { id: 'shelf-other', to: 'crate', lines: [
      { who: 'mara', text: 'He took the {seat}. He looked at half a boat on that {colour} {stand}, all lit up, for a quarter of an hour. I didn’t breathe.', mood: 'love' },
      { who: 'mara', text: 'Then he said, “It’s coming on.”', mood: 'happy' },
    ] },
    { id: 'end-launch', to: 'crate', lines: [
      { who: 'mara', text: 'It floated! On its side. It went round in a big slow circle, and Dad took his hat off to it.', mood: 'happy' },
      { who: 'mara', text: 'He said, “I always wondered.” Thirty years, and that was all he wanted to know.', mood: 'love' },
    ] },
    { id: 'crate', lines: [], go: (s) => `crate-${s.facts['unfinished.crate'] ?? 'bench'}` },
    { id: 'crate-bench', to: 'bye', lines: [{ who: 'mara', text: 'He asked for a go on his own bench. I said there was a queue. He joined it. There was only me.' }] },
    { id: 'crate-hang', to: 'bye', lines: [{ who: 'mara', text: 'He found his tools up on the wall. He said, “They look as if they’ve done something.” I said they had, Dad.' }] },
    { id: 'crate-shut', to: 'bye', lines: [{ who: 'mara', text: 'He asked when I’d opened the crate. I said Sunday. He said, “I’d not have thought you’d get it off the ferry.”' }] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, THREE, { 'unfinished.end': answerOf(g.store.state, THREE) ?? 'room' }) }, thank(THREE, 'mara', 15)], lines: [
      { who: 'mara', text: 'I asked him why he said “Good”. He said if it was finished, he’d only have had to come the once.', mood: 'love' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 240 }, { do: 'unlock', key: 'wallStyle:board' }],
  rewardText: 'Boarded walls, measured twice by Mara’s dad. 240 shells.',
  after: { title: 'Half a boat, all told', task: 'Try the boarded walls. He left the offcuts, and a diagram' },
});

const ended = (s: Readonly<GameState>, ...how: string[]) => how.includes(String(s.facts['unfinished.end']));
smallTalk(
  { id: 'unfinished-crate', who: 'mara', lines: ['Dad’s written “mind the chisel” on the chisel.', 'Is it sharp?', 'He’s written that too.'], when: (s) => typeof s.facts['unfinished.crate'] === 'string' },
  { id: 'unfinished-lift', who: 'mara', lines: ['Dad’s lift stopped between floors.', 'Was he all right?', 'He mended it. They’ve asked him to stop.'], when: (s) => typeof s.facts['unfinished.boat'] === 'string' },
  { id: 'unfinished-room', who: 'mara', lines: ['Dad’s coming for two nights.', 'So, five?', 'I’ve bought for six.'], when: (s) => ended(s, 'room'), mood: 'happy' },
  { id: 'unfinished-shelf', who: 'finn', to: 'mara', lines: ['How’s the boat?', 'Not finished.', 'Lovely. Don’t rush.'], when: (s) => ended(s, 'shelf'), mood: 'happy' },
  { id: 'unfinished-launch', who: 'finn', to: 'mara', lines: ['I’ve sailed worse than that half.', 'It went in a circle.', 'So did we. Three days.'], when: (s) => ended(s, 'launch'), mood: 'happy' },
);
habits({ id: 'unfinished-boat', who: ['finn'], act: 'tea', from: 840, to: 900, house: (s) => s.player.house, when: (s) => ended(s, 'room', 'shelf', 'launch'), minutes: 50, days: (d) => d % 4 === 2 });
