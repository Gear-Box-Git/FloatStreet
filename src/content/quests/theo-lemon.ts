import type { Game } from '@/core/game';
import type { GameState, PlacedItem } from '@/core/types';
import { items } from '@/data/defs';
import { quests } from '@/quests/contracts';
import { all, answerOf, apart, checklist, colourWord, homeOf, isA, nearWindow, openTool, placeOf, remember, setFacts, setVars, thank, varsOf } from '@/quests/goals';

const ID = 'theo-lemon';
/** The tree Theo hands over. Any small tree will do, and failing that, any plant. */
const treeDef = () => items.find('tree-pot') ?? items.all().find((d) => d.category === 'plants' && d.mount === 'floor');
const plants = (s: Readonly<GameState>) => all(homeOf(s)).filter((i) => isA(i, 'plants'));
/** Plants that were not here before the lemon came. */
const lemons = (s: Readonly<GameState>): PlacedItem[] => { const was = String(varsOf(s, ID).plants ?? '').split('|'); return plants(s).filter((p) => !was.includes(p.id) && p.def === treeDef()?.id); };
const walls = (s: Readonly<GameState>) => Object.values(homeOf(s).rooms).map((r) => `${r.id}:${r.wallStyle}/${r.wall.c.join()}/${r.wall.print}`);
const repainted = (s: Readonly<GameState>, room: string) => { const now = walls(s).find((w) => w.startsWith(`${room}:`)), was = String(varsOf(s, ID).walls ?? '').split('|'); return !!now && !was.includes(now); };
const company = (s: Readonly<GameState>, l: PlacedItem) => plants(s).filter((p) => p !== l && placeOf(p) === 'deck' && apart(homeOf(s), p, l) < 2.8).length;

