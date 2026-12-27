import type { Game } from '@/core/game';
import type { ClothingLayer, GameState, House, Id, PlacedItem } from '@/core/types';
import { rooms } from '@/data/defs';
import { look } from '@/data/palette';
import { quests, sites, type Effect } from '@/quests/contracts';
import { habits, smallTalk } from '@/quests/legacy';
import { junoAshore, noorAbout } from '@/sim/street';
import { cutTo, derelict, siteOf, toSite } from '@/quests/sites';
import { answerOf, canSit, changedOutside, checklist, colourWord, freshItems, isA, isGrownBed, lookSign, noteItems, noteOutside, openTool, placeOf, remember, rested, setFacts, setVars, tally, thank, varsOf, windowsOf, worn } from '@/quests/goals';

/** One square room on a small square raft, with its top missing. Whatever it becomes, it will be tall for its width. */
const SITE = 'harbour-light', site = siteOf(SITE), series = (part: number) => ({ id: 'light', title: 'The light on the point', part, of: 3 });
sites.add({
  id: SITE, make: () => derelict({
    id: SITE, name: 'The light on the point', berth: 'p2', raft: { w: 8, d: 9, maxRooms: 4 },
    rooms: [{ id: 'base', def: 'workshop', x: 2, z: 1 }],
    exterior: { sidingLook: look('chalk', 'pebble', 'pebble'), roof: 'roof-hip', roofLook: look('slate', 'pebble', 'brick', null, { chimney: 0, pitch: 0.1 }), hullLook: look('bark', 'pebble', 'soot') },
  }),
});
const at = (resident: Id) => () => ({ house: SITE, resident });
/** Hang a borrowed lamp on a pole, wherever there is space on the deck for one. */
const hangLamp: Effect = {
  do: 'run', fn: (g) => {
    const h = site(g.store.state), l = look('sun', 'ink', 'ink');
    for (const [x, z] of [[7.2, 0.8], [0.8, 0.8], [0.8, 4], [7.2, 5], [0.8, 6], [4, 6.4]]) if (h.items['light.borrowed'] || g.store.dispatch('item.add', { house: SITE, item: { id: 'light.borrowed', def: 'floor-lamp', look: l, at: { kind: 'deck' }, x, y: 0, z, rot: 0 } }).ok) return;
  },
};

/* ---------- 1. Out since 1988 ---------- */
const ONE = 'light-1', CREW1 = ['juno', 'finn', 'noor'];
/** An upstairs room people can climb to and see out of. */
const upTop = (g: Game) => {
  const h = site(g.store.state), sim = g.services.find('sim'), up = Object.values(h.rooms).filter((r) => r.level === 1), ways = up.map((r) => sim?.canReach(h, r.id, { wheels: false }) ?? { ok: true }), open = up.filter((_, i) => ways[i].ok);
  return { any: up.length > 0, open: open.length > 0, why: ways.find((w) => !w.ok)?.why, seen: open.find((r) => windowsOf(h, r.id).length > 0) };
};
/** The downstairs room with the most glass. */
const lantern = (h: House) => Object.values(h.rooms).filter((r) => r.level === 0).map((r) => { const w = windowsOf(h, r.id); return { room: r.id, glass: w.length, sides: new Set(w).size }; }).sort((a, b) => b.glass + b.sides - a.glass - a.sides)[0];

