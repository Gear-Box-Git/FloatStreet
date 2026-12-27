import type { Game } from '@/core/game';
import type { GameState, House, Room } from '@/core/types';
import { clothing } from '@/data/defs';
import { quests, type Effect, type GoalStatus } from '@/quests/contracts';
import { answerOf, changedClothes, checklist, colourWord, homeOf, isLoud, lookSign, noteClothes, openTool, outfitOf, remember, setFacts, setVars, thank, varsOf } from '@/quests/goals';
import { smallTalk } from '@/quests/legacy';

const ID = 'pip-portrait', END = `${ID}.end`;
type Trade = 'captain' | 'spy' | 'lighthouse';
const TASK: Record<Trade, string> = { captain: 'Dress Pip as the captain of something', spy: 'Dress Pip so that nobody would remember her', lighthouse: 'Dress Pip as a lighthouse' };
const trade = (s: Readonly<GameState>): Trade => (varsOf(s, ID).be as Trade | undefined) ?? 'captain';
/** Colours you would remember afterwards, which is the one thing a spy cannot wear. */
const LOUD = new Set('coral yellow pink red brick-red orange peach amber lemon mint turquoise sky-blue lilac violet'.split(' '));
function looksTheJob(s: Readonly<GameState>): GoalStatus {
  const o = outfitOf(s, 'pip'), on = Object.values(o).filter((p) => !!p), start: [boolean, string] = [changedClothes(s, ID, 'pip'), ''];
  switch (trade(s)) {
    case 'captain': return checklist([[!!o.hat, 'Captains have a hat.'], [!!o.coat, 'And a coat, for standing on things in.'], [start[0], 'Something new, so the ferry can tell.']]);
    case 'spy': { const loud = on.find((p) => LOUD.has(colourWord(p.look.c[0]))); return checklist([[!!o.hat || !!o.glasses, 'A hat or some glasses, so nobody knows it’s her.'], [!loud, `Still too easy to remember: the ${(clothing.find(loud?.def ?? '')?.name ?? 'outfit').toLowerCase()}. Something duller.`], [start[0], 'Change something. They know this one.']]); }
    default: return checklist([[on.some((p) => /stripe/.test(p.look.print ?? '')), 'Stripes, on anything. The stripes are how ships know.'], [!!o.hat && isLoud(o.hat.look.c[0]), 'Something bright on her head. That’s the lamp.'], [start[0], 'Something new, so it shows from further out.']]);
  }
}
const wallSign = (r: Room) => `${r.id}:${r.wallStyle}/${lookSign(r.wall)}`;
const newWalls = (s: Readonly<GameState>, h: House = homeOf(s)): Room[] => { const was = String(varsOf(s, ID).walls ?? '').split('|'); return Object.values(h.rooms).filter((r) => !was.includes(wallSign(r))); };
const patterned = (r: Room) => !!r.wall.print || r.wallStyle !== 'paint';
const worthy = (s: Readonly<GameState>) => newWalls(s).find((r) => patterned(r) || isLoud(r.wall.c[0]));
const be = (what: Trade): Effect[] => [{ do: 'set', key: 'be', value: what }];
const dressUp: Effect[] = [{ do: 'step', step: 'dress' }, openTool];

