import type { Game } from '@/core/game';
import type { ClothingLayer, GameState, House, PlacedItem } from '@/core/types';
import { rooms } from '@/data/defs';
import { quests } from '@/quests/contracts';
import { answerOf, checklist, colourWord, freshItems, freshRooms, hasTag, homeOf, inPlace, isA, livesHere, near, noteItems, noteRooms, openTool, setFacts, setVars, thank, varsOf, outfitOf } from '@/quests/goals';
import { habits, smallTalk } from '@/quests/legacy';

const ID = 'mara-bench';
const NEUTRAL = new Set('white chalk pebble slate ink soot cream oak walnut bark sand'.split(' '));
const isBench = (i: PlacedItem) => hasTag(i, 'workshop') || i.def.startsWith('workbench');
const bulb = (h: House, i: PlacedItem) => near(h, i, 1.9).some((o) => isA(o, 'lights'));
const benches = (s: Readonly<GameState>) => { const h = homeOf(s); return freshItems(s, ID, h).filter(isBench).sort((a, b) => Number(bulb(h, b)) - Number(bulb(h, a))); };
/** The colours she is wearing at the moment, leaving out the ones that are nobody's in particular. */
const hers = (s: Readonly<GameState>): string[] => {
  const o = outfitOf(s, 'mara'), worn = [...new Set((['top', 'dress', 'coat', 'legs', 'hat', 'scarf'] as ClothingLayer[]).flatMap((l) => (o[l] ? [o[l]!.look.c[0]] : [])))], own = worn.filter((c) => !NEUTRAL.has(c));
  return own.length ? own : worn;
};
const inWords = (s: Readonly<GameState>) => [...new Set(hers(s).map(colourWord))].join(' or ');
/** Rooms with a workbench in, and how many new things there are in one of her colours. New walls and floors count too. */
const corners = (s: Readonly<GameState>) => {
  const h = homeOf(s), fresh = new Set(freshItems(s, ID, h).map((i) => i.id)), restyled = new Set(freshRooms(s, ID, h).map((r) => r.id));
  return Object.values(h.rooms).filter((r) => inPlace(h, r.id).some(isBench)).flatMap((room) => hers(s).map((colour) => ({
    room, colour, count: inPlace(h, room.id).filter((i) => fresh.has(i.id) && i.look.c.includes(colour)).length + (restyled.has(room.id) ? [room.wall, room.floor].filter((l) => l.c[0] === colour).length : 0),
  }))).sort((a, b) => b.count - a.count);
};
const ended = (...how: string[]) => (s: GameState) => how.includes(String(s.facts[`${ID}.end`]));