quests.add({
  id: ONE, title: 'Out since 1988', kind: 'project', giver: 'juno', order: 21, series: series(1), visitors: CREW1,
  summary: 'Juno has a quick question about a lighthouse',
  when: (s) => s.facts['oda.home'] === true && tally(s) >= 11,
  answers: [
    { id: 'up', label: 'Build a new top floor', designed: true, legacy: 'Noor goes over to look down on things.' },
    { id: 'low', label: 'A lamp room at deck height', designed: true, legacy: 'The captain looks in as he goes by.' },
    { id: 'borrow', label: 'Borrow a lamp for now', designed: false, legacy: 'The ferry slows down for bicycles.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'See what Juno wants to know', talk: { with: 'juno', start: 'hello' }, marker: () => ({ resident: 'juno' }) },
    {
      id: 'up', phase: 1, task: 'Put a lamp room on top of the light', talk: { with: 'juno', start: 'again' }, tool: () => ({ mode: 'build', args: { house: SITE } }), marker: at('juno'),
      goal: (g) => { const q = upTop(g); return checklist([[q.any, 'Drag a room up onto the roof, and let go when it says so.'], [q.open, q.why ?? 'The stairs need some space.'], [!!q.seen, 'It needs a window, or the light can’t get out.']]); },
      then: [{ do: 'run', fn: (g) => { const r = upTop(g).seen; if (r) setVars(g, ONE, { room: rooms.get(r.def).name.toLowerCase(), bath: rooms.get(r.def).kind === 'bathroom' }); } }, { do: 'step', step: 'end' }, cutTo(SITE, CREW1)],
    },
    {
      id: 'low', phase: 1, task: 'Turn the bottom floor into a lamp room', talk: { with: 'juno', start: 'again' }, tool: () => ({ mode: 'build', args: { house: SITE } }), marker: at('juno'),
      goal: (g) => { const l = lantern(site(g.store.state)); return checklist([[l.glass >= 3, `Three windows in one downstairs room. ${l.glass} so far.`], [l.sides >= 2, 'Put glass on two sides at least, so it shows up the harbour and down.']]); },
      then: [{ do: 'run', fn: (g) => { const l = lantern(site(g.store.state)); setVars(g, ONE, { glass: l.glass, around: l.sides >= 3 }); } }, { do: 'step', step: 'end' }, cutTo(SITE, CREW1)],
    },
    { id: 'end', phase: 2, task: 'See if the ferry noticed', talk: { with: 'juno', start: 'end' }, marker: at('juno') },
  ],
  talk: [
    {
      id: 'hello', lines: [
        { who: 'juno', text: 'Quick question. That light on the point. Is it meant to be doing anything?' },
        { who: 'finn', text: 'It went out in 1988. We all thought somebody had rung somebody.' },
        { who: 'juno', text: 'We’ve been steering by Noor’s kitchen window.' },
        { who: 'noor', text: 'I had one early night. One. They ended up in Norway.', mood: 'tired' },
        { who: 'juno', text: 'So I’ve towed it in. Good walls, no top. What do we do for a lamp room?' },
      ],
      choices: [
        { id: 'up', text: 'Build a new top floor', icon: 'steps', tone: 'primary', answer: 'up', to: 'up' },
        { id: 'low', text: 'Make the bottom floor the lamp room', icon: 'window', tone: 'warm', answer: 'low', to: 'low' },
        { id: 'borrow', text: 'Borrow a lamp for now', icon: 'lamp', tone: 'plain', answer: 'borrow', to: 'borrow' },
      ],
    },
    { id: 'up', effects: [...toSite(SITE, CREW1, 'up'), openTool], lines: [
      { who: 'juno', text: 'A room on top, with a window, and some way of getting to it that isn’t me on Finn’s shoulders.' },
      { who: 'finn', text: 'We tried that. We don’t discuss it.' },
    ] },
    { id: 'low', effects: [...toSite(SITE, CREW1, 'low'), openTool], lines: [
      { who: 'juno', text: 'Suits me. It doesn’t have to be tall. It has to be seen. Three windows, and not all looking the same way.' },
      { who: 'noor', text: 'Will people be able to see in? I’m asking for people who eat standing up.' },
    ] },
    { id: 'borrow', effects: [...toSite(SITE, CREW1, 'end', hangLamp), cutTo(SITE, CREW1)], lines: [
      { who: 'finn', text: 'There’s the lamp off my bicycle.' },
      { who: 'juno', text: 'Where’s the bicycle?' },
      { who: 'finn', text: 'In the harbour. The lamp’s the part I got back.' },
      { who: 'juno', text: '…From the water it’ll look like a bicycle coming at us. You know what? I’d slow down for that.', mood: 'happy' },
    ] },
    { id: 'again', lines: [{ who: 'juno', text: 'Captain says take your time. He says it with his eyes shut, mind. How’s my lamp room?' }], choices: [
      { id: 'on', text: 'Going up nicely', icon: 'hammer', tone: 'primary', effects: [openTool] },
      { id: 'up', text: 'Let’s build on top instead', icon: 'steps', tone: 'warm', when: (s) => answerOf(s, ONE) !== 'up', answer: 'up', to: 'up' },
      { id: 'low', text: 'Let’s use the bottom floor instead', icon: 'window', tone: 'warm', when: (s) => answerOf(s, ONE) !== 'low', answer: 'low', to: 'low' },
      { id: 'borrow', text: 'Has anybody got a lamp?', icon: 'lamp', tone: 'plain', answer: 'borrow', to: 'borrow' },
    ] },
    { id: 'end', lines: [], go: (s) => { const v = varsOf(s, ONE), a = answerOf(s, ONE) ?? 'borrow'; return a === 'up' ? (v.bath ? 'up-bath' : 'up-room') : a === 'low' ? (v.around ? 'low-around' : 'low-glass') : 'end-borrow'; } },
    { id: 'up-room', to: 'bye', lines: [
      { who: 'juno', text: 'There’s an upstairs. I ran up it. Then I ran down, to check it goes both ways.', mood: 'happy' },
      { who: 'noor', text: 'A {room}, up there. If it were mine I’d never come down, and nobody would get any buns.' },
    ] },
    { id: 'up-bath', to: 'bye', lines: [
      { who: 'finn', text: 'It’s a bathroom. With a lovely view of the ferry.', mood: 'happy' },
      { who: 'juno', text: 'And the ferry’ll have a lovely view of it. Shut the blind, or they’ll steer for you, Finn.' },
    ] },
    { id: 'low-around', to: 'bye', lines: [{ who: 'juno', text: 'Glass on every side that matters. I waved from the wheelhouse and Noor waved back with a sandwich.', mood: 'happy' }] },
    { id: 'low-glass', to: 'bye', lines: [{ who: 'juno', text: '{glass} windows. You can see right in from the ferry. The captain says there’s a cobweb.', mood: 'happy' }] },
    { id: 'end-borrow', to: 'bye', lines: [{ who: 'juno', text: 'I’ve tied it to a pole. The captain rang his bell at it and waited for it to pass. Nicest he’s ever been.', mood: 'happy' }] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, ONE, { 'light.room': answerOf(g.store.state, ONE) ?? 'borrow' }) }, thank(ONE, 'juno', 10), thank(ONE, 'finn', 6), thank(ONE, 'noor', 4)], lines: [
      { who: 'noor', text: 'So can I have an early night?' },
      { who: 'juno', text: 'Not yet. It wants real lamps in, and a coat of paint. First we’ve all got to fall out about the colour.' },
    ] },
  ],
  rewards: [{ do: 'unlock', key: 'item:telescope' }, { do: 'give', def: 'telescope' }, { do: 'shells', amount: 150 }],
  rewardText: 'A telescope, in your chest, and more to be had. 150 shells from a whip-round on the ferry.',
});

