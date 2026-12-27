import type { Game } from '@/core/game';
import type { GameState, House, Id, PlacedItem, Room } from '@/core/types';
import { items } from '@/data/defs';
import { look } from '@/data/palette';
import { quests, sites } from '@/quests/contracts';
import { habits, smallTalk } from '@/quests/legacy';
import { cutTo, derelict, siteOf, toSite } from '@/quests/sites';
import { answerOf, apart, canSit, changedOutside, checklist, colourWord, freshItems, freshRooms, isA, lookSign, near, nearWindow, noteItems, noteOutside, noteRooms, openTool, placeOf, remember, rested, seatCount, setFacts, setVars, tally, thank, theme, varsOf } from '@/quests/goals';

/** Long, narrow and slightly green: two small rooms in a row at one end, and a towpath's worth of deck. */
const SITE = 'book-barge', site = siteOf(SITE), series = (part: number) => ({ id: SITE, title: 'The book barge', part, of: 3 });
sites.add({
  id: SITE, make: () => {
    const h = derelict({
      id: SITE, name: 'The book barge', berth: 'p4', raft: { w: 12, d: 7, maxRooms: 6 },
      rooms: [{ id: 'fore', def: 'study', x: 1, z: 1 }, { id: 'aft', def: 'studio', x: 4, z: 1 }],
      exterior: { siding: 'siding-batten', sidingLook: look('sage', 'pebble', 'pebble'), roofLook: look('olive', 'pebble', 'brick', null, { pitch: 0 }), hullLook: look('bark', 'olive', 'soot') },
    });
    // A door each. With only one between them, stairs put up in the little room could shut it off.
    h.rooms[`${SITE}.fore`].openings[`${SITE}.door1`] = { side: 's', def: 'door-panel', t: 1.5, look: look('olive', 'pebble', 'pebble') };
    h.rooms[`${SITE}.aft`].openings[`${SITE}.door2`] = { side: 's', def: 'door-panel', t: 2, look: look('olive', 'pebble', 'pebble') };
    // It is full of books, and they are all on the floor.
    const pile = items.get('book-pile');
    for (const [i, [room, x, z]] of ([['fore', 2.6, 2.5], ['fore', 0.4, 2.5], ['aft', 3.6, 2.5], ['aft', 3.55, 1.95], ['aft', 0.4, 2.6]] as const).entries())
      h.items[`${SITE}.pile${i}`] = { id: `${SITE}.pile${i}`, def: pile.id, look: { ...structuredClone(pile.look), shape: { stack: 0.55 + (i % 3) * 0.22 } }, at: { kind: 'room', id: `${SITE}.${room}` }, x, z, y: 0, rot: i * 0.7 };
    return h;
  },
});
const at = (resident: Id) => () => ({ house: SITE, resident });
const plain = (l: PlacedItem[]) => l.map((i) => ({ ...i.look, c: [i.look.c[0], i.look.c[0], i.look.c[0]] as [string, string, string] }));

/* ---------- 1. Slightly damp ---------- */
const ONE = 'book-barge-1', CREW1 = ['ellis', 'oda', 'wren'];
const shelves = (s: Readonly<GameState>) => freshItems(s, ONE, site(s)).filter((i) => i.def === 'bookshelf' || i.def === 'wall-shelf' || items.get(i.def).tags?.includes('books') && isA(i, 'storage'));
const wallSign = (r: Room) => `${r.id}:${r.wallStyle}/${lookSign(r.wall)}`, floorSign = (r: Room) => `${r.id}:${r.floorStyle}/${lookSign(r.floor)}`;
const was = (s: Readonly<GameState>, key: string) => String(varsOf(s, ONE)[key] ?? '').split('|');
/** The room that is nearest to being somewhere a book would get better. */
const airing = (s: Readonly<GameState>) => {
  const l = freshItems(s, ONE, site(s));
  return Object.values(site(s).rooms).map((r) => ({ room: r, wall: !was(s, 'walls').includes(wallSign(r)), floor: !was(s, 'floors').includes(floorSign(r)), lamp: l.some((i) => placeOf(i) === r.id && isA(i, 'lights')) }))
    .sort((a, b) => Number(b.wall) + Number(b.floor) + Number(b.lamp) - Number(a.wall) - Number(a.floor) - Number(a.lamp))[0];
};
const notes1 = [noteItems(ONE, site), remember(ONE, 'walls', (s) => Object.values(site(s).rooms).map(wallSign).join('|')), remember(ONE, 'floors', (s) => Object.values(site(s).rooms).map(floorSign).join('|'))];