quests.add({
  id: ID, title: 'The harbour’s first lemon', kind: 'favour', giver: 'theo', order: 5, visitors: ['theo'],
  summary: 'Theo is on your deck, talking to a flowerpot',
  when: (s) => s.facts['oda.home'] === true && !!treeDef(),
  answers: [
    { id: 'window', label: 'A window and a wall to match', designed: true, legacy: 'Theo visits the lemon most mornings.' },
    { id: 'deck', label: 'A place on deck, with company', designed: true, legacy: 'Theo visits the lemon most mornings.' },
    { id: 'oda', label: 'Send it to Oda', designed: false, legacy: 'The lemon hears a lot of stories.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Theo about the flowerpot', talk: { with: 'theo', start: 'hello' }, marker: () => ({ resident: 'theo' }) },
    {
      id: 'window', phase: 1, task: 'Find the lemon a window, and paint it a view', talk: { with: 'theo', start: 'again' }, tool: () => ({ mode: 'decorate' }),
      goal: (game) => {
        const s = game.store.state, h = homeOf(s), l = lemons(s), lit = l.find((p) => nearWindow(h, p, 1.9));
        return checklist([[l.length > 0, 'The little tree is in your storage chest.'], [!!lit, 'Stand it close to a window, indoors.'], [l.some((p) => nearWindow(h, p, 1.9) && repainted(s, placeOf(p))), 'Repaint the walls of its room. It has opinions about colour.']]);
      },
      then: [{ do: 'run', fn: (g) => { const s = g.store.state, l = lemons(s).find((p) => nearWindow(homeOf(s), p, 1.9)), r = l && homeOf(s).rooms[placeOf(l)]; if (r) setVars(g, ID, { colour: colourWord(r.wall.c[0]) }); } }, { do: 'step', step: 'end' }],
    },
    {
      id: 'deck', phase: 1, task: 'Give the lemon a place on deck, with company', talk: { with: 'theo', start: 'again' }, tool: () => ({ mode: 'decorate' }),
      goal: (game) => {
        const s = game.store.state, l = lemons(s), out = l.filter((p) => placeOf(p) === 'deck'), most = Math.max(0, ...out.map((p) => company(s, p)));
        return checklist([[l.length > 0, 'The little tree is in your storage chest.'], [out.length > 0, 'Stand it out on the deck.'], [most >= 2, `Two more plants close by, so it isn’t lonely. ${most} so far.`]]);
      },
      then: [{ do: 'step', step: 'end' }],
    },
    { id: 'oda', phase: 1, task: 'Ask Oda to take in a lemon', talk: { with: 'oda', start: 'oda-door' }, marker: () => ({ house: 'oda-house', resident: 'oda' }) },
    { id: 'end', phase: 2, task: 'Tell Theo his lemon is settled', talk: { with: 'theo', start: 'end' }, marker: () => ({ resident: 'theo' }) },
  ],
  talk: [
    {
      id: 'hello', effects: [remember(ID, 'plants', (s) => plants(s).map((p) => p.id).join('|')), remember(ID, 'walls', (s) => walls(s).join('|'))], lines: [
        { who: 'theo', text: 'This is the harbour’s first lemon. There isn’t a lemon yet. But there’s a feeling of lemon.', mood: 'happy' },
        { who: 'theo', text: 'It’s too windy on my raft. It needs light, and someone to tell it things. Will you have it?' },
      ],
      choices: [
        { id: 'window', text: 'It can have our best window', icon: 'window', tone: 'primary', answer: 'window', to: 'window' },
        { id: 'deck', text: 'It can live out here with friends', icon: 'plant', tone: 'warm', answer: 'deck', to: 'deck' },
        { id: 'oda', text: 'Oda would tell it things', icon: 'chat', tone: 'plain', answer: 'oda', to: 'oda' },
      ],
    },
    { id: 'window', effects: [{ do: 'run', fn: handOver }, { do: 'step', step: 'window' }, openTool], lines: [{ who: 'theo', text: 'It’s in your storage chest. Gently. And give it a cheerful wall. Plants can’t see, but they can tell.' }] },
    { id: 'deck', effects: [{ do: 'run', fn: handOver }, { do: 'step', step: 'deck' }, openTool], lines: [{ who: 'theo', text: 'It’s in your storage chest. Put it among other plants, out of the wind. It learns by watching.' }] },
    { id: 'oda', effects: [{ do: 'step', step: 'oda' }], lines: [{ who: 'theo', text: 'Oda! She’s told that heron the whole of the Odyssey. Would you ask? I get tongue-tied around her.' }] },
    { id: 'again', lines: [{ who: 'theo', text: 'Has it said anything? It’s all right if it hasn’t. It’s shy.' }], choices: [
      { id: 'on', text: 'I’m finding it a spot', icon: 'plant', tone: 'primary', effects: [{ do: 'run', fn: handOver }, openTool] },
      { id: 'window', text: 'Perhaps by a window instead', icon: 'window', tone: 'warm', when: (s) => answerOf(s, ID) !== 'window', answer: 'window', to: 'window' },
      { id: 'deck', text: 'Perhaps out on deck instead', icon: 'plant', tone: 'warm', when: (s) => answerOf(s, ID) !== 'deck', answer: 'deck', to: 'deck' },
      { id: 'oda', text: 'I’ll see if Oda would like it', icon: 'chat', tone: 'plain', answer: 'oda', to: 'oda' },
    ] },
    { id: 'oda-door', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'player', text: 'Theo has a lemon tree that needs somebody to talk to it.' },
      { who: 'oda', text: 'Has it heard the one about the goat?' },
      { who: 'player', text: 'I don’t think it’s heard anything yet.' },
      { who: 'oda', text: 'A completely fresh audience. Bring it here at once. Put it where it can see my face.', mood: 'happy' },
    ] },
    { id: 'end', lines: [], go: (s) => `end-${answerOf(s, ID) ?? 'window'}` },
    { id: 'end-window', to: 'bye', lines: [{ who: 'theo', text: 'Look at it, leaning on that {colour} like it’s waiting for a tram. It’s never been so happy. I can tell by the angle.', mood: 'happy' }] },
    { id: 'end-deck', to: 'bye', lines: [{ who: 'theo', text: 'They’ve let it into the group. That took me two years, with people.', mood: 'happy' }] },
    { id: 'end-oda', to: 'bye', lines: [{ who: 'theo', text: 'She’s reading to it? With the voices? It’ll be too clever to talk to me by spring.', mood: 'happy' }] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, ID, { 'lemon.end': answerOf(g.store.state, ID) ?? 'window' }) }, thank(ID, 'theo', 12)], lines: [
      { who: 'theo', text: 'When there’s a lemon, you get the first slice. There might be a queue. I’ve promised quite a few first slices.' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 70 }, { do: 'unlock', key: 'print:lemons' }, { do: 'give', def: 'flower-pot' }],
  rewardText: 'Theo’s lemons print and something in a pot. 70 shells.',
});
/** The tree goes in the chest once. If the player has packed it off and lost it, here is another. */
function handOver(g: Game): void {
  const def = treeDef(), s = g.store.state;
  if (def && !lemons(s).length && !Object.values(s.storage).some((i) => i.def === def.id)) g.store.dispatch('sim.write', { apply: (d) => { d.storage[`lemon.${d.clock.day}.${d.clock.minute}`] = { def: def.id, look: structuredClone(def.look) }; } });
}
