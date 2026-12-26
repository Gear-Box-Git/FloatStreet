import type { Game } from '@/core/game';
import type { ClothingLayer, Exterior, GameState, WornPiece } from '@/core/types';
import { quests } from '@/quests/contracts';
import { answerOf, changedClothes, checklist, colourWord, homeOf, isLoud, lookSign, noteClothes, openTool, remember, setFacts, setVars, thank, varsOf, outfitOf } from '@/quests/goals';
import { smallTalk } from '@/quests/legacy';

const ID = 'theo-heron';
const PARTS = ['hull', 'railing', 'flag'] as const;
const sign = (e: Exterior, p: (typeof PARTS)[number]) => `${p === 'railing' ? e.railing : ''}/${lookSign(e[`${p}Look`])}`;
const boat = (s: Readonly<GameState>) => PARTS.map((p) => sign(homeOf(s).exterior, p)).join('|');
/** Parts that look different now, and the loud colour in each if it has one. */
const changed = (s: Readonly<GameState>) => {
  const e = homeOf(s).exterior, was = String(varsOf(s, ID).boat ?? '').split('|');
  return PARTS.filter((p, i) => sign(e, p) !== was[i] && !(p === 'railing' && e.railing === 'rail-none')).map((part) => ({ part, loud: e[`${part}Look`].c.slice(0, 2).find(isLoud) })).sort((a, b) => Number(!!b.loud) - Number(!!a.loud));
};
const noisy = (p?: WornPiece): p is WornPiece => !!p && p.look.c.slice(0, 2).some(isLoud);
const din = (s: Readonly<GameState>) => { const o = outfitOf(s, 'theo'); return (Object.keys(o) as ClothingLayer[]).map((l) => o[l]).filter(noisy); };
const ended = (...how: string[]) => (s: GameState) => how.includes(String(s.facts[`${ID}.end`]));

