import type { Game } from '@/core/game';
import type { ClothingLayer, GameState, House, PlacedItem } from '@/core/types';
import { quests, type Effect } from '@/quests/contracts';
import { all, answerOf, checklist, colourWord, freshItems, homeOf, inPlace, isGrownBed, isDone, near, nearWindow, noteItems, openTool, placeOf, remember, setFacts, setVars, thank, varsOf, outfitOf } from '@/quests/goals';
import { habits, smallTalk } from '@/quests/legacy';
import { junoAshore } from '@/sim/street';

const ID = 'juno-bunk', ODA = 'oda-house';
const oda = (s: Readonly<GameState>): House => s.houses[ODA];
const beds = (h?: House) => (h ? all(h).filter((i) => isGrownBed(i) && i.at.kind === 'room') : []);
const noteBeds = (key: string, house: (s: Readonly<GameState>) => House | undefined): Effect => remember(ID, key, (s) => beds(house(s)).map((b) => b.id).join('|'));
/** Beds over and above the ones people were already sleeping in. */
const spare = (s: Readonly<GameState>, h: House, key: string): PlacedItem[] => { const was = String(varsOf(s, ID)[key] ?? '').split('|').filter(Boolean), now = beds(h); return now.length > was.length ? now.filter((b) => !was.includes(b.id)) : []; };
const NEUTRAL = new Set('white chalk pebble slate ink soot cream oak walnut bark sand'.split(' '));
/** Whatever she has on is what she thinks of as hers. */
const hers = (s: Readonly<GameState>): string[] => {
  const o = outfitOf(s, 'juno'), worn = [...new Set((['top', 'dress', 'coat', 'legs', 'hat', 'scarf', 'shoes'] as ClothingLayer[]).flatMap((l) => (o[l] ? [o[l]!.look.c[0]] : [])))], own = worn.filter((c) => !NEUTRAL.has(c));
  return own.length ? own : worn.length ? worn : ['navy'];
};
const touch = (s: Readonly<GameState>, bed: PlacedItem): string | undefined => {
  const h = homeOf(s), fresh = new Set(freshItems(s, ID, h).map((i) => i.id));
  return [bed, ...near(h, bed, 2.6).filter((i) => fresh.has(i.id))].flatMap((i) => i.look.c.slice(0, 2)).find((c) => hers(s).includes(c));
};
const berths = (s: Readonly<GameState>) => spare(s, homeOf(s), 'beds').sort((a, b) => Number(!!touch(s, b)) - Number(!!touch(s, a)));
const lodgings = (s: Readonly<GameState>) => {
  const h = oda(s), was = String(varsOf(s, ID).odas ?? '').split('|'), hersToo = (b: PlacedItem) => inPlace(h, placeOf(b)).some((i) => was.includes(i.id));
  return spare(s, h, 'odas').map((bed) => ({ bed, apart: !hersToo(bed) })).sort((a, b) => Number(b.apart) - Number(a.apart));
};
const lives = (where: string) => (s: GameState) => s.facts['juno.home'] === where;