quests.add({
  id: ONE, title: 'Slightly damp', kind: 'project', giver: 'ellis', order: 41, series: series(1), visitors: CREW1,
  summary: 'Ellis has bought something, and is being quiet about it',
  when: (s) => s.facts['oda.home'] === true && tally(s) >= 24,
  answers: [
    { id: 'shelves', label: 'Get the books off the floor', designed: true, legacy: 'Everything is shelved, by smell.' },
    { id: 'dry', label: 'Make one dry room', designed: true, legacy: 'The books crackle a little in there.' },
    { id: 'art', label: 'Sell the wet ones as sculpture', designed: false, legacy: 'There is an atlas in Theo’s garden.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Ellis what he’s done', talk: { with: 'ellis', start: 'hello' }, marker: () => ({ resident: 'ellis' }) },
    {
      id: 'shelves', phase: 1, task: 'Put up shelves for a barge full of books', talk: { with: 'ellis', start: 'again' }, tool: () => ({ mode: 'decorate', args: { house: SITE } }), marker: at('ellis'),
      goal: (g) => { const n = shelves(g.store.state).length; return { done: n >= 3, progress: Math.min(1, n / 3), hint: `Three shelves for the books, on the wall or the floor. ${n} so far.` }; },
      then: [{ do: 'run', fn: (g) => { const l = shelves(g.store.state), t = theme(plain(l)); setVars(g, ONE, { same: t.count === l.length, colour: colourWord(t.colour) }); } }, { do: 'step', step: 'end' }, cutTo(SITE, CREW1)],
    },
    {
      id: 'dry', phase: 1, task: 'Turn one room of the barge into a dry one', talk: { with: 'ellis', start: 'again' }, tool: () => ({ mode: 'decorate', args: { house: SITE } }), marker: at('ellis'),
      goal: (g) => { const q = airing(g.store.state); return checklist([[q.floor, 'Pick a room and give it a new floor. The old one squelches.'], [q.wall, 'New walls in the same room. A colour, or a covering.'], [q.lamp, 'And a lamp in there, to dry the books by.']]); },
      then: [{ do: 'run', fn: (g) => setVars(g, ONE, { colour: colourWord(airing(g.store.state).room.wall.c[0]) }) }, { do: 'step', step: 'end' }, cutTo(SITE, CREW1)],
    },
    { id: 'end', phase: 2, task: 'See how the books are feeling', talk: { with: 'ellis', start: 'end' }, marker: at('ellis') },
  ],
  talk: [
    {
      id: 'hello', lines: [
        { who: 'ellis', text: 'I’ve bought a barge. It was going cheap. It’s full of books, and they’re only slightly damp.' },
        { who: 'wren', text: 'I opened one and a shrimp looked at me.' },
        { who: 'oda', text: 'Most have gone wavy, and one’s gone green. That one’s mine. It was always heading that way.' },
        { who: 'ellis', text: 'I thought, a library. For everybody. Once it’s stopped dripping. Where would you start?' },
      ],
      choices: [
        { id: 'shelves', text: 'Get the books up off the floor', icon: 'shelf', tone: 'primary', answer: 'shelves', to: 'shelves' },
        { id: 'dry', text: 'Give them one dry room', icon: 'home', tone: 'warm', answer: 'dry', to: 'dry' },
        { id: 'art', text: 'Sell the wet ones as sculpture', icon: 'star', tone: 'plain', answer: 'art', to: 'art' },
      ],
    },
    { id: 'shelves', effects: [...toSite(SITE, CREW1, 'shelves', ...notes1), openTool], lines: [{ who: 'ellis', text: 'Three shelves would do for now. I’ve been sorting them by smell. There’s quite a long section called Pond.', mood: 'happy' }] },
    { id: 'dry', effects: [...toSite(SITE, CREW1, 'dry', ...notes1), openTool], lines: [
      { who: 'oda', text: 'New floor, new walls, and a lamp to stand them round. It’s how I’d want to be treated.' },
      { who: 'ellis', text: 'I’ll turn the pages. It’s only two million or so.' },
    ] },
    { id: 'art', effects: [...toSite(SITE, CREW1, 'end', ...notes1), cutTo(SITE, CREW1)], lines: [
      { who: 'wren', text: 'This one’s swollen to the size of a dog. I’d pay money for that.', mood: 'surprised' },
      { who: 'ellis', text: 'It’s an atlas.' },
      { who: 'wren', text: 'It’s called “Atlas”. It’s twelve shells. Stand back.' },
      { who: 'ellis', text: '…Could it go to somebody who’ll read it?' },
    ] },
    { id: 'again', lines: [{ who: 'ellis', text: 'I found chapter one of something under the pump. I’m quite invested now. How’s it going?' }], choices: [
      { id: 'on', text: 'It’s drying out', icon: 'book', tone: 'primary', effects: [openTool] },
      { id: 'shelves', text: 'Let’s get them on shelves', icon: 'shelf', tone: 'warm', when: (s) => answerOf(s, ONE) !== 'shelves', answer: 'shelves', to: 'shelves' },
      { id: 'dry', text: 'Let’s make a dry room first', icon: 'home', tone: 'warm', when: (s) => answerOf(s, ONE) !== 'dry', answer: 'dry', to: 'dry' },
      { id: 'art', text: 'Some of these are sculpture now', icon: 'star', tone: 'plain', answer: 'art', to: 'art' },
    ] },
    { id: 'end', lines: [], go: (s) => { const a = answerOf(s, ONE) ?? 'art'; return a === 'shelves' ? (varsOf(s, ONE).same ? 'shelves-same' : 'shelves-mixed') : `end-${a}`; } },
    { id: 'shelves-same', to: 'bye', lines: [{ who: 'oda', text: 'All that {colour} shelving, in a row. It looks like a library. It smells like an incident.', mood: 'happy' }] },
    { id: 'shelves-mixed', to: 'bye', lines: [{ who: 'oda', text: 'No two shelves alike. It looks like a jumble sale that’s been to university.', mood: 'happy' }] },
    { id: 'end-dry', to: 'bye', lines: [
      { who: 'ellis', text: 'I stood them round the lamp like people at a bus stop. By morning they were crackling.', mood: 'happy' },
      { who: 'oda', text: 'I’d have gone wavy a good deal later, if I’d had {colour} walls.' },
    ] },
    { id: 'end-art', to: 'bye', lines: [
      { who: 'wren', text: 'Sold out. Theo took “Atlas”. He’s growing something in it.', mood: 'happy' },
      { who: 'ellis', text: 'I went to see it. It’s open at Peru. There’s a bean. I think it’s happier than it was.' },
    ] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, ONE, { 'barge.books': answerOf(g.store.state, ONE) ?? 'art' }) }, thank(ONE, 'ellis', 12), thank(ONE, 'oda', 6), thank(ONE, 'wren', 4)], lines: [
      { who: 'ellis', text: 'I’ve counted what’s left. Two thousand and six. I’ve only read eight hundred of them, so it’s quite exciting.', mood: 'happy' },
    ] },
  ],
  rewards: [
    // Shelved, dried or sold. Either way they are off the floor.
    { do: 'run', fn: (g) => void g.store.dispatch('sim.write', { apply: (d) => { const l = d.houses[SITE]?.items ?? {}; for (const k of Object.keys(l)) if (k.startsWith(`${SITE}.pile`)) delete l[k]; } }) },
    { do: 'unlock', key: 'item:record-player' }, { do: 'give', def: 'record-player' }, { do: 'shells', amount: 150 },
  ],
  rewardText: 'A record player, in your chest. It was under the poetry. 150 shells, pressed flat between pages.',
});

