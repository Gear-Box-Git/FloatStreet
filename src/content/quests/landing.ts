import { navOf, fromItem } from '@/sim/nav';
import type { Game } from '@/core/game';
import type { Access, ClothingLayer, GameState, House, Id, PlacedItem } from '@/core/types';
import { look } from '@/data/palette';
import { quests, sites, type Effect, type GoalStatus } from '@/quests/contracts';
import { habits, smallTalk } from '@/quests/legacy';
import { noorAbout } from '@/sim/street';
import { cutTo, derelict, siteOf, toSite } from '@/quests/sites';
import { answerOf, canSit, checklist, colourWord, facesWater, freshItems, isA, lookSign, noteItems, openTool, placeOf, remember, rested, seatCount, setFacts, setVars, tally, thank, varsOf, worn } from '@/quests/goals';

/** A small waiting room on stilts at one end of a great deal of empty deck, with three steps up to it. */
const SITE = 'landing', site = siteOf(SITE), WHEELS = { wheels: true }, series = (part: number) => ({ id: SITE, title: 'The landing', part, of: 3 });
sites.add({
  id: SITE, make: () => {
    const h = derelict({
      id: SITE, name: 'The landing', berth: 'p3', raft: { w: 11, d: 10, maxRooms: 5 },
      rooms: [{ id: 'wait', def: 'dining', x: 1, z: 1, raised: true }],
      exterior: { sidingLook: look('olive', 'chalk', 'chalk'), roofLook: look('slate', 'pebble', 'brick', null, { pitch: 0.8 }), deckLook: look('sand', 'pebble', 'slate') },
    });
    h.rooms[`${SITE}.wait`].openings[`${SITE}.door`] = { side: 's', def: 'door-panel', t: 2, look: look('slate', 'chalk', 'pebble') };
    h.access[`${SITE}.steps`] = { id: `${SITE}.steps`, kind: 'steps', look: look('slate'), x: 3, z: 5, dir: 's', width: 1.6 };
    return h;
  },
});
const at = (resident: Id) => () => ({ house: SITE, resident });
/** Oda has to be able to roll into every room at deck level or on stilts, by herself. */
export function odaCanBoard(g: Game): GoalStatus {
  const h = site(g.store.state), sim = g.services.find('sim'), rooms = Object.values(h.rooms).filter((r) => r.level === 0).map((r) => r.id);
  const reach = rooms.map((r) => (sim ? sim.canReach(h, r, WHEELS) : navOf(h).canReach(r, true))), ok = reach.filter((r) => r.ok).length;
  return ok === rooms.length ? { done: true, progress: 1 } : { done: false, progress: (ok / rooms.length) * 0.8, hint: reach.find((r) => !r.ok)?.why };
}
/** A gap beside one of these seats that a wheelchair can get into. */
const gapBeside = (h: House, seats: PlacedItem[]): boolean => {
  const nav = navOf(h), land = nav.landing(true);
  return !!land && seats.some((i) => { const b = nav.boxes.get(i.id); return !!b && [-1, 1].some((side) => { const p = { ...fromItem(b, side * (b.w / 2 + 0.55), 0), y: b.y }, stand = nav.nearest(p, true, 0.35); return !!stand && !!nav.path(land, stand, true); }); });
};

