import type { Game } from '@/core/game';
import type { GameState, Id } from '@/core/types';
import { items, rooms } from '@/data/defs';
import { look } from '@/data/palette';
import { quests, sites, type Effect } from '@/quests/contracts';
import { habits, smallTalk } from '@/quests/legacy';
import { cutTo, derelict, siteOf, toSite } from '@/quests/sites';
import { answerOf, canSit, changedOutside, checklist, clearFloor, colourWord, freshItems, inPlace, isA, lookSign, noteItems, noteOutside, openTool, placeOf, remember, rested, seatCount, setFacts, setVars, shares, tally, thank, theme, varsOf, worn } from '@/quests/goals';

/** A long, low shed with one big room, a tree in the middle of it, and a wide deck to work on. */
const SITE = 'boathouse', site = siteOf(SITE), series = (part: number) => ({ id: SITE, title: 'The old boathouse', part, of: 3 });
sites.add({
  id: SITE, make: () => {
    const h = derelict({
      id: SITE, name: 'The old boathouse', berth: 'p1', raft: { w: 12, d: 9, maxRooms: 6 },
      rooms: [{ id: 'hall', def: 'living', x: 1, z: 1 }, { id: 'bay', def: 'dining', x: 6, z: 1 }],
      exterior: { sidingLook: look('slate', 'pebble', 'pebble'), roofLook: look('bark', 'pebble', 'brick', null, { pitch: 0.3 }) },
    });
    const tree = items.get('tree-pot');
    h.items[`${SITE}.tree`] = { id: `${SITE}.tree`, def: tree.id, look: structuredClone(tree.look), at: { kind: 'room', id: `${SITE}.hall` }, x: 2.6, z: 2, y: 0, rot: 0.4 };
    return h;
  },
});
const at = (resident: Id) => () => ({ house: SITE, resident });

/* ---------- 1. It still floats ---------- */
const ONE = 'boathouse-1', CREW1 = ['mara', 'finn', 'theo'], REDS = ['red', 'brick-red', 'wine-red', 'coral'];
const openingsIn = (s: Readonly<GameState>): number => Object.values(site(s).rooms).reduce((n, r) => n + Object.keys(r.openings).length, 0);
const wallWord = (s: Readonly<GameState>): string => colourWord(site(s).exterior.sidingLook.c[0]);
/** Something the boathouse never had before, and what sort of thing it was. */
const novelty = (s: Readonly<GameState>): string => {
  const h = site(s), v = varsOf(s, ONE);
  return h.exterior.porch !== 'porch-none' && changedOutside(s, ONE, h, 'porch') ? 'porch' : h.exterior.railing !== 'rail-none' && changedOutside(s, ONE, h, 'railing') ? 'rail'
    : Object.keys(h.rooms).length > Number(v.rooms) ? 'room' : openingsIn(s) > Number(v.openings) ? 'window' : '';
};
const notes1 = [noteOutside(ONE, site), remember(ONE, 'rooms', (s) => String(Object.keys(site(s).rooms).length)), remember(ONE, 'openings', (s) => String(openingsIn(s)))];
const look1: Effect = { do: 'run', fn: (g) => { const s = g.store.state; setVars(g, ONE, { colour: wallWord(s), shape: site(s).exterior.roof !== 'roof-gable', extra: novelty(s), room: rooms.get(Object.values(site(s).rooms).at(-1)!.def).name.toLowerCase() }); } };
/** Everybody's leftovers, on whatever the player has not already painted. */
const leftovers: Effect = {
  do: 'run', fn: (g) => {
    const s = g.store.state, h = site(s), open = (p: 'roof' | 'siding' | 'hull') => !changedOutside(s, ONE, h, p);
    g.store.dispatch('sim.write', { apply: (d) => { const x = d.houses[SITE].exterior; if (open('siding')) x.sidingLook = look('sun', 'navy', 'coral'); if (open('roof')) x.roofLook = look('bottle', 'coral', 'brick', null, { ...x.roofLook.shape }); if (open('hull')) x.hullLook = look('navy', 'white', 'soot'); } });
  },
};
const roofGoal = (s: Readonly<GameState>): [boolean, string] => [changedOutside(s, ONE, site(s), 'roof'), 'The roof next. Give it a new shape, or a new colour.'];

