import type { Game } from '@/core/game';
import type { GameState, Room } from '@/core/types';
import { quests, type Effect } from '@/quests/contracts';
import { answerOf, changedClothes, checklist, colourWord, freshItems, hasTag, homeOf, inPlace, isA, isDone, isLoud, livesHere, noteClothes, noteItems, openTool, outfitOf, setFacts, setVars, shares, thank, varsOf } from '@/quests/goals';
import { habits, smallTalk } from '@/quests/legacy';
import { junoAshore } from '@/sim/street';

const ID = 'juno-tune', END = `${ID}.end`;
const isCurtain = (i: { def: string }) => i.def.startsWith('curtain');
/** How far each room has got towards swallowing a tune. The softest first. */
const softest = (s: Readonly<GameState>) => {
  const h = homeOf(s), now = new Set(freshItems(s, ID, h).map((i) => i.id));
  return Object.values(h.rooms).map((room: Room) => { const l = inPlace(h, room.id); return { rug: l.find((i) => isA(i, 'rugs') && now.has(i.id)), curtains: l.find((i) => isCurtain(i) && now.has(i.id)), sit: l.some((i) => isA(i, 'seating', 'beds') && hasTag(i, 'soft')) }; })
    .sort((a, b) => Number(!!b.rug) + Number(!!b.curtains) + Number(b.sit) / 2 - Number(!!a.rug) - Number(!!a.curtains) - Number(a.sit) / 2)[0];
};
const muffler = (s: Readonly<GameState>) => outfitOf(s, 'juno').scarf;
const ends = (how: string): Effect[] => [{ do: 'set', key: 'how', value: how }, { do: 'step', step: 'end' }];