/* ---------- 1. Mind the gap ---------- */
const ONE = 'landing-1', CREW1 = ['oda', 'noor'];
const wayIn = (h: House): Access | undefined => navOf(h).ways.filter((w) => w.room && w.kind !== 'steps').map((w) => h.access[w.id])[0];
/** Settle on what was built, which may not be what they said they would build. */
const takeStock: Effect = {
  do: 'run', fn: (g) => {
    const h = site(g.store.state), a = wayIn(h), w = navOf(h).ways.find((q) => q.id === a?.id), up = !!a && Object.values(h.rooms).some((r) => r.level === 0 && r.raised);
    g.store.dispatch('quest.answer', { quest: ONE, answer: up ? 'up' : 'down' });
    setVars(g, ONE, { way: up ? a.kind : 'down', colour: a ? colourWord(a.look.c[0]) : '', gentle: (w?.slope ?? 1) <= 1 / 11 });
  },
};
/** The plank they wheel the piano down, laid where the steps were. If it will not go, the room comes down to meet it. */
const layPlank: Effect = {
  do: 'run', fn: (g) => {
    const h = site(g.store.state), was = Object.values(h.access)[0];
    if (was) g.store.dispatch('access.set', { house: SITE, access: { id: `${SITE}.plank`, kind: 'ramp', look: look('walnut', 'walnut', 'sun'), x: was.x, z: was.z, dir: was.dir, width: 1.1, legs: [{ length: 1.2, turn: 0 }, { length: 4.3, turn: 1 }] } });
    if (!odaCanBoard(g).done) for (const r of Object.values(site(g.store.state).rooms)) if (r.raised && r.level === 0) g.store.dispatch('room.raise', { house: SITE, room: r.id, raised: false });
    if (!odaCanBoard(g).done) g.store.dispatch('quest.apply', { quest: ONE, key: 'plank', effects: [{ do: 'step', step: 'build' }] });
  },
};
const build = (task: 'ramp' | 'hoist' | 'move'): Effect[] => [...toSite(SITE, CREW1, 'build'), { do: 'set', key: 'task', value: task }, openTool];