quests.add({
  id: ID, title: 'Rain later. Good', kind: 'favour', giver: 'juno', order: 14, visitors: ['juno'],
  summary: 'Juno is on your deck, not altogether awake',
  when: (s) => s.facts['oda.home'] === true && isDone(s, 'lost-luggage'),
  answers: [
    { id: 'home', label: 'A bed at yours', designed: true, legacy: 'Juno lives with you.' },
    { id: 'oda', label: 'A bed at Oda’s', designed: true, legacy: 'Juno lodges with Oda, who does the voices.' },
    { id: 'ferry', label: 'A hammock on the ferry', designed: false, legacy: 'Juno wakes up wherever the ferry does.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Juno why she’s swaying', talk: { with: 'juno', start: 'hello' }, marker: () => ({ resident: 'juno' }) },
    {
      id: 'home', phase: 1, task: 'Make Juno a bed at home, in her colours', talk: { with: 'juno', start: 'again' }, tool: () => ({ mode: 'decorate' }),
      goal: (game) => {
        const s = game.store.state, b = berths(s)[0];
        return checklist([[!!b, 'One more bed, indoors. The others have people in them. Short of space? Put something in storage.'], [!!b && !!touch(s, b), `Something there in one of her colours: ${[...new Set(hers(s).map(colourWord))].join(' or ')}. A blanket counts, or anything new beside it.`]]);
      },
      then: [{ do: 'run', fn: (g) => { const s = g.store.state, h = homeOf(s), b = berths(s)[0]; if (b) setVars(g, ID, { colour: colourWord(touch(s, b) ?? 'navy'), spot: beds(h).filter((o) => placeOf(o) === placeOf(b)).length > 1 ? 'shared' : nearWindow(h, b, 2.2) ? 'window' : 'own' }); } }, { do: 'step', step: 'end' }],
    },
    {
      id: 'oda', phase: 1, task: 'Find room for Juno at Oda’s', talk: { with: 'juno', start: 'again' }, tool: () => ({ mode: 'build', args: { house: ODA } }),
      goal: (game) => { const l = lodgings(game.store.state)[0]; return checklist([[!!l, 'A second bed at Oda’s, in any room or a new one. It’s all free there.'], [!!l?.apart, 'Not in with Oda. Neither of them would stop talking. Another room, or upstairs.']]); },
      then: [{ do: 'run', fn: (g) => { const s = g.store.state, l = lodgings(s)[0]; if (l) setVars(g, ID, { up: oda(s).rooms[placeOf(l.bed)].level === 1 }); } }, { do: 'step', step: 'end' }],
      marker: () => ({ house: ODA }),
    },
    { id: 'end', phase: 2, task: 'Ask Juno how she slept', talk: { with: 'juno', start: 'end' }, marker: () => ({ resident: 'juno' }) },
  ],
  talk: [
    {
      id: 'hello', effects: [noteItems(ID), noteBeds('beds', homeOf), noteBeds('odas', oda)], lines: [
        { who: 'juno', text: 'Rain later. Good. Occasionally poor.', mood: 'tired' },
        { who: 'player', text: 'Sorry?', mood: 'surprised' },
        { who: 'juno', text: 'It’s the parrots. The two in my room. All they know is the shipping forecast, and they do it in shifts.' },
        { who: 'juno', text: 'The green one does the gales. He gets very involved. I’ve not slept since Thursday.' },
      ],
      choices: [
        { id: 'home', text: 'Come and live here', icon: 'home', tone: 'primary', answer: 'home', to: 'home' },
        { id: 'oda', text: 'Oda has room for a lodger', icon: 'chat', tone: 'warm', answer: 'oda', to: 'oda' },
        { id: 'ferry', text: 'Could you sleep on the ferry?', icon: 'bed', tone: 'plain', answer: 'ferry', to: 'ferry' },
      ],
    },
    { id: 'home', effects: [{ do: 'step', step: 'home' }, openTool], lines: [{ who: 'juno', text: 'Live here? With a bed that stays where it is?', mood: 'surprised' }, { who: 'juno', text: 'I don’t need much. Just something in my colours, so that if I wake up in the dark I’ll know which one’s me.' }] },
    { id: 'oda', effects: [{ do: 'lend', house: ODA, on: true }, { do: 'step', step: 'oda' }, openTool], lines: [{ who: 'juno', text: 'Would I get any sleep?' }, { who: 'player', text: 'You’d get stories.' }, { who: 'juno', text: 'Put a wall between us, then. A thin one. I like to hear how things turn out.', mood: 'happy' }] },
    { id: 'ferry', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'juno', text: 'Sling a hammock? I’d be at work when I woke up. I’d be at work while I was asleep.' },
      { who: 'player', text: 'You’d never be late.' },
      { who: 'juno', text: '…I’ve always wondered what that’s like.', mood: 'happy' },
    ] },
    { id: 'again', lines: [{ who: 'juno', text: 'Dogger. Fisher. Sorry, it comes out if I sit down. How’s it looking?', mood: 'tired' }], choices: [
      { id: 'on', text: 'Moderate, becoming good', icon: 'bed', tone: 'primary', effects: [openTool] },
      { id: 'home', text: 'Come and live with us instead', icon: 'home', tone: 'warm', when: (s) => answerOf(s, ID) !== 'home', answer: 'home', to: 'home' },
      { id: 'oda', text: 'Let’s try Oda’s instead', icon: 'chat', tone: 'warm', when: (s) => answerOf(s, ID) !== 'oda', answer: 'oda', to: 'oda' },
      { id: 'ferry', text: 'What about a hammock on the ferry?', icon: 'bed', tone: 'plain', answer: 'ferry', to: 'ferry' },
    ] },
    { id: 'end', lines: [], go: (s) => { const v = varsOf(s, ID), a = answerOf(s, ID) ?? 'ferry'; return a === 'oda' ? (v.up ? 'oda-up' : 'oda-wall') : `end-${a}`; } },
    { id: 'end-home', lines: [{ who: 'juno', text: 'It’s got my {colour} on it. I put my bag down. I don’t usually do that until I’ve counted the exits.', mood: 'happy' }], go: (s) => `home-${varsOf(s, ID).spot ?? 'own'}` },
    { id: 'home-shared', to: 'bye', lines: [{ who: 'juno', text: 'And there’s company. Somebody in there snores in the key of G. After parrots, it’s chamber music.' }] },
    { id: 'home-window', to: 'bye', lines: [{ who: 'juno', text: 'And I can see the ferry from my pillow. I can see what they’re doing to my ropes. I shouted. They’ve stopped.' }] },
    { id: 'home-own', to: 'bye', lines: [{ who: 'juno', text: 'And it’s so quiet. I had to say “rain later” to the wall before I could drop off.' }] },
    { id: 'oda-up', to: 'end-oda', lines: [{ who: 'juno', text: 'I’m upstairs. She’s got a bell. She rings it when she’s thought of a better ending.', mood: 'happy' }] },
    { id: 'oda-wall', to: 'end-oda', lines: [{ who: 'juno', text: 'She’s just through the wall. She does the endings louder, in case I’ve missed one.', mood: 'happy' }] },
    { id: 'end-oda', to: 'bye', lines: [{ who: 'juno', text: 'I fell asleep in the middle of the one about the dredger, so now she’s got to start again. She’s furious. She’s thrilled.' }] },
    { id: 'end-ferry', to: 'bye', lines: [{ who: 'juno', text: 'Best sleep I’ve ever had. I woke up in the wrong town twice, and they were lovely about it both times.', mood: 'happy' }] },
    { id: 'bye', effects: [{ do: 'run', fn: settleIn }, thank(ID, 'juno', 14)], lines: [
      { who: 'juno', text: 'The parrots took it well. The green one said “losing its identity”. It’s only what he says about a low, but I was touched.' },
      { who: 'juno', text: 'This is off my old door. You can open the top half and leave the bottom shut. It’s for people you mostly like.' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 90 }, { do: 'unlock', key: 'opening:door-half' }],
  rewardText: 'A stable door, for people you mostly like. 90 shells.',
});

