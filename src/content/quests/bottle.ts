import type { Game } from '@/core/game';
import type { GameState, PlacedItem } from '@/core/types';
import { hexOf, look } from '@/data/palette';
import { quests } from '@/quests/contracts';
import { answerOf, canSit, changedClothes, checklist, chosenColours, colourWord, freshItems, freshRooms, homeOf, inPlace, isA, isBed, isBright, lookSign, near, noteClothes, noteItems, noteRooms, onTopOf, openTool, outfitOf, placeOf, placeWord, remember, rested, seatCount, setFacts, setVars, tally, thank, varsOf } from '@/quests/goals';
import { habits, smallTalk } from '@/quests/legacy';
import { shortName } from '@/sim/words';

const SERIES = { id: 'bottle', title: 'The bottle', of: 3 };
const lightFor = (s: Readonly<GameState>, i: PlacedItem) => { const h = homeOf(s); return [...near(h, i, 2.4), ...onTopOf(h, i)].some((q) => isA(q, 'lights')); };

/* ---------- 1. Dear Finder ---------- */
const ONE = 'bottle-1';
const desks = (s: Readonly<GameState>) => {
  const h = homeOf(s), fresh = freshItems(s, ONE, h);
  return fresh.filter((i) => isA(i, 'tables')).map((t) => ({ t, lit: lightFor(s, t), laid: onTopOf(h, t).filter((i) => !isA(i, 'lights')) })).sort((a, b) => Number(b.lit) + Math.min(b.laid.length, 2) - Number(a.lit) - Math.min(a.laid.length, 2));
};
quests.add({
  id: ONE, title: 'Dear Finder', kind: 'story', giver: 'pip', order: 71, series: { ...SERIES, part: 1 }, visitors: ['pip'],
  summary: 'Pip is dripping on your deck, holding a bottle',
  when: (s) => s.facts['oda.home'] === true && tally(s) >= 15,
  answers: [
    { id: 'table', label: 'Lay out the evidence', designed: true, legacy: 'Exhibit B is still a person of interest.' },
    { id: 'sleuth', label: 'Dress a proper detective', designed: true, legacy: 'Pip has a detecting coat.' },
    { id: 'guess', label: 'Guess the rest, together', designed: false, legacy: 'The letter has nine endings now.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Pip about the bottle', talk: { with: 'pip', start: 'hello' }, marker: () => ({ resident: 'pip' }) },
    {
      id: 'table', phase: 1, task: 'Give the evidence a table and a good light', talk: { with: 'pip', start: 'again' }, tool: () => ({ mode: 'decorate' }),
      goal: (game) => { const d = desks(game.store.state)[0]; return checklist([[!!d, 'A table, a desk or a cabinet. New, or moved for the purpose.'], [!!d?.lit, 'Light it. A lamp on it, or close by. Detectives lean into lamps.'], [(d?.laid.length ?? 0) >= 2, `Lay out two things as evidence. It hardly matters what. ${d?.laid.length ?? 0} so far.`]]); },
      then: [{ do: 'run', fn: (g) => { const s = g.store.state, d = desks(s)[0]; if (d?.laid[0]) setVars(g, ONE, { thing: shortName(d.laid[0].def), room: placeWord(homeOf(s), placeOf(d.t)) }); } }, { do: 'step', step: 'end' }],
    },
    {
      id: 'sleuth', phase: 1, task: 'Dress Pip as a proper detective', talk: { with: 'pip', start: 'again' }, tool: () => ({ mode: 'dress', args: { resident: 'pip' } }), marker: () => ({ resident: 'pip' }),
      goal: (game) => { const s = game.store.state, o = outfitOf(s, 'pip'); return checklist([[!!o.coat, 'A coat, for turning the collar up.'], [!!(o.hat || o.glasses), 'A hat to look out from under, or glasses to take off slowly.'], [changedClothes(s, ONE, 'pip'), 'Change something. She has worn that one on other cases.']]); },
      then: [{ do: 'run', fn: (g) => { const c = outfitOf(g.store.state, 'pip').coat; if (c) setVars(g, ONE, { colour: colourWord(c.look.c[0]), loud: isBright(look(c.look.c[0])) || !!c.look.print }); } }, { do: 'step', step: 'end' }],
    },
    { id: 'end', phase: 2, task: 'Hear what Pip has worked out', talk: { with: 'pip', start: 'end' }, marker: () => ({ resident: 'pip' }) },
  ],
  talk: [
    {
      id: 'hello', effects: [noteItems(ONE), noteClothes(ONE, 'pip')], lines: [
        { who: 'pip', text: 'I found a bottle with a letter in. The sea’s eaten half of it.', mood: 'happy' },
        { who: 'pip', text: '“Dear Finder. It’s very blue here. We have measured the bottom twice, and it’s all still there.” Then it’s just wet.' },
        { who: 'player', text: 'Is that everything?' },
        { who: 'pip', text: 'There’s a PS. “PS. Don’t forget to dry your”. And that’s it. Dry your WHAT?', mood: 'surprised' },
      ],
      choices: [
        { id: 'table', text: 'That’s evidence. It needs a table', icon: 'table', tone: 'primary', answer: 'table', to: 'table' },
        { id: 'sleuth', text: 'This wants a proper detective', icon: 'hat', tone: 'warm', answer: 'sleuth', to: 'sleuth' },
        { id: 'guess', text: 'Let’s guess the other half', icon: 'chat', tone: 'plain', answer: 'guess', to: 'guess' },
      ],
    },
    { id: 'table', effects: [{ do: 'step', step: 'table' }, openTool], lines: [{ who: 'pip', text: 'With a lamp. And there has to be other evidence, or the letter will know it’s the main one.', mood: 'happy' }] },
    { id: 'sleuth', effects: [{ do: 'step', step: 'sleuth' }, openTool], lines: [{ who: 'pip', text: 'Me? Good. I’ve already got the questions. I just need the coat.', mood: 'happy' }] },
    { id: 'guess', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'pip', text: '“Dry your dog.”' },
      { who: 'player', text: '“Dry your hands before you touch the piano.”' },
      { who: 'pip', text: '“Dry your other dog.” This is going really well.', mood: 'happy' },
    ] },
    { id: 'again', lines: [{ who: 'pip', text: 'I smelled the letter. It smells of engine and toast. I’ve written that down. Are we ready?' }], choices: [
      { id: 'on', text: 'Almost', icon: 'lamp', tone: 'primary', effects: [openTool] },
      { id: 'table', text: 'Let’s lay out the evidence instead', icon: 'table', tone: 'warm', when: (s) => answerOf(s, ONE) !== 'table', answer: 'table', to: 'table' },
      { id: 'sleuth', text: 'Let’s dress you as a detective', icon: 'hat', tone: 'warm', when: (s) => answerOf(s, ONE) !== 'sleuth', answer: 'sleuth', to: 'sleuth' },
      { id: 'guess', text: 'We could just guess the rest', icon: 'chat', tone: 'plain', answer: 'guess', to: 'guess' },
    ] },
    { id: 'end', lines: [], go: (s) => { const v = varsOf(s, ONE), a = answerOf(s, ONE); return a === 'sleuth' ? (v.loud ? 'sleuth-loud' : 'sleuth-plain') : a === 'guess' ? 'end-guess' : 'end-table'; } },
    { id: 'end-table', to: 'found', lines: [{ who: 'pip', text: 'I’ve done all of it. Exhibit A is the letter. Exhibit B is your {thing}. It’s got no alibi, but I don’t think it can write.', mood: 'happy' }] },
    { id: 'sleuth-loud', to: 'found', lines: [{ who: 'pip', text: 'You can’t follow people in that {colour} coat. They see you. But then they come up and tell you things, so it’s better, actually.', mood: 'happy' }] },
    { id: 'sleuth-plain', to: 'found', lines: [{ who: 'pip', text: 'I followed Theo for an hour in the {colour} coat, and he only offered me a sandwich twice.', mood: 'happy' }] },
    { id: 'end-guess', to: 'found', lines: [{ who: 'pip', text: 'We got nine endings. I’ve put them all in the bottle with the letter, so now it’s about five letters.', mood: 'happy' }] },
    { id: 'found', to: 'bye', lines: [
      { who: 'pip', text: 'Findings. It’s in pencil, because pencil doesn’t run. It came in past the far buoy. And the sevens have got belts on.' },
      { who: 'player', text: 'What does Theo think?' },
      { who: 'pip', text: 'He read it, and went quiet, and made soup. He always makes soup when he knows something.' },
    ] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => { const s = g.store.state; setFacts(g, ONE, { 'bottle.letter': answerOf(s, ONE) ?? 'table', 'bottle.exhibit': String(varsOf(s, ONE).thing ?? 'table') }); } }, thank(ONE, 'pip', 12)], lines: [
      { who: 'pip', text: 'And there’s another one. It came this morning. The sea’s hardly touched it.' },
      { who: 'player', text: 'What does it say?' },
      { who: 'pip', text: 'I’m going to read it by myself first. That’s just procedure.' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 120 }, { do: 'unlock', key: 'print:crests' }],
  rewardText: 'Wave crests, a print copied off the letter by Pip. 120 damp shells.',
});