/* ---------- 2. Quiet, please ---------- */
const TWO = 'book-barge-2', CREW2 = ['ellis', 'oda', 'pip'];
const fresh2 = (s: Readonly<GameState>) => freshItems(s, TWO, site(s));
/** The best seat for being left alone in. */
const nook = (s: Readonly<GameState>) => {
  const h = site(s);
  return fresh2(s).filter((i) => canSit(i) && i.at.kind === 'room').map((i) => ({ window: nearWindow(h, i, 1.9), lamp: near(h, i, 1.9).some((q) => isA(q, 'lights')), seats: seatCount(Object.values(h.items).filter((q) => placeOf(q) === placeOf(i))) }))
    .sort((a, b) => Number(b.window) + Number(b.lamp) + Number(b.seats <= 2) - Number(a.window) - Number(a.lamp) - Number(a.seats <= 2))[0];
};
/** A rug with people round it. Oda has to be able to get to it, because she is the one doing the reading. */
const circle = (g: Game) => {
  const s = g.store.state, h = site(s), sim = g.services.find('sim');
  return fresh2(s).filter((i) => isA(i, 'rugs')).map((i) => { const seats = fresh2(s).filter((q) => canSit(q) && placeOf(q) === placeOf(i) && apart(h, q, i) < 2.8), place = placeOf(i); return { seats: seatCount(seats), deck: place === 'deck', reach: place === 'deck' || !sim || sim.canReach(h, place, { wheels: true }).ok }; })
    .sort((a, b) => b.seats + Number(b.reach) - a.seats - Number(a.reach))[0];
};
const lofts = (g: Game, h: House) => { const sim = g.services.find('sim'); return Object.values(h.rooms).filter((r) => r.level === 1).map((r) => { const way = sim?.canReach(h, r.id, { wheels: false }) ?? { ok: true }; return { id: r.id, open: way.ok, why: way.why }; }); };
/** Rug and books, upstairs, close enough to reach one from the other. */
const den = (g: Game) => {
  const s = g.store.state, h = site(s), up = new Set(lofts(g, h).filter((l) => l.open).map((l) => l.id)), l = fresh2(s).filter((i) => up.has(placeOf(i))), books = (i: PlacedItem) => isA(i, 'storage') || i.def === 'wall-shelf' || i.def === 'toy-box';
  const rug = l.find((i) => isA(i, 'rugs'));
  return { open: up.size > 0, rug, books: !!rug && l.some((i) => books(i) && placeOf(i) === placeOf(rug) && apart(h, i, rug) < 2.6) };
};
const notes2 = [noteItems(TWO, site), noteRooms(TWO, site)];

