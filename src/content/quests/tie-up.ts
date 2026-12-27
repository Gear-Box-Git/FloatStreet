import type { Game } from '@/core/game';
import type { ClothingLayer, GameState, House, Id, PlacedItem } from '@/core/types';
import { clothing } from '@/data/defs';
import { look } from '@/data/palette';
import { quests } from '@/quests/contracts';
import { all, answerOf, canSit, changedClothes, checklist, chosenColours, colourWord, family, freshItems, freshRooms, hasTag, homeOf, inPlace, isA, isBed, isBright, isDone, near, nearWindow, noteClothes, noteItems, noteRooms, onTopOf, openTool, outfitOf, placeOf, placeWord, rested, setFacts, setVars, tally, thank, varsOf } from '@/quests/goals';
import { habits, smallTalk } from '@/quests/legacy';
import { hasBerth } from '@/quests/locks';
import { shortName } from '@/sim/words';

const SERIES = { id: 'tie-up', title: 'Somewhere to tie up', of: 3 };
type State = Readonly<GameState>;
/** Where Juno sleeps, from her earlier story: yours, Oda’s, or a hammock on the ferry. */
const berth = (s: State): string => String(s.facts['juno.home'] ?? 'home');
/** The house to work on: Oda’s if she lodges there. If she only has a hammock, yours. */
const siteOf = (s: State): Id => (berth(s) === 'oda-house' && s.houses['oda-house'] ? 'oda-house' : s.player.house);
const site = (s: State): House => s.houses[siteOf(s)];
const at = (s: State) => ({ mode: 'decorate' as const, args: { house: siteOf(s) } });
const BODY: ClothingLayer[] = ['hat', 'scarf', 'coat', 'top', 'dress', 'legs', 'shoes'];
const wears = (s: State, who: Id) => { const o = outfitOf(s, who); return BODY.flatMap((l) => (o[l] ? [o[l]!] : [])); };

