import type { Game } from '@/core/game';
import type { GameState, Room } from '@/core/types';
import { rooms } from '@/data/defs';
import { quests } from '@/quests/contracts';
import { answerOf, checklist, colourWord, homeOf, livesHere, openTool, remember, setFacts, setVars, thank, varsOf } from '@/quests/goals';
import { smallTalk } from '@/quests/legacy';

const ID = 'mara-stairs', END = `${ID}.end`;
const CALLED: Partial<Record<string, string>> = { living: 'living room', dining: 'dining room', garden: 'garden room', games: 'games room' };
const upstairs = (s: Readonly<GameState>): Room[] => Object.values(homeOf(s).rooms).filter((r) => r.level === 1);
const spot = (r: Room) => `${r.id}@${r.x},${r.z}`;
/** Rooms on the first floor that have been built, or moved, since she asked. */
const lookouts = (s: Readonly<GameState>): Room[] => { const was = String(varsOf(s, ID).up ?? '').split('|'); return upstairs(s).filter((r) => !was.includes(spot(r))); };
/** Mara’s favours are heard by whoever else is home, and that may well be Ellis. */
const toEllis = (s: Readonly<GameState>) => s.player.active === 'ellis';
const full = (s: Readonly<GameState>) => { const h = homeOf(s); return Object.keys(h.rooms).length >= h.raft.maxRooms; };