/* ---------- 2. What colour is safe? ---------- */
const TWO = 'light-2', CREW2 = ['juno', 'finn', 'wren', 'oda'];
const REDS = ['red', 'brick', 'wine', 'coral', 'orange'], WHITES = ['white', 'chalk', 'cream'];
const wallWord = (s: Readonly<GameState>): string => colourWord(site(s).exterior.sidingLook.c[0]);
/** What everybody else on the water has already got on their walls. */
const taken = (s: Readonly<GameState>): string[] => [...new Set(Object.values(s.houses).filter((h) => h.id !== SITE).map((h) => colourWord(h.exterior.sidingLook.c[0])))];
/** New lamps by room, counting only rooms the light can get out of. */
const lamps = (s: Readonly<GameState>): PlacedItem[] => {
  const h = site(s), lit = freshItems(s, TWO, h).filter((i) => isA(i, 'lights') && i.at.kind === 'room' && windowsOf(h, placeOf(i)).length > 0);
  return Object.keys(h.rooms).map((r) => lit.filter((i) => placeOf(i) === r)).sort((a, b) => b.length - a.length)[0] ?? [];
};
const notes2 = [noteOutside(TWO, site), noteItems(TWO, site)];
const count = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

quests.add({
  id: TWO, title: 'What colour is safe?', kind: 'project', giver: 'juno', order: 22, series: series(2), visitors: CREW2,
  summary: 'Everybody has an opinion about the light',
  when: (s) => rested(s, ONE, 2),
  answers: [
    { id: 'proper', label: 'Red and white, like a proper one', designed: true, legacy: 'Finn says “ah, a lighthouse” each time.' },
    { id: 'own', label: 'A colour nobody else has', designed: true, legacy: 'The captain steers by its colour.' },
    { id: 'vote', label: 'Let them all vote', designed: false, legacy: 'It is everybody’s second favourite.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Hear everybody out, briefly', talk: { with: 'juno', start: 'hello' }, marker: () => ({ resident: 'juno' }) },
    {
      id: 'proper', phase: 1, task: 'Paint the light red and white', talk: { with: 'juno', start: 'again' }, tool: () => ({ mode: 'build', args: { house: SITE } }), marker: at('juno'),
      goal: (g) => { const s = g.store.state, l = site(s).exterior.sidingLook; return checklist([[changedOutside(s, TWO, site(s), 'siding') && l.c.some((c) => REDS.includes(c)), 'Paint the outside walls, or their trim, a good red.'], [l.c.some((c) => WHITES.includes(c)), 'And the other part white, so it shows by day.']]); },
      then: [{ do: 'step', step: 'lamps' }],
    },
    {
      id: 'own', phase: 1, task: 'Paint it a colour no other house has', talk: { with: 'juno', start: 'again' }, tool: () => ({ mode: 'build', args: { house: SITE } }), marker: at('juno'),
      goal: (g) => {
        const s = g.store.state, gone = taken(s), w = wallWord(s);
        return checklist([[changedOutside(s, TWO, site(s), 'siding'), `Paint the outside walls. Already taken: ${gone.join(', ')}.`], [!gone.includes(w), `Somebody’s house is ${w} already. Try another.`], [!['grey', 'black', 'dark'].includes(w), 'Brighter than that. Fog is grey, and night’s the other one.']]);
      },
      then: [{ do: 'step', step: 'lamps' }],
    },
    {
      id: 'lamps', phase: 1, task: 'Now give it something to shine with', talk: { with: 'juno', start: 'again-lamps' }, tool: () => ({ mode: 'decorate', args: { house: SITE } }), marker: at('juno'),
      goal: (g) => { const n = lamps(g.store.state).length; return { done: n >= 2, progress: Math.min(1, n / 2), hint: `Two new lamps, together in a room with a window. ${n} so far.` }; },
      then: [{ do: 'run', fn: (g) => { const l = lamps(g.store.state); setVars(g, TWO, { colour: wallWord(g.store.state), lamps: count[l.length] ?? 'a great many', many: l.length >= 4, glow: colourWord(l[0].look.c[0]) }); } }, { do: 'step', step: 'end' }, cutTo(SITE, CREW2)],
    },
    { id: 'end', phase: 2, task: 'Ask how it looks from the water', talk: { with: 'juno', start: 'end' }, marker: at('juno') },
  ],
  talk: [
    {
      id: 'hello', lines: [
        { who: 'juno', text: 'When it’s lit, this light can be seen for nine miles. So that’s nine miles of people with an opinion.' },
        { who: 'wren', text: 'Red. I look wonderful next to red.' },
        { who: 'finn', text: 'It should be red and white. Otherwise ships think it’s a house, and pop in.' },
        { who: 'oda', text: 'I can see it from my bed. I’m not asking for a say. I’m just mentioning the bed.' },
        { who: 'juno', text: 'I only need to be able to tell it from the chip shop. What colour?' },
      ],
      choices: [
        { id: 'proper', text: 'Red and white, like a proper one', icon: 'flag', tone: 'primary', answer: 'proper', to: 'proper' },
        { id: 'own', text: 'A colour nobody else has', icon: 'brush', tone: 'warm', answer: 'own', to: 'own' },
        { id: 'vote', text: 'Let them all vote', icon: 'person', tone: 'plain', answer: 'vote', to: 'vote' },
      ],
    },
    { id: 'proper', effects: [...toSite(SITE, CREW2, 'proper', ...notes2), openTool], lines: [
      { who: 'finn', text: 'Good. Then a ship comes round the point and says, ah, a lighthouse. That’s all anybody wants.', mood: 'happy' },
      { who: 'juno', text: 'Paint first. Then lamps. I’ve seen people do it the other way round, and the lamps come out red.' },
    ] },
    { id: 'own', effects: [...toSite(SITE, CREW2, 'own', ...notes2), openTool], lines: [
      { who: 'juno', text: 'So I can shout one word at the captain, and there’s only one thing it could mean. Yes. Paint first, then lamps.', mood: 'happy' },
      { who: 'wren', text: 'Nobody else has it? I’ll want a dress in that by Friday.' },
    ] },
    { id: 'vote', effects: [...toSite(SITE, CREW2, 'end', ...notes2, { do: 'run', fn: (g) => void g.store.dispatch('sim.write', { apply: (d) => { d.houses[SITE].exterior.sidingLook = look('white'); } }) }, hangLamp), cutTo(SITE, CREW2)], lines: [
      { who: 'juno', text: 'Right. That’s one vote each for your own front doors.' },
      { who: 'oda', text: 'I’d have settled for white.' },
      { who: 'finn', text: 'I put white second.' },
      { who: 'wren', text: 'Everybody put white second. White’s won, and nobody likes it.', mood: 'surprised' },
    ] },
    { id: 'again', lines: [{ who: 'juno', text: 'Wren’s holding things up against it and squinting. Mostly themself. How’s the paint?' }], choices: [
      { id: 'on', text: 'Still wet', icon: 'brush', tone: 'primary', effects: [openTool] },
      { id: 'proper', text: 'Let’s go red and white', icon: 'flag', tone: 'warm', when: (s) => answerOf(s, TWO) !== 'proper', answer: 'proper', to: 'proper' },
      { id: 'own', text: 'Let’s find it its own colour', icon: 'brush', tone: 'warm', when: (s) => answerOf(s, TWO) !== 'own', answer: 'own', to: 'own' },
      { id: 'vote', text: 'Let’s put it to a vote', icon: 'person', tone: 'plain', answer: 'vote', to: 'vote' },
    ] },
    { id: 'again-lamps', lines: [{ who: 'juno', text: 'Walls are done. At night, though, it’s a very smart dark thing in the dark. How are the lamps?' }], choices: [
      { id: 'on', text: 'Nearly glowing', icon: 'lamp', tone: 'primary', effects: [openTool] },
      { id: 'paint', text: 'I’m not sure about the walls', icon: 'brush', tone: 'warm', to: 'again' },
    ] },
    { id: 'end', lines: [], go: (s) => `end-${answerOf(s, TWO) ?? 'vote'}` },
    { id: 'end-proper', go: (s) => (varsOf(s, TWO).many ? 'lamps-many' : 'lamps-few'), lines: [{ who: 'finn', text: 'A ship came round at six. She slowed right down, and didn’t pop in. I’ve waited years to not be visited like that.', mood: 'happy' }] },
    { id: 'end-own', go: (s) => (varsOf(s, TWO).many ? 'lamps-many' : 'lamps-few'), lines: [{ who: 'juno', text: 'I told the captain, steer for the {colour} one. He said, the what? Then we came round the point and he said, oh.', mood: 'happy' }] },
    { id: 'lamps-many', to: 'bye', lines: [{ who: 'oda', text: 'And {lamps} lamps. I can read in bed by it, through the curtains, with my eyes shut.' }] },
    { id: 'lamps-few', to: 'bye', lines: [{ who: 'oda', text: 'It’s a kind sort of {glow}. I’ve had the bed moved six inches, so that it lands on the small owl.' }] },
    { id: 'end-vote', to: 'bye', lines: [{ who: 'juno', text: 'White, with the ferry’s spare lamp on. It looks as if somebody’s left a fridge open. You really can’t miss it.', mood: 'happy' }] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, TWO, { 'light.look': answerOf(g.store.state, TWO) ?? 'vote', 'light.colour': wallWord(g.store.state) }) }, thank(TWO, 'juno', 8), thank(TWO, 'finn', 6), thank(TWO, 'wren', 4), thank(TWO, 'oda', 4)], lines: [
      { who: 'juno', text: 'The ferry line says thanks for not being Norway. They’ve sent raft. Enough for eight rooms. It’s off a bigger ferry.' },
      { who: 'wren', text: 'I’ve asked them for a small one of my own. To stand next to.' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 180 }, { do: 'raft', rooms: 8 }, { do: 'unlock', key: 'clothing:hat-souwester' }],
  rewardText: 'Room on your raft for eight rooms, and a sou’wester for the view from it. 180 shells.',
});