/* ---------- 1. The bag by the door ---------- */
const ONE = 'tie-up-1';
const holds = (i: PlacedItem) => isA(i, 'storage') || /shelf|hooks|toy-box|nightstand/.test(i.def);
/** Rooms, or a deck, with new places to put things. */
const homes = (s: State) => {
  const h = site(s), fresh = freshItems(s, ONE, h).filter(holds), hers = new Set(wears(s, 'juno').flatMap((p) => p.look.c));
  return [...new Set(fresh.map(placeOf))].map((place) => { const list = fresh.filter((i) => placeOf(i) === place), mark = list.flatMap((i) => chosenColours(i).filter((c) => hers.has(c)).map((c) => ({ i, c })))[0]; return { place, list, mark }; })
    .sort((a, b) => Math.min(b.list.length, 2) + Number(!!b.mark) - Math.min(a.list.length, 2) - Number(!!a.mark));
};
quests.add({
  id: ONE, title: 'The bag by the door', kind: 'story', giver: 'juno', order: 81, series: { ...SERIES, part: 1 }, visitors: ['juno'],
  summary: 'Juno is on your deck with the bag she arrived with',
  // She may be gone for a year by the end of this, so everything else that needs her comes first.
  when: (s) => s.facts['oda.home'] === true && isDone(s, 'juno-bunk', 'noor-dawn', 'fog-lamp', 'juno-tune', 'two-parties-3') && (isDone(s, 'light-3') || !hasBerth(quests.get('light-1'))) && tally(s) >= 17,
  answers: [
    { id: 'place', label: 'A place for what’s in it', designed: true, legacy: 'Juno’s jumper has a hook.' },
    { id: 'clothes', label: 'Clothes that won’t fit in it', designed: true, legacy: 'Juno owns a coat that doesn’t fold.' },
    { id: 'what', label: 'Ask what it’s for', designed: false, legacy: 'The peaches have been eaten.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Juno about the bag', talk: { with: 'juno', start: 'hello' }, marker: () => ({ resident: 'juno' }) },
    {
      id: 'place', phase: 1, task: 'Give Juno’s things somewhere to live', talk: { with: 'juno', start: 'again' }, tool: at,
      goal: (game) => { const p = homes(game.store.state)[0], n = p?.list.length ?? 0; return checklist([[n >= 2, `Two new things in one room: hooks, a shelf, a wardrobe. ${n} so far.`], [!!p?.mark, 'Paint one in a colour she wears, so it’s plainly hers.']]); },
      then: [{ do: 'run', fn: (g) => { const s = g.store.state, p = homes(s)[0]; if (p?.mark) setVars(g, ONE, { colour: colourWord(p.mark.c), thing: shortName(p.mark.i.def) }); } }, { do: 'step', step: 'end' }],
    },
    {
      id: 'clothes', phase: 1, task: 'Find Juno clothes too big for a bag', talk: { with: 'juno', start: 'again' }, tool: () => ({ mode: 'dress', args: { resident: 'juno' } }), marker: () => ({ resident: 'juno' }),
      goal: (game) => { const s = game.store.state, o = outfitOf(s, 'juno'); return checklist([[!!o.coat, 'A proper coat. Coats don’t fold.'], [!!(o.hat || o.scarf), 'Something else that won’t pack: a hat, or a great deal of scarf.'], [changedClothes(s, ONE, 'juno'), 'Something new. The bag knows the old ones.']]); },
      then: [{ do: 'run', fn: (g) => { const o = outfitOf(g.store.state, 'juno'); if (o.coat) setVars(g, ONE, { colour: colourWord(o.coat.look.c[0]), hat: !!o.hat }); } }, { do: 'step', step: 'end' }],
    },
    { id: 'end', phase: 2, task: 'See where the bag is now', talk: { with: 'juno', start: 'end' }, marker: () => ({ resident: 'juno' }) },
  ],
  talk: [
    { id: 'hello', lines: [], effects: [noteItems(ONE, site), noteClothes(ONE, 'juno')], go: (s) => `hello-${['home', 'oda-house', 'ferry'].includes(berth(s)) ? berth(s) : 'home'}` },
    { id: 'hello-home', to: 'ask', lines: [{ who: 'juno', text: 'Somebody’s gone over my bag again. Sorry. I keep it by the door.' }] },
    { id: 'hello-oda-house', to: 'ask', lines: [{ who: 'juno', text: 'Oda’s run over my bag twice. She says the first one was an accident. I keep it by the door, see.' }] },
    { id: 'hello-ferry', to: 'ask', lines: [{ who: 'juno', text: 'The captain’s gone over my bag again. There’s only the hammock, so I keep it by the door.' }] },
    {
      id: 'ask', lines: [
        { who: 'player', text: 'You could unpack it.' },
        { who: 'juno', text: 'It is unpacked. I take a thing out, I use it, I put it back.' },
        { who: 'player', text: 'That’s called packed.' },
        { who: 'juno', text: 'Huh. Well, that’s thirteen boats for you. Bag by the door, and nobody ever has to ask you to shift.', mood: 'surprised' },
      ],
      choices: [
        { id: 'place', text: 'Let’s give your things a place', icon: 'shelf', tone: 'primary', answer: 'place', to: 'place' },
        { id: 'clothes', text: 'You need clothes too big for it', icon: 'tee', tone: 'warm', answer: 'clothes', to: 'clothes' },
        { id: 'what', text: 'What’s actually in it?', icon: 'box', tone: 'plain', answer: 'what', to: 'what' },
      ],
    },
    { id: 'place', effects: [{ do: 'step', step: 'place' }, openTool], lines: [{ who: 'juno', text: 'What, a hook? Of my own? Go on. I’ll not get attached.', mood: 'happy' }] },
    { id: 'clothes', effects: [{ do: 'step', step: 'clothes' }, openTool], lines: [{ who: 'juno', text: 'Everything I’ve got rolls up to the size of a loaf. You’re saying that’s not normal. Go on, then.', mood: 'happy' }] },
    { id: 'what', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'juno', text: 'One jumper. Some rope. A tin of peaches.' },
      { who: 'player', text: 'What are the peaches for?' },
      { who: 'juno', text: 'First night somewhere new. You never know where the shop is.' },
      { who: 'player', text: 'You know where the shop is here.' },
      { who: 'juno', text: 'I do, though.', mood: 'surprised' },
    ] },
    { id: 'again', lines: [{ who: 'juno', text: 'I moved it to the other side of the door. For a change. I’ve walked into it three times. How’s it going?' }], choices: [
      { id: 'on', text: 'Good. Hang on to that bag', icon: 'box', tone: 'primary', effects: [openTool] },
      { id: 'place', text: 'Let’s find your things a place', icon: 'shelf', tone: 'warm', when: (s) => answerOf(s, ONE) !== 'place', answer: 'place', to: 'place' },
      { id: 'clothes', text: 'Let’s find you bigger clothes', icon: 'tee', tone: 'warm', when: (s) => answerOf(s, ONE) !== 'clothes', answer: 'clothes', to: 'clothes' },
      { id: 'what', text: 'Tell me what’s in it', icon: 'box', tone: 'plain', answer: 'what', to: 'what' },
    ] },
    { id: 'end', lines: [], go: (s) => { const a = answerOf(s, ONE); return a === 'clothes' ? (varsOf(s, ONE).hat ? 'clothes-hat' : 'clothes-scarf') : a === 'what' ? 'end-what' : 'end-place'; } },
    { id: 'end-place', to: 'moved', lines: [{ who: 'juno', text: 'I gave my jumper to the {colour} {thing}. I went back an hour later, and it was still there. I went back twice.', mood: 'happy' }] },
    { id: 'clothes-hat', to: 'moved', lines: [{ who: 'juno', text: 'I tried to pack the {colour} coat. I sat on the bag. I jumped on the bag. The hat isn’t even trying. They’re staying out.', mood: 'happy' }] },
    { id: 'clothes-scarf', to: 'moved', lines: [{ who: 'juno', text: 'I tried to pack the {colour} coat. I sat on the bag. I jumped on the bag. Then I remembered the scarf. They’re staying out.', mood: 'happy' }] },
    { id: 'end-what', to: 'moved', lines: [{ who: 'juno', text: 'We ate the peaches. On an ordinary night, with nowhere to be. I’ve carried that tin since the fourth boat. They were lovely.', mood: 'happy' }] },
    { id: 'moved', to: 'bye', lines: [{ who: 'juno', text: 'So the bag’s not by the door now. It’s gone about nine feet. That’s further than you’d think.' }] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, ONE, { 'tie-up.bag': answerOf(g.store.state, ONE) ?? 'place' }) }, thank(ONE, 'juno', 12)], lines: [
      { who: 'juno', text: 'There was a form at the bottom. Mate’s ticket. I filled it in two years ago and never sent it. So I sent it.' },
      { who: 'player', text: 'Juno! That’s good.' },
      { who: 'juno', text: 'Is it? How do you get a thing back out of a postbox?', mood: 'surprised' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 120 }, { do: 'recipe', id: 'gift.tie-up-1', name: 'Nine feet from the door', maker: 'Juno', look: look('navy', 'white', 'sun', 'stripe-breton') }],
  rewardText: 'A finish from Juno, called Nine feet from the door. 120 shells.',
});