quests.add({
  id: TWO, title: 'Quiet, please', kind: 'project', giver: 'ellis', order: 42, series: series(2), visitors: CREW2,
  summary: 'There is a sign on the barge, and an argument under it',
  when: (s) => rested(s, ONE, 2),
  answers: [
    { id: 'read', label: 'Somewhere to read', designed: true, legacy: 'Ellis goes in at ten. He comes out changed.' },
    { id: 'told', label: 'Somewhere to be read to', designed: true, legacy: 'Oda reads aloud there, with voices.' },
    { id: 'pip', label: 'Somewhere for Pip', designed: true, legacy: 'Pip has the top deck. Knock first.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Find out what the sign says', talk: { with: 'ellis', start: 'hello' }, marker: () => ({ resident: 'ellis' }) },
    {
      id: 'read', phase: 1, task: 'Make Ellis one quiet corner, by a window', talk: { with: 'ellis', start: 'again' }, tool: () => ({ mode: 'decorate', args: { house: SITE } }), marker: at('ellis'),
      goal: (g) => { const q = nook(g.store.state); return checklist([[!!q, 'A seat, indoors.'], [!!q?.window, 'Move the seat close to a window.'], [!!q?.lamp, 'A lamp beside the seat, for after dark.'], [!!q && q.seats <= 2, 'No more than two seats in that room, or people will hold meetings.']]); },
      then: [{ do: 'run', fn: (g) => setVars(g, TWO, { two: nook(g.store.state).seats > 1 }) }, { do: 'step', step: 'end' }, cutTo(SITE, CREW2)],
    },
    {
      id: 'told', phase: 1, task: 'Set out seats for people being read to', talk: { with: 'ellis', start: 'again' }, tool: () => ({ mode: 'decorate', args: { house: SITE } }), marker: at('ellis'),
      goal: (g) => { const q = circle(g); return checklist([[!!q, 'Start with a rug, indoors or out on the deck.'], [(q?.seats ?? 0) >= 4, `Seats for four, gathered round the rug. ${q?.seats ?? 0} so far.`], [!!q?.reach, 'Oda can’t get her chair in there. Clear the way, or put the rug somewhere else.']]); },
      then: [{ do: 'run', fn: (g) => { const q = circle(g); setVars(g, TWO, { seats: q.seats, deck: q.deck }); } }, { do: 'step', step: 'end' }, cutTo(SITE, CREW2)],
    },
    {
      id: 'loft', phase: 1, task: 'Build a room on top of the barge, for Pip', talk: { with: 'ellis', start: 'again' }, tool: () => ({ mode: 'build', args: { house: SITE } }), marker: at('ellis'),
      goal: (g) => { const s = g.store.state, l = lofts(g, site(s)), fresh = new Set(freshRooms(s, TWO, site(s)).map((r) => r.id)); return checklist([[l.some((r) => fresh.has(r.id)), 'Set a room down on top of the ones that are there. An empty one will do.'], [l.some((r) => r.open), l[0]?.why ?? 'The stairs need some space.']]); },
      then: [{ do: 'step', step: 'den' }],
    },
    {
      id: 'den', phase: 1, task: 'Fit out the top deck to Pip’s requirements', talk: { with: 'ellis', start: 'again' }, tool: () => ({ mode: 'decorate', args: { house: SITE } }), marker: at('ellis'),
      goal: (g) => { const q = den(g); return checklist([[q.open, 'Something is standing in the way of the stairs. Move it along a bit.'], [!!q.rug, 'A rug upstairs, for reading flat on your front.'], [q.books, 'A shelf or a box of books, within reach of the rug.']]); },
      then: [{ do: 'run', fn: (g) => setVars(g, TWO, { colour: colourWord(den(g).rug!.look.c[0]) }) }, { do: 'step', step: 'end' }, cutTo(SITE, CREW2)],
    },
    { id: 'end', phase: 2, task: 'Go and see, quietly', talk: { with: 'ellis', start: 'end' }, marker: at('ellis') },
  ],
  talk: [
    {
      id: 'hello', lines: [
        { who: 'ellis', text: 'I put up a sign that says Quiet, Please. Oda’s been reading aloud underneath it since ten.' },
        { who: 'oda', text: 'I was reading quietly. I was just doing it to eight people.' },
        { who: 'pip', text: 'I don’t want quiet or loud. I want up. Somewhere without knees.' },
        { who: 'ellis', text: 'We can only do one of them properly before we open. Which should it be?' },
      ],
      choices: [
        { id: 'read', text: 'Somewhere to read', icon: 'glasses', tone: 'primary', answer: 'read', to: 'read' },
        { id: 'told', text: 'Somewhere to be read to', icon: 'chat', tone: 'warm', answer: 'told', to: 'told' },
        { id: 'pip', text: 'Somewhere for Pip', icon: 'steps', tone: 'plain', answer: 'pip', to: 'pip' },
      ],
    },
    { id: 'read', effects: [...toSite(SITE, CREW2, 'read', ...notes2), openTool], lines: [
      { who: 'ellis', text: 'A seat, a window and a lamp. And then nobody. I’d like as much nobody as you can manage.', mood: 'happy' },
      { who: 'oda', text: 'I’ll be next door, not saying a word. You’ll hear me not saying it.' },
    ] },
    { id: 'told', effects: [...toSite(SITE, CREW2, 'told', ...notes2), openTool], lines: [{ who: 'oda', text: 'A rug, four seats round it, and room for me to roll up to the front, where I can see who’s fidgeting.', mood: 'happy' }] },
    { id: 'pip', effects: [...toSite(SITE, CREW2, 'loft', ...notes2), openTool], lines: [
      { who: 'pip', text: 'On top. With stairs. Then a rug to lie on, and books I can get without standing up.', mood: 'happy' },
      { who: 'ellis', text: 'I’ve wanted exactly that since I was seven. I didn’t know you could just say it.' },
    ] },
    { id: 'again', lines: [{ who: 'ellis', text: 'Pip’s asked what happens if you’re loud in a library. I said nobody knows. It’s working so far. How are we doing?' }], choices: [
      { id: 'on', text: 'Quietly getting there', icon: 'book', tone: 'primary', effects: [openTool] },
      { id: 'read', text: 'Let’s do your quiet corner', icon: 'glasses', tone: 'warm', when: (s) => answerOf(s, TWO) !== 'read', answer: 'read', to: 'read' },
      { id: 'told', text: 'Let’s give Oda her audience', icon: 'chat', tone: 'warm', when: (s) => answerOf(s, TWO) !== 'told', answer: 'told', to: 'told' },
      { id: 'pip', text: 'Let’s build up, for Pip', icon: 'steps', tone: 'warm', when: (s) => answerOf(s, TWO) !== 'pip', answer: 'pip', to: 'pip' },
    ] },
    { id: 'end', lines: [], go: (s) => { const v = varsOf(s, TWO), a = answerOf(s, TWO) ?? 'read'; return a === 'read' ? (v.two ? 'read-two' : 'read-one') : a === 'told' ? (v.deck ? 'told-deck' : 'told-in') : 'end-pip'; } },
    { id: 'read-one', to: 'bye', lines: [{ who: 'ellis', text: 'One seat. I sat in it at ten o’clock on Tuesday. What’s today?', mood: 'happy' }] },
    { id: 'read-two', to: 'bye', lines: [{ who: 'ellis', text: 'Two seats. In case somebody else would like to not talk to me. Finn came. He stayed till four and never said a word. It was wonderful.', mood: 'happy' }] },
    { id: 'told-in', to: 'bye', lines: [
      { who: 'oda', text: 'All {seats} seats full, and Ellis on the end, asking what happens.', mood: 'happy' },
      { who: 'ellis', text: 'You’d stopped in the middle!' },
      { who: 'oda', text: 'I’d stopped for breath.' },
    ] },
    { id: 'told-deck', to: 'bye', lines: [{ who: 'oda', text: 'Out in the open, with {seats} seats full. The ferry cut its engine at the sad part. They’ve asked me to finish before the timetable.', mood: 'happy' }] },
    { id: 'end-pip', to: 'bye', lines: [
      { who: 'pip', text: 'I read nine books on the {colour} rug. Two were about drains. They were the best ones.', mood: 'happy' },
      { who: 'ellis', text: 'She’s put her own sign up. It says Quiet, Please. It’s facing me.' },
    ] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, TWO, { 'barge.use': answerOf(g.store.state, TWO) ?? 'read' }) }, thank(TWO, 'ellis', 10), thank(TWO, 'oda', 6), thank(TWO, 'pip', 6)], lines: [
      { who: 'ellis', text: 'There was a spare raft folded up under Travel. It’s enormous. It’d take twelve rooms. Please have it, before I fill it.' },
      { who: 'ellis', text: 'We open in a few days. I’ve made a stamp. I’ve been stamping things. You’ve got one on your sleeve.' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 180 }, { do: 'raft', rooms: 12 }],
  rewardText: 'Room on your raft for twelve rooms, the most there is. 180 shells.',
});