/* ---------- 3. Lighting it ---------- */
const THREE = 'light-3', CREW3 = ['juno', 'finn', 'oda'], UNIFORM: ClothingLayer[] = ['coat', 'hat', 'scarf', 'dress', 'top'];
/** How far along the best keeper's room is. */
const quarters = (s: Readonly<GameState>) => {
  const h = site(s), l = freshItems(s, THREE, h);
  return Object.keys(h.rooms).map((r) => { const q = l.filter((i) => placeOf(i) === r); return { bed: q.find(isGrownBed), seat: q.some((i) => canSit(i) && !isGrownBed(i)), view: q.some((i) => isA(i, 'walls', 'clutter', 'plants', 'fun')) }; })
    .sort((a, b) => Number(!!b.bed) * 4 + Number(b.seat) + Number(b.view) - Number(!!a.bed) * 4 - Number(a.seat) - Number(a.view))[0];
};
const wearing = (s: Readonly<GameState>, who: Id, l: ClothingLayer): string => { const w = worn(s, who, l); return w ? `${w.def}/${lookSign(w.look)}` : 'none'; };
const kit = (s: Readonly<GameState>, who: Id): string => UNIFORM.map((l) => `${l}=${wearing(s, who, l)}`).join('|');
/** Something new that both of them have on, whether or not it is the same colour yet. */
const uniform = (s: Readonly<GameState>) => {
  const was = (who: Id) => String(varsOf(s, THREE)[`kit.${who}`] ?? '').split('|');
  const same = UNIFORM.filter((l) => worn(s, 'juno', l) && worn(s, 'juno', l)!.def === worn(s, 'finn', l)?.def && ['juno', 'finn'].some((w) => !was(w).includes(`${l}=${wearing(s, w, l)}`)));
  return { same: same.length > 0, match: same.find((l) => worn(s, 'juno', l)!.look.c[0] === worn(s, 'finn', l)!.look.c[0]) };
};
const notes3 = [noteItems(THREE, site), remember(THREE, 'kit.juno', (s) => kit(s, 'juno')), remember(THREE, 'kit.finn', (s) => kit(s, 'finn'))];

