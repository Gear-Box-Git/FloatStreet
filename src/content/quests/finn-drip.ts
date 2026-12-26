import type { Game } from '@/core/game';
import type { GameState, House, PlacedItem } from '@/core/types';
import { items } from '@/data/defs';
import { quests } from '@/quests/contracts';
import { answerOf, checklist, colourWord, dressFor, freshItems, hasTag, homeOf, inPlace, isGrownBed, near, noteItems, openTool, placeOf, remember, setFacts, setVars, thank, varsOf, outfitOf } from '@/quests/goals';
import { habits, smallTalk } from '@/quests/legacy';

const ID = 'finn-drip';
const DRY = 2.4;
const lieDown = (i: PlacedItem) => isGrownBed(i) || hasTag(i, 'sofa');
const wet = (h: House, i: PlacedItem) => near(h, i, DRY).some((o) => hasTag(o, 'water'));
const shelfFor = (h: House, i: PlacedItem) => near(h, i, 1.7).some((o) => items.get(o.def).top !== undefined && !hasTag(o, 'water', 'cook'));
/** Best berth first: dry, with somewhere to empty his pockets. */
const berths = (s: Readonly<GameState>) => {
  const h = homeOf(s), score = (i: PlacedItem) => Number(!wet(h, i)) * 2 + Number(shelfFor(h, i));
  return freshItems(s, ID, h).filter((i) => i.at.kind === 'room' && lieDown(i)).sort((a, b) => score(b) - score(a) || Number(isGrownBed(b)) - Number(isGrownBed(a)));
};
const topOf = (s: Readonly<GameState>) => { const o = outfitOf(s, 'finn'), t = o.dress ?? o.top; return t ? `${t.def}/${t.look.c.join()}/${t.look.print}` : ''; };
const ended = (how: string) => (s: GameState) => s.facts[`${ID}.end`] === how;