quests.add({
  id: ID, title: 'Mostly elbow', kind: 'favour', giver: 'pip', order: 25, visitors: ['pip', 'theo'],
  summary: 'Pip is on your deck, practising her face',
  when: (s) => s.facts['oda.home'] === true,
  answers: [
    { id: 'dress', label: 'Go as what she wants to be', designed: true, legacy: 'Pip won’t say what she’s being next year.' },
    { id: 'wall', label: 'A wall worth standing at', designed: true, legacy: 'People come and stand by your wall.' },
    { id: 'elbow', label: 'Elbow, on purpose', designed: false, legacy: 'Nineteen elbows hang by the hamster.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Pip what the face is for', talk: { with: 'pip', start: 'hello' }, marker: () => ({ resident: 'pip' }) },
    {
      id: 'dress', phase: 1, task: (s) => TASK[trade(s)], talk: { with: 'pip', start: 'again' }, tool: () => ({ mode: 'dress', args: { resident: 'pip' } }),
      goal: (game) => looksTheJob(game.store.state),
      then: [{ do: 'run', fn: (g) => { const o = outfitOf(g.store.state, 'pip'); setVars(g, ID, { colour: colourWord((o.coat ?? o.top ?? o.hat)?.look.c[0] ?? 'navy') }); } }, { do: 'step', step: 'end' }],
      marker: () => ({ resident: 'pip' }),
    },
    {
      id: 'wall', phase: 1, task: 'Paint a wall worth standing in front of', talk: { with: 'pip', start: 'again' }, tool: () => ({ mode: 'decorate' }),
      goal: (game) => { const s = game.store.state; return checklist([[newWalls(s).length > 0, 'Tap the walls of any room and repaint them.'], [!!worthy(s), 'Livelier than that. A bright colour, a print or a wallpaper.']]); },
      then: [{ do: 'run', fn: (g) => { const s = g.store.state, r = worthy(s), top = outfitOf(s, 'pip').top?.look.c[0]; if (r) setVars(g, ID, { colour: colourWord(r.wall.c[0]), wall: patterned(r) ? 'print' : top && colourWord(top) === colourWord(r.wall.c[0]) ? 'match' : 'plain' }); } }, { do: 'step', step: 'end' }],
    },
    { id: 'end', phase: 2, task: 'See how the picture came out', talk: { with: 'pip', start: 'end' }, marker: () => ({ resident: 'pip' }) },
  ],
  talk: [
    {
      id: 'hello', effects: [noteClothes(ID, 'pip'), remember(ID, 'walls', (s) => Object.values(homeOf(s).rooms).map(wallSign).join('|'))], lines: [
        { who: 'pip', text: 'It’s picture day tomorrow. Last year I was mostly elbow.' },
        { who: 'player', text: 'Mostly?' },
        { who: 'pip', text: 'There was an ear. It wasn’t mine.' },
        { who: 'theo', text: 'It’s a very good elbow. We had it framed.' },
      ],
      choices: [
        { id: 'dress', text: 'Go as what you want to be', icon: 'hat', tone: 'primary', answer: 'dress', to: 'dress' },
        { id: 'wall', text: 'You need a better wall behind you', icon: 'wall', tone: 'warm', answer: 'wall', to: 'wall' },
        { id: 'elbow', text: 'Elbow again. But on purpose', icon: 'star', tone: 'plain', answer: 'elbow', to: 'elbow' },
      ],
    },
    { id: 'dress', lines: [{ who: 'pip', text: 'What I want to be? There’s a list. There’s a top three.', mood: 'happy' }], choices: [
      { id: 'captain', text: 'A captain', icon: 'flag', tone: 'primary', effects: be('captain'), to: 'be-captain' },
      { id: 'spy', text: 'A spy', icon: 'glasses', tone: 'warm', effects: be('spy'), to: 'be-spy' },
      { id: 'lighthouse', text: 'A lighthouse', icon: 'lamp', tone: 'plain', effects: be('lighthouse'), to: 'be-lighthouse' },
    ] },
    { id: 'be-captain', effects: dressUp, lines: [{ who: 'pip', text: 'A coat and a hat. After that you just point at things and they go there.' }] },
    { id: 'be-spy', effects: dressUp, lines: [{ who: 'pip', text: 'Hat or glasses. And nothing you’d remember. If it’s nice, take it off me.' }] },
    { id: 'be-lighthouse', effects: dressUp, lines: [
      { who: 'player', text: 'The keeper?' },
      { who: 'pip', text: 'No. The lighthouse. I need stripes, and something bright on top.' },
      { who: 'theo', text: 'She’s been practising turning round slowly.', mood: 'happy' },
    ] },
    { id: 'wall', effects: [{ do: 'step', step: 'wall' }, openTool], lines: [{ who: 'pip', text: 'Last year’s was grey. I looked like I’d been caught. Do one that looks like I got away.' }] },
    { id: 'elbow', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'pip', text: 'On PURPOSE?', mood: 'surprised' },
      { who: 'theo', text: 'You could lead with the left one. It’s fresher.' },
    ] },
    { id: 'again', lines: [{ who: 'pip', text: 'I’ve done smiling, and serious, and “who, me?”. Theo likes “who, me?”.' }], choices: [
      { id: 'on', text: 'Hold that one. Nearly ready', icon: 'tick', tone: 'primary', effects: [openTool] },
      { id: 'other', text: 'Be something else on the list', icon: 'hat', tone: 'warm', when: (s) => answerOf(s, ID) === 'dress', to: 'dress' },
      { id: 'dress', text: 'Go as what you want to be', icon: 'hat', tone: 'warm', when: (s) => answerOf(s, ID) !== 'dress', answer: 'dress', to: 'dress' },
      { id: 'wall', text: 'Let’s do you a wall instead', icon: 'wall', tone: 'warm', when: (s) => answerOf(s, ID) !== 'wall', answer: 'wall', to: 'wall' },
      { id: 'elbow', text: 'What about the elbow?', icon: 'star', tone: 'plain', answer: 'elbow', to: 'elbow' },
    ] },
    { id: 'end', lines: [], go: (s) => (answerOf(s, ID) === 'dress' ? `end-${trade(s)}` : answerOf(s, ID) === 'wall' ? `wall-${varsOf(s, ID).wall ?? 'plain'}` : 'end-elbow') },
    { id: 'end-captain', to: 'bye', lines: [{ who: 'pip', text: 'I pointed, and the whole row moved up. I’m in the middle. And the ferry saw my {colour} coat and stopped, and it wasn’t even due.', mood: 'happy' }] },
    { id: 'end-spy', to: 'bye', lines: [{ who: 'pip', text: 'It’s perfect. You can’t tell it’s me. They’ve put me down as absent.', mood: 'happy' }] },
    { id: 'end-lighthouse', to: 'bye', lines: [{ who: 'pip', text: 'I stood at the back and turned round slowly. Two boats said thank you.', mood: 'happy' }] },
    { id: 'wall-print', to: 'bye', lines: [{ who: 'pip', text: 'I counted the pattern while they took it. So I look really clever. Or lost. It’s a good face.', mood: 'happy' }] },
    { id: 'wall-match', to: 'bye', lines: [{ who: 'pip', text: 'It’s the same {colour} as my top. I’m just a head. A head and some hands. It’s the best one I’ve ever had.', mood: 'happy' }] },
    { id: 'wall-plain', to: 'bye', lines: [{ who: 'pip', text: 'It’s so {colour}. You can see exactly where I stop.', mood: 'happy' }] },
    { id: 'end-elbow', to: 'bye', lines: [{ who: 'pip', text: 'Everybody did it. The teacher did it. It’s nineteen elbows. It’s going up by the hamster.', mood: 'happy' }] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, ID, { [END]: answerOf(g.store.state, ID) ?? 'dress' }) }, thank(ID, 'pip', 12)], lines: [
      { who: 'theo', text: 'I’ve cleared a space for it on the wall. I kept the elbow’s nail.' },
      { who: 'pip', text: 'You can have the elbow. It’s modern. And here’s some daisies. They’re what I was looking at when it went off.' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 90 }, { do: 'unlock', key: 'print:daisy' }, { do: 'give', def: 'picture-abstract' }],
  rewardText: 'Pip’s Daisies print, and last year’s picture, framed. It is mostly elbow. 90 shells.',
});

smallTalk(
  { id: `${ID}.next`, who: 'pip', lines: ['I know what I’m being next year.', 'What?', 'You’ll find out when it’s too late.'], when: (s) => s.facts[END] === 'dress' },
  { id: `${ID}.wall`, lines: ['People keep coming to stand by that wall.', 'What for?', 'They say it’s their good side.'], when: (s, a) => s.facts[END] === 'wall' && a.home === s.player.house },
  { id: `${ID}.elbow`, who: 'theo', lines: ['Pip’s picture’s come.', 'Is it a good likeness?', 'I’d know that elbow anywhere.'], when: (s) => s.facts[END] === 'elbow', mood: 'happy' },
);