quests.add({
  id: ID, title: 'One forearm out', kind: 'favour', giver: 'mara', order: 13,
  summary: 'Mara is measuring the kitchen with her arm',
  when: (s) => s.facts['oda.home'] === true && livesHere(s, 'mara') && Object.values(s.residents).filter((r) => r.home === s.player.house).length > 1,
  answers: [
    { id: 'bench', label: 'A proper bench with a light', designed: true, legacy: 'People keep coming to read by Mara’s lamp.' },
    { id: 'corner', label: 'A workshop in her colours', designed: true, legacy: 'Mara knows where the pliers are.' },
    { id: 'ear', label: 'Look behind her ear', designed: false, legacy: 'Everyone checks Mara’s ears first now.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Hold still while Mara measures you', talk: { with: 'mara', start: 'hello' }, marker: () => ({ resident: 'mara' }) },
    {
      id: 'bench', phase: 1, task: 'Get Mara a proper workbench, with a light', talk: { with: 'mara', start: 'again' }, tool: () => ({ mode: 'decorate' }),
      goal: (game) => { const s = game.store.state, b = benches(s)[0]; return checklist([[!!b, 'A workbench. She’s been using the bath.'], [!!b && bulb(homeOf(s), b), 'A light right next to it, so she can see which end of the hammer is which.']]); },
      then: [{ do: 'run', fn: (g) => { const b = benches(g.store.state)[0]; setVars(g, ID, { deck: b?.at.kind === 'deck' }); } }, { do: 'step', step: 'end' }],
    },
    {
      id: 'corner', phase: 1, task: 'Make Mara a workshop, or a corner of one, in her colours', talk: { with: 'mara', start: 'again' }, tool: () => ({ mode: 'decorate' }),
      goal: (game) => {
        const s = game.store.state, c = corners(s)[0];
        return checklist([[!!c, 'It starts with a workbench, indoors.'], [(c?.count ?? 0) >= 2, `Now make it hers. New or repainted things in ${inWords(s)}: the bench, a stool, a rug. ${c?.count ?? 0} of three so far.`], [(c?.count ?? 0) >= 3, `One more thing in ${c ? colourWord(c.colour) : 'her colour'}. Walls and floors count.`]]);
      },
      then: [{ do: 'run', fn: (g) => { const c = corners(g.store.state)[0]; if (c) setVars(g, ID, { colour: colourWord(c.colour), whole: rooms.get(c.room.def).kind === 'workshop' }); } }, { do: 'step', step: 'end' }],
    },
    { id: 'end', phase: 2, task: 'See how Mara is measuring up', talk: { with: 'mara', start: 'end' }, marker: () => ({ resident: 'mara' }) },
  ],
  talk: [
    {
      id: 'hello', effects: [noteItems(ID), noteRooms(ID)], lines: [
        { who: 'mara', text: 'Hold still. You’re about four and a quarter.' },
        { who: 'player', text: 'Four and a quarter what?', mood: 'surprised' },
        { who: 'mara', text: 'Of these. I’ve lost the tape measure, so I’m using my forearm. The new shelf’s come out one forearm too long.' },
        { who: 'mara', text: 'It’s a lovely shelf. Some of it’s just in the bathroom.' },
      ],
      choices: [
        { id: 'bench', text: 'You need a proper bench', icon: 'hammer', tone: 'primary', answer: 'bench', to: 'bench' },
        { id: 'corner', text: 'You need a workshop that’s all yours', icon: 'home', tone: 'warm', answer: 'corner', to: 'corner' },
        { id: 'ear', text: 'Mara. It’s behind your ear', icon: 'person', tone: 'plain', answer: 'ear', to: 'ear' },
      ],
    },
    { id: 'bench', effects: [{ do: 'step', step: 'bench' }, openTool], lines: [{ who: 'mara', text: 'With a light? So I’d see what I was doing? I’ve been going by sound.', mood: 'happy' }] },
    { id: 'corner', effects: [{ do: 'step', step: 'corner' }, openTool], lines: [{ who: 'mara', text: 'A workshop? Mine? I could put something down, and go away, and it’d still be there?', mood: 'surprised' }, { who: 'mara', text: 'Do it in my colours. Then if I get lost I’ll know when I’m back.' }] },
    { id: 'ear', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'mara', text: 'It’s not behind my ear. I’d know. It’s my ear.' },
      { who: 'player', text: 'The other one.' },
      { who: 'mara', text: '…How long has that been there?', mood: 'surprised' },
      { who: 'player', text: 'You’ve slept in it.' },
    ] },
    { id: 'again', lines: [{ who: 'mara', text: 'I’ve done the cooker in hands. It’s a small horse. How’s yours going?' }], choices: [
      { id: 'on', text: 'It’s taking shape', icon: 'hammer', tone: 'primary', effects: [openTool] },
      { id: 'bench', text: 'Let’s just get you a good bench', icon: 'hammer', tone: 'warm', when: (s) => answerOf(s, ID) !== 'bench', answer: 'bench', to: 'bench' },
      { id: 'corner', text: 'Let’s make you a workshop instead', icon: 'home', tone: 'warm', when: (s) => answerOf(s, ID) !== 'corner', answer: 'corner', to: 'corner' },
      { id: 'ear', text: 'Hold still. What’s that behind your ear?', icon: 'person', tone: 'plain', answer: 'ear', to: 'ear' },
    ] },
    { id: 'end', lines: [], go: (s) => { const v = varsOf(s, ID), a = answerOf(s, ID) ?? 'ear'; return a === 'corner' ? (v.whole ? 'corner-whole' : 'corner-part') : `end-${a}`; } },
    { id: 'end-bench', lines: [{ who: 'mara', text: 'You could land a boat on that. I put a screw down on it, and ten minutes later it was still a screw.', mood: 'happy' }], go: (s) => (varsOf(s, ID).deck ? 'bench-deck' : 'bench-in') },
    { id: 'bench-deck', to: 'tape', lines: [{ who: 'mara', text: 'And out here the gulls get the sawdust. They’ve started on something. I think it’s an extension.' }] },
    { id: 'bench-in', to: 'tape', lines: [{ who: 'mara', text: 'People keep coming in to read by my light. I’ve put up a sign. Nobody’s read it, but it’s dead level.' }] },
    { id: 'corner-whole', to: 'corner-last', lines: [{ who: 'mara', text: 'A whole workshop. I went in and shut the door. Then I had to open it again, to come and tell you.', mood: 'happy' }] },
    { id: 'corner-part', to: 'corner-last', lines: [{ who: 'mara', text: 'It’s got my {colour} in it. I walked in and thought, oh, I like whoever works here.', mood: 'happy' }] },
    { id: 'corner-last', to: 'tape', lines: [{ who: 'mara', text: 'I’ve hung the hammers up in order of how much I like them. Don’t tell the end one.' }] },
    // What became of the tape, unless it had been on her head all along.
    { id: 'tape', to: 'bye', lines: [
      { who: 'ellis', text: 'Is this yours, Mara? I’ve been using it as a bookmark. I’m on one metre forty.' },
      { who: 'mara', text: 'You’re nearly at the good bit.', mood: 'happy' },
    ] },
    { id: 'end-ear', to: 'bye', lines: [{ who: 'mara', text: 'I’ve been right through my hair now, to be on the safe side. Two pencils, a hinge and your spoon.', mood: 'happy' }] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, ID, { [`${ID}.end`]: answerOf(g.store.state, ID) ?? 'ear' }) }, thank(ID, 'mara', 10)], lines: [
      { who: 'mara', text: 'Anyway, I’ve measured the shelf again, properly. It’s perfect. It’s the wall that’s one forearm out.' },
      { who: 'mara', text: 'So have some board and batten, for the outside. You can hide any amount of wall behind that. I have.' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 80 }, { do: 'unlock', key: 'siding:siding-batten' }],
  rewardText: 'Mara’s board and batten for the outside walls. 80 shells.',
});

smallTalk(
  { id: 'bench-lamp', who: 'mara', lines: ['Somebody’s left a book on my workbench.', 'Is it in the way?', 'It’s holding the glue down. It can stay.'], when: ended('bench') },
  { id: 'bench-corner', who: 'mara', lines: ['I put the pliers down yesterday.', 'And?', 'They were there. I had to have a sit down.'], when: ended('corner'), mood: 'happy' },
  { id: 'bench-ear', who: 'mara', lines: ['Have you seen my pencil?', 'Which ear have you tried?', 'I’m not falling for that again.'], when: ended('ear') },
);
habits({ id: 'bench-gossip', who: ['theo'], act: 'tea', from: 830, to: 900, house: (s) => s.player.house, when: ended('bench', 'corner'), minutes: 40, days: (d) => d % 6 === 3 });