quests.add({
  id: ID, title: 'A tune with no end', kind: 'favour', giver: 'juno', order: 20, visitors: ['juno', 'theo'],
  summary: 'Juno is whistling, and your foot is tapping',
  when: (s) => s.facts['oda.home'] === true && isDone(s, 'lost-luggage'),
  answers: [
    { id: 'room', label: 'A soft room to whistle in', designed: true, legacy: 'Juno comes round to do the chorus.' },
    { id: 'scarf', label: 'Something to whistle into', designed: true, legacy: 'Juno can be seen but not heard.' },
    { id: 'ending', label: 'Write it an ending', designed: false, legacy: 'Juno has started on a second verse.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Juno how the tune ends', talk: { with: 'juno', start: 'hello' }, marker: () => ({ resident: 'juno' }) },
    {
      id: 'room', phase: 1, task: 'Make a room soft enough to swallow a tune', talk: { with: 'juno', start: 'again' }, tool: () => ({ mode: 'decorate' }),
      goal: (game) => { const r = softest(game.store.state); return checklist([[!!r?.rug, 'Pick a room and give it a rug: a new one, or a new colour.'], [!!r?.curtains, 'New curtains, in the same room as the new rug.'], [!!r?.sit, 'And a soft place to sit in there: a sofa, an armchair or a bed.']]); },
      then: [{ do: 'run', fn: (g) => { const r = softest(g.store.state), both = r?.rug && r.curtains && shares(r.rug.look, r.curtains.look); setVars(g, ID, { match: !!both, colour: both ? colourWord(both) : '' }); } }, { do: 'step', step: 'end' }],
    },
    {
      id: 'scarf', phase: 1, task: 'Find Juno something to whistle into', talk: { with: 'juno', start: 'again' }, tool: () => ({ mode: 'dress', args: { resident: 'juno' } }),
      goal: (game) => { const s = game.store.state, m = muffler(s); return checklist([[!!m && changedClothes(s, ID, 'juno'), 'Under Extras, find a scarf and put it round her neck.'], [!!m && (isLoud(m.look.c[0]) || !!m.look.print), 'Give it a bright colour or a print. If we can’t hear her, we have to see her.']]); },
      then: [{ do: 'run', fn: (g) => { const m = muffler(g.store.state); setVars(g, ID, { print: !!m?.look.print, colour: colourWord(m?.look.c[0] ?? 'red') }); } }, { do: 'step', step: 'end' }],
      marker: () => ({ resident: 'juno' }),
    },
    { id: 'end', phase: 2, task: 'Listen to Juno, if you can hear her', talk: { with: 'juno', start: 'end' }, marker: () => ({ resident: 'juno' }) },
  ],
  talk: [
    {
      id: 'hello', effects: [noteItems(ID), noteClothes(ID, 'juno')], lines: [
        { who: 'juno', text: 'See? You’re doing it too.' },
        { who: 'player', text: 'Doing what?' },
        { who: 'juno', text: 'Tapping. They’re all walking in time out there. I only know the one tune, and nobody ever taught me the end.' },
        { who: 'theo', text: 'I went past my own raft on Tuesday. Twice. There wasn’t a good place to stop.' },
      ],
      choices: [
        { id: 'room', text: 'Whistle in a room that soaks it up', icon: 'rug', tone: 'primary', answer: 'room', to: 'room' },
        { id: 'scarf', text: 'Whistle into something woolly', icon: 'scarf', tone: 'warm', answer: 'scarf', to: 'scarf' },
        { id: 'ending', text: 'Let’s write it an ending', icon: 'book', tone: 'plain', answer: 'ending', to: 'ending' },
      ],
    },
    { id: 'room', effects: [{ do: 'step', step: 'room' }, openTool], lines: [{ who: 'juno', text: 'Rug, curtains, something squashy to sit on. The ferry’s all tin. You whistle once and it’s with you till Friday.', mood: 'happy' }] },
    { id: 'scarf', effects: [{ do: 'step', step: 'scarf' }, openTool], lines: [{ who: 'juno', text: 'A muffler! Like on an engine. Make it a loud one, though, or people will think I’ve gone.', mood: 'happy' }] },
    { id: 'ending', to: 'last-note', lines: [
      { who: 'theo', text: 'I’ve got three tunes, and one of them’s finished. You could have the end off that.' },
      { who: 'juno', text: 'Won’t you need it?' },
      { who: 'theo', text: 'I’ve usually arrived by then.' },
    ] },
    { id: 'last-note', lines: [{ who: 'juno', text: 'Go on, then. What’s the very last note do?' }], choices: [
      { id: 'up', text: 'Goes up, as if you’ve spotted something', icon: 'star', tone: 'primary', effects: ends('up') },
      { id: 'down', text: 'Goes down, like getting into a bath', icon: 'bath', tone: 'warm', effects: ends('down') },
      { id: 'stamp', text: 'There isn’t one. You stamp', icon: 'shoe', tone: 'plain', effects: ends('stamp') },
    ] },
    { id: 'again', lines: [{ who: 'juno', text: 'Nine people went down the jetty in step this morning. It was only the queue for bread.' }], choices: [
      { id: 'on', text: 'Hum for a bit. Nearly there', icon: 'tick', tone: 'primary', effects: [openTool] },
      { id: 'room', text: 'Let’s make you a soft room', icon: 'rug', tone: 'warm', when: (s) => answerOf(s, ID) !== 'room', answer: 'room', to: 'room' },
      { id: 'scarf', text: 'Let’s try something woolly', icon: 'scarf', tone: 'warm', when: (s) => answerOf(s, ID) !== 'scarf', answer: 'scarf', to: 'scarf' },
      { id: 'ending', text: 'What if it just had an ending?', icon: 'book', tone: 'plain', answer: 'ending', to: 'ending' },
    ] },
    { id: 'end', lines: [], go: (s) => { const v = varsOf(s, ID), a = answerOf(s, ID) ?? 'ending'; return a === 'room' ? (v.match ? 'room-match' : 'room-mixed') : a === 'scarf' ? (v.print ? 'scarf-print' : 'scarf-plain') : `ending-${v.how ?? 'up'}`; } },
    { id: 'room-match', to: 'room-last', lines: [{ who: 'juno', text: 'I whistled at all that {colour} and nothing came back. Not a peep. It’s like telling a secret to a jumper.', mood: 'happy' }] },
    { id: 'room-mixed', to: 'room-last', lines: [{ who: 'juno', text: 'The rug doesn’t go with the curtains, and the middle bit doesn’t go with the start. We got on straight away.', mood: 'happy' }] },
    { id: 'room-last', to: 'bye', lines: [{ who: 'juno', text: 'Then I sat down half way through, and stopped. That’s the end. It was sitting down. All these years.', mood: 'surprised' }] },
    { id: 'scarf-print', to: 'bye', lines: [{ who: 'juno', text: 'You can’t hear a note. They’ve started walking in time to the pattern instead. It’s ever so slightly faster.', mood: 'happy' }] },
    { id: 'scarf-plain', to: 'bye', lines: [{ who: 'juno', text: 'You can’t hear a note. Captain just looks for the {colour} bit and says, “There goes the chorus.”', mood: 'happy' }] },
    { id: 'ending-up', to: 'theo-last', lines: [{ who: 'juno', text: 'I did it on the jetty, with the up bit. Everybody stopped and looked where I was looking. There was nothing there. Perfect.', mood: 'happy' }] },
    { id: 'ending-down', to: 'theo-last', lines: [{ who: 'juno', text: 'I did it on the jetty, with the down bit. Nine people sat down. Some of them weren’t near anything.', mood: 'happy' }] },
    { id: 'ending-stamp', to: 'theo-last', lines: [{ who: 'juno', text: 'I did it on the jetty, with the stamp. Everybody stopped dead. One man said thank you.', mood: 'happy' }] },
    { id: 'theo-last', to: 'bye', lines: [{ who: 'theo', text: 'I don’t miss it. I set off for the shops this morning and saw the whole harbour.' }] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, ID, { [END]: answerOf(g.store.state, ID) ?? 'room' }) }, thank(ID, 'juno', 12)], lines: [
      { who: 'juno', text: 'I drew it out for you, how it goes. Up, down, up, down, up. You could put it on a cushion.' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 100 }, { do: 'unlock', key: 'print:zigzag' }],
  rewardText: 'Juno’s Chevron print, which is the tune, drawn. 100 shells.',
});

smallTalk(
  { id: `${ID}.chorus`, who: 'juno', lines: ['Mind if I use your soft room?', 'Is it urgent?', 'It’s the chorus.'], when: (s, _a, b) => s.facts[END] === 'room' && b.home === s.player.house },
  { id: `${ID}.quiet`, lines: ['Is Juno whistling?', 'I can’t hear anything.', 'Then yes.'], when: (s, a, b) => s.facts[END] === 'scarf' && a.id !== 'juno' && b.id !== 'juno' && junoAshore(s) },
  { id: `${ID}.verse`, who: 'juno', lines: ['It’s finished, you know. The tune.', 'So what do you whistle now?', 'The second verse. It hasn’t got a middle.'], when: (s) => s.facts[END] === 'ending' },
);
habits({ id: `${ID}.chorus`, who: ['juno'], act: 'tea', from: 1040, to: 1120, house: (s) => s.player.house, when: (s) => s.facts[END] === 'room' && !livesHere(s, 'juno') && junoAshore(s), minutes: 45, days: (d) => d % 4 === 2 });