/* ---------- 2. Answering a bottle ---------- */
const TWO = 'bottle-2';
const shine = (c: string) => { const h = hexOf(c); return (parseInt(h.slice(1, 3), 16) * 0.3 + parseInt(h.slice(3, 5), 16) * 0.59 + parseInt(h.slice(5, 7), 16) * 0.11) / 255; };
const beacons = (s: Readonly<GameState>) => {
  const h = homeOf(s);
  return freshItems(s, TWO, h).filter((i) => isA(i, 'lights') && ['deck', 'roof'].includes(placeOf(i))).map((i) => ({ i, own: chosenColours(i)[0], seat: near(h, i, 2.4).some(canSit) })).sort((a, b) => Number(!!b.own) + Number(b.seat) - Number(!!a.own) - Number(a.seat));
};
quests.add({
  id: TWO, title: 'Answering a bottle', kind: 'story', giver: 'pip', order: 72, series: { ...SERIES, part: 2 }, visitors: ['pip'],
  summary: 'Pip has three bottles and a serious face',
  when: (s) => rested(s, ONE, 2),
  answers: [
    { id: 'flag', label: 'A flag a ship can read', designed: true, legacy: 'Your flag says “found it”, to one ship.' },
    { id: 'light', label: 'A light to leave on', designed: true, legacy: 'There is a light on, just in case.' },
    { id: 'bottle', label: 'Send one back', designed: false, legacy: 'Pip knows the times of the tides.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Pip about the other bottles', talk: { with: 'pip', start: 'hello' }, marker: () => ({ resident: 'pip' }) },
    {
      id: 'flag', phase: 1, task: 'Fly a flag that can be read from a ship', talk: { with: 'pip', start: 'again' }, tool: () => ({ mode: 'build' }),
      goal: (game) => {
        const s = game.store.state, f = homeOf(s).exterior.flagLook;
        return checklist([[lookSign(f) !== varsOf(s, TWO).flag, 'Change your flag. It’s under Deck, in the building tray.'], [Math.abs(shine(f.c[0]) - shine(f.c[1])) >= 0.3, 'Make its first two colours one dark and one pale. The ship is a long way off.']]);
      },
      then: [{ do: 'run', fn: (g) => { const c = homeOf(g.store.state).exterior.flagLook.c.map(colourWord); setVars(g, TWO, { colour: c[0], other: c[1] }); } }, { do: 'step', step: 'end' }],
    },
    {
      id: 'light', phase: 1, task: 'Put out a light that can’t be mistaken for anyone else’s', talk: { with: 'pip', start: 'again' }, tool: () => ({ mode: 'decorate' }),
      goal: (game) => { const b = beacons(game.store.state)[0]; return checklist([[!!b, 'A new lamp, outside on the deck, where a ship could see it.'], [!!b?.own, 'Give it a colour of its own, or it’s only somebody’s lamp.'], [!!b?.seat, 'A seat beside it. Somebody has to keep watch.']]); },
      then: [{ do: 'run', fn: (g) => { const b = beacons(g.store.state)[0]; if (b?.own) setVars(g, TWO, { colour: colourWord(b.own) }); } }, { do: 'step', step: 'end' }],
    },
    { id: 'end', phase: 2, task: 'Ask Pip if anybody answered', talk: { with: 'pip', start: 'end' }, marker: () => ({ resident: 'pip' }) },
  ],
  talk: [
    { id: 'hello', lines: [], effects: [noteItems(TWO), remember(TWO, 'flag', (s) => lookSign(homeOf(s).exterior.flagLook))], go: (s) => `hello-${s.facts['bottle.letter'] ?? 'table'}` },
    { id: 'hello-table', to: 'ask', lines: [{ who: 'pip', text: 'The evidence is up to three bottles. I’ve let your {bottle.exhibit} go.' }] },
    { id: 'hello-sleuth', to: 'ask', lines: [{ who: 'pip', text: 'I’m still on the case. I sleep in the coat. There’s three bottles now.' }] },
    { id: 'hello-guess', to: 'ask', lines: [{ who: 'pip', text: 'There’s three bottles now. It wasn’t “dog”. It wasn’t any of our dogs.' }] },
    {
      id: 'ask', lines: [
        { who: 'pip', text: 'They come every three weeks, from the same way. Somebody’s counting on the tide.' },
        { who: 'pip', text: '“Dear Finder. 700 metres here, and nobody in. I hope the collection is past fifty by now. PS. Dry your ears.”' },
        { who: 'player', text: 'How do they know you’ve got a collection?' },
        { who: 'pip', text: 'Everybody’s got a collection. The point is, they don’t know anyone’s found them. How do you answer a bottle?' },
      ],
      choices: [
        { id: 'flag', text: 'A flag they could read from a ship', icon: 'flag', tone: 'primary', answer: 'flag', to: 'flag' },
        { id: 'light', text: 'A light that we leave on', icon: 'lamp', tone: 'warm', answer: 'light', to: 'light' },
        { id: 'bottle', text: 'With a bottle', icon: 'mug', tone: 'plain', answer: 'bottle', to: 'bottle' },
      ],
    },
    { id: 'flag', effects: [{ do: 'step', step: 'flag' }, openTool], lines: [{ who: 'player', text: 'Who said it was a ship?' }, { who: 'pip', text: 'You did. Just then. Shall we do the flag?' }] },
    { id: 'light', effects: [{ do: 'step', step: 'light' }, openTool], lines: [{ who: 'pip', text: 'It has to be a weird colour. Or they’ll think it’s just someone being in.', mood: 'happy' }] },
    { id: 'bottle', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'player', text: 'What do you want to put?' },
      { who: 'pip', text: '“Fifty-two. Ears are dry. It’s quite blue here too.”' },
      { who: 'player', text: 'Shall we say who it’s from?' },
      { who: 'pip', text: 'No, that’s fine. They’ll work it out.' },
    ] },
    { id: 'again', lines: [{ who: 'pip', text: 'High tide’s at ten past four. I’ve got it on my hand. I’ve got the whole week on my arm.' }], choices: [
      { id: 'on', text: 'We’ll be ready', icon: 'flag', tone: 'primary', effects: [openTool] },
      { id: 'flag', text: 'Let’s fly a flag instead', icon: 'flag', tone: 'warm', when: (s) => answerOf(s, TWO) !== 'flag', answer: 'flag', to: 'flag' },
      { id: 'light', text: 'Let’s leave a light on instead', icon: 'lamp', tone: 'warm', when: (s) => answerOf(s, TWO) !== 'light', answer: 'light', to: 'light' },
      { id: 'bottle', text: 'Let’s just send a bottle back', icon: 'mug', tone: 'plain', answer: 'bottle', to: 'bottle' },
    ] },
    { id: 'end', lines: [], go: (s) => `end-${answerOf(s, TWO) ?? 'flag'}` },
    { id: 'end-flag', to: 'log', lines: [
      { who: 'pip', text: 'I looked up {colour} with {other}. It’s not in the signal book. So it only means what we say it means.' },
      { who: 'player', text: 'What do we say it means?' },
      { who: 'pip', text: '“Found it.”', mood: 'happy' },
    ] },
    { id: 'end-light', to: 'log', lines: [
      { who: 'pip', text: 'I stayed up. At nine there was a light right out on the edge. It went off, on, off. So I made our {colour} one go off, on, off.' },
      { who: 'player', text: 'Could it have been a buoy?' },
      { who: 'pip', text: 'Buoys don’t wait for you to finish.', mood: 'happy' },
    ] },
    { id: 'end-bottle', to: 'log', lines: [{ who: 'pip', text: 'It went out on the ebb, exactly the right way. I ran along the jetty next to it until there wasn’t any jetty.', mood: 'happy' }] },
    { id: 'log', to: 'bye', lines: [
      { who: 'pip', text: 'I’ve put it all in the log. Look. Three bottles, 700 metres, seven o’clock.' },
      { who: 'player', text: 'Your sevens have got belts on.' },
      { who: 'pip', text: 'Lots of people’s do.' },
    ] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, TWO, { 'bottle.reply': answerOf(g.store.state, TWO) ?? 'flag' }) }, thank(TWO, 'pip', 12)], lines: [
      { who: 'pip', text: 'If somebody had a secret, would you want it now, or when it’s finished?' },
      { who: 'player', text: 'When it’s finished.' },
      { who: 'pip', text: 'Good. It’s nearly finished.', mood: 'happy' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 140 }, { do: 'recipe', id: 'gift.bottle', name: 'Seven hundred metres', maker: 'Pip', look: look('navy', 'lagoon', 'sky', 'waves') }],
  rewardText: 'A finish from Pip, called Seven hundred metres. 140 shells.',
});