quests.add({
  id: ID, title: 'Two quick ones and a late one', kind: 'favour', giver: 'finn', order: 8, visitors: ['finn'],
  summary: 'Finn is on your deck, nodding along to nothing',
  when: (s) => s.facts['oda.home'] === true,
  answers: [
    { id: 'bed', label: 'A dry bed at yours', designed: true, legacy: 'Finn sleeps well, and says so.' },
    { id: 'dress', label: 'Dress him to sleep under it', designed: true, legacy: 'Finn has a day hat and a night hat.' },
    { id: 'stories', label: 'Sit up and talk about fish', designed: false, legacy: 'Finn comes round after dark with more fish.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Finn what he is listening to', talk: { with: 'finn', start: 'hello' }, marker: () => ({ resident: 'finn' }) },
    {
      id: 'bed', phase: 1, task: 'Make Finn a dry place to sleep', talk: { with: 'finn', start: 'again' }, tool: () => ({ mode: 'decorate' }),
      goal: (game) => {
        const s = game.store.state, h = homeOf(s), b = berths(s)[0];
        return checklist([[!!b, 'Somewhere to lie down, indoors. Bring in a bed or a sofa, or move one.'], [!!b && !wet(h, b), 'He’d hear that tap. Somewhere further from anything with water in it.'], [!!b && shelfFor(h, b), 'A table or cabinet within reach, for whatever’s in his pockets.']]);
      },
      then: [{ do: 'run', fn: (g) => { const s = g.store.state, b = berths(s)[0]; if (b) setVars(g, ID, { colour: colourWord(b.look.c[0]), sofa: !isGrownBed(b), shared: inPlace(homeOf(s), placeOf(b)).filter(isGrownBed).length > 1 }); } }, { do: 'step', step: 'end' }],
    },
    {
      id: 'dress', phase: 1, task: 'Find Finn something to sleep in, with a hat', talk: { with: 'finn', start: 'again' }, tool: () => ({ mode: 'dress', args: { resident: 'finn' } }),
      goal: (game) => {
        const s = game.store.state, o = outfitOf(s, 'finn');
        return checklist([[!!o.hat, 'A hat first. That’s where it lands.'], [!o.coat, 'Coat off. He’ll only lie there going through the pockets.'], [topOf(s) !== varsOf(s, ID).top, 'A fresh top, in any colour. He’s had that shirt on since the herring.']]);
      },
      then: [{ do: 'run', fn: (g) => { const o = outfitOf(g.store.state, 'finn'); setVars(g, ID, { brim: /sun|brim|wester/.test(o.hat?.def ?? ''), colour: colourWord((o.dress ?? o.top ?? o.hat)!.look.c[0]), print: !!(o.dress ?? o.top)?.look.print }); } }, { do: 'step', step: 'end' }],
      marker: () => ({ resident: 'finn' }),
    },
    { id: 'end', phase: 2, task: 'Ask Finn how he slept', talk: { with: 'finn', start: 'end' }, marker: () => ({ resident: 'finn' }) },
  ],
  talk: [
    {
      id: 'hello', effects: [noteItems(ID), remember(ID, 'top', topOf)], lines: [
        { who: 'finn', text: 'Tip. Tip.' },
        { who: 'finn', text: '…Tip.' },
        { who: 'player', text: 'Are you all right, Finn?' },
        { who: 'finn', text: 'There’s a drip over my bunk. It does two quick ones and a late one. I lie there waiting for the late one.', mood: 'tired' },
        { who: 'finn', text: 'Last night I nodded on the wrong beat, and I apologised to it.' },
      ],
      choices: [
        { id: 'bed', text: 'Sleep here tonight, in the dry', icon: 'bed', tone: 'primary', answer: 'bed', to: 'bed' },
        { id: 'dress', text: 'You could dress for it', icon: 'hat', tone: 'warm', answer: 'dress', to: 'dress' },
        { id: 'stories', text: 'Sit up with us and talk about fish', icon: 'chat', tone: 'plain', answer: 'stories', to: 'stories' },
      ],
    },
    { id: 'bed', effects: [{ do: 'run', fn: dayClothes }, { do: 'step', step: 'bed' }, openTool], lines: [{ who: 'finn', text: 'I’d not want to be any trouble. I’ll only need the lying-down part. And somewhere to empty my pockets.' }, { who: 'player', text: 'What’s in your pockets?' }, { who: 'finn', text: 'String, mostly. Some of it’s good string.' }] },
    { id: 'dress', effects: [dressFor('finn', 'sleep'), { do: 'step', step: 'dress' }, openTool], lines: [{ who: 'finn', text: 'Dress for bed as if it were weather. I’ve thought about it. I thought people would say something.', mood: 'happy' }] },
    { id: 'stories', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'finn', text: 'All night? How many fish do you want?' },
      { who: 'player', text: 'How many have you got?' },
      { who: 'finn', text: '…I’ll start with the ling. Mind that lamp. I’ll be needing both arms.', mood: 'happy' },
    ] },
    { id: 'again', lines: [{ who: 'finn', text: 'I’ve been humming along with it. There’s a chorus now. How are you getting on?', mood: 'tired' }], choices: [
      { id: 'on', text: 'Nearly there', icon: 'bed', tone: 'primary', effects: [openTool] },
      { id: 'bed', text: 'Come and sleep here instead', icon: 'bed', tone: 'warm', when: (s) => answerOf(s, ID) !== 'bed', answer: 'bed', to: 'bed' },
      { id: 'dress', text: 'Let’s dress you for it instead', icon: 'hat', tone: 'warm', when: (s) => answerOf(s, ID) !== 'dress', answer: 'dress', to: 'dress' },
      { id: 'stories', text: 'Never mind sleep. Tell me about fish', icon: 'chat', tone: 'plain', answer: 'stories', to: 'stories' },
    ] },
    { id: 'end', lines: [], go: (s) => { const v = varsOf(s, ID), a = answerOf(s, ID) ?? 'stories'; return a === 'bed' ? (v.sofa ? 'bed-sofa' : v.shared ? 'bed-shared' : 'bed-own') : a === 'dress' ? (v.brim ? 'dress-brim' : 'dress-wool') : 'end-stories'; } },
    { id: 'bed-sofa', to: 'end-bed', lines: [{ who: 'finn', text: 'Nine hours on that {colour} sofa. I slept like something washed up. People stepped round me very kindly.', mood: 'happy' }] },
    { id: 'bed-shared', to: 'end-bed', lines: [{ who: 'finn', text: 'I went off at once. I’m told I talk. I’m told I was asked to stop, and that I said “not until the net’s in”.', mood: 'happy' }] },
    { id: 'bed-own', to: 'end-bed', lines: [{ who: 'finn', text: 'A whole bed, in {colour}. I slept right in the middle of it, like a king, or a starfish.', mood: 'happy' }] },
    { id: 'end-bed', to: 'bye', lines: [{ who: 'finn', text: 'So quiet. I woke at four to listen to it.' }] },
    { id: 'dress-brim', to: 'end-dress', lines: [{ who: 'finn', text: 'It lands on the brim and runs off to the side. I’ve a gutter, {me}. I’m a house.', mood: 'happy' }] },
    { id: 'dress-wool', to: 'end-dress', lines: [{ who: 'finn', text: 'It lands on the hat and gives up. I never heard the late one. I lay there wondering if it was all right.', mood: 'happy' }] },
    { id: 'end-dress', lines: [], go: (s) => (varsOf(s, ID).print ? 'dress-print' : 'dress-plain') },
    { id: 'dress-print', to: 'bye', lines: [{ who: 'finn', text: 'And a pattern. In bed. I felt as if I was expected somewhere.' }] },
    { id: 'dress-plain', to: 'bye', lines: [{ who: 'finn', text: 'I looked very well in the {colour}. It was wasted on the dark.' }] },
    { id: 'end-stories', to: 'bye', lines: [
      { who: 'finn', text: 'That’s eleven fish, and it’s getting light. I told you the last one twice.' },
      { who: 'finn', text: 'You asked a question the second time. That was good of you.', mood: 'happy' },
    ] },
    { id: 'bye', effects: [{ do: 'run', fn: dayClothes }, { do: 'run', fn: (g: Game) => setFacts(g, ID, { [`${ID}.end`]: answerOf(g.store.state, ID) ?? 'stories' }) }, thank(ID, 'finn', 12)], lines: [
      { who: 'player', text: 'I had a look at your roof. There’s nothing wrong with it. It’s a cracked mug, on the shelf over your bunk.' },
      { who: 'finn', text: 'The anchor mug? I fill that every night, in case I’m thirsty.', mood: 'surprised' },
      { who: 'finn', text: 'I’ll not throw it out. I’ll move the bunk. Here, you have the anchors. They were the best part of it.' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 80 }, { do: 'unlock', key: 'print:anchors' }],
  rewardText: 'The anchors print, off a mug that nearly holds water. 80 shells.',
});

/** Out of his night things. They stay in his locker for next time. */
function dayClothes(g: Game): void {
  if (g.store.state.residents.finn?.wearing === 'sleep') g.store.dispatch('sim.write', { apply: (s) => { s.residents.finn.wearing = 'everyday'; } });
}

smallTalk(
  { id: 'drip-bed', who: 'finn', lines: ['I slept through again.', 'No drip?', 'No. I got up twice to check.'], when: ended('bed') },
  { id: 'drip-dress', who: 'finn', lines: ['I’m a two-hat man now.', 'What’s the other one for?', 'Lying down.'], when: ended('dress') },
  { id: 'drip-stories', who: 'finn', lines: ['Did I finish the one about the ling?', 'Twice.', 'Then you’ve not heard the third end.'], when: ended('stories') },
);
habits({ id: 'fish-evenings', who: ['finn'], act: 'tea', from: 1110, to: 1180, house: (s) => s.player.house, when: ended('stories'), minutes: 60, days: (d) => d % 5 === 2 });