quests.add({
  id: ONE, title: 'It still floats', kind: 'project', giver: 'mara', order: 11, series: series(1), visitors: CREW1,
  summary: 'Mara has brought home a boathouse',
  when: (s) => s.facts['oda.home'] === true && tally(s) >= 3,
  answers: [
    { id: 'was', label: 'The way it used to look', designed: true, legacy: 'Finn walks past it slowly, being nine.' },
    { id: 'never', label: 'Like nothing it has ever been', designed: true, legacy: 'The ducks go round twice to look.' },
    { id: 'left', label: 'Whatever paint is left', designed: false, legacy: 'Everybody can point to their bit.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Mara where she got a boathouse', talk: { with: 'mara', start: 'hello' }, marker: () => ({ resident: 'mara' }) },
    {
      id: 'was', phase: 1, task: 'Put the old boathouse back as Finn remembers it', talk: { with: 'mara', start: 'again' }, tool: () => ({ mode: 'build', args: { house: SITE } }), marker: at('mara'),
      goal: (g) => { const s = g.store.state; return checklist([[changedOutside(s, ONE, site(s), 'siding') && REDS.includes(wallWord(s)), 'Paint the outside walls red. Buoy red, brick, wine and coral all count.'], roofGoal(s)]); },
      then: [look1, { do: 'step', step: 'end' }, cutTo(SITE, CREW1)],
    },
    {
      id: 'never', phase: 1, task: 'Make the boathouse something it has never been', talk: { with: 'mara', start: 'again' }, tool: () => ({ mode: 'build', args: { house: SITE } }), marker: at('mara'),
      goal: (g) => { const s = g.store.state; return checklist([[changedOutside(s, ONE, site(s), 'siding') && ![...REDS, 'grey'].includes(wallWord(s)), 'Paint the outside walls. Any colour but red, which it was, or grey, which it is.'], roofGoal(s), [!!novelty(s), 'Give it one thing it never had: a porch, a railing, a window or another room.']]); },
      then: [look1, { do: 'step', step: 'end' }, cutTo(SITE, CREW1)],
    },
    { id: 'end', phase: 2, task: 'Stand back and look at it with Mara', talk: { with: 'mara', start: 'end' }, marker: at('mara') },
  ],
  talk: [
    {
      id: 'hello', lines: [
        { who: 'mara', text: 'They were towing the old boathouse off for firewood. I said it was ours. So now it’s ours.', mood: 'happy' },
        { who: 'finn', text: 'It leans. It’s always leaned. That’s nothing to do with the damage.' },
        { who: 'theo', text: 'There’s a tree growing in the front room. I’ve put it in a pot, so it feels invited.' },
        { who: 'mara', text: 'It wants paint, and a roof that keeps the rain on one side. What should it look like?' },
      ],
      choices: [
        { id: 'was', text: 'The way it used to look', icon: 'home', tone: 'primary', answer: 'was', to: 'was' },
        { id: 'never', text: 'Like nothing it’s ever been', icon: 'star', tone: 'warm', answer: 'never', to: 'never' },
        { id: 'left', text: 'Whatever paint is left over', icon: 'brush', tone: 'plain', answer: 'left', to: 'left' },
      ],
    },
    { id: 'was', effects: [...toSite(SITE, CREW1, 'was', ...notes1), openTool], lines: [
      { who: 'finn', text: 'Red. All over. You could find it in fog, if you walked into it.' },
      { who: 'mara', text: 'And a new roof. I put my hand through the old one. I was only waving.' },
    ] },
    { id: 'never', effects: [...toSite(SITE, CREW1, 'never', ...notes1), openTool], lines: [
      { who: 'mara', text: 'Then not red, and not grey. New roof. And give it one thing it’s never had. It’s gone eighty years without a porch.' },
      { who: 'theo', text: 'Or a window. I’m only passing on how the tree’s standing.' },
    ] },
    { id: 'left', effects: [...toSite(SITE, CREW1, 'end', ...notes1, leftovers), cutTo(SITE, CREW1)], lines: [
      { who: 'theo', text: 'I’ve half a tin of yellow. I should warn you, it’s very yellow.' },
      { who: 'finn', text: 'I’ve navy. I’ve only ever had navy.' },
      { who: 'mara', text: 'I’ve got eleven lids and a green with no name. Everybody grab a brush.', mood: 'happy' },
    ] },
    { id: 'again', lines: [{ who: 'mara', text: 'It’s floated all morning with nobody holding it. I kept a hand on it anyway. How’s it looking?' }], choices: [
      { id: 'on', text: 'More like a building', icon: 'hammer', tone: 'primary', effects: [openTool] },
      { id: 'was', text: 'Let’s put it back as it was', icon: 'home', tone: 'warm', when: (s) => answerOf(s, ONE) !== 'was', answer: 'was', to: 'was' },
      { id: 'never', text: 'Let’s make it something new', icon: 'star', tone: 'warm', when: (s) => answerOf(s, ONE) !== 'never', answer: 'never', to: 'never' },
      { id: 'left', text: 'Who’s got paint left over?', icon: 'brush', tone: 'plain', answer: 'left', to: 'left' },
    ] },
    { id: 'end', lines: [], go: (s) => `end-${answerOf(s, ONE) ?? 'left'}` },
    { id: 'end-was', go: roofLine, lines: [{ who: 'finn', text: 'That’s it. That {colour}. I was nine, and they told me not to touch it till it was dry. …It’s not dry.', mood: 'happy' }] },
    { id: 'end-never', go: (s) => `new-${varsOf(s, ONE).extra || 'porch'}`, lines: [{ who: 'theo', text: 'There’s never been a {colour} boathouse. The ducks have gone round twice to make sure.', mood: 'happy' }] },
    { id: 'new-porch', go: roofLine, lines: [{ who: 'finn', text: 'It’s got a porch. I stood under it for a bit. I’ve nothing to report, but I’ve told everybody.' }] },
    { id: 'new-rail', go: roofLine, lines: [{ who: 'finn', text: 'And a railing. For once it was me doing the leaning.' }] },
    { id: 'new-room', go: roofLine, lines: [{ who: 'finn', text: 'It’s grown a {room}. I’ve known boats do worse at that age.' }] },
    { id: 'new-window', go: roofLine, lines: [{ who: 'theo', text: 'And a new window. The tree’s turned round.' }] },
    { id: 'roof-shape', to: 'bye', lines: [{ who: 'mara', text: 'A whole new shape on top. I stood under it with the hose going for an hour. Nothing. I’ve never been so happily bored.', mood: 'happy' }] },
    { id: 'roof-paint', to: 'bye', lines: [{ who: 'mara', text: 'I did the holes while you did the colour. Then I sat under it with the hose going. I’m dry, except where I missed.', mood: 'happy' }] },
    { id: 'end-left', to: 'bye', lines: [
      { who: 'theo', text: 'You can see my yellow from the end of the jetty. I went to check. You can see it from further than that.', mood: 'happy' },
      { who: 'finn', text: 'I did the hull. It’s navy.' },
    ] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, ONE, { 'boathouse.look': answerOf(g.store.state, ONE) ?? 'left', 'boathouse.colour': wallWord(g.store.state) }) }, thank(ONE, 'mara', 10), thank(ONE, 'finn', 6)], lines: [
      { who: 'mara', text: 'I’ve had the level on it. It leans exactly as much as the rest of us.' },
      { who: 'finn', text: 'There was a good bit of raft tucked underneath. You’d get six rooms on that. Nobody’s missed it since 1962.' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 150 }, { do: 'raft', rooms: 6 }],
  rewardText: 'Room on your raft for six rooms. 150 shells.',
});
function roofLine(s: Readonly<GameState>): string { return varsOf(s, ONE).shape ? 'roof-shape' : 'roof-paint'; }