/* ---------- 3. Overdue ---------- */
const THREE = 'book-barge-3', CREW3 = ['ellis', 'oda', 'finn'];
/** Somewhere to put a book down, with something tall to do it behind. */
const drop = (s: Readonly<GameState>) => {
  const h = site(s), l = freshItems(s, THREE, h).filter((i) => placeOf(i) === 'deck' && !i.on), tops = l.filter((i) => items.get(i.def).top !== undefined);
  const tall = (i: PlacedItem) => (items.get(i.def).sizeFor?.(i.look.shape) ?? items.get(i.def).size).h >= 1.2 && !isA(i, 'lights'), cover = l.filter(tall);
  return { table: tops.length > 0, cover: cover.length > 0, close: tops.find((t) => cover.some((c) => c.id !== t.id && apart(h, t, c) < 1.9)), green: cover.some((i) => isA(i, 'plants')) };
};

quests.add({
  id: THREE, title: 'Overdue', kind: 'project', giver: 'ellis', order: 43, series: series(3), visitors: CREW3,
  summary: 'It’s opening day, and somebody is walking past again',
  when: (s) => rested(s, TWO, 2),
  answers: [
    { id: 'front', label: 'Make it look less like a library', designed: true, legacy: 'Even Finn goes in. He goes in quite often.' },
    { id: 'drop', label: 'A private place to leave a book', designed: true, legacy: 'Things turn up there. Mostly books.' },
    { id: 'pardon', label: 'Forgive everybody, out loud', designed: false, legacy: 'All books are forgiven, for good.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Ellis who keeps walking past', talk: { with: 'ellis', start: 'hello' }, marker: () => ({ resident: 'ellis' }) },
    {
      id: 'front', phase: 1, task: 'Give the barge a friendlier face', talk: { with: 'ellis', start: 'again' }, tool: () => ({ mode: 'build', args: { house: SITE } }), marker: at('ellis'),
      goal: (g) => { const s = g.store.state, h = site(s), c = (p: Parameters<typeof changedOutside>[3]) => changedOutside(s, THREE, h, p); return checklist([[c('siding'), 'Paint the outside walls something kinder.'], [c('hull') || c('roof'), 'Now the hull, or the roof.'], [c('flag') || c('porch') || c('railing'), 'And one small welcome: a new flag, a porch or a railing.']]); },
      then: [{ do: 'run', fn: (g) => setVars(g, THREE, { colour: colourWord(site(g.store.state).exterior.sidingLook.c[0]) }) }, { do: 'step', step: 'end' }, cutTo(SITE, CREW3)],
    },
    {
      id: 'drop', phase: 1, task: 'Make somewhere to return a book unseen', talk: { with: 'ellis', start: 'again' }, tool: () => ({ mode: 'decorate', args: { house: SITE } }), marker: at('ellis'),
      goal: (g) => { const q = drop(g.store.state); return checklist([[q.table, 'A table on the deck, to put a book down on.'], [q.cover, 'Something tall on the deck to hide behind. A big plant, or a tree, or a shelf.'], [!!q.close, 'Stand the two of them closer together.']]); },
      then: [{ do: 'run', fn: (g) => setVars(g, THREE, { green: drop(g.store.state).green }) }, { do: 'step', step: 'end' }, cutTo(SITE, CREW3)],
    },
    { id: 'end', phase: 2, task: 'Ask Ellis if it’s come back', talk: { with: 'ellis', start: 'end' }, marker: at('ellis') },
  ],
  talk: [
    {
      id: 'hello', lines: [
        { who: 'ellis', text: 'It’s opening day. Finn’s walked past the barge nine times, with a carrier bag.' },
        { who: 'finn', text: 'I’m out for a walk. It’s the bag’s walk as well.' },
        { who: 'oda', text: 'It’s a library book. I can see the corner. He’s had it since 1961.' },
        { who: 'ellis', text: 'I’m not cross. I’d just love to know what it is. How do we get him through the door?' },
      ],
      choices: [
        { id: 'front', text: 'Make it look less like a library', icon: 'brush', tone: 'primary', answer: 'front', to: 'front' },
        { id: 'drop', text: 'A private place to leave a book', icon: 'plant', tone: 'warm', answer: 'drop', to: 'drop' },
        { id: 'pardon', text: 'Forgive everybody, out loud', icon: 'heart', tone: 'plain', answer: 'pardon', to: 'pardon' },
      ],
    },
    { id: 'front', effects: [...toSite(SITE, CREW3, 'front', noteOutside(THREE, site), noteItems(THREE, site)), openTool], lines: [
      { who: 'finn', text: 'I’ve nothing against it. It just looks as if it’s about to ask me something.' },
      { who: 'oda', text: 'New walls, a new hull, and some small thing that says come in. Not a sign. We’ve had enough out of signs.' },
    ] },
    { id: 'drop', effects: [...toSite(SITE, CREW3, 'drop', noteOutside(THREE, site), noteItems(THREE, site)), openTool], lines: [{ who: 'oda', text: 'A little table, and something tall to do it behind. He’s a large man with a small secret. Allow for the man.', mood: 'happy' }] },
    { id: 'pardon', effects: [...toSite(SITE, CREW3, 'end', noteOutside(THREE, site), noteItems(THREE, site)), cutTo(SITE, CREW3)], lines: [
      { who: 'ellis', text: 'Um. Attention. All books are forgiven.' },
      { who: 'oda', text: 'Louder, dear. Some of us have had ours since we could reach the shelf.' },
      { who: 'ellis', text: 'ALL BOOKS ARE FORGIVEN.', mood: 'surprised' },
      { who: 'oda', text: 'Good. I’ve got four.' },
    ] },
    { id: 'again', lines: [{ who: 'ellis', text: 'Twelve times now. He’s started bringing a sandwich. How’s it coming along?' }], choices: [
      { id: 'on', text: 'Keep him walking', icon: 'walk', tone: 'primary', effects: [openTool] },
      { id: 'front', text: 'Let’s make it look friendlier', icon: 'brush', tone: 'warm', when: (s) => answerOf(s, THREE) !== 'front', answer: 'front', to: 'front' },
      { id: 'drop', text: 'Let’s give him something to hide behind', icon: 'plant', tone: 'warm', when: (s) => answerOf(s, THREE) !== 'drop', answer: 'drop', to: 'drop' },
      { id: 'pardon', text: 'Let’s just forgive everybody', icon: 'heart', tone: 'plain', answer: 'pardon', to: 'pardon' },
    ] },
    { id: 'end', lines: [], go: (s) => { const a = answerOf(s, THREE) ?? 'pardon'; return a === 'drop' ? (varsOf(s, THREE).green ? 'drop-green' : 'drop-shelf') : `end-${a}`; } },
    { id: 'end-front', to: 'book', lines: [{ who: 'finn', text: 'I came round again and it was {colour}. I thought, well, that’s never going to shout at me. So I went in.', mood: 'happy' }] },
    { id: 'drop-green', to: 'book', lines: [{ who: 'finn', text: 'I did it at four in the morning, tucked in behind the leaves. Ellis was tucked in behind them already. We said good morning.' }] },
    { id: 'drop-shelf', to: 'book', lines: [{ who: 'finn', text: 'I did it at four in the morning, ducked down where nobody could see. Oda said “mind your back” from her bedroom window.' }] },
    { id: 'end-pardon', to: 'book', lines: [{ who: 'oda', text: 'Twenty-seven books came back by lunch. One of them was a tray. Finn waited until last, and put his down as if it were asleep.', mood: 'happy' }] },
    { id: 'book', go: (s) => { const u = s.facts['barge.use']; return u === 'told' || u === 'pip' ? `use-${u}` : 'use-read'; }, lines: [
      { who: 'ellis', text: 'It’s called “How to Make Up Your Mind”.' },
      { who: 'finn', text: 'I couldn’t decide if I’d finished with it.' },
      { who: 'ellis', text: 'The fine comes to four thousand shells.' },
      { who: 'finn', text: 'Could I renew it?' },
    ] },
    { id: 'use-read', to: 'bye', lines: [{ who: 'ellis', text: 'He’s had it in my quiet corner all afternoon. He’s on the contents page. He says there’s a lot in it.', mood: 'happy' }] },
    { id: 'use-told', to: 'bye', lines: [{ who: 'oda', text: 'I read it out at four, to everybody. The ending’s left up to you, which I thought was cheek.', mood: 'happy' }] },
    { id: 'use-pip', to: 'bye', lines: [{ who: 'ellis', text: 'Pip’s got it next, upstairs. She’s already made up her mind. She wants to see how other people do it.', mood: 'happy' }] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, THREE, { 'barge.open': answerOf(g.store.state, THREE) ?? 'pardon' }) }, thank(THREE, 'ellis', 16), thank(THREE, 'finn', 8), thank(THREE, 'oda', 6)], lines: [
      { who: 'ellis', text: 'This is your ticket. You’re number one. I’m number two. I practised the one on yours quite a lot.' },
      { who: 'ellis', text: 'And there’s a mooring free beside the barge. Somebody quiet would be nice. Or Oda can shout at them.' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 300 }, { do: 'unlock', key: 'berth:barge-side' }],
  rewardText: 'A new place to moor beside the book barge. 300 shells.',
  after: { title: 'The library is open', task: 'Go and sit in it. You can still move the shelves.' },
});