quests.add({
  id: ONE, title: 'Mind the gap', kind: 'project', giver: 'oda', order: 31, series: series(1), visitors: CREW1,
  summary: 'Oda has a whistle, and would like to be asked why',
  when: (s) => s.facts['oda.home'] === true && tally(s) >= 18,
  answers: [
    { id: 'up', label: 'A new way up to the door', designed: true, legacy: 'Prams, pianos and Oda all use it.' },
    { id: 'down', label: 'Bring the waiting room down', designed: true, legacy: 'Nobody has mentioned the steps since.' },
    { id: 'plank', label: 'Borrow the piano’s plank', designed: false, legacy: 'The piano has had to be told.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Oda about the whistle', talk: { with: 'oda', start: 'hello' }, marker: () => ({ resident: 'oda' }) },
    {
      id: 'build', phase: 1, talk: { with: 'oda', start: 'again' }, marker: at('oda'),
      task: (s) => ({ ramp: 'Build a ramp up to the waiting room', hoist: 'Fit a hoist to the waiting room', move: 'Bring the waiting room down to the deck' })[String(varsOf(s, ONE).task)] ?? 'Get wheels into the waiting room',
      tool: (s) => ({ mode: 'build', args: { house: SITE, task: String(varsOf(s, ONE).task ?? 'ramp') } }),
      goal: odaCanBoard, then: [takeStock, { do: 'step', step: 'end' }, cutTo(SITE, CREW1)],
    },
    { id: 'end', phase: 2, task: 'Report to Oda', talk: { with: 'oda', start: 'end' }, marker: at('oda') },
  ],
  talk: [
    {
      id: 'hello', lines: [
        { who: 'oda', text: 'The ferry stops at the top of three steps. I’ve not been on it for four years.' },
        { who: 'noor', text: 'I did write to them. They sent a man to count the steps. He said there were three.' },
        { who: 'oda', text: 'So the landing’s ours now, and I’m in charge of it. I’ve a whistle. How are we getting the wheels in?', mood: 'happy' },
      ],
      choices: [
        { id: 'up', text: 'A new way up to the door', icon: 'ramp', tone: 'primary', to: 'up' },
        { id: 'down', text: 'Bring the waiting room down', icon: 'home', tone: 'warm', answer: 'down', to: 'down' },
        { id: 'plank', text: 'Has the ferry got a plank?', icon: 'box', tone: 'plain', answer: 'plank', to: 'plank' },
      ],
    },
    {
      id: 'up', lines: [{ who: 'oda', text: 'Slope, or winch? I’ve opinions on both, and you’ll be having them as you go.' }],
      choices: [
        { id: 'ramp', text: 'A slope. A long, lazy one', icon: 'ramp', tone: 'primary', answer: 'up', effects: build('ramp') },
        { id: 'hoist', text: 'A winch', icon: 'hoist', tone: 'warm', answer: 'up', effects: build('hoist') },
      ],
    },
    { id: 'down', effects: build('move'), lines: [{ who: 'oda', text: 'Quite right. Bring it down to where people are. I’ve said the same about opera.', mood: 'happy' }] },
    { id: 'plank', effects: [...toSite(SITE, CREW1, 'end'), layPlank, cutTo(SITE, CREW1)], lines: [
      { who: 'noor', text: 'There’s the one for the piano. It’s very long. It’s a very nervous piano.' },
      { who: 'oda', text: 'If it’ll take a piano, it’ll take me and what I’ve got to say. Fetch it.', mood: 'happy' },
    ] },
    { id: 'again', lines: [{ who: 'oda', text: 'I’ve blown the whistle twice. Nobody knew what it meant, but you should have seen them hurry. How far along are we?' }], choices: [
      { id: 'on', text: 'Not far off', icon: 'hammer', tone: 'primary', effects: [openTool] },
      { id: 'up', text: 'Let’s think about the way up', icon: 'ramp', tone: 'warm', to: 'up' },
      { id: 'down', text: 'Let’s bring the room down', icon: 'home', tone: 'warm', when: (s) => answerOf(s, ONE) !== 'down', answer: 'down', to: 'down' },
      { id: 'plank', text: 'What does the ferry use?', icon: 'box', tone: 'plain', answer: 'plank', to: 'plank' },
    ] },
    { id: 'end', lines: [], go: (s) => { const v = varsOf(s, ONE); return answerOf(s, ONE) === 'plank' ? 'end-plank' : v.way === 'hoist' ? 'up-hoist' : v.way === 'ramp' ? 'up-ramp' : 'end-down'; } },
    { id: 'up-ramp', go: (s) => (varsOf(s, ONE).gentle ? 'ramp-gentle' : 'ramp-brisk'), lines: [{ who: 'oda', text: 'I’ve been up it, down it, and up it. There are wheel marks on the {colour} already. Good. Leave them.', mood: 'happy' }] },
    { id: 'ramp-gentle', to: 'bye', lines: [{ who: 'noor', text: 'It’s ever so gentle. I let a bun go at the top. It thought about it.' }] },
    { id: 'ramp-brisk', to: 'bye', lines: [{ who: 'noor', text: 'I let a bun go at the top. A man at the bottom thought it was a service.' }] },
    { id: 'up-hoist', to: 'bye', lines: [
      { who: 'oda', text: 'Up I went, whistle and all. I stopped halfway to address the queue.', mood: 'happy' },
      { who: 'noor', text: 'It was only me. It was a very good speech.' },
    ] },
    { id: 'end-down', to: 'bye', lines: [{ who: 'oda', text: 'Not a step in the place. The man came back from the ferry to count them. He was here for some time.', mood: 'happy' }] },
    { id: 'end-plank', to: 'bye', lines: [{ who: 'oda', text: 'It says PIANO down the side. I’ve decided to take it as a compliment.', mood: 'happy' }] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => { const s = g.store.state; setFacts(g, ONE, { 'landing.way': answerOf(s, ONE) === 'plank' ? 'plank' : String(varsOf(s, ONE).way ?? 'ramp') }); } }, thank(ONE, 'oda', 12), thank(ONE, 'noor', 6)], lines: [
      { who: 'oda', text: 'So that’s how one gets in. Once in, as far as I can see, one looks at the floor.' },
      { who: 'noor', text: 'It’s quite a nice floor.' },
      { who: 'oda', text: 'It’s a floor, Noor. We’ll do something about it.' },
    ] },
  ],
  rewards: [{ do: 'unlock', key: 'item:ship-bell' }, { do: 'give', def: 'ship-bell' }, { do: 'shells', amount: 150 }],
  rewardText: 'The landing’s old bell, in your chest. 150 shells, found under the steps.',
});