quests.add({
  id: ID, title: 'Over the boathouse', kind: 'favour', giver: 'mara', order: 24,
  summary: 'Mara is standing on a bucket, looking at a wall',
  when: (s) => s.facts['oda.home'] === true && homeOf(s).raft.maxRooms >= 6 && livesHere(s, 'mara') && livesHere(s, 'ellis'),
  answers: [
    { id: 'up', label: 'Build upstairs', designed: true, legacy: 'Mara waves over the boathouse every morning.' },
    { id: 'roof', label: 'A new roof to climb', designed: true, legacy: 'Mara waves over the boathouse every morning.' },
    { id: 'ellis', label: 'Stand on Ellis', designed: false, legacy: 'Ellis has a boot print on each shoulder.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Mara about the bucket', talk: { with: 'mara', start: 'hello' }, marker: () => ({ resident: 'mara' }) },
    {
      id: 'up', phase: 1, task: 'Build a room upstairs, for Mara to look out of', talk: { with: 'mara', start: 'again' }, tool: () => ({ mode: 'build' }),
      goal: (game) => { const s = game.store.state; return checklist([[lookouts(s).length > 0, full(s) ? 'Your raft is full of rooms. Drag one of them on top of the others instead.' : 'Drag a small room, such as a study, on top of the living room. It needs rooms under all of it.']]); },
      then: [{ do: 'run', fn: (g) => { const r = lookouts(g.store.state)[0], kind = r ? rooms.get(r.def).kind : 'study'; setVars(g, ID, { kind, room: CALLED[kind] ?? kind, colour: colourWord(r?.wall.c[0] ?? 'white') }); } }, { do: 'step', step: 'end' }],
      marker: (s) => ({ house: s.player.house }),
    },
    {
      id: 'roof', phase: 1, task: 'Give the house a different roof, for climbing', talk: { with: 'mara', start: 'again' }, tool: () => ({ mode: 'build' }),
      goal: (game) => { const s = game.store.state; return checklist([[homeOf(s).exterior.roof !== varsOf(s, ID).roof, 'Under Roofs, choose a different shape. A new colour alone won’t get her any higher.']]); },
      then: [{ do: 'run', fn: (g) => setVars(g, ID, { barn: homeOf(g.store.state).exterior.roof === 'roof-barn' }) }, { do: 'step', step: 'end' }],
      marker: (s) => ({ house: s.player.house }),
    },
    { id: 'ellis', phase: 1, task: 'Ask Ellis about his shoulders', talk: { with: 'ellis', start: 'ellis' }, marker: () => ({ resident: 'ellis' }) },
    { id: 'end', phase: 2, task: 'Ask Mara what’s over there', talk: { with: 'mara', start: 'end' }, marker: () => ({ resident: 'mara' }) },
  ],
  talk: [
    {
      id: 'hello', effects: [remember(ID, 'up', (s) => upstairs(s).map(spot).join('|')), remember(ID, 'roof', (s) => homeOf(s).exterior.roof)], lines: [
        { who: 'mara', text: 'Four years I’ve lived here, and I’ve never once seen over that boathouse.' },
        { who: 'player', text: 'What do you think’s there?' },
        { who: 'mara', text: 'Could be anything. Could be another boathouse. And then I’d have to know what’s over that one.', mood: 'tired' },
      ], go: (s) => (upstairs(s).length ? 'gutter' : 'bucket'),
    },
    { id: 'gutter', to: 'bucket', lines: [{ who: 'mara', text: 'Don’t say upstairs. Upstairs looks straight at the gutter. I know that gutter better than I know my cousins.' }] },
    { id: 'bucket', lines: [{ who: 'mara', text: 'I’m on a bucket now. It isn’t enough bucket.' }], choices: [
      { id: 'up', text: 'Build a room up top, in the right place', icon: 'steps', tone: 'primary', answer: 'up', to: 'up' },
      { id: 'roof', text: 'Put on a better roof for climbing', icon: 'roof', tone: 'warm', answer: 'roof', to: 'roof' },
      { id: 'ellis', text: 'Stand on Ellis', icon: 'person', tone: 'plain', when: (s) => !toEllis(s), answer: 'ellis', to: 'ellis-idea' },
      { id: 'self', text: 'You could stand on me', icon: 'person', tone: 'plain', when: toEllis, answer: 'ellis', to: 'ellis-self' },
    ] },
    { id: 'up', effects: [{ do: 'step', step: 'up' }, openTool], lines: [{ who: 'mara', text: 'With stairs! Put it on top of something solid, and leave a clear bit of wall for the flight. I’ll bring my elbows.', mood: 'happy' }] },
    { id: 'roof', effects: [{ do: 'step', step: 'roof' }, openTool], lines: [{ who: 'mara', text: 'A different shape, mind. I’ve slid off this one twice. Once was on purpose.', mood: 'happy' }] },
    { id: 'ellis-idea', effects: [{ do: 'step', step: 'ellis' }], lines: [{ who: 'mara', text: 'He is tall. I always forget, because he’s usually folded up round a book. You ask him. I’ll take my boots off. One of them.' }] },
    { id: 'ellis-self', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'mara', text: 'On you? In my boots?', mood: 'surprised' },
      { who: 'player', text: 'I’ve got a chapter to finish. I’ll be standing there anyway.' },
      { who: 'mara', text: 'You’re a good man. Bend your knees. No, before I get on.', mood: 'happy' },
    ] },
    { id: 'again', lines: [{ who: 'mara', text: 'I tried the bucket on a chair. Then the chair on the bucket. Ellis has taken the bucket away.' }], choices: [
      { id: 'on', text: 'Good. Stay down there. Nearly done', icon: 'hammer', tone: 'primary', effects: [openTool] },
      { id: 'up', text: 'Let’s build you a room up top', icon: 'steps', tone: 'warm', when: (s) => answerOf(s, ID) !== 'up', answer: 'up', to: 'up' },
      { id: 'roof', text: 'Let’s put a better roof on', icon: 'roof', tone: 'warm', when: (s) => answerOf(s, ID) !== 'roof', answer: 'roof', to: 'roof' },
      { id: 'ellis', text: 'You could always stand on Ellis', icon: 'person', tone: 'plain', when: (s) => !toEllis(s), answer: 'ellis', to: 'ellis-idea' },
      { id: 'self', text: 'You could always stand on me', icon: 'person', tone: 'plain', when: toEllis, answer: 'ellis', to: 'ellis-self' },
    ] },
    { id: 'ellis', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'player', text: 'How are your shoulders, Ellis?' },
      { who: 'ellis', text: 'Fine, thank you. Why?' },
      { who: 'player', text: 'How would they feel about being stood on?' },
      { who: 'ellis', text: 'I’d like it noted that I was reading.', mood: 'tired' },
    ] },
    { id: 'end', lines: [], go: (s) => { const v = varsOf(s, ID), a = answerOf(s, ID) ?? 'ellis'; return a === 'up' ? (v.kind === 'bedroom' ? 'up-bed' : v.kind === 'bathroom' ? 'up-bath' : 'up-other') : a === 'roof' ? (v.barn ? 'roof-barn' : 'roof-other') : toEllis(s) ? 'end-self' : 'end-ellis'; } },
    { id: 'up-bed', to: 'over', lines: [{ who: 'mara', text: 'I can see over it from bed. I don’t even sit up. I just open one eye, and there it isn’t.', mood: 'happy' }] },
    { id: 'up-bath', to: 'over', lines: [{ who: 'mara', text: 'I can see over it from the bath, if I stand up. I’ve told Finn which side of the harbour to look at.', mood: 'happy' }] },
    { id: 'up-other', to: 'over', lines: [{ who: 'mara', text: 'Up the stairs, past the {colour} walls, elbows on the sill of your new {room}. And there it was. Over.', mood: 'happy' }] },
    { id: 'roof-barn', to: 'over', lines: [{ who: 'mara', text: 'It’s the boathouse’s own roof, only on us. We’re exactly as tall as each other now. It can see how it likes it.', mood: 'happy' }] },
    { id: 'roof-other', to: 'over', lines: [{ who: 'mara', text: 'I sat up there with a leg down each side, like on a horse. Quite a calm horse. And I looked.', mood: 'happy' }] },
    { id: 'end-ellis', to: 'over', lines: [{ who: 'mara', text: 'He read the whole time. He turned a page and I went a foot to the left. That’s when I saw it.', mood: 'happy' }] },
    { id: 'end-self', to: 'over', lines: [{ who: 'mara', text: 'You never stopped reading. You turned a page and I went a foot to the left. That’s when I saw it.', mood: 'happy' }] },
    { id: 'over', to: 'bye', lines: [
      { who: 'player', text: 'So? What’s over there?' },
      { who: 'mara', text: 'A woman on a ladder, looking this way. She’s never seen over it either.' },
      { who: 'mara', text: 'She shouted, “What’s on your side?” I didn’t know where to start.' },
    ] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, ID, { [END]: answerOf(g.store.state, ID) ?? 'up' }) }, thank(ID, 'mara', 12)], lines: [
      { who: 'mara', text: 'I’ve drawn up a roof you can stand on. On purpose. It’s flat, and it’s got somewhere to put a chair. No buckets.' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 120 }, { do: 'unlock', key: 'roof:roof-terrace' }],
  rewardText: 'Mara’s roof terrace, for standing on. 120 shells.',
});

smallTalk(
  { id: `${ID}.wave`, who: 'mara', lines: ['She waved again this morning.', 'The woman on the ladder?', 'She’s got a flask up there now. She’s made it nice.'], when: (s) => typeof s.facts[END] === 'string', mood: 'happy' },
  { id: `${ID}.boots`, who: 'ellis', to: 'mara', lines: ['There’s a boot print on each of my shoulders.', 'Do you want them off?', 'No. It looks like a rank.'], when: (s) => s.facts[END] === 'ellis' },
);