/* ---------- 2. What it is for ---------- */
const TWO = 'boathouse-2', CREW2 = ['mara', 'finn', 'wren'];
const fresh2 = (s: Readonly<GameState>) => freshItems(s, TWO, site(s));
/** Rooms are open to each other here, so what counts is the room that has most of what was asked for. */
const best = (s: Readonly<GameState>, score: (room: Id) => number): Id => Object.values(site(s).rooms).map((r) => r.id).sort((a, b) => score(b) - score(a))[0];
const has = (s: Readonly<GameState>, room: Id, ...kinds: Parameters<typeof isA>[1][]) => fresh2(s).find((i) => placeOf(i) === room && isA(i, ...kinds));
const isBench = (d: string) => d === 'workbench' || d === 'potting-table' || d === 'easel';
const school = (s: Readonly<GameState>) => {
  const room = best(s, (r) => Number(fresh2(s).some((i) => placeOf(i) === r && isBench(i.def))) * 4 + Number(!!has(s, r, 'lights')) + Math.min(2, seatCount(fresh2(s).filter((i) => placeOf(i) === r))));
  return { bench: fresh2(s).some((i) => placeOf(i) === room && isBench(i.def)), light: !!has(s, room, 'lights'), seats: seatCount(inPlace(site(s), room)), sat: fresh2(s).some((i) => placeOf(i) === room && canSit(i)) };
};
const floor = (s: Readonly<GameState>) => {
  const room = best(s, (r) => Number(clearFloor(site(s), r)) * 4 + Number(!!has(s, r, 'rugs')) * 2 + Number(!!has(s, r, 'lights')));
  return { clear: clearFloor(site(s), room), rug: has(s, room, 'rugs'), light: !!has(s, room, 'lights') };
};
const keeps = (s: Readonly<GameState>) => fresh2(s).filter((i) => isA(i, 'storage') || ['wall-shelf', 'coat-hooks', 'toy-box', 'nightstand'].includes(i.def));