/* ---------- 2. Somewhere to wait ---------- */
const TWO = 'landing-2', CREW2 = ['oda', 'noor', 'pip'];
const fresh2 = (s: Readonly<GameState>) => freshItems(s, TWO, site(s));
const isView = (i: PlacedItem) => (isA(i, 'walls') && !i.def.startsWith('curtain')) || isA(i, 'plants');
/** The waiting room that is furthest along. */
const indoors = (s: Readonly<GameState>) => {
  const l = fresh2(s).filter((i) => i.at.kind === 'room' && site(s).rooms[placeOf(i)]?.level === 0);
  return Object.keys(site(s).rooms).map((r) => { const q = l.filter((i) => placeOf(i) === r), seats = q.filter(canSit); return { seats, n: seatCount(seats), light: q.some((i) => isA(i, 'lights')), view: q.find(isView) }; })
    .sort((a, b) => b.n + Number(b.light) + Number(!!b.view) - a.n - Number(a.light) - Number(!!a.view))[0];
};
const outside = (s: Readonly<GameState>) => {
  const l = fresh2(s).filter((i) => placeOf(i) === 'deck'), seats = l.filter((i) => canSit(i) && facesWater(site(s), i));
  return { seats, n: seatCount(seats), green: l.some((i) => isA(i, 'plants')) };
};