/* ---------- 2. Mate’s ticket ---------- */
const TWO = 'tie-up-2';
/** Things nobody could learn the law of the sea next to. */
const loud = (i: PlacedItem) => (isA(i, 'fun') && !hasTag(i, 'art')) || hasTag(i, 'cook', 'child', 'games', 'watch');
const studies = (s: State) => {
  const h = site(s), fresh = freshItems(s, TWO, h);
  return all(h).filter((i) => isA(i, 'tables') || hasTag(i, 'desk')).filter((i) => !i.on).map((d) => {
    const seat = near(h, d, 1.6).find(canSit), lit = [...near(h, d, 2.4), ...onTopOf(h, d)].some((i) => isA(i, 'lights'));
    return { d, set: !!seat && (fresh.includes(d) || fresh.includes(seat)), lit, quiet: !inPlace(h, placeOf(d)).some(loud) };
  }).filter((d) => d.set).sort((a, b) => Number(b.lit) + Number(b.quiet) - Number(a.lit) - Number(a.quiet));
};
const smart = (s: State) => wears(s, 'juno').find((p) => ['coat', 'top', 'dress'].includes(clothing.get(p.def).layer) && clothing.get(p.def).tags?.includes('work'));
quests.add({
  id: TWO, title: 'Mate’s ticket', kind: 'story', giver: 'juno', order: 82, series: { ...SERIES, part: 2 }, visitors: ['juno', 'finn'],
  summary: 'Juno is tying your deck to itself',
  when: (s) => rested(s, ONE, 2),
  answers: [
    { id: 'swot', label: 'A quiet place to swot', designed: true, legacy: 'There is a desk that knows the law of the sea.' },
    { id: 'smart', label: 'Dress her for the examiner', designed: true, legacy: 'Juno has been looked at, and passed.' },
    { id: 'finn', label: 'Let Finn ask the questions', designed: false, legacy: 'Finn gives marks now. Mostly halves.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Juno about the knots', talk: { with: 'juno', start: 'hello' }, marker: () => ({ resident: 'juno' }) },
    {
      id: 'swot', phase: 1, task: 'Set Juno up with a desk and some quiet', talk: { with: 'juno', start: 'again' }, tool: at,
      goal: (game) => { const d = studies(game.store.state)[0]; return checklist([[!!d, 'A desk or a table with a seat pulled up. One of them should be new, or moved.'], [!!d?.lit, 'A lamp on it, or close by. She starts after the last ferry.'], [!!d?.quiet, 'Somewhere quieter. No telly, cooker, games or toys in the same place.']]); },
      then: [{ do: 'run', fn: (g) => { const s = g.store.state, d = studies(s)[0]; if (d) setVars(g, TWO, { room: placeWord(site(s), placeOf(d.d)), out: placeOf(d.d) === 'deck' || nearWindow(site(s), d.d, 2.2) }); } }, { do: 'step', step: 'end' }],
    },
    {
      id: 'smart', phase: 1, task: 'Dress Juno for a woman who looks at people', talk: { with: 'juno', start: 'again' }, tool: () => ({ mode: 'dress', args: { resident: 'juno' } }), marker: () => ({ resident: 'juno' }),
      goal: (game) => { const s = game.store.state; return checklist([[!!smart(s), 'Something that means business: a shirt or a blazer.'], [changedClothes(s, TWO, 'juno'), 'Change something. This is what she ties ropes in.'], [wears(s, 'juno').some((p) => isBright(p.look)), 'One bright thing somewhere, so she knows it’s still her.']]); },
      then: [{ do: 'run', fn: (g) => { const s = g.store.state, p = smart(s); if (p) setVars(g, TWO, { colour: colourWord(p.look.c[0]), boots: outfitOf(s, 'juno').shoes?.def === 'shoes-boots' }); } }, { do: 'step', step: 'end' }],
    },
    { id: 'end', phase: 2, task: 'Ask Juno how it went', talk: { with: 'juno', start: 'end' }, marker: () => ({ resident: 'juno' }) },
  ],
  talk: [
    { id: 'hello', lines: [], effects: [noteItems(TWO, site), noteClothes(TWO, 'juno')], go: (s) => `hello-${s.facts['tie-up.bag'] ?? 'place'}` },
    { id: 'hello-place', to: 'ask', lines: [{ who: 'juno', text: 'They wrote back. I hung the letter up next to my jumper, so I’d get used to it. I’ve got an exam.' }] },
    { id: 'hello-clothes', to: 'ask', lines: [{ who: 'juno', text: 'They wrote back. It’s in the pocket of the big coat. I’ve read it so often it’s gone soft. I’ve got an exam.' }] },
    { id: 'hello-what', to: 'ask', lines: [{ who: 'juno', text: 'They wrote back. I’d have had the peaches ready, but we ate them. I’ve got an exam.' }] },
    {
      id: 'ask', lines: [
        { who: 'juno', text: 'Knots, lights and the law of the sea. Knots I can do asleep. I’ve woken up in some.' },
        { who: 'player', text: 'And the rest?' },
        { who: 'juno', text: 'You have to sit still. And there’s an examiner, and she doesn’t say anything. She just looks at you.', mood: 'tired' },
      ],
      choices: [
        { id: 'swot', text: 'You need somewhere quiet to study', icon: 'book', tone: 'primary', answer: 'swot', to: 'swot' },
        { id: 'smart', text: 'Let’s give her something to look at', icon: 'tee', tone: 'warm', answer: 'smart', to: 'smart' },
        { id: 'finn', text: 'Finn could ask you the questions', icon: 'chat', tone: 'plain', answer: 'finn', to: 'finn-asks' },
      ],
    },
    { id: 'swot', effects: [{ do: 'step', step: 'swot' }, openTool], lines: [{ who: 'juno', text: 'A desk. I’ve never had a desk. Do you just sit there, and it goes in?' }] },
    { id: 'smart', effects: [{ do: 'step', step: 'smart' }, openTool], lines: [{ who: 'juno', text: 'Make me look like I know which side is port. I do know. I just want it to show.', mood: 'happy' }] },
    { id: 'finn-asks', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'finn', text: 'It’s dark. You see two lights, a red over a white. What is it?' },
      { who: 'juno', text: 'A boat, fishing.', mood: 'happy' },
      { who: 'finn', text: 'What sort of fish?' },
      { who: 'juno', text: 'That’s not in the book.' },
      { who: 'finn', text: 'Half a mark.' },
    ] },
    { id: 'again', lines: [{ who: 'juno', text: 'I’ve tied Finn to the rail, to practise. He says to take my time, he’s got a sandwich. Are we set?' }], choices: [
      { id: 'on', text: 'Nearly. Untie Finn', icon: 'book', tone: 'primary', effects: [openTool] },
      { id: 'swot', text: 'Let’s find you a desk instead', icon: 'book', tone: 'warm', when: (s) => answerOf(s, TWO) !== 'swot', answer: 'swot', to: 'swot' },
      { id: 'smart', text: 'Let’s dress you for it instead', icon: 'tee', tone: 'warm', when: (s) => answerOf(s, TWO) !== 'smart', answer: 'smart', to: 'smart' },
      { id: 'finn', text: 'Finn’s there. He can ask you things', icon: 'chat', tone: 'plain', answer: 'finn', to: 'finn-asks' },
    ] },
    { id: 'end', lines: [], go: (s) => { const v = varsOf(s, TWO), a = answerOf(s, TWO); return a === 'smart' ? (v.boots ? 'smart-boots' : 'smart-shoes') : a === 'finn' ? 'end-finn' : v.out ? 'swot-view' : 'swot-wall'; } },
    { id: 'swot-view', to: 'passed', lines: [{ who: 'juno', text: 'I could see the harbour from the desk. So I learned the lights by looking up. I thought that was cheating, but it’s just harbour.', mood: 'happy' }] },
    { id: 'swot-wall', to: 'passed', lines: [{ who: 'juno', text: 'I sat in the {room} with no view at all. By Wednesday I’d run out of wall to look at, and I had to learn it.', mood: 'happy' }] },
    { id: 'smart-boots', to: 'passed', lines: [{ who: 'juno', text: 'She looked at the {colour}. She looked down at the boots. She said, “Boots. Good.” That was the whole of page one.', mood: 'happy' }] },
    { id: 'smart-shoes', to: 'passed', lines: [{ who: 'juno', text: 'She looked at the {colour} for a full minute. I looked back. Nobody had told me not to. Then she laughed.', mood: 'happy' }] },
    { id: 'end-finn', to: 'passed', lines: [{ who: 'juno', text: 'She asked me red over white. I said fishing. Then I said, “Herring, most likely.” She put her pen down and said, “Go on.”', mood: 'happy' }] },
    { id: 'passed', to: 'bye', lines: [{ who: 'juno', text: 'I passed. I’m a mate. There’s a stamp on it and everything. Finn’s framed the envelope.', mood: 'happy' }] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, TWO, { 'tie-up.exam': answerOf(g.store.state, TWO) ?? 'swot' }) }, thank(TWO, 'juno', 12), thank(TWO, 'finn', 4)], lines: [
      { who: 'juno', text: 'She came down the steps after me. She’s got a ship. A tall one, with all the string. She wants a mate, for a year.' },
      { who: 'player', text: 'What did you say?' },
      { who: 'juno', text: 'I said I’d think about it. That’s not like me. I’ve always just gone.', mood: 'surprised' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 140 }, { do: 'give', def: 'coat-hooks' }, { do: 'unlock', key: 'clothing:coat-raincoat' }],
  rewardText: 'Coat hooks from Juno, who recommends them, and a raincoat worth hanging up. 140 shells.',
});