/* ---------- 3. The survey ship ---------- */
const THREE = 'bottle-3';
/** Rooms done up since, with a place for two people and somewhere to put fifty-two things. */
const dens = (s: Readonly<GameState>) => {
  const h = homeOf(s), fresh = freshItems(s, THREE, h), painted = freshRooms(s, THREE, h);
  return Object.values(h.rooms).map((r) => {
    const list = inPlace(h, r.id), comfy = list.filter((i) => canSit(i) || isBed(i)), beds = list.filter(isBed);
    const two = seatCount(list) >= 2 || beds.length >= 2 || beds.some((b) => /double/.test(b.def));
    return { r, two: two && comfy.some((i) => fresh.includes(i)), painted: painted.includes(r), show: list.some((i) => fresh.includes(i) && (isA(i, 'storage', 'tables') || /shelf/.test(i.def))), beds: beds.length > 0 };
  }).sort((a, b) => [b.two, b.painted, b.show].filter(Boolean).length - [a.two, a.painted, a.show].filter(Boolean).length);
};
quests.add({
  id: THREE, title: 'The survey ship', kind: 'story', giver: 'pip', order: 73, series: { ...SERIES, part: 3 }, visitors: ['pip', 'theo'],
  summary: 'Pip is on your deck, and her ears are dry',
  when: (s) => rested(s, TWO, 2),
  answers: [
    { id: 'room', label: 'A room for the two of them', designed: true, legacy: 'Pip and her mum have a room at yours when the ship is in.' },
    { id: 'taller', label: 'Dress Pip seven months taller', designed: true, legacy: 'Pip has clothes to grow into, and is.' },
    { id: 'jetty', label: 'Just be on the jetty', designed: false, legacy: 'Pip knows the best place to stand.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Pip what’s happened', talk: { with: 'pip', start: 'hello' }, marker: () => ({ resident: 'pip' }) },
    {
      id: 'room', phase: 1, task: 'Do up a room for two people with a week to catch up on', talk: { with: 'pip', start: 'again' }, tool: (s) => ({ mode: homeOf(s).raft.maxRooms > Object.keys(homeOf(s).rooms).length ? 'build' : 'decorate' }),
      goal: (game) => { const d = dens(game.store.state)[0]; return checklist([[!!d?.two, 'One room with a place for two: a bed or a couple of seats, and something new among them.'], [!!d?.show, 'A shelf or a table in there, new or moved, for showing somebody fifty-two things.'], [!!d?.painted, 'Paint its walls or its floor. It should look as if someone was expected.']]); },
      then: [{ do: 'run', fn: (g) => { const s = g.store.state, d = dens(s)[0]; if (d) setVars(g, THREE, { colour: colourWord(d.r.wall.c[0]), beds: d.beds }); } }, { do: 'step', step: 'end' }],
    },
    {
      id: 'taller', phase: 1, task: 'Dress Pip as somebody seven months taller', talk: { with: 'pip', start: 'again' }, tool: () => ({ mode: 'dress', args: { resident: 'pip' } }), marker: () => ({ resident: 'pip' }),
      goal: (game) => { const s = game.store.state, o = outfitOf(s, 'pip'); return checklist([[!!o.dress || (!!o.legs && !/shorts/.test(o.legs.def)), 'No shorts. Long trousers or a dress. Shorts are what she left in.'], [!!o.coat || /shirt|jumper/.test(o.top?.def ?? ''), 'Something grown-up on top: a shirt, a jumper or a coat.'], [changedClothes(s, THREE, 'pip'), 'Change something, so there’s something to notice.']]); },
      then: [{ do: 'run', fn: (g) => { const o = outfitOf(g.store.state, 'pip'), p = o.coat ?? o.dress ?? o.top; if (p) setVars(g, THREE, { colour: colourWord(p.look.c[0]), coat: !!o.coat }); } }, { do: 'step', step: 'end' }],
    },
    { id: 'end', phase: 2, task: 'Hear about the week', talk: { with: 'pip', start: 'end' }, marker: () => ({ resident: 'pip' }) },
  ],
  talk: [
    { id: 'hello', lines: [], effects: [noteItems(THREE), noteRooms(THREE), noteClothes(THREE, 'pip')], go: (s) => `hello-${s.facts['bottle.reply'] ?? 'flag'}` },
    { id: 'hello-flag', to: 'mum', lines: [{ who: 'pip', text: 'Bottle four. It says, “Dear Finder. We saw a flag. Nobody else aboard knew what it meant. I did.”' }] },
    { id: 'hello-light', to: 'mum', lines: [{ who: 'pip', text: 'Bottle four. It says, “Dear Finder. That wasn’t a buoy. That was me, with a torch. Go to bed.”' }] },
    { id: 'hello-bottle', to: 'mum', lines: [{ who: 'pip', text: 'Bottle four. It’s our one. They’ve written on the back. It says, “Fifty-two! Show me.”' }] },
    { id: 'mum', to: 'theo', lines: [
      { who: 'pip', text: 'It says they’re in on Thursday, too. So the secret’s finished. It’s my mum.' },
      { who: 'player', text: 'How long have you known?', mood: 'surprised' },
      { who: 'pip', text: 'Since the second one. It said ears. Nobody else minds about my ears.' },
    ] },
    { id: 'theo', to: 'ask', lines: [
      { who: 'theo', text: 'I knew at the first one. It’s my own sister’s handwriting. I didn’t like to spoil it.' },
      { who: 'pip', text: 'I knew you knew. You made SOUP.' },
      { who: 'player', text: 'Why didn’t you tell me?' },
      { who: 'pip', text: 'You were really enjoying it.' },
    ] },
    {
      id: 'ask', lines: [{ who: 'pip', text: 'She gets a week. Then they’ve got to measure the other half. What do you do with someone for a whole week?' }],
      choices: [
        { id: 'room', text: 'Have a room here, just you two', icon: 'bed', tone: 'primary', answer: 'room', to: 'room' },
        { id: 'taller', text: 'Show her how much you’ve grown', icon: 'tee', tone: 'warm', answer: 'taller', to: 'taller' },
        { id: 'jetty', text: 'Start by being on the jetty', icon: 'walk', tone: 'plain', answer: 'jetty', to: 'jetty' },
      ],
    },
    { id: 'room', effects: [{ do: 'step', step: 'room' }, openTool], lines: [{ who: 'pip', text: 'So we don’t have to do it all in front of Theo. He goes wobbly. It’s going to need a big shelf.', mood: 'happy' }] },
    { id: 'taller', effects: [{ do: 'step', step: 'taller' }, openTool], lines: [{ who: 'pip', text: 'Seven months. That’s about this much. She’s a measurer, so she’ll know if we’re exaggerating.', mood: 'happy' }] },
    { id: 'jetty', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'pip', text: 'Just stand there?' },
      { who: 'player', text: 'Just stand there. So you’re the first thing she sees.' },
      { who: 'pip', text: 'I’ll have to get there really early. What time does Thursday start?' },
    ] },
    { id: 'again', lines: [{ who: 'pip', text: 'I’ve stayed out of the water for two days. My fingers have gone all smooth. It’s horrible. Is it ready?' }], choices: [
      { id: 'on', text: 'It’ll be ready by Thursday', icon: 'star', tone: 'primary', effects: [openTool] },
      { id: 'room', text: 'Let’s do you a room instead', icon: 'bed', tone: 'warm', when: (s) => answerOf(s, THREE) !== 'room', answer: 'room', to: 'room' },
      { id: 'taller', text: 'Let’s dress you taller instead', icon: 'tee', tone: 'warm', when: (s) => answerOf(s, THREE) !== 'taller', answer: 'taller', to: 'taller' },
      { id: 'jetty', text: 'Maybe just be on the jetty', icon: 'walk', tone: 'plain', answer: 'jetty', to: 'jetty' },
    ] },
    { id: 'end', lines: [], go: (s) => { const v = varsOf(s, THREE), a = answerOf(s, THREE); return a === 'room' ? (v.beds ? 'room-beds' : 'room-seats') : a === 'taller' ? (v.coat ? 'taller-coat' : 'taller-plain') : 'end-jetty'; } },
    { id: 'room-beds', to: 'week', lines: [{ who: 'pip', text: 'We did all fifty-two, in the {colour} room. It took till midnight. She fell asleep at the hinge, but I’d done the best ones first.', mood: 'happy' }] },
    { id: 'room-seats', to: 'week', lines: [{ who: 'pip', text: 'We sat in the {colour} room and did all fifty-two. She asked a proper question about each one. Even the string.', mood: 'happy' }] },
    { id: 'taller-coat', to: 'week', lines: [{ who: 'pip', text: 'She walked right past me! She went past the {colour} coat, and then she stopped, and came back backwards.', mood: 'happy' }] },
    { id: 'taller-plain', to: 'week', lines: [{ who: 'pip', text: 'She looked at the {colour}, and then she looked UP a bit. She said, “I left a smaller one.” I said that one’s gone.', mood: 'happy' }] },
    { id: 'end-jetty', to: 'week', lines: [{ who: 'pip', text: 'I was there at five. It came at eleven. I’d practised a wave. Then I forgot to do it, because I was running.', mood: 'happy' }] },
    { id: 'week', to: 'bye', lines: [
      { who: 'theo', text: 'She measured the harbour while she was here. It was her week off. It’s eleven centimetres deeper than they say.' },
      { who: 'theo', text: 'Then she measured Pip, against the door frame. Then she went and stood outside for a bit, and I made soup.', mood: 'love' },
      { who: 'pip', text: 'She’s gone to do the other half now. It’s fine. It’s five months, and I’ve got nineteen bottles.' },
      { who: 'player', text: 'Is that enough?' },
      { who: 'pip', text: 'Theo’s drinking more squash.', mood: 'happy' },
    ] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, THREE, { 'bottle.end': answerOf(g.store.state, THREE) ?? 'jetty' }) }, thank(THREE, 'pip', 15), thank(THREE, 'theo', 6)], lines: [
      { who: 'pip', text: 'She brought you a door, off the ship. It’s got a round window in it, so you can see who’s coming.' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 240 }, { do: 'unlock', key: 'opening:door-porthole' }],
  rewardText: 'A porthole door, from the survey ship. 240 shells.',
  after: { title: 'The other half', task: 'Hang the porthole door somewhere you’d like to see who’s coming' },
});