quests.add({
  id: TWO, title: 'What it is for', kind: 'project', giver: 'mara', order: 12, series: series(2), visitors: CREW2,
  summary: 'Three people have plans for one boathouse',
  when: (s) => rested(s, ONE, 2),
  answers: [
    { id: 'school', label: 'A school for boats', designed: true, legacy: 'Pip has lessons. So does Finn, he says.' },
    { id: 'dance', label: 'A dance floor', designed: true, legacy: 'Wren goes over in the evenings to spin.' },
    { id: 'shed', label: 'A shed for everybody', designed: true, legacy: 'Everybody’s clutter lives there, with lids.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Settle what the boathouse is for', talk: { with: 'mara', start: 'hello' }, marker: () => ({ resident: 'mara' }) },
    {
      id: 'school', phase: 1, task: 'Fit out the boathouse as a boat school', talk: { with: 'mara', start: 'again' }, tool: () => ({ mode: 'decorate', args: { house: SITE } }), marker: at('mara'),
      goal: (g) => { const q = school(g.store.state); return checklist([[q.bench, 'It needs a bench to work at.'], [q.light, 'A light, in the same room as the bench.'], [q.sat && q.seats >= 2, `Seats for two pupils, near the bench. ${q.seats} so far.`]]); },
      then: [{ do: 'run', fn: (g) => setVars(g, TWO, { seats: school(g.store.state).seats }) }, { do: 'step', step: 'end' }, cutTo(SITE, CREW2)],
    },
    {
      id: 'dance', phase: 1, task: 'Clear a floor that people can dance on', talk: { with: 'mara', start: 'again' }, tool: () => ({ mode: 'decorate', args: { house: SITE } }), marker: at('mara'),
      goal: (g) => { const q = floor(g.store.state); return checklist([[q.clear, 'Clear a space 3 metres each way. The tree can be moved. It won’t mind.'], [!!q.rug, 'A rug on the clear floor.'], [q.light, 'And a light in the same room.']]); },
      then: [{ do: 'run', fn: (g) => setVars(g, TWO, { colour: colourWord(floor(g.store.state).rug!.look.c[0]) }) }, { do: 'step', step: 'end' }, cutTo(SITE, CREW2)],
    },
    {
      id: 'shed', phase: 1, task: 'Give everybody somewhere to put things', talk: { with: 'mara', start: 'again' }, tool: () => ({ mode: 'decorate', args: { house: SITE } }), marker: at('mara'),
      goal: (g) => { const n = keeps(g.store.state).length; return { done: n >= 4, progress: Math.min(1, n / 4), hint: `Four places to put things: ${n} so far. Shelves, wardrobes, boxes and hooks all count.` }; },
      then: [{ do: 'run', fn: (g) => { const l = keeps(g.store.state), t = theme(l.map((i) => ({ ...i.look, c: [i.look.c[0], i.look.c[0], i.look.c[0]] }))); setVars(g, TWO, { same: t.count === l.length, colour: colourWord(t.colour) }); } }, { do: 'step', step: 'end' }, cutTo(SITE, CREW2)],
    },
    { id: 'end', phase: 2, task: 'See what Mara makes of it', talk: { with: 'mara', start: 'end' }, marker: at('mara') },
  ],
  talk: [
    {
      id: 'hello', lines: [
        { who: 'mara', text: 'It’s dry, it floats, and it’s already full of other people’s ideas.' },
        { who: 'wren', text: 'It’s a ballroom. It has a ceiling and no furniture. That’s all a ballroom is.', anim: 'talk-big' },
        { who: 'finn', text: 'I’d thought, a boat school. There’s folk on this street who tie a bow and hope.' },
        { who: 'mara', text: 'And I’ve forty metres of rope in the bath. You’re the tie-breaker. What’s it for?' },
      ],
      choices: [
        { id: 'school', text: 'A school for boats', icon: 'hammer', tone: 'primary', answer: 'school', to: 'school' },
        { id: 'dance', text: 'A dance floor', icon: 'star', tone: 'warm', answer: 'dance', to: 'dance' },
        { id: 'shed', text: 'A shed for everybody', icon: 'box', tone: 'plain', answer: 'shed', to: 'shed' },
      ],
    },
    { id: 'school', effects: [...toSite(SITE, CREW2, 'school', noteItems(TWO, site)), openTool], lines: [
      { who: 'finn', text: 'A bench to spoil, a light to see it by, and seats for two pupils. I’ve one pupil. I’m planning ahead.', mood: 'happy' },
      { who: 'wren', text: 'I shall learn to tie an enormous bow.' },
    ] },
    { id: 'dance', effects: [...toSite(SITE, CREW2, 'dance', noteItems(TWO, site)), openTool], lines: [
      { who: 'wren', text: 'Three metres by three, completely clear. A rug. A light. And somebody have a word with the tree.', mood: 'happy' },
      { who: 'finn', text: 'I don’t dance. I’ll be there. But I don’t dance.' },
    ] },
    { id: 'shed', effects: [...toSite(SITE, CREW2, 'shed', noteItems(TWO, site)), openTool], lines: [
      { who: 'mara', text: 'Everybody’s clutter, under one roof, with lids. Four good places to put things.', mood: 'happy' },
      { who: 'finn', text: 'I’ll bring the net. It isn’t clutter. It’s the net.' },
    ] },
    { id: 'again', lines: [{ who: 'mara', text: 'Finn measured it in oars and Wren measured it in twirls. They disagree by a foot. How’s it going?' }], choices: [
      { id: 'on', text: 'It’s filling up', icon: 'armchair', tone: 'primary', effects: [openTool] },
      { id: 'school', text: 'Let’s have Finn’s school', icon: 'hammer', tone: 'warm', when: (s) => answerOf(s, TWO) !== 'school', answer: 'school', to: 'school' },
      { id: 'dance', text: 'Let’s have Wren’s dance floor', icon: 'star', tone: 'warm', when: (s) => answerOf(s, TWO) !== 'dance', answer: 'dance', to: 'dance' },
      { id: 'shed', text: 'Let’s get the rope out of the bath', icon: 'box', tone: 'warm', when: (s) => answerOf(s, TWO) !== 'shed', answer: 'shed', to: 'shed' },
    ] },
    { id: 'end', lines: [], go: (s) => { const a = answerOf(s, TWO) ?? 'shed'; return a === 'shed' ? (varsOf(s, TWO).same ? 'shed-same' : 'shed-mixed') : `end-${a}`; } },
    { id: 'end-school', go: (s) => (Number(varsOf(s, TWO).seats) >= 4 ? 'school-big' : 'school-small'), lines: [{ who: 'finn', text: 'First lesson went well. The pointed end goes in front. I’ve nothing planned after that.', mood: 'happy' }] },
    { id: 'school-big', to: 'bye', lines: [{ who: 'finn', text: 'I didn’t expect {seats} seats. I’ll have to be interesting for longer.' }] },
    { id: 'school-small', to: 'bye', lines: [{ who: 'wren', text: 'I came top. There were two of us, and the other one was Finn’s coat.' }] },
    { id: 'end-dance', to: 'bye', lines: [
      { who: 'wren', text: 'I crossed it in eleven spins without hitting anybody. Then I hit Finn on purpose.', mood: 'happy' },
      { who: 'finn', text: 'I don’t dance. My foot went a bit, on that {colour} rug. I’ve spoken to it.' },
    ] },
    { id: 'shed-same', to: 'bye', lines: [{ who: 'mara', text: 'All of it {colour}, so nobody can tell whose is whose. I’ve come out of it with some lovely saucepans.', mood: 'happy' }] },
    { id: 'shed-mixed', to: 'bye', lines: [{ who: 'mara', text: 'No two alike, so everybody’s picked theirs. Finn’s has a label. The label says NET.', mood: 'happy' }] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, TWO, { 'boathouse.use': answerOf(g.store.state, TWO) ?? 'shed' }) }, thank(TWO, 'mara', 8), thank(TWO, 'finn', 6), thank(TWO, 'wren', 6)], lines: [
      { who: 'mara', text: 'Look what was stacked behind the tree. Broad old deck boards, hardly trodden on. Have them for yours.' },
      { who: 'mara', text: 'Next, we open the doors. First I’ve got to work out which bits are doors.' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 180 }, { do: 'unlock', key: 'deck:deck-broad' }],
  rewardText: 'Broad old boards for any deck. 180 shells.',
});