/* ---------- 3. Ship’s papers ---------- */
const THREE = 'tie-up-3';
/** Rooms done up for her: a bed, new paint, and something of her own on the wall. */
const cabins = (s: State) => {
  const h = site(s), fresh = freshItems(s, THREE, h), painted = freshRooms(s, THREE, h);
  return Object.values(h.rooms).map((r) => { const list = inPlace(h, r.id).filter((i) => fresh.includes(i)); return { r, bed: list.some((i) => (isBed(i) && !hasTag(i, 'child')) || /hammock|sofa/.test(i.def)), hung: list.find((i) => i.wall && !i.def.startsWith('curtain')), painted: painted.includes(r) }; })
    .sort((a, b) => [b.bed, b.hung, b.painted].filter(Boolean).length - [a.bed, a.hung, a.painted].filter(Boolean).length);
};
/** Something she would wear at sea in the colour of somebody she would miss. */
const keepsake = (s: State): { who: string; colour: string } | null => {
  const o = outfitOf(s, 'juno'), mine = [o.scarf, o.hat, o.coat].flatMap((p) => (p ? [p.look.c[0]] : []));
  const people = [...family(s), ...['oda', 'finn'].flatMap((id) => (s.residents[id] ? [s.residents[id]] : []))].filter((r) => r.id !== 'juno');
  for (const r of people) for (const p of wears(s, r.id)) if (clothing.get(p.def).layer !== 'shoes' && mine.includes(p.look.c[0])) return { who: r.name, colour: colourWord(p.look.c[0]) };
  return null;
};
quests.add({
  id: THREE, title: 'Ship’s papers', kind: 'story', giver: 'juno', order: 83, series: { ...SERIES, part: 3 }, visitors: ['juno'],
  summary: 'Juno is looking from one piece of paper to another',
  when: (s) => rested(s, TWO, 2),
  answers: [
    { id: 'stays', label: 'A room that’s properly hers', designed: true, legacy: 'Juno stays. She has a wall.' },
    { id: 'sails', label: 'Kit for the voyage', designed: true, legacy: 'Juno sails, writes, and is back every summer.' },
    { id: 'toss', label: 'Toss a shell', designed: false, legacy: 'Juno sails for half a year at a time.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Juno what the papers are', talk: { with: 'juno', start: 'hello' }, marker: () => ({ resident: 'juno' }) },
    {
      id: 'stays', phase: 1, task: 'Make a room that’s properly Juno’s', talk: { with: 'juno', start: 'again' }, tool: (s) => (siteOf(s) === s.player.house && homeOf(s).raft.maxRooms > Object.keys(homeOf(s).rooms).length ? { mode: 'build' } : at(s)),
      goal: (game) => { const c = cabins(game.store.state)[0]; return checklist([[!!c?.bed, 'A bed or a sofa for her, new, moved or done up. Any room.'], [!!c?.hung, 'Hang something in there: a picture, a shelf, hooks. She has never had a wall.'], [!!c?.painted, 'Paint that room’s walls or floor. It has to look like it was done for someone.']]); },
      then: [{ do: 'run', fn: (g) => { const c = cabins(g.store.state)[0]; if (c?.hung) setVars(g, THREE, { colour: colourWord(c.r.wall.c[0]), thing: ({ 'coat-hooks': 'row of hooks', 'picture-abstract': 'picture' } as Record<string, string>)[c.hung.def] ?? shortName(c.hung.def) }); } }, { do: 'step', step: 'end' }],
    },
    {
      id: 'sails', phase: 1, task: 'Kit Juno out for a year at sea', talk: { with: 'juno', start: 'again' }, tool: () => ({ mode: 'dress', args: { resident: 'juno' } }), marker: () => ({ resident: 'juno' }),
      goal: (game) => {
        const s = game.store.state, o = outfitOf(s, 'juno'), warm = wears(s, 'juno').reduce((n, p) => n + (clothing.get(p.def).warmth ?? 0), 0);
        return checklist([[warm >= 5, 'Warmer. A coat to start with, and a jumper, a scarf or a hat to go with it.'], [changedClothes(s, THREE, 'juno'), 'Something new for the voyage.'], [!!(o.scarf || o.hat || o.coat) && !!keepsake(s), 'Match her scarf, hat or coat to something you, Oda or Finn wear.']]);
      },
      then: [{ do: 'run', fn: (g) => { const k = keepsake(g.store.state); if (k) setVars(g, THREE, k); } }, { do: 'step', step: 'end' }],
    },
    { id: 'end', phase: 2, task: 'Hear what Juno has decided', talk: { with: 'juno', start: 'end' }, marker: () => ({ resident: 'juno' }) },
  ],
  talk: [
    { id: 'hello', lines: [], effects: [noteItems(THREE, site), noteRooms(THREE, site), noteClothes(THREE, 'juno')], go: (s) => `hello-${s.facts['tie-up.exam'] ?? 'swot'}` },
    { id: 'hello-swot', to: 'ask', lines: [{ who: 'juno', text: 'I took them both to the desk. It worked for the law of the sea. It’s not working for this.' }] },
    { id: 'hello-smart', to: 'ask', lines: [{ who: 'juno', text: 'I dressed up smart to decide, and looked at myself in the glass, like she does. I just looked back. No help.' }] },
    { id: 'hello-finn', to: 'ask', lines: [{ who: 'juno', text: 'I asked Finn what I should do. He gave me half a mark for the question.' }] },
    {
      id: 'ask', lines: [
        { who: 'juno', text: 'This one’s the berth. A year. Lisbon, then left. This one’s the ferry rota. I’m on it up to Christmas, in pen.' },
        { who: 'player', text: 'In pen?' },
        { who: 'juno', text: 'I know. I’ve never been in pen. What would you do?', mood: 'surprised' },
      ],
      choices: [
        { id: 'stays', text: 'Stay. Have a room that’s really yours', icon: 'home', tone: 'primary', answer: 'stays', to: 'stays' },
        { id: 'sails', text: 'Go. We’ll see you’re warm enough', icon: 'flag', tone: 'warm', answer: 'sails', to: 'sails' },
        { id: 'toss', text: 'Toss a shell for it', icon: 'star', tone: 'plain', answer: 'toss', to: 'toss' },
      ],
    },
    { id: 'stays', effects: [{ do: 'step', step: 'stays' }, openTool], lines: [{ who: 'juno', text: 'You can’t just say “stay” to a person. You’ve got to have somewhere to put them. …Oh. You’re going to, aren’t you?', mood: 'surprised' }] },
    { id: 'sails', effects: [{ do: 'step', step: 'sails' }, openTool], lines: [{ who: 'juno', text: 'Everybody else says go as if they’re holding the door. You’ve said it as if you’re holding a jumper.', mood: 'happy' }] },
    { id: 'toss', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'juno', text: 'Round side up, I go. Flat side, I stay.' },
      { who: 'player', text: 'Ready?' },
      { who: 'juno', text: 'No. Do it anyway.' },
    ] },
    { id: 'again', lines: [{ who: 'juno', text: 'She’s given me till the tide. I asked which one. She said, “Good question.” How’s it going?' }], choices: [
      { id: 'on', text: 'Give us one more tide', icon: 'star', tone: 'primary', effects: [openTool] },
      { id: 'stays', text: 'Stay. We’ll make you a room', icon: 'home', tone: 'warm', when: (s) => answerOf(s, THREE) !== 'stays', answer: 'stays', to: 'stays' },
      { id: 'sails', text: 'Go. We’ll kit you out', icon: 'flag', tone: 'warm', when: (s) => answerOf(s, THREE) !== 'sails', answer: 'sails', to: 'sails' },
      { id: 'toss', text: 'Let’s toss a shell', icon: 'star', tone: 'plain', answer: 'toss', to: 'toss' },
    ] },
    { id: 'end', lines: [], go: (s) => `end-${answerOf(s, THREE) ?? 'toss'}` },
    { id: 'end-stays', to: 'bag-stays', effects: [{ do: 'run', fn: settleIn }, { do: 'about', resident: 'juno', job: 'Mate on the ferry' }], lines: [
      { who: 'juno', text: 'I stood in it for an hour. It’s {colour}. I hung a {thing} up, and then I had to sit down. I’ve never made a hole in a wall before.', mood: 'love' },
      { who: 'juno', text: 'So I’m staying. I told the captain. He said, “Obviously. You’re in pen.” I’m mate of the ferry. I get a whistle.', mood: 'happy' },
    ] },
    { id: 'end-sails', to: 'bag-sails', effects: [{ do: 'about', resident: 'juno', job: 'Mate on a tall ship, home every summer' }], lines: [
      { who: 'juno', text: 'It’s warm, all of it. And that’s {who}’s {colour}. I noticed. I wasn’t going to say, and then I did.', mood: 'love' },
      { who: 'juno', text: 'I go from Monday. I’m back every summer. I had them put it in the papers, and I made them do it in pen.', mood: 'happy' },
    ] },
    { id: 'end-toss', to: 'bag-toss', effects: [{ do: 'about', resident: 'juno', job: 'Mate, half a year at a time' }], lines: [
      { who: 'juno', text: 'Flat side. Stay. So I said best of three. Then I got round side, and I said best of five.', mood: 'surprised' },
      { who: 'juno', text: 'So I told her half a year, not a whole one. From the spring. She looked at me. I looked back. She crossed out “twelve”.', mood: 'happy' },
    ] },
    { id: 'bag-stays', to: 'bye', lines: [{ who: 'juno', text: 'I’ve given Pip the bag. She’s been in it since ten.' }] },
    { id: 'bag-sails', to: 'bye', lines: [{ who: 'juno', text: 'The bag’s by the door again. It’s different, though. I’ve left some of it out on purpose.' }] },
    { id: 'bag-toss', to: 'bye', lines: [{ who: 'juno', text: 'The bag’s halfway to the door. I think that’s where it lives.' }] },
    { id: 'bye', lines: [], effects: [{ do: 'run', fn: (g: Game) => setFacts(g, THREE, { 'juno.end': answerOf(g.store.state, THREE) ?? 'toss' }) }, thank(THREE, 'juno', 15)], go: (s) => (varsOf(s, THREE).moved ? 'bye-moved' : `bye-${['home', 'oda-house', 'ferry'].includes(berth(s)) ? berth(s) : 'home'}`) },
    { id: 'bye-home', lines: [{ who: 'juno', text: 'There’s a mug of mine in your kitchen. It’s staying where it is. That’s the rule now, whatever I’m doing.', mood: 'happy' }] },
    { id: 'bye-oda-house', lines: [{ who: 'juno', text: 'Oda says the room’s mine whether I’m in it or not. If I’m ever late, she’s putting the small owl in my bed.', mood: 'happy' }] },
    { id: 'bye-ferry', lines: [{ who: 'juno', text: 'The captain’s keeping my hammock up. He says it isn’t sentiment. He’s ironed it.', mood: 'happy' }] },
    { id: 'bye-moved', lines: [{ who: 'juno', text: 'I slept in it last night, and nothing swung. The captain’s keeping the hammock for best. Right. Where do you keep the mugs?', mood: 'happy' }] },
  ],
  rewards: [
    // Gone to sea. Her room stays as it is, but nobody is in it.
    { do: 'run', fn: (g) => { if (answerOf(g.store.state, THREE) === 'sails') g.store.dispatch('sim.write', { apply: (s) => { if (s.residents.juno) s.residents.juno.home = ''; } }); } },
    { do: 'shells', amount: 240 }, { do: 'recipe', id: 'gift.tie-up', name: 'In pen', maker: 'Juno', look: look('navy', 'sun', 'white', 'knots') },
  ],
  rewardText: 'A finish from Juno, called In pen. 240 shells.',
  after: { title: 'In pen', task: 'Juno’s navy and yellow is with your finishes. It ties up well.' },
});
/** The room is at yours, so if she had only a hammock, or nothing, this is the day she moves in. */
function settleIn(g: Game): void {
  const s = g.store.state, house = siteOf(s);
  if (s.residents.juno?.home === house) return;
  g.store.dispatch('quest.apply', { quest: THREE, key: 'moves', effects: [{ do: 'moveIn', resident: 'juno', house }, ...(berth(s) === 'ferry' ? [{ do: 'fact', key: 'juno.home', value: 'home' } as const, { do: 'set', key: 'moved', value: true } as const] : [])] });
}