const over = (s: Readonly<GameState>, ...how: string[]) => how.includes(String(s.facts['bottle.end']));
smallTalk(
  { id: 'bottle-ears', who: 'pip', lines: ['What would you tell someone to dry?', 'Their hands?', 'That’s what I thought. It’s not that.'], when: (s) => typeof s.facts['bottle.letter'] === 'string' && !s.facts['bottle.reply'] },
  { id: 'bottle-soup', who: 'pip', to: 'theo', lines: ['Is this soup?', 'It’s just soup.', 'What do you know?'], when: (s) => typeof s.facts['bottle.reply'] === 'string' },
  { id: 'bottle-post', who: 'pip', lines: ['I had a bottle from Mum.', 'What did she say?', 'Nine hundred metres. And ears.'], when: (s) => over(s, 'room', 'taller', 'jetty'), mood: 'happy' },
  { id: 'bottle-room', who: 'pip', lines: ['Mum’s in again in the spring.', 'Staying with us?', 'Obviously. I’ve got twelve new things.'], when: (s) => over(s, 'room'), mood: 'happy' },
  { id: 'bottle-taller', who: 'theo', lines: ['Pip’s grown again.', 'How much?', 'I’m not allowed to say. It’s for the bottle.'], when: (s) => over(s, 'taller') },
  { id: 'bottle-jetty', who: 'pip', lines: ['I know the best bit of jetty to stand on.', 'For what?', 'For being seen from a ship. Fourth plank.'], when: (s) => over(s, 'jetty') },
);
habits({ id: 'bottle-post', who: ['pip'], act: 'stroll', from: 960, to: 1020, house: (s) => s.player.house, when: (s) => over(s, 'room', 'taller', 'jetty'), minutes: 0, days: (d) => d % 2 === 1 });