/* ---------- 3. Doors open ---------- */
const THREE = 'boathouse-3', CREW3 = ['mara', 'finn', 'noor', 'pip'];
const outThere = (s: Readonly<GameState>) => freshItems(s, THREE, site(s)).filter((i) => placeOf(i) === 'deck');
const hat = (s: Readonly<GameState>, who: Id): string => { const w = worn(s, who, 'hat'); return w ? `${w.def}/${lookSign(w.look)}` : 'none'; };
const newHat = (s: Readonly<GameState>, who: Id): boolean => hat(s, who) !== 'none' && hat(s, who) !== varsOf(s, THREE)[`hat.${who}`];
const notes3 = [noteItems(THREE, site), remember(THREE, 'hat.mara', (s) => hat(s, 'mara')), remember(THREE, 'hat.finn', (s) => hat(s, 'finn'))];

quests.add({
  id: THREE, title: 'Doors open', kind: 'project', giver: 'mara', order: 13, series: series(3), visitors: CREW3,
  summary: 'Mara has invited everybody, and then looked at it',
  when: (s) => rested(s, TWO, 2),
  answers: [
    { id: 'deck', label: 'Set the deck out for company', designed: true, legacy: 'There is always somebody sitting outside.' },
    { id: 'crew', label: 'Give the crew proper hats', designed: true, legacy: 'People ask the hats things.' },
    { id: 'door', label: 'Prop the door open', designed: false, legacy: 'The tree holds the door. It has regulars.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Calm Mara down about the opening', talk: { with: 'mara', start: 'hello' }, marker: () => ({ resident: 'mara' }) },
    {
      id: 'deck', phase: 1, task: 'Make the boathouse deck look open', talk: { with: 'mara', start: 'again' }, tool: () => ({ mode: 'decorate', args: { house: SITE } }), marker: at('mara'),
      goal: (g) => { const s = g.store.state, l = outThere(s), n = seatCount(l), wall = site(s).exterior.sidingLook.c[0]; return checklist([[n >= 4, `Seats for four, out on the deck. ${n} so far.`], [l.some((i) => isA(i, 'lights')), 'A light, out there with them.'], [l.some((i) => shares(i.look, look(wall))), `Something out there the same colour as the walls, which are ${wallWord(s)}.`]]); },
      then: [{ do: 'run', fn: (g) => setVars(g, THREE, { seats: seatCount(outThere(g.store.state)), colour: wallWord(g.store.state) }) }, { do: 'step', step: 'end' }, cutTo(SITE, CREW3)],
    },
    {
      id: 'crew', phase: 1, task: 'Find hats for Mara and Finn', talk: { with: 'mara', start: 'again' }, tool: (s) => ({ mode: 'dress', args: { resident: newHat(s, 'finn') ? 'mara' : 'finn' } }), marker: at('mara'),
      goal: (g) => { const s = g.store.state; return checklist([[newHat(s, 'finn'), 'A new hat for Finn. Any hat, any colour.'], [newHat(s, 'mara'), 'And one for Mara. It doesn’t have to match.']]); },
      then: [{ do: 'run', fn: (g) => { const s = g.store.state, [f, m] = [worn(s, 'finn', 'hat')!, worn(s, 'mara', 'hat')!]; setVars(g, THREE, { match: f.def === m.def && f.look.c[0] === m.look.c[0], finns: colourWord(f.look.c[0]), maras: colourWord(m.look.c[0]) }); } }, { do: 'step', step: 'end' }, cutTo(SITE, CREW3)],
    },
    { id: 'end', phase: 2, task: 'Find Mara in the crowd', talk: { with: 'mara', start: 'end' }, marker: at('mara') },
  ],
  talk: [
    {
      id: 'hello', lines: [
        { who: 'mara', text: 'Grand opening’s tomorrow. I invited everybody. Then I went and looked at it.' },
        { who: 'noor', text: 'I’ve done sixty buns in the shape of boats. They came out in the shape of buns.', mood: 'tired' },
        { who: 'pip', text: 'I’m cutting the ribbon. I practised. There isn’t any ribbon now.' },
        { who: 'mara', text: 'It’s lovely inside, but from the jetty it looks shut. How do we tell people it’s open?' },
      ],
      choices: [
        { id: 'deck', text: 'Set the deck out for company', icon: 'armchair', tone: 'primary', answer: 'deck', to: 'deck' },
        { id: 'crew', text: 'Give the crew proper hats', icon: 'hat', tone: 'warm', answer: 'crew', to: 'crew' },
        { id: 'door', text: 'Prop the door open', icon: 'door', tone: 'plain', answer: 'door', to: 'door' },
      ],
    },
    { id: 'deck', effects: [...toSite(SITE, CREW3, 'deck', ...notes3), openTool], lines: [{ who: 'mara', text: 'Seats for four, a light, and something the same colour as the walls, so it looks as if we meant it.', mood: 'happy' }] },
    { id: 'crew', effects: [...toSite(SITE, CREW3, 'crew', ...notes3), openTool], lines: [
      { who: 'mara', text: 'One for me and one for Finn. People will ask a hat anything.', mood: 'happy' },
      { who: 'finn', text: 'I had a hat. It’s in the sea. We’re on good terms.' },
    ] },
    { id: 'door', effects: [...toSite(SITE, CREW3, 'end', ...notes3), cutTo(SITE, CREW3)], lines: [
      { who: 'mara', text: 'It swings shut. What’s the heaviest thing we’ve got?' },
      { who: 'finn', text: 'The tree.' },
      { who: 'mara', text: '…Nobody tell Theo we’ve given it a job.', mood: 'surprised' },
    ] },
    { id: 'again', lines: [{ who: 'mara', text: 'A man rowed up and asked if we were open. I said nearly. He’s gone round again. Are we open?' }], choices: [
      { id: 'on', text: 'Nearly', icon: 'star', tone: 'primary', effects: [openTool] },
      { id: 'deck', text: 'Let’s set out the deck', icon: 'armchair', tone: 'warm', when: (s) => answerOf(s, THREE) !== 'deck', answer: 'deck', to: 'deck' },
      { id: 'crew', text: 'Let’s find you some hats', icon: 'hat', tone: 'warm', when: (s) => answerOf(s, THREE) !== 'crew', answer: 'crew', to: 'crew' },
      { id: 'door', text: 'Let’s just open the door', icon: 'door', tone: 'plain', answer: 'door', to: 'door' },
    ] },
    { id: 'end', lines: [], go: (s) => { const a = answerOf(s, THREE) ?? 'door'; return a === 'crew' ? (varsOf(s, THREE).match ? 'crew-match' : 'crew-mixed') : `end-${a}`; } },
    { id: 'end-deck', go: useLine, lines: [{ who: 'noor', text: 'All {seats} seats were gone by ten. Somebody asked me if the bun was {colour} on purpose. I said yes.', mood: 'happy' }] },
    { id: 'crew-match', go: useLine, lines: [{ who: 'pip', text: 'You match. I asked Finn a question and Mara answered it from behind me. It was brilliant.', mood: 'happy' }] },
    { id: 'crew-mixed', go: useLine, lines: [{ who: 'noor', text: 'I asked the {finns} hat where the cake was. He sent me to the {maras} hat. She sent me to me.', mood: 'happy' }] },
    { id: 'end-door', go: useLine, lines: [{ who: 'pip', text: 'Everybody said hello to the tree on the way in. Somebody gave it their ticket.', mood: 'happy' }] },
    { id: 'use-school', to: 'bye', lines: [{ who: 'finn', text: 'I’ve passed everyone. Pip’s a captain now. I said it was only paper, but she’s gone to look for a ship.' }] },
    { id: 'use-dance', to: 'bye', lines: [{ who: 'noor', text: 'Wren danced with everybody, and then with everybody’s coats. Mine had a lovely time.' }] },
    { id: 'use-shed', to: 'bye', lines: [{ who: 'mara', text: 'Someone’s left us a canoe. We only had the door open a minute.' }] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, THREE, { 'boathouse.open': answerOf(g.store.state, THREE) ?? 'door' }) }, thank(THREE, 'mara', 12), thank(THREE, 'finn', 8), thank(THREE, 'noor', 4)], lines: [
      { who: 'finn', text: 'I’ve something in my eye. I think it’s 1958.' },
      { who: 'mara', text: 'There’s space to moor beside it, now it isn’t falling into that space. And I’ve drawn you its roof, so there can be two.' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 300 }, { do: 'unlock', key: 'roof:roof-barn' }, { do: 'unlock', key: 'berth:boathouse-side' }],
  rewardText: 'A new place to moor beside the boathouse, and its roof for any house. 300 shells.',
  after: { title: 'The boathouse is open', task: 'It’s still yours to change. The tree has asked for nothing.' },
});
function useLine(s: Readonly<GameState>): string { const u = s.facts['boathouse.use']; return u === 'school' || u === 'dance' ? `use-${u}` : 'use-shed'; }