quests.add({
  id: THREE, title: 'Lighting it', kind: 'project', giver: 'juno', order: 23, series: series(3), visitors: CREW3,
  summary: 'It turns out somebody has to switch it on',
  when: (s) => rested(s, TWO, 2),
  answers: [
    { id: 'room', label: 'A room for whoever’s turn it is', designed: true, legacy: 'Somebody is always asleep there, on duty.' },
    { id: 'rota', label: 'A rota, with a uniform', designed: true, legacy: 'Juno and Finn are one very old sailor.' },
    { id: 'finn', label: 'Finn was going to be up anyway', designed: false, legacy: 'Finn is a keeper. He sleeps better now.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Juno what she’s only just been told', talk: { with: 'juno', start: 'hello' }, marker: () => ({ resident: 'juno' }) },
    {
      id: 'room', phase: 1, task: 'Fit out a room for the keeper', talk: { with: 'juno', start: 'again' }, tool: () => ({ mode: 'decorate', args: { house: SITE } }), marker: at('juno'),
      goal: (g) => { const q = quarters(g.store.state); return checklist([[!!q.bed, 'A bed that a grown-up fits in.'], [q.seat, 'A chair in the same room, for the hours they’re awake.'], [q.view, 'And something to look at: a picture, a plant, a telly or a book.']]); },
      then: [{ do: 'run', fn: (g) => setVars(g, THREE, { colour: colourWord(quarters(g.store.state).bed!.look.c[0]) }) }, { do: 'step', step: 'end' }, cutTo(SITE, CREW3)],
    },
    {
      id: 'rota', phase: 1, task: 'Put Juno and Finn in the same uniform', talk: { with: 'juno', start: 'again' }, tool: (s) => ({ mode: 'dress', args: { resident: varsOf(s, THREE)['kit.finn'] === kit(s, 'finn') ? 'finn' : 'juno' } }), marker: at('juno'),
      goal: (g) => { const q = uniform(g.store.state); return checklist([[q.same, 'Give them both the same thing to wear: the same coat, top, dress, hat or scarf.'], [!!q.match, 'Now make the two of them the same colour.']]); },
      then: [{ do: 'run', fn: (g) => { const s = g.store.state, l = uniform(s).match!; setVars(g, THREE, { thing: l, colour: colourWord(worn(s, 'juno', l)!.look.c[0]) }); } }, { do: 'step', step: 'end' }, cutTo(SITE, CREW3)],
    },
    { id: 'end', phase: 2, task: 'Ask Juno how the first night went', talk: { with: 'juno', start: 'end' }, marker: at('juno') },
  ],
  talk: [
    {
      id: 'hello', lines: [
        { who: 'juno', text: 'Did you know somebody has to light it? Every night? In person? Nobody told me that bit.' },
        { who: 'finn', text: 'There used to be a keeper. He retired in 1988. That’s what we all thought somebody had rung somebody about.' },
        { who: 'oda', text: 'I rang. I’m still on hold.' },
        { who: 'juno', text: 'So who’s going to keep it?' },
      ],
      choices: [
        { id: 'room', text: 'Whoever’s turn it is can live there', icon: 'bed', tone: 'primary', answer: 'room', to: 'room' },
        { id: 'rota', text: 'You two, on a rota, in a uniform', icon: 'tee', tone: 'warm', answer: 'rota', to: 'rota' },
        { id: 'finn', text: 'Who’s awake at night anyway?', icon: 'person', tone: 'plain', answer: 'finn', to: 'finn' },
      ],
    },
    { id: 'room', effects: [...toSite(SITE, CREW3, 'room', ...notes3), openTool], lines: [{ who: 'juno', text: 'Then it’ll want a bed. And a chair, for the part of the night when you’re not allowed the bed.' }, { who: 'oda', text: 'And something to look at. The sea’s very good, but at night it’s mostly rumour.' }] },
    { id: 'rota', effects: [...toSite(SITE, CREW3, 'rota', ...notes3), openTool], lines: [{ who: 'juno', text: 'Same clothes, same colour. Then the ships won’t notice when we swap over.', mood: 'happy' }, { who: 'finn', text: 'I’m told I’ve the shoulders for a uniform. I was told in 1966.' }] },
    { id: 'finn', effects: [...toSite(SITE, CREW3, 'end', ...notes3), cutTo(SITE, CREW3)], lines: [
      { who: 'finn', text: 'I’m only up because I’m thinking.' },
      { who: 'juno', text: 'Could you think next to a switch?' },
      { who: 'finn', text: '…I could. I’ve been hoping somebody’d ask, as it happens. Since 1988.', mood: 'happy' },
    ] },
    { id: 'again', lines: [{ who: 'juno', text: 'I’m holding the switch down with my foot, so don’t rush. Well, rush a bit. How are we doing?' }], choices: [
      { id: 'on', text: 'Nearly ready for dusk', icon: 'star', tone: 'primary', effects: [openTool] },
      { id: 'room', text: 'Let’s make a keeper’s room', icon: 'bed', tone: 'warm', when: (s) => answerOf(s, THREE) !== 'room', answer: 'room', to: 'room' },
      { id: 'rota', text: 'Let’s try a uniform', icon: 'tee', tone: 'warm', when: (s) => answerOf(s, THREE) !== 'rota', answer: 'rota', to: 'rota' },
      { id: 'finn', text: 'Finn, do you sleep much?', icon: 'person', tone: 'plain', answer: 'finn', to: 'finn' },
    ] },
    { id: 'end', lines: [], go: (s) => `end-${answerOf(s, THREE) ?? 'finn'}` },
    { id: 'end-room', to: 'phone', lines: [{ who: 'juno', text: 'I took the first watch. I lay on that {colour} bed for one minute, and it was morning. The light managed without me. Don’t tell it.', mood: 'happy' }] },
    { id: 'end-rota', to: 'phone', lines: [{ who: 'finn', text: 'Juno went off at midnight and I came on. Same {colour} {thing}. The captain said she’d aged, but he put it kindly.', mood: 'happy' }] },
    { id: 'end-finn', to: 'phone', lines: [{ who: 'finn', text: 'I lit it at dusk, sat beside it, and put it out at six. It’s what I did before, with a light. I slept till noon.', mood: 'happy' }] },
    { id: 'phone', to: 'bye', lines: [
      { who: 'oda', text: 'The harbour office picked up this morning. They say the light on the point appears to be out.' },
      { who: 'juno', text: 'What did you tell them?', mood: 'surprised' },
      { who: 'oda', text: 'I said I’d hold.' },
    ] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, THREE, { 'light.keeper': answerOf(g.store.state, THREE) ?? 'finn' }) }, thank(THREE, 'juno', 12), thank(THREE, 'finn', 10), thank(THREE, 'oda', 4)], lines: [
      { who: 'juno', text: 'There’s good deep water beside it, and now you can see it. Somebody could tie up there. I’ve said you’ll know who.' },
      { who: 'finn', text: 'It’s nearly dusk. I’ll just go and stand near it.' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 300 }, { do: 'unlock', key: 'berth:light-side' }],
  rewardText: 'A new place to moor beside the light. 300 shells.',
  after: { title: 'The light is lit', task: 'Have a look at it after dark. You can still change anything.' },
});