const ended = (s: State, ...how: string[]) => how.includes(String(s.facts['juno.end']));
smallTalk(
  { id: 'tie-up-bag', who: 'juno', lines: ['I’ve moved the bag again.', 'Nearer the door, or further?', 'Further. Don’t make a fuss.'], when: (s) => typeof s.facts['tie-up.bag'] === 'string' && !s.facts['juno.end'] },
  { id: 'tie-up-marks', who: 'finn', to: 'juno', lines: ['Green over white, at night?', 'Trawling.', 'Half a mark. You didn’t wave.'], when: (s) => typeof s.facts['tie-up.exam'] === 'string' },
  { id: 'tie-up-stays', who: 'juno', lines: ['I’ve bought a lamp.', 'For the room?', 'It’s got a plug. You can’t take a plug anywhere.'], when: (s) => ended(s, 'stays'), mood: 'happy' },
  { id: 'tie-up-sails', who: 'finn', lines: ['Postcard from Juno.', 'What does it say?', '“Wet. Happy. Is my mug all right?”'], when: (s) => ended(s, 'sails'), mood: 'happy' },
  { id: 'tie-up-summer', who: 'oda', lines: ['I’ve had a card from Lisbon.', 'From Juno?', 'It’s a knot. She’s posted me a knot.'], when: (s) => ended(s, 'sails'), mood: 'happy' },
  { id: 'tie-up-toss', who: 'juno', lines: ['Heads or tails for the washing up?', 'It’s a shell.', 'Then it’s best of five.'], when: (s) => ended(s, 'toss') },
  { id: 'tie-up-half', who: 'finn', lines: ['Is she here or away, this month?', 'Juno? There’s a postcard, so away.', 'She might’ve posted it from the shop.'], when: (s) => ended(s, 'toss') },
);
habits(
  { id: 'tie-up-round', who: ['juno'], act: 'tea', from: 1110, to: 1170, house: (s) => (berth(s) === 'oda-house' ? s.player.house : 'oda-house'), when: (s) => ended(s, 'stays'), minutes: 50, days: (d) => d % 3 === 0 },
  // The postcards go to Finn’s boat, so he brings them round and reads them out.
  { id: 'tie-up-post', who: ['finn'], act: 'tea', from: 630, to: 690, house: (s) => s.player.house, when: (s) => ended(s, 'sails', 'toss'), minutes: 40, days: (d) => d % 7 === 1 },
);