/* ---------- What stays ---------- */
const is = (key: string, value: unknown) => (s: Readonly<GameState>) => s.facts[key] === value, there = () => SITE;
smallTalk(
  { id: 'boathouse-was', who: 'finn', lines: ['I touched the boathouse again.', 'Is it dry yet?', 'It’s dry. I just like being allowed.'], when: is('boathouse.look', 'was') },
  { id: 'boathouse-never', lines: ['Did the boathouse always look like that?', 'Never once.', 'It carries it off.'], when: is('boathouse.look', 'never') },
  { id: 'boathouse-left', who: 'theo', lines: ['That’s my yellow, you know.', 'You’ve said.', 'You can’t miss it. That’s the thing about it.'], when: is('boathouse.look', 'left') },
  { id: 'boathouse-school', who: 'finn', lines: ['I’ve planned lesson two.', 'What’s in it?', 'The blunt end.'], when: is('boathouse.use', 'school') },
  { id: 'boathouse-dance', who: 'wren', lines: ['Dancing. Tonight. Boathouse.', 'Will there be music?', 'There’ll be me, counting.'], from: 960, until: 1290, when: is('boathouse.use', 'dance') },
  { id: 'boathouse-shed', lines: ['Have you seen my ladder?', 'It’s in the boathouse.', 'So is everyone’s. That’s the trouble.'], when: is('boathouse.use', 'shed') },
  { id: 'boathouse-tree', who: 'mara', lines: ['The tree’s still holding that door.', 'Does it get a break?', 'It gets autumn.'], when: is('boathouse.open', 'door') },
  { id: 'boathouse-hats', who: 'mara', lines: ['Someone asked my hat the time.', 'Did it know?', 'I wasn’t wearing a watch. We guessed.'], when: is('boathouse.open', 'crew') },
);
habits(
  { id: 'boathouse-lesson', who: ['pip', 'finn'], act: 'tea', from: 690, to: 800, house: there, when: is('boathouse.use', 'school'), minutes: 70, days: (d) => d % 3 === 2 },
  { id: 'boathouse-dance', who: ['wren'], act: 'tea', from: 1090, to: 1170, house: there, when: is('boathouse.use', 'dance'), minutes: 60, days: (d) => d % 3 === 2 },
  { id: 'boathouse-shed', who: ['mara'], act: 'tea', from: 560, to: 640, house: there, when: is('boathouse.use', 'shed'), minutes: 40, days: (d) => d % 4 === 2 },
  { id: 'boathouse-open', who: ['theo'], act: 'stroll', from: 620, to: 720, house: there, when: (s) => typeof s.facts['boathouse.open'] === 'string', minutes: 0, days: (d) => d % 3 === 0 },
);