quests.add({
  id: TWO, title: 'Somewhere to wait', kind: 'project', giver: 'oda', order: 32, series: series(2), visitors: CREW2,
  summary: 'Oda has been timing how long eleven minutes is',
  when: (s) => rested(s, ONE, 2),
  answers: [
    { id: 'in', label: 'Make it snug indoors', designed: true, legacy: 'People miss the ferry in comfort.' },
    { id: 'out', label: 'Seats outside, facing the water', designed: true, legacy: 'Pip is in charge of the heron.' },
    { id: 'buns', label: 'Sell buns', designed: false, legacy: 'People wait for the buns. The ferry helps.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Oda what she’s timing', talk: { with: 'oda', start: 'hello' }, marker: () => ({ resident: 'oda' }) },
    {
      id: 'in', phase: 1, task: 'Make the waiting room worth waiting in', talk: { with: 'oda', start: 'again' }, tool: () => ({ mode: 'decorate', args: { house: SITE } }), marker: at('oda'),
      goal: (g) => { const q = indoors(g.store.state); return checklist([[q.n >= 4, `Seats for four, in one room. ${q.n} so far.`], [q.light, 'A light, in with the seats.'], [!!q.view, 'Something to look at: a thing on the wall, or a plant.'], [gapBeside(site(g.store.state), q.seats), 'Leave a gap beside a seat, wide enough for Oda to roll into.']]); },
      then: [{ do: 'run', fn: (g) => { const q = indoors(g.store.state); setVars(g, TWO, { seats: q.n, plant: isA(q.view!, 'plants') }); } }, { do: 'step', step: 'end' }, cutTo(SITE, CREW2)],
    },
    {
      id: 'out', phase: 1, task: 'Set out seats that face the water', talk: { with: 'oda', start: 'again' }, tool: () => ({ mode: 'decorate', args: { house: SITE } }), marker: at('oda'),
      goal: (g) => { const q = outside(g.store.state); return checklist([[q.n >= 3, `Seats for three on the deck, turned to face the water. ${q.n} so far.`], [q.green, 'Something green out there, to keep the wind off.'], [gapBeside(site(g.store.state), q.seats), 'Leave a gap beside a seat, wide enough for Oda to roll into.']]); },
      then: [{ do: 'run', fn: (g) => setVars(g, TWO, { seats: outside(g.store.state).n }) }, { do: 'step', step: 'end' }, cutTo(SITE, CREW2)],
    },
    { id: 'end', phase: 2, task: 'Wait with Oda for a bit', talk: { with: 'oda', start: 'end' }, marker: at('oda') },
  ],
  talk: [
    {
      id: 'hello', lines: [
        { who: 'oda', text: 'I’ve timed it. You wait eleven minutes for the ferry. In that room, it’s about a fortnight.' },
        { who: 'pip', text: 'I counted the ceiling. There’s one.' },
        { who: 'noor', text: 'People have started queueing at my kitchen door just for something to stand near.' },
        { who: 'oda', text: 'It wants seats, and something to rest the eyes on. And leave a gap in the row. I bring my own.' },
      ],
      choices: [
        { id: 'in', text: 'Make it snug indoors', icon: 'armchair', tone: 'primary', answer: 'in', to: 'in' },
        { id: 'out', text: 'Seats outside, facing the water', icon: 'plant', tone: 'warm', answer: 'out', to: 'out' },
        { id: 'buns', text: 'Nobody minds waiting near buns', icon: 'mug', tone: 'plain', answer: 'buns', to: 'buns' },
      ],
    },
    { id: 'in', effects: [...toSite(SITE, CREW2, 'in', noteItems(TWO, site)), openTool], lines: [{ who: 'oda', text: 'Four seats, a light, and something to look at that isn’t a timetable. I’ve read it. It’s all numbers and no plot.' }] },
    { id: 'out', effects: [...toSite(SITE, CREW2, 'out', noteItems(TWO, site)), openTool], lines: [
      { who: 'pip', text: 'I’ll do the view. There’s a heron, a buoy, and a bit of rope that looks like a different heron.', mood: 'happy' },
      { who: 'oda', text: 'Three seats, and something leafy, so the wind goes round and not through.' },
    ] },
    { id: 'buns', effects: [...toSite(SITE, CREW2, 'end', noteItems(TWO, site)), cutTo(SITE, CREW2)], lines: [
      { who: 'noor', text: 'I could have a hatch. I’ve always wanted a hatch. You’re just a face and some buns.', mood: 'surprised' },
      { who: 'oda', text: 'People will stand in weather for a bun that they’d never forgive a ferry for.' },
      { who: 'pip', text: 'I’ll be the queue. So it looks popular.' },
    ] },
    { id: 'again', lines: [{ who: 'oda', text: 'There’s a man been waiting since you started. I’ve told him it’s part of the design. How’s it going?' }], choices: [
      { id: 'on', text: 'Tell him to hold on', icon: 'armchair', tone: 'primary', effects: [openTool] },
      { id: 'in', text: 'Let’s make it cosy indoors', icon: 'armchair', tone: 'warm', when: (s) => answerOf(s, TWO) !== 'in', answer: 'in', to: 'in' },
      { id: 'out', text: 'Let’s put the seats outside', icon: 'plant', tone: 'warm', when: (s) => answerOf(s, TWO) !== 'out', answer: 'out', to: 'out' },
      { id: 'buns', text: 'What if there were buns?', icon: 'mug', tone: 'plain', answer: 'buns', to: 'buns' },
    ] },
    { id: 'end', lines: [], go: (s) => { const a = answerOf(s, TWO) ?? 'buns'; return a === 'in' ? (varsOf(s, TWO).plant ? 'in-plant' : 'in-wall') : `end-${a}`; } },
    { id: 'in-wall', to: 'gap', lines: [{ who: 'noor', text: 'Everybody’s got a theory about that thing on the wall. Two people missed the ferry over it.', mood: 'happy' }] },
    { id: 'in-plant', to: 'gap', lines: [{ who: 'pip', text: 'I’ve called the plant Platform One. A lady waited next to it for ages.', mood: 'happy' }] },
    { id: 'end-out', to: 'gap', lines: [{ who: 'pip', text: 'The heron came. It looked at all {seats} seats, and then at me. I think I work for it now.', mood: 'happy' }] },
    { id: 'gap', to: 'bye', lines: [{ who: 'oda', text: 'And there was my gap. I pulled into it like a bus. The person beside me moved their bag. It was perfect.', mood: 'happy' }] },
    { id: 'end-buns', to: 'bye', lines: [
      { who: 'noor', text: 'Twenty-six people missed the ferry on purpose. One of them was the ferryman.', mood: 'happy' },
      { who: 'pip', text: 'I was the queue. Then there was a real one, and I got sent to the back.' },
    ] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, TWO, { 'landing.wait': answerOf(g.store.state, TWO) ?? 'buns' }) }, thank(TWO, 'oda', 8), thank(TWO, 'noor', 6), thank(TWO, 'pip', 6)], lines: [
      { who: 'oda', text: 'The ferry’s left us some raft to say thank you. Enough for ten rooms. I blew the whistle, so it’s yours.' },
      { who: 'noor', text: 'You could catch it yourself now, Oda. Where would you go?' },
      { who: 'oda', text: 'I didn’t say I was going anywhere.' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 180 }, { do: 'raft', rooms: 10 }, { do: 'unlock', key: 'clothing:scarf-shawl' }],
  rewardText: 'Room on your raft for ten rooms, and Oda’s pattern for a shawl to wait in. 180 shells.',
});