function settleIn(g: Game): void {
  const s = g.store.state, a = answerOf(s, ID) ?? 'ferry', house = a === 'home' ? s.player.house : a === 'oda' ? ODA : null;
  setFacts(g, ID, { [`${ID}.end`]: a, 'juno.home': a === 'oda' ? ODA : a });
  if (house) g.store.dispatch('quest.apply', { quest: ID, key: 'moved', effects: [{ do: 'moveIn', resident: 'juno', house }] });
}

smallTalk(
  { id: 'bunk-home', who: 'juno', lines: ['I’ve tied the chairs down.', 'Why?', 'You’ll thank me in October.'], when: lives('home') },
  { id: 'bunk-bag', who: 'juno', lines: ['I’ve not unpacked yet.', 'It’s been weeks.', 'I’ve undone the zip.'], when: (s) => lives('home')(s) && !s.facts['tie-up.bag'] },
  { id: 'bunk-oda', who: 'oda', lines: ['My lodger whistles.', 'Do you mind?', 'I’ve started putting words to it.'], when: (s) => lives(ODA)(s) && junoAshore(s) },
  { id: 'bunk-ferry', who: 'juno', lines: ['I woke up at the other end again.', 'What’s it like there?', 'Same as here, but they’ve got a bandstand.'], when: (s) => lives('ferry')(s) && junoAshore(s) },
);
habits({ id: 'juno-tea', who: ['juno'], act: 'tea', from: 1060, to: 1140, house: (s) => s.player.house, when: (s) => (lives(ODA)(s) || lives('ferry')(s)) && junoAshore(s), minutes: 50, days: (d) => d % 4 === 2 });