/* ---------- What stays ---------- */
const is = (key: string, value: unknown) => (s: Readonly<GameState>) => s.facts[key] === value, there = () => SITE;
smallTalk(
  { id: 'light-up', who: 'noor', lines: ['I went up the light.', 'What can you see?', 'My own chimney. It needs sweeping.'], when: is('light.room', 'up') },
  { id: 'light-low', lines: ['The captain can see into the light.', 'What’s he looking at?', 'The cobweb. Noor’s been in with a duster, and now he misses it.'], when: is('light.room', 'low') },
  { id: 'light-borrow', who: 'finn', lines: ['I found the bell.', 'What bell?', 'Off the bicycle. It’s coming back in stages.'], when: is('light.room', 'borrow') },
  { id: 'light-proper', who: 'finn', lines: ['Ah. A lighthouse.', 'You say that every time.', 'That’s how you know it’s working.'], when: is('light.look', 'proper') },
  { id: 'light-own', lines: ['Which way’s the light?', 'It’s the one that isn’t a normal colour.', 'Oh yes. There it is.'], when: is('light.look', 'own') },
  { id: 'light-vote', who: 'wren', lines: ['I want a recount.', 'About the light?', 'White cannot simply win by being everyone’s aunt.'], when: is('light.look', 'vote') },
  { id: 'light-hold', who: 'oda', lines: ['They’ve started playing me music.', 'Who has?', 'The harbour office. I may stay on the line.'], when: (s) => typeof s.facts['light.keeper'] === 'string' },
  { id: 'light-night', who: 'noor', lines: ['I had an early night.', 'And the ferry?', 'It went exactly where it was going.'], mood: 'happy', when: (s) => typeof s.facts['light.keeper'] === 'string' },
  { id: 'light-finn', who: 'finn', lines: ['Can’t stop. It’s nearly dusk.', 'It’s four o’clock.', 'It creeps up on you.'], from: 900, until: 1080, when: is('light.keeper', 'finn') },
);
habits(
  { id: 'light-keeper', who: ['finn'], act: 'tea', from: 1100, to: 1180, house: there, when: (s) => s.facts['light.keeper'] === 'finn' || s.facts['light.keeper'] === 'rota', minutes: 90, days: (d) => d % 2 === 0 },
  { id: 'light-turns', who: ['noor'], act: 'tea', from: 1080, to: 1170, house: there, when: (s) => is('light.keeper', 'room')(s) && noorAbout(s, true), minutes: 90, days: (d) => d % 3 === 0 },
  { id: 'light-juno', who: ['juno'], act: 'tea', from: 1080, to: 1170, house: there, when: (s) => is('light.keeper', 'room')(s) && junoAshore(s), minutes: 90, days: (d) => d % 3 === 0 },
  { id: 'light-look', who: ['noor'], act: 'stroll', from: 900, to: 1000, house: there, when: (s) => is('light.room', 'up')(s) && noorAbout(s), minutes: 0, days: (d) => d % 4 === 1 },
);