/* ---------- 3. All aboard ---------- */
const THREE = 'landing-3', CREW3 = ['oda', 'noor', 'finn'], WARM: ClothingLayer[] = ['coat', 'top', 'dress'], TOPPED: ClothingLayer[] = ['hat', 'scarf'];
const wearing = (s: Readonly<GameState>, l: ClothingLayer): string => { const w = worn(s, 'oda', l); return w ? `${l}=${w.def}/${lookSign(w.look)}` : `${l}=none`; };
const newOn = (s: Readonly<GameState>, layers: ClothingLayer[]) => { const was = String(varsOf(s, THREE).kit ?? '').split('|'); return layers.filter((l) => worn(s, 'oda', l) && !was.includes(wearing(s, l))); };
const lit = (s: Readonly<GameState>) => freshItems(s, THREE, site(s)).filter((i) => placeOf(i) === 'deck' && isA(i, 'lights'));
const perch = (s: Readonly<GameState>) => freshItems(s, THREE, site(s)).some((i) => canSit(i) && facesWater(site(s), i));
const notes3 = [noteItems(THREE, site), remember(THREE, 'kit', (s) => [...WARM, ...TOPPED].map((l) => wearing(s, l)).join('|'))];
const count = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

quests.add({
  id: THREE, title: 'All aboard', kind: 'project', giver: 'oda', order: 33, series: series(3), visitors: CREW3,
  summary: 'Oda has bought a ticket and won’t discuss it',
  when: (s) => rested(s, TWO, 2),
  answers: [
    { id: 'dress', label: 'Dress her for the journey', designed: true, legacy: 'Oda has travelling clothes, and travels.' },
    { id: 'light', label: 'Leave a light on for her', designed: true, legacy: 'Finn sits under the lights. He is fishing.' },
    { id: 'ask', label: 'Ask her where she’s going', designed: false, legacy: 'Nobody knows. There are theories.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Oda about the ticket', talk: { with: 'oda', start: 'hello' }, marker: () => ({ resident: 'oda' }) },
    {
      id: 'dress', phase: 1, task: 'Dress Oda for a journey she won’t describe', talk: { with: 'oda', start: 'again' }, tool: () => ({ mode: 'dress', args: { resident: 'oda' } }), marker: at('oda'),
      goal: (g) => { const s = g.store.state; return checklist([[newOn(s, WARM).length > 0, 'Something new to travel in: a coat, a top or a dress.'], [newOn(s, TOPPED).length > 0, 'And a hat or a scarf. There’s a wind on that top deck.']]); },
      then: [{ do: 'run', fn: (g) => { const s = g.store.state, l = newOn(s, WARM)[0]; setVars(g, THREE, { colour: colourWord(worn(s, 'oda', l)!.look.c[0]), thing: l, hat: newOn(s, TOPPED).includes('hat') }); } }, { do: 'step', step: 'end' }, cutTo(SITE, CREW3)],
    },
    {
      id: 'light', phase: 1, task: 'Leave some lights on at the landing', talk: { with: 'oda', start: 'again' }, tool: () => ({ mode: 'decorate', args: { house: SITE } }), marker: at('oda'),
      goal: (g) => { const s = g.store.state, n = lit(s).length; return checklist([[n >= 3, `Three lights, out on the deck. ${n} so far.`], [perch(s), 'And a seat facing the water, for Finn, who won’t be waiting up.']]); },
      then: [{ do: 'run', fn: (g) => setVars(g, THREE, { lamps: count[lit(g.store.state).length] ?? 'a great many' }) }, { do: 'step', step: 'end' }, cutTo(SITE, CREW3)],
    },
    { id: 'end', phase: 2, task: 'Meet Oda off the last ferry', talk: { with: 'oda', start: 'end' }, marker: at('oda') },
  ],
  talk: [
    {
      id: 'hello', lines: [
        { who: 'oda', text: 'I’m taking the ferry tomorrow. The early one. You can all stop making that face.' },
        { who: 'finn', text: 'Where to?' },
        { who: 'oda', text: 'Away. And then back.' },
        { who: 'finn', text: 'I only ask so I can worry in the right direction.' },
        { who: 'noor', text: 'I’ve packed you a lunch. I didn’t know how far, so it’s four lunches.', mood: 'tired' },
      ],
      choices: [
        { id: 'dress', text: 'Let’s dress you for the journey', icon: 'tee', tone: 'primary', answer: 'dress', to: 'dress' },
        { id: 'light', text: 'We’ll leave a light on for you', icon: 'lamp', tone: 'warm', answer: 'light', to: 'light' },
        { id: 'ask', text: 'Go on. Where, though?', icon: 'chat', tone: 'plain', answer: 'ask', to: 'where' },
      ],
    },
    { id: 'dress', effects: [...toSite(SITE, CREW3, 'dress', ...notes3), openTool], lines: [{ who: 'oda', text: 'Dress me for weather, then. I shan’t say which weather. That would be telling.', mood: 'happy' }] },
    { id: 'light', effects: [...toSite(SITE, CREW3, 'light', ...notes3), openTool], lines: [
      { who: 'finn', text: 'Three or so. So that she can find the place.' },
      { who: 'oda', text: 'I’ve been finding it for sixty years.' },
      { who: 'finn', text: 'So that I can, then.' },
    ] },
    { id: 'where', effects: [...toSite(SITE, CREW3, 'end', ...notes3), cutTo(SITE, CREW3)], lines: [
      { who: 'oda', text: 'I’m going to see a man about a boat.' },
      { who: 'player', text: 'Are you really?' },
      { who: 'oda', text: 'No. But that’s what one says. And nobody has ever once asked about the boat.', mood: 'happy' },
    ] },
    { id: 'again', lines: [{ who: 'oda', text: 'I’ve been ready since four. I’ve said goodbye to the small owl twice, and now it’s awkward. Are we done?' }], choices: [
      { id: 'on', text: 'One more thing', icon: 'star', tone: 'primary', effects: [openTool] },
      { id: 'dress', text: 'You need travelling clothes', icon: 'tee', tone: 'warm', when: (s) => answerOf(s, THREE) !== 'dress', answer: 'dress', to: 'dress' },
      { id: 'light', text: 'You need a light to come back to', icon: 'lamp', tone: 'warm', when: (s) => answerOf(s, THREE) !== 'light', answer: 'light', to: 'light' },
      { id: 'ask', text: 'You could just say where', icon: 'chat', tone: 'plain', answer: 'ask', to: 'where' },
    ] },
    { id: 'end', lines: [], go: (s) => { const a = answerOf(s, THREE) ?? 'ask'; return a === 'dress' ? (varsOf(s, THREE).hat ? 'dress-hat' : 'dress-scarf') : `end-${a}`; } },
    { id: 'dress-hat', to: 'clue', lines: [{ who: 'oda', text: 'Well, I’m back. With that hat and the {colour} {thing}, a child asked if it was my ferry. I said, only on Thursdays.', mood: 'happy' }] },
    { id: 'dress-scarf', to: 'clue', lines: [{ who: 'oda', text: 'Well, I’m back. The scarf blew straight out behind me the whole way. I looked like the front of something. I may keep it up.', mood: 'happy' }] },
    { id: 'end-light', to: 'clue', lines: [{ who: 'oda', text: 'Well, I’m back. I saw it from right across the water. The {lamps} lights, and Finn underneath, fishing without a rod.', mood: 'happy' }] },
    { id: 'end-ask', to: 'clue', lines: [{ who: 'oda', text: 'Well, I’m back. A man on board asked where I was going, so I said, to see a man about a boat. He said, oh, that’s me.', mood: 'happy' }] },
    { id: 'clue', to: 'bye', lines: [
      { who: 'finn', text: 'There’s sand in your wheels.' },
      { who: 'oda', text: 'Is there?' },
      { who: 'finn', text: 'And you’ve got a spoon that isn’t mine.' },
      { who: 'oda', text: 'It’s a very good spoon. That’s all anybody’s getting.' },
    ] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, THREE, { 'landing.trip': answerOf(g.store.state, THREE) ?? 'ask' }) }, thank(THREE, 'oda', 14), thank(THREE, 'finn', 6), thank(THREE, 'noor', 4)], lines: [
      { who: 'oda', text: 'Same again next month. The captain’s keeping my place, and he’s taken the seat out of it.' },
      { who: 'oda', text: 'There’s a mooring going spare by the landing. Put somebody there who can keep a secret. Or Wren.' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 300 }, { do: 'unlock', key: 'berth:landing-side' }, { do: 'unlock', key: 'clothing:hat-captain' }],
  rewardText: 'A new place to moor beside the landing, and a cap like the captain’s. 300 shells.',
  after: { title: 'The landing is open', task: 'Anybody can get on now. You can still move the furniture.' },
});