quests.add({
  id: ID, title: 'With eye contact', kind: 'favour', giver: 'theo', order: 12, visitors: ['theo'],
  summary: 'Theo is standing between a heron and a tray',
  when: (s) => s.facts['oda.home'] === true,
  answers: [
    { id: 'boat', label: 'Something it won’t walk past', designed: true, legacy: 'The heron goes the long way round your raft.' },
    { id: 'dress', label: 'Dress Theo so it thinks again', designed: true, legacy: 'Bees follow Theo home.' },
    { id: 'oda', label: 'Ask Oda, who knows the heron', designed: false, legacy: 'Clement has his stories at Oda’s, standing up.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Theo about the heron', talk: { with: 'theo', start: 'hello' }, marker: () => ({ resident: 'theo' }) },
    {
      id: 'boat', phase: 1, task: 'Paint the hull, railing or flag to frighten a heron', talk: { with: 'theo', start: 'again' }, tool: () => ({ mode: 'build' }),
      goal: (game) => { const c = changed(game.store.state); return checklist([[c.length > 0, 'Give the hull, the railing or the flag a new colour. They’re all under Deck and hull.'], [!!c[0]?.loud, 'Louder. Buoy red, lifejacket orange, marigold: a colour you could hear.']]); },
      then: [{ do: 'run', fn: (g) => { const c = changed(g.store.state)[0]; setVars(g, ID, { part: c?.part ?? 'flag', colour: colourWord(c?.loud ?? 'red') }); } }, { do: 'step', step: 'end' }],
    },
    {
      id: 'dress', phase: 1, task: 'Dress Theo louder than a heron can bear', talk: { with: 'theo', start: 'again' }, tool: () => ({ mode: 'dress', args: { resident: 'theo' } }),
      goal: (game) => {
        const s = game.store.state, d = din(s);
        return checklist([[changedClothes(s, ID, 'theo'), 'Something louder. He’s dressed so as not to upset the beans.'], [d.length >= 3, `Three things in loud colours, all at once. ${d.length} so far.`], [d.some((p) => p.look.print), 'Now a pattern on one of them. Two colours arguing.']]);
      },
      then: [{ do: 'run', fn: (g) => { const o = outfitOf(g.store.state, 'theo'); setVars(g, ID, { hat: noisy(o.hat) }); } }, { do: 'step', step: 'end' }],
      marker: () => ({ resident: 'theo' }),
    },
    { id: 'oda', phase: 1, task: 'Ask Oda about her heron', talk: { with: 'oda', start: 'oda-heron' }, marker: () => ({ house: 'oda-house', resident: 'oda' }) },
    { id: 'end', phase: 2, task: 'See what Theo has left', talk: { with: 'theo', start: 'end' }, marker: () => ({ resident: 'theo' }) },
  ],
  talk: [
    {
      id: 'hello', effects: [remember(ID, 'boat', boat), noteClothes(ID, 'theo')], lines: [
        { who: 'theo', text: 'I brought the seedlings over here to get them away from the heron. The heron’s come with us.' },
        { who: 'theo', text: 'It eats one leaf at a time. Slowly. It looks at me while it’s doing it.', mood: 'tired' },
        { who: 'player', text: 'Have you asked it to stop?' },
        { who: 'theo', text: 'I put out a proper dinner for it, so it wouldn’t need to. It brought a friend.' },
      ],
      choices: [
        { id: 'boat', text: 'Paint something it won’t walk past', icon: 'flag', tone: 'primary', answer: 'boat', to: 'boat' },
        { id: 'dress', text: 'You could dress more alarmingly', icon: 'tee', tone: 'warm', answer: 'dress', to: 'dress' },
        { id: 'oda', text: 'Doesn’t Oda know that heron?', icon: 'chat', tone: 'plain', answer: 'oda', to: 'oda' },
      ],
    },
    { id: 'boat', effects: [{ do: 'step', step: 'boat' }, openTool], lines: [{ who: 'theo', text: 'Something loud. The hull, the railing, the flag. It’s a private sort of bird. It wouldn’t want to be seen near it.', mood: 'happy' }] },
    { id: 'dress', effects: [{ do: 'step', step: 'dress' }, openTool], lines: [{ who: 'theo', text: 'I’ve always worn what the lettuces find restful. You’re right. I’ve been part of the problem.' }] },
    { id: 'oda', effects: [{ do: 'step', step: 'oda' }], lines: [{ who: 'theo', text: 'Does she? She’s never said. Mind you, the heron’s never said, either.', mood: 'surprised' }] },
    { id: 'again', lines: [{ who: 'theo', text: 'It’s had the parsley. It gave a little nod afterwards. How are we doing?', mood: 'tired' }], choices: [
      { id: 'on', text: 'Louder by the minute', icon: 'brush', tone: 'primary', effects: [openTool] },
      { id: 'boat', text: 'Let’s paint something instead', icon: 'flag', tone: 'warm', when: (s) => answerOf(s, ID) !== 'boat', answer: 'boat', to: 'boat' },
      { id: 'dress', text: 'Let’s dress you up instead', icon: 'tee', tone: 'warm', when: (s) => answerOf(s, ID) !== 'dress', answer: 'dress', to: 'dress' },
      { id: 'oda', text: 'I’ll have a word with Oda', icon: 'chat', tone: 'plain', answer: 'oda', to: 'oda' },
    ] },
    { id: 'oda-heron', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'player', text: 'There’s a heron eating Theo’s seedlings. Slowly.' },
      { who: 'oda', text: 'Tall? Grey? Looks as if he’s come about the lease? That’s Clement.' },
      { who: 'oda', text: 'He’s not hungry. I stopped a story at the good bit in March, and he’s been eating to pass the time.' },
      { who: 'oda', text: 'Send him over. And tell Theo it was never personal. Except the parsley. He can’t stand parsley.', mood: 'happy' },
    ] },
    { id: 'end', lines: [], go: (s) => { const a = answerOf(s, ID) ?? 'oda'; return a === 'boat' ? `boat-${varsOf(s, ID).part ?? 'flag'}` : a === 'dress' ? 'end-dress' : 'end-oda'; } },
    { id: 'boat-hull', to: 'bye', lines: [{ who: 'theo', text: 'It landed beside your hull, looked at the {colour}, looked at its own legs, and left. I think they clashed.', mood: 'happy' }] },
    { id: 'boat-railing', to: 'bye', lines: [{ who: 'theo', text: 'It got as far as the {colour} railing and stopped, like somebody remembering they’d left the iron on.', mood: 'happy' }] },
    { id: 'boat-flag', to: 'bye', lines: [{ who: 'theo', text: 'It can’t bear that {colour} flag. It’s two rafts along, with its back to us, eating a reed very pointedly.', mood: 'happy' }] },
    { id: 'end-dress', lines: [{ who: 'theo', text: 'I went out at dawn. It looked at me. I looked at me. We both took a step back.', mood: 'happy' }], go: (s) => (varsOf(s, ID).hat ? 'dress-hat' : 'dress-bare') },
    { id: 'dress-hat', to: 'bye', lines: [{ who: 'theo', text: 'Then I took the hat off, to be polite. I think it thought my head came off. It went straight up, like a deckchair.' }] },
    { id: 'dress-bare', to: 'bye', lines: [{ who: 'theo', text: 'The bees love it, though. I’ve been a flower since about nine. I haven’t liked to sit down.' }] },
    { id: 'end-oda', to: 'bye', lines: [{ who: 'theo', text: 'It left half way through a chive and went straight to her window. It’s called Clement? I’ve been calling it “please”.', mood: 'happy' }] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, ID, { [`${ID}.end`]: answerOf(g.store.state, ID) ?? 'oda' }) }, thank(ID, 'theo', 12)], lines: [
      { who: 'theo', text: 'The seedlings have been very brave. I’ve told them all so, one by one. It took the afternoon.' },
      { who: 'theo', text: 'I’ve drawn you some ferns. It’s what I was doing when I couldn’t look.' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 80 }, { do: 'unlock', key: 'print:ferns' }],
  rewardText: 'The ferns print, drawn while not looking. 80 shells.',
});

smallTalk(
  { id: 'heron-boat', who: 'theo', lines: ['The heron’s learned to look at your raft sideways.', 'Is that progress?', 'It’s respect.'], when: ended('boat') },
  { id: 'heron-dress', who: 'theo', lines: ['A bee followed me home again.', 'What did you do?', 'Put a saucer out. It’s got my sleeve now.'], when: ended('dress') },
  { id: 'heron-oda', who: 'oda', lines: ['Clement was late today.', 'Who’s Clement?', 'Tall. Grey. Listens standing up.'], when: ended('oda') },
  { id: 'heron-lettuce', who: 'theo', lines: ['The lettuces have grown back.', 'All of them?', 'The brave ones first.'], when: ended('boat', 'dress', 'oda'), mood: 'happy' },
);