/* ---------- What stays ---------- */
const is = (key: string, value: unknown) => (s: Readonly<GameState>) => s.facts[key] === value, there = () => SITE, open = (s: Readonly<GameState>) => typeof s.facts['barge.open'] === 'string';
smallTalk(
  { id: 'barge-shelves', who: 'ellis', lines: ['I’ve finished shelving Pond.', 'What’s after Pond?', 'Attic. Then a small section called Soup.'], when: is('barge.books', 'shelves') },
  { id: 'barge-dry', who: 'ellis', lines: ['The green one’s nearly dry.', 'Is it readable?', 'It’s mostly leaves. In both senses.'], when: is('barge.books', 'dry') },
  { id: 'barge-art', who: 'theo', lines: ['The atlas has flowered.', 'Whereabouts?', 'Just south of Peru.'], mood: 'happy', when: is('barge.books', 'art') },
  { id: 'barge-read', who: 'ellis', lines: ['I had a lovely time today.', 'Who with?', 'Nobody. That was the lovely part.'], when: is('barge.use', 'read') },
  { id: 'barge-told', who: 'oda', lines: ['I left them on a cliff yesterday.', 'In the story?', 'I should hope so.'], when: is('barge.use', 'told') },
  { id: 'barge-pip', who: 'pip', lines: ['Did you know drains can sing?', 'Where did you read that?', 'Upstairs. You’re not allowed.'], when: is('barge.use', 'pip') },
  { id: 'barge-finn', who: 'finn', lines: ['I’ve got as far as page one.', 'What’s it say?', 'It says to take my time. Finally, some sense.'], when: open },
  { id: 'barge-stamp', lines: ['Ellis has stamped my hand.', 'What does it say?', 'I’m due back on the ninth.'], when: open },
);
habits(
  { id: 'barge-ellis', who: ['ellis'], act: 'tea', from: 600, to: 680, house: there, when: (s) => s.facts['barge.use'] === 'read' || open(s), minutes: 80, days: (d) => d % 4 === 2 },
  { id: 'barge-oda', who: ['oda', 'theo'], act: 'tea', from: 830, to: 910, house: there, when: is('barge.use', 'told'), minutes: 70, days: (d) => d % 4 === 0 },
  { id: 'barge-pip', who: ['pip'], act: 'tea', from: 950, to: 1030, house: there, when: is('barge.use', 'pip'), minutes: 60, days: (d) => d % 2 === 1 },
  { id: 'barge-finn', who: ['finn'], act: 'stroll', from: 780, to: 860, house: there, when: open, minutes: 0, days: (d) => d % 3 === 2 },
);