/* ---------- What stays ---------- */
const is = (key: string, value: unknown) => (s: Readonly<GameState>) => s.facts[key] === value, there = () => SITE, been = (s: Readonly<GameState>) => typeof s.facts['landing.trip'] === 'string';
smallTalk(
  { id: 'landing-whistle', who: 'oda', lines: ['I’ve brought the whistle.', 'What’s it for today?', 'Morale.'], when: (s) => typeof s.facts['landing.way'] === 'string' },
  { id: 'landing-plank', who: 'noor', lines: ['They want the plank back.', 'For the piano?', 'It won’t come ashore without it. It’s been playing the slow ones.'], when: is('landing.way', 'plank') },
  { id: 'landing-down', lines: ['How many steps has the landing got?', 'None now.', 'Don’t tell the man. He’ll want to check.'], when: is('landing.way', 'down') },
  { id: 'landing-in', lines: ['I missed the ferry.', 'Were you late?', 'I was early. Then I was comfortable.'], when: is('landing.wait', 'in') },
  { id: 'landing-out', who: 'pip', lines: ['The heron was nine minutes late.', 'Did you tell it?', 'I wrote it down where it could see.'], when: is('landing.wait', 'out') },
  { id: 'landing-buns', who: 'noor', lines: ['I had a queue today.', 'For the ferry?', 'It started as that.'], mood: 'happy', when: is('landing.wait', 'buns') },
  { id: 'landing-where', who: 'finn', lines: ['I’ve worked out where Oda went.', 'Where?', 'Somewhere with spoons. I’ve narrowed it down.'], when: been },
  { id: 'landing-oda', who: 'oda', to: 'finn', lines: ['You may ask me where I went.', 'Where did you go?', 'No, I don’t think I’ll say.'], mood: 'happy', when: been },
);
habits(
  { id: 'landing-buns', who: ['noor'], act: 'tea', from: 520, to: 600, house: there, when: (s) => is('landing.wait', 'buns')(s) && noorAbout(s), minutes: 60, days: (d) => d % 2 === 1 },
  { id: 'landing-heron', who: ['pip'], act: 'tea', from: 640, to: 740, house: there, when: is('landing.wait', 'out'), minutes: 45, days: (d) => d % 3 === 1 },
  { id: 'landing-snug', who: ['theo'], act: 'tea', from: 840, to: 920, house: there, when: is('landing.wait', 'in'), minutes: 45, days: (d) => d % 3 === 1 },
  { id: 'landing-oda', who: ['oda'], act: 'stroll', from: 560, to: 640, house: there, when: been, minutes: 0, days: (d) => d % 7 === 3 },
  { id: 'landing-finn', who: ['finn'], act: 'stroll', from: 1000, to: 1080, house: there, when: been, minutes: 0, days: (d) => d % 7 === 3 },
);
