import type { Game } from '@/core/game';
import type { Exterior, GameState, Look, PlacedItem } from '@/core/types';
import { prints } from '@/data/defs';
import { look } from '@/data/palette';
import { quests, type Effect } from '@/quests/contracts';
import { habits, smallTalk } from '@/quests/legacy';
import { junoAshore } from '@/sim/street';
import {
  answerOf, checklist, clearing, colourWord, dressFor, family, freshItems, freshPieces, freshRooms, homeOf, instead, isA, isDone, noteItems, noteOutfit, noteRooms, openTool,
  outfitOf, placeOf, remember, rested, setFacts, setVars, tally, thank, varsOf,
} from '@/quests/goals';

/** Wren, Juno and the same Friday. Facts: parties.side, parties.bunting, parties.end. */
const series = (part: number) => ({ id: 'two-parties', title: 'Two parties', part, of: 3 });
const listOf = (words: string[], and = 'or'): string => words.join(', ').replace(/, ([^,]*)$/, ` ${and} $1`);
const wears = (s: Readonly<GameState>, who: string): Set<string> => new Set(Object.values(outfitOf(s, who)).flatMap((p) => (p ? [p.look.c[0], ...(p.look.print ? [p.look.c[1]] : [])] : [])));
/** Colours that would count as taking sides. */
const sides = (s: Readonly<GameState>): Set<string> => new Set([...wears(s, 'wren'), ...wears(s, 'juno')]);
const wordsFor = (colours: Iterable<string>): string => listOf([...new Set([...colours].map(colourWord))].slice(0, 4));
/** While they are at it, the player's own flag tells the harbour. It is their deck, after all. */
const fly = (why: string | false): Effect => ({ do: 'run', fn: (g) => { for (const q of [ONE, TWO, THREE]) if (g.store.state.quests[q]?.status === 'active') setFacts(g, q, { [`flag.${g.store.state.player.house}`]: why && `lightning:${why}` }); } });
const FEUD: Effect = { do: 'feud', a: 'wren', b: 'juno', on: true };
interface Idea { count: number; colour?: string; print?: string }
/** The one idea on the deck: the colour or print that most of the new and repainted things have in common. */
function idea(s: Readonly<GameState>, quest: string): Idea {
  const looks = freshItems(s, quest, homeOf(s)).filter((i) => placeOf(i) === 'deck').map((i) => i.look), most = (key: (l: Look) => string | null) => {
    const votes = new Map<string, number>(); for (const l of looks) { const k = key(l); if (k) votes.set(k, (votes.get(k) ?? 0) + 1); }
    return [...votes].sort((a, b) => b[1] - a[1])[0] ?? ['', 0];
  };
  const p = most((l) => l.print), c = most((l) => l.c[0]);
  return p[1] >= c[1] && p[1] > 0 ? { count: p[1], print: p[0], colour: c[0] } : { count: c[1], colour: c[0] };
}
const lampOut = (s: Readonly<GameState>, quest: string): boolean => freshItems(s, quest, homeOf(s)).some((i) => placeOf(i) === 'deck' && isA(i, 'lights'));

/* ---------- 1. Friday ---------- */
const ONE = 'two-parties-1', TWO = 'two-parties-2', THREE = 'two-parties-3';
interface Floor { room: string; clear: boolean; floor?: string; new: boolean }
function dancefloors(s: Readonly<GameState>): Floor[] {
  const h = homeOf(s), done = freshRooms(s, ONE, h), fresh = freshItems(s, ONE, h), was = String(varsOf(s, ONE).floors ?? '').split('|');
  return Object.values(h.rooms).map((r) => {
    const rug = fresh.find((i) => placeOf(i) === r.id && isA(i, 'rugs')), relaid = done.includes(r) && !was.includes(floorSign(r));
    return { room: r.id, clear: clearing(h, r.id, 2.4), floor: relaid ? r.floor.c[0] : rug?.look.c[0], new: relaid || !!rug || done.includes(r) || fresh.some((i: PlacedItem) => placeOf(i) === r.id && isA(i, 'lights')) };
  }).sort((a, b) => Number(b.clear) * 2 + Number(b.new) - Number(a.clear) * 2 - Number(a.new));
}
const floorSign = (r: { id: string; floorStyle: string; floor: Look }): string => `${r.id}:${r.floorStyle}/${r.floor.c.join()}/${r.floor.print}`;

quests.add({
  id: ONE, title: 'Friday', kind: 'story', giver: 'wren', order: 31, series: series(1), visitors: ['wren', 'juno'],
  summary: 'Two neighbours are on your deck, being very polite',
  when: (s) => tally(s) >= 10 && isDone(s, 'lost-luggage', 'wren-party'),
  answers: [
    { id: 'wren', label: 'Help Wren', designed: true, legacy: 'Juno has let it go, and says so daily.' },
    { id: 'juno', label: 'Help Juno', designed: true, legacy: 'Wren has risen above it.' },
    { id: 'hats', label: 'Own two hats', designed: false, legacy: 'You own two hats.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Find out what is going on', talk: { with: 'wren', start: 'hello' }, marker: () => ({ resident: 'wren' }) },
    {
      id: 'wren', phase: 1, task: 'Match three things on your deck, for Wren', talk: { with: 'wren', start: 'again' }, tool: () => ({ mode: 'decorate' }),
      goal: (game) => { const n = idea(game.store.state, ONE).count; return checklist([[n >= 1, 'Pick one colour, or one print. Put it on something out on the deck.'], [n >= 3, `Now the same again on two more things. New, or repainted. ${n} so far.`]]); },
      then: [{ do: 'run', fn: (g) => { const i = idea(g.store.state, ONE); setVars(g, ONE, { colour: colourWord(i.colour ?? 'coral'), print: i.print ? prints.find(i.print)?.name ?? '' : '' }); } }, { do: 'step', step: 'end' }],
    },
    {
      id: 'juno', phase: 1, task: 'Make Juno a dance floor, indoors', talk: { with: 'wren', start: 'again' }, tool: () => ({ mode: 'decorate' }),
      goal: (game) => {
        const f = dancefloors(game.store.state)[0];
        return checklist([[!!f?.clear, 'Clear a space in one room, two and a half metres across. Rugs can stay.'], [!!f?.new, 'Now make it look like a night out: a new floor, walls, a rug or a lamp in there.']]);
      },
      then: [{ do: 'run', fn: (g) => { const f = dancefloors(g.store.state)[0]; setVars(g, ONE, { colour: f?.floor ? colourWord(f.floor) : '' }); } }, { do: 'step', step: 'end' }],
    },
    { id: 'end', phase: 2, task: 'Ask how Friday went', talk: { with: 'wren', start: 'end' }, marker: () => ({ resident: 'wren' }) },
  ],
  talk: [
    { id: 'hello', effects: [noteItems(ONE), noteRooms(ONE), remember(ONE, 'floors', (s) => Object.values(homeOf(s).rooms).map(floorSign).join('|')), FEUD, fly('Wren and Juno have both booked Friday')], lines: [
      { who: 'wren', text: 'I’m having a party on Friday.' },
      { who: 'juno', text: 'I’m having a party on Friday.' },
      { who: 'wren', text: 'Fridays are mine. It’s understood.' },
      { who: 'juno', text: 'There’s one every week. I’ve checked.' },
      { who: 'player', text: 'Could one of you have Saturday?' },
      { who: 'wren', text: 'Saturday is just what’s left of Friday.' },
      { who: 'juno', text: 'See, on that we agree.' },
    ], choices: [
      { id: 'wren', text: 'Wren, let’s give yours its one idea', icon: 'star', tone: 'primary', answer: 'wren', to: 'wren' },
      { id: 'juno', text: 'Juno, let’s find you a dance floor', icon: 'floor', tone: 'warm', answer: 'juno', to: 'juno' },
      { id: 'hats', text: 'I’ll be at both. I own two hats', icon: 'hat', tone: 'plain', answer: 'hats', to: 'hats' },
    ] },
    { id: 'wren', effects: [{ do: 'step', step: 'wren' }, openTool], lines: [
      { who: 'wren', text: 'Here, then. One colour, or one pattern, on everything. If anybody has to ask what the idea is, we’ve failed.', mood: 'happy' },
      { who: 'juno', text: 'I’ll be over there, not looking.' },
    ] },
    { id: 'juno', effects: [{ do: 'step', step: 'juno' }, openTool], lines: [
      { who: 'juno', text: 'I don’t need an idea. I need a floor. A clear one, with a roof on, that doesn’t mind boots.', mood: 'happy' },
      { who: 'wren', text: 'I’ll be over there, not listening.' },
    ] },
    { id: 'hats', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'wren', text: 'You can’t be at both.' },
      { who: 'player', text: 'A hat for each. I’ll change on the jetty.' },
      { who: 'juno', text: 'And if we both see you at once?' },
      { who: 'player', text: 'Then I’ll raise my hat.' },
    ] },
    { id: 'again', lines: [{ who: 'wren', text: 'Juno says there’ll be a band. I’ve made enquiries. It’s Finn, with a bucket. How’s it going?' }], choices: [
      { id: 'on', text: 'Coming along', icon: 'star', tone: 'primary', effects: [openTool] },
      instead(ONE, 'wren', 'I’ll help Wren with an idea instead', 'star'), instead(ONE, 'juno', 'I’ll help Juno with a floor instead', 'floor'),
      instead(ONE, 'hats', 'I’m not taking sides. I’ve two hats', 'hat', 'plain'),
    ] },
    { id: 'end', lines: [], go: (s) => { const v = varsOf(s, ONE), a = answerOf(s, ONE); return a === 'wren' ? (v.print ? 'wren-print' : 'wren-colour') : a === 'juno' ? (v.colour ? 'juno-floor' : 'juno-lamp') : 'end-hats'; } },
    { id: 'wren-colour', to: 'end-wren', lines: [{ who: 'wren', text: 'Everything {colour}. People came up the gangway and stopped in the middle of a word.', mood: 'happy' }] },
    { id: 'wren-print', to: 'end-wren', lines: [{ who: 'wren', text: '“{print}”, everywhere you looked. Theo put a sandwich down and we never saw it again.', mood: 'happy' }] },
    { id: 'end-wren', to: 'bye', lines: [
      { who: 'juno', text: 'We could see it from ours. Lovely. Nobody was moving.' },
      { who: 'wren', text: 'They were poised.' },
    ] },
    { id: 'juno-floor', to: 'end-juno', lines: [{ who: 'juno', text: 'That {colour} floor. We went round it till the boots gave out. Pip was still turning at breakfast.', mood: 'happy' }] },
    { id: 'juno-lamp', to: 'end-juno', lines: [{ who: 'juno', text: 'A clear floor and somewhere to throw your coat. That’s a party. The rest is napkins.', mood: 'happy' }] },
    { id: 'end-juno', to: 'bye', lines: [
      { who: 'wren', text: 'We could hear it from ours. All of you. One at a time.' },
      { who: 'juno', text: 'That was the chorus.' },
    ] },
    { id: 'end-hats', to: 'bye', lines: [
      { who: 'juno', text: 'You came to mine in the wrong hat.' },
      { who: 'wren', text: 'You came to mine in the right hat, with her sandwich in it.' },
    ] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, ONE, { 'parties.side': answerOf(g.store.state, ONE) ?? 'hats' }) }, fly(false), thank(ONE, 'wren', 8), thank(ONE, 'juno', 8)], lines: [
      { who: 'player', text: 'So you’ve both had your party. That’s that.' },
      { who: 'wren', text: 'Next Friday I’m having a bigger one. And I’d like my bunting back, please, Juno.' },
      { who: 'juno', text: 'Your bunting? Where’s my bunting?', mood: 'surprised' },
      { who: 'wren', text: '…Oh, this is much better than a party.', mood: 'happy' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 120 }, { do: 'unlock', key: 'railing:rail-picket' }],
  rewardText: 'A picket railing, for keeping two parties apart. 120 shells.',
});

/* ---------- 2. Whose bunting ---------- */
/** What Pip has on for each side. One piece will do for both, if they turn out to share a colour. */
function badges(s: Readonly<GameState>): { any: boolean; wren?: string; juno?: string; both?: string } {
  const on = freshPieces(s, TWO, 'pip', 'party').flatMap((p) => [p.look.c[0], ...(p.look.print ? [p.look.c[1]] : [])]), w = wears(s, 'wren'), j = wears(s, 'juno');
  return { any: on.length > 0, wren: on.find((c) => w.has(c)), juno: on.find((c) => j.has(c)), both: on.find((c) => w.has(c) && j.has(c)) };
}
const PARTS = ['flagLook', 'railingLook', 'hullLook', 'sidingLook', 'porchLook', 'roofLook', 'deckLook'] as const satisfies readonly (keyof Exterior)[];
const outside = (s: Readonly<GameState>): string[] => PARTS.map((k) => `${k}:${homeOf(s).exterior[k].c[0]}`);
/** Parts of the outside in a new colour, as one decoration. A colour nobody is wearing comes first. */
function decoration(s: Readonly<GameState>): { changed: number; count: number; colour: string; neutral: boolean } {
  const was = String(varsOf(s, TWO).outside ?? '').split('|'), now = outside(s).filter((p) => !was.includes(p)).map((p) => p.split(':')[1]), taken = sides(s);
  const sets = [...new Set(now)].map((colour) => ({ colour, count: now.filter((c) => c === colour).length, neutral: !taken.has(colour) }));
  const best = sets.sort((a, b) => Math.min(b.count, 2) - Math.min(a.count, 2) || Number(b.neutral) - Number(a.neutral))[0];
  return { changed: now.length, ...(best ?? { count: 0, colour: '', neutral: false }) };
}

quests.add({
  id: TWO, title: 'Whose bunting', kind: 'story', giver: 'pip', order: 32, series: series(2), visitors: ['pip', 'wren', 'juno'],
  summary: 'Pip is on your deck, fluttering',
  when: (s) => rested(s, ONE, 2),
  answers: [
    { id: 'envoy', label: 'Send Pip, properly dressed', designed: true, legacy: 'Pip is an ambassador.' },
    { id: 'deck', label: 'Something neither can beat', designed: true, legacy: 'Neither of them has topped your house.' },
    { id: 'tell', label: 'Pass on the compliments', designed: false, legacy: 'Juno and Wren each think the other started it.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Pip about the fluttering', talk: { with: 'pip', start: 'hello' }, marker: () => ({ resident: 'pip' }) },
    {
      id: 'envoy', phase: 1, task: 'Dress Pip in both sides’ colours', talk: { with: 'pip', start: 'again' }, tool: () => ({ mode: 'dress', args: { resident: 'pip' } }),
      goal: (game) => {
        const s = game.store.state, b = badges(s);
        return checklist([
          [s.residents.pip?.wearing === 'party', 'Choose Party at the top of her wardrobe.'], [!!b.wren, `Something new in a colour Wren is wearing: ${wordsFor(wears(s, 'wren'))}.`],
          [!!b.juno, `And something in a colour Juno is wearing: ${wordsFor(wears(s, 'juno'))}.`],
        ]);
      },
      then: [{ do: 'run', fn: (g) => { const b = badges(g.store.state); setVars(g, TWO, { both: !!b.both, colour: colourWord(b.both ?? 'navy'), wrens: colourWord(b.wren ?? 'red'), junos: colourWord(b.juno ?? 'white') }); } }, { do: 'step', step: 'end' }],
      marker: () => ({ resident: 'pip' }),
    },
    {
      id: 'deck', phase: 1, task: 'Turn your whole house into a decoration', talk: { with: 'pip', start: 'again' }, tool: () => ({ mode: 'build' }),
      goal: (game) => {
        const s = game.store.state, d = decoration(s);
        return checklist([
          [d.changed >= 2, `Repaint two parts of the outside: flag, rail, hull or walls. ${d.changed} so far.`], [d.count >= 2, 'Make two of them the same colour, so it’s one enormous decoration.'],
          [d.count >= 2 && d.neutral, `Not ${wordsFor(sides(s))}. One of them is wearing that, and the other will notice.`],
        ]);
      },
      then: [{ do: 'run', fn: (g) => setVars(g, TWO, { colour: colourWord(decoration(g.store.state).colour || 'coral') }) }, { do: 'step', step: 'end' }],
    },
    { id: 'tell-wren', phase: 1, task: 'Tell Wren what Juno said, nicely improved', talk: { with: 'wren', start: 'tell-wren' }, marker: () => ({ resident: 'wren' }) },
    { id: 'tell-juno', phase: 1, task: 'Tell Juno what Wren said, nicely improved', talk: { with: 'juno', start: 'tell-juno' }, marker: () => ({ resident: 'juno' }) },
    { id: 'end', phase: 2, task: 'See if it’s safe to give the bunting back', talk: { with: 'pip', start: 'end' }, marker: () => ({ resident: 'pip' }) },
  ],
  talk: [
    { id: 'hello', lines: [], effects: [noteOutfit(TWO, 'pip', 'party'), remember(TWO, 'outside', (s) => outside(s).join('|')), FEUD, fly('Somebody has taken the bunting')], go: (s) => `hello-${['wren', 'juno'].includes(String(s.facts['parties.side'])) ? s.facts['parties.side'] : 'hats'}` },
    { id: 'hello-wren', to: 'flags', lines: [{ who: 'pip', text: 'Juno thinks it was you, because you helped Wren. I said you’d have told everybody by lunch.' }] },
    { id: 'hello-juno', to: 'flags', lines: [{ who: 'pip', text: 'Wren thinks it was you, because you helped Juno. I said you’d have told everybody by lunch.' }] },
    { id: 'hello-hats', to: 'flags', lines: [{ who: 'pip', text: 'They both think it was you, because of the hats. They say you could have anything in there.' }] },
    { id: 'flags', lines: [
      { who: 'player', text: 'What’s that round your neck, Pip?' },
      { who: 'pip', text: 'A scarf.' },
      { who: 'player', text: 'It’s got little flags all along it.' },
      { who: 'pip', text: '…It was just hanging there. Both lots. It was the day after. I thought they’d finished.', mood: 'surprised' },
      { who: 'pip', text: 'I’d put it back, but they’re each guarding the place where it isn’t.' },
    ], choices: [
      { id: 'envoy', text: 'Take it back yourself. In uniform', icon: 'tee', tone: 'primary', answer: 'envoy', to: 'envoy' },
      { id: 'deck', text: 'Let’s make something they can’t beat', icon: 'home', tone: 'warm', answer: 'deck', to: 'deck' },
      { id: 'tell', text: 'I’ll have a quiet word with each', icon: 'chat', tone: 'plain', answer: 'tell', to: 'tell' },
    ] },
    { id: 'envoy', effects: [dressFor('pip', 'party'), { do: 'step', step: 'envoy' }, openTool], lines: [
      { who: 'pip', text: 'Like an ambassador? They get a car.', mood: 'happy' },
      { who: 'pip', text: 'I’ve got to look a bit like Wren’s and a bit like Juno’s. Or whoever’s not in it will go all polite.' },
    ] },
    { id: 'deck', effects: [{ do: 'step', step: 'deck' }, openTool], lines: [
      { who: 'pip', text: 'What if the decoration was your whole house? Nobody can take a house. I’ve looked at how it’s tied on.', mood: 'happy' },
      { who: 'pip', text: 'It can’t be in Wren’s colours, though, or Juno’s. Then it’d count as joining in.' },
    ] },
    { id: 'tell', effects: [{ do: 'step', step: 'tell-wren' }], lines: [
      { who: 'pip', text: 'Juno said Wren’s party was like waiting for a bus in a nice hat.' },
      { who: 'pip', text: 'And Wren said Juno’s was like being shaken in a tin.' },
      { who: 'player', text: 'I can work with that.' },
    ] },
    { id: 'tell-wren', effects: [{ do: 'step', step: 'tell-juno' }], lines: [
      { who: 'player', text: 'Juno said your party felt like setting off somewhere. In a very good hat.' },
      { who: 'wren', text: 'Juno mentioned the hat?', mood: 'surprised' },
      { who: 'wren', text: '…I’ve always said that woman has an eye.', mood: 'happy' },
    ] },
    { id: 'tell-juno', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'player', text: 'Wren said yours was bracing. Everybody came out shinier.' },
      { who: 'juno', text: 'Wren said that? Wren with the napkins?', mood: 'surprised' },
      { who: 'juno', text: 'Huh. They were all right, those napkins. You can tell them I said so.', mood: 'happy' },
    ] },
    { id: 'again', lines: [{ who: 'pip', text: 'I’m keeping very still, so it doesn’t flutter. It’s hard. There’s weather. Is it ready?' }], choices: [
      { id: 'on', text: 'Nearly', icon: 'flag', tone: 'primary', effects: [openTool] },
      instead(TWO, 'envoy', 'You could take it back in uniform', 'tee'), instead(TWO, 'deck', 'Let’s decorate the whole house', 'home'),
      instead(TWO, 'tell', 'I’ll go and talk to them both', 'chat', 'plain'),
    ] },
    { id: 'end', lines: [], go: (s) => { const a = answerOf(s, TWO); return a === 'envoy' ? (varsOf(s, TWO).both ? 'envoy-both' : 'envoy-two') : a === 'deck' ? 'end-deck' : 'end-tell'; } },
    { id: 'envoy-both', to: 'barrel', lines: [{ who: 'pip', text: 'I only needed {colour}. They’ve both been wearing it. The whole time. I was the first person to say.', mood: 'happy' }] },
    { id: 'envoy-two', to: 'barrel', lines: [{ who: 'pip', text: 'I had some {wrens} on and some {junos} on. They both looked at me and went, “Ah, good. One of ours.”', mood: 'happy' }] },
    { id: 'barrel', to: 'bye', lines: [{ who: 'pip', text: 'I found them easily. They were hiding behind the same barrel.' }] },
    { id: 'end-deck', to: 'bye', lines: [
      { who: 'juno', text: 'That’s a lot of {colour}. You can’t beat that.' },
      { who: 'wren', text: 'No. You can’t.' },
      { who: 'wren', text: '…It’s rather restful, isn’t it? Not winning.', mood: 'surprised' },
    ] },
    { id: 'end-tell', to: 'bye', lines: [
      { who: 'wren', text: 'Juno. I hear you liked the hat.' },
      { who: 'juno', text: 'Do you? …Yeah. I did. It’s a good hat.' },
      { who: 'wren', text: 'You’re very shiny yourself.', mood: 'happy' },
    ] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, TWO, { 'parties.bunting': answerOf(g.store.state, TWO) ?? 'tell' }) }, dressFor('pip', 'everyday'), fly(false), thank(TWO, 'pip', 10), thank(TWO, 'juno', 6), thank(TWO, 'wren', 6)], lines: [
      { who: 'pip', text: 'So you can have it back. Only, I tied the two lots together, so it’d go round twice.' },
      { who: 'pip', text: 'And then it rained. And now it won’t come undone.' },
      { who: 'wren', text: 'Then there’s only one bunting.', mood: 'surprised' },
      { who: 'juno', text: 'And two parties. And they’re both on Friday.' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 140 }, { do: 'unlock', key: 'opening:door-garden' }],
  rewardText: 'Garden doors, wide enough for two people storming out together. 140 shells.',
});

/* ---------- 3. One Friday ---------- */
interface Judge { id: string; name: string; hat?: string; count: number; fair: boolean }
/** Whoever at home looks most like a judge. */
function judges(s: Readonly<GameState>): Judge[] {
  const taken = sides(s);
  return family(s).map((r) => {
    const p = freshPieces(s, THREE, r.id, 'party'), hat = p.find((q) => q.layer === 'hat' && q.def !== 'hat-hijab');
    return { id: r.id, name: r.name, hat: hat?.look.c[0], count: p.length, fair: p.length > 0 && !p.some((q) => taken.has(q.look.c[0])) };
  }).sort((a, b) => Number(!!b.hat) * 2 + Math.min(b.count, 2) + Number(b.fair) - Number(!!a.hat) * 2 - Math.min(a.count, 2) - Number(a.fair));
}
const everybodyHome = (each: (id: string) => Effect): Effect => ({ do: 'run', fn: (g) => { for (const r of family(g.store.state)) { const e = each(r.id); if (e.do === 'run') e.fn(g); } } });

quests.add({
  id: THREE, title: 'One Friday', kind: 'story', giver: 'wren', order: 33, series: series(3), visitors: ['wren', 'juno', 'pip'],
  summary: 'Wren and Juno are on your deck, at either end of some bunting',
  when: (s) => rested(s, TWO, 2),
  answers: [
    { id: 'one', label: 'One party', designed: true, legacy: 'Friday belongs to Wren and Juno.' },
    { id: 'contest', label: 'A contest, with a judge', designed: true, legacy: 'There is a cup. Wren bought it.' },
    { id: 'queue', label: 'Two parties and a queue', designed: false, legacy: 'People come for the queue.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'See which end is pulling harder', talk: { with: 'wren', start: 'hello' }, marker: () => ({ resident: 'wren' }) },
    {
      id: 'one', phase: 1, task: 'Get your deck ready for all three of them', talk: { with: 'wren', start: 'again' }, tool: () => ({ mode: 'decorate' }),
      goal: (game) => {
        const s = game.store.state, n = idea(s, THREE).count;
        return checklist([[clearing(homeOf(s), 'deck', 2.2), 'Juno’s half: a clear bit of deck to dance on, two metres and a bit across.'], [n >= 2, `Wren’s half: two things in the same colour or print, new or repainted. ${n} so far.`], [lampOut(s, THREE), 'Pip’s half: a new lamp out there, or one you have, repainted.']]);
      },
      then: [{ do: 'run', fn: (g) => setVars(g, THREE, { colour: colourWord(idea(g.store.state, THREE).colour ?? 'coral') }) }, { do: 'step', step: 'end' }],
    },
    {
      id: 'contest', phase: 1, task: 'Dress somebody at home as the judge', talk: { with: 'wren', start: 'again' }, tool: (s) => ({ mode: 'dress', args: { resident: judges(s).find((j) => j.count)?.id ?? family(s).find((r) => r.id !== s.player.active)?.id ?? s.player.active } }),
      goal: (game) => {
        const s = game.store.state, j = judges(s)[0];
        return checklist([
          [!!j?.hat, 'A judge needs a hat. Put it on somebody’s Party rail.'], [(j?.count ?? 0) >= 2, 'And something to go under it, so that the hat isn’t doing all the work.'],
          [!!j?.fair, `Nothing new in ${wordsFor(sides(s))}. Those are taken, and a judge doesn’t take sides.`],
        ]);
      },
      then: [{ do: 'run', fn: (g) => { const s = g.store.state, j = judges(s)[0]; if (j) setVars(g, THREE, { judge: j.name, you: j.id === s.player.active, colour: colourWord(j.hat ?? 'plum') }); } }, { do: 'step', step: 'end' }],
    },
    { id: 'end', phase: 2, task: 'Talk it over, now that it’s Saturday', talk: { with: 'wren', start: 'end' }, marker: () => ({ resident: 'wren' }) },
  ],
  talk: [
    { id: 'hello', lines: [], effects: [noteItems(THREE), everybodyHome((id) => noteOutfit(THREE, id, 'party')), FEUD, fly('There is one bunting and two parties')], go: (s) => `hello-${['envoy', 'deck'].includes(String(s.facts['parties.bunting'])) ? s.facts['parties.bunting'] : 'tell'}` },
    { id: 'hello-envoy', to: 'plan', lines: [{ who: 'wren', text: 'Pip has drawn up a treaty. It’s nine pages. Eight of them are about sandwiches.' }] },
    { id: 'hello-deck', to: 'plan', lines: [{ who: 'juno', text: 'Captain asked who won, me or Wren. I said the house did.' }] },
    { id: 'hello-tell', to: 'plan', lines: [
      { who: 'wren', text: 'Juno sent me a note. It said, “Nice hat.”' },
      { who: 'juno', text: 'It was a long note, for me.' },
    ] },
    { id: 'plan', lines: [
      { who: 'wren', text: 'It’s Friday. There are two parties, and one bunting.' },
      { who: 'juno', text: 'I’ve got a knife. We could have half each.' },
      { who: 'pip', text: 'You can’t cut it. It’s the longest it’s ever been.', mood: 'surprised' },
      { who: 'wren', text: 'Pip’s right. I hate that. Well? You’ve got the deck.' },
    ], choices: [
      { id: 'one', text: 'One party. You’re both in charge', icon: 'heart', tone: 'primary', answer: 'one', to: 'one' },
      { id: 'contest', text: 'A contest, every year, with a judge', icon: 'star', tone: 'warm', answer: 'contest', to: 'contest' },
      { id: 'queue', text: 'Two parties, one queue in between', icon: 'person', tone: 'plain', answer: 'queue', to: 'queue' },
    ] },
    { id: 'one', effects: [{ do: 'step', step: 'one' }, openTool], lines: [
      { who: 'juno', text: 'Then I want a clear bit, for dancing. That’s my half.' },
      { who: 'wren', text: 'And I want it to look intended. That’s my half.' },
      { who: 'pip', text: 'And I want a lamp. That’s my half.', mood: 'happy' },
    ] },
    { id: 'contest', effects: [everybodyHome((id) => dressFor(id, 'party')), { do: 'step', step: 'contest' }, openTool], lines: [
      { who: 'wren', text: 'A judge. Somebody severe. Somebody who can’t be bought.' },
      { who: 'juno', text: 'We’ve only got your lot. Give one of them a hat. Nobody argues with a hat.', mood: 'happy' },
    ] },
    { id: 'queue', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'juno', text: 'Mine at this end of the jetty. Theirs at that end.' },
      { who: 'wren', text: 'And one queue, in the middle. Which way does it go?' },
      { who: 'player', text: 'Nobody’s sure. That’s what makes it a good queue.' },
      { who: 'wren', text: '…People do love a queue.', mood: 'surprised' },
    ] },
    { id: 'again', lines: [{ who: 'wren', text: 'We’re holding one end each, so nobody can start without the other. My arm’s gone. How is it?' }], choices: [
      { id: 'on', text: 'Nearly ready', icon: 'star', tone: 'primary', effects: [openTool] },
      instead(THREE, 'one', 'Let’s make it one party', 'heart'), instead(THREE, 'contest', 'Let’s make it a contest', 'star'),
      instead(THREE, 'queue', 'Two parties, then. And one queue', 'person', 'plain'),
    ] },
    { id: 'end', lines: [], go: (s) => { const a = answerOf(s, THREE); return a === 'contest' ? (varsOf(s, THREE).you ? 'contest-you' : 'contest-them') : a === 'queue' ? 'end-queue' : 'end-one'; } },
    { id: 'end-one', to: 'side', lines: [
      { who: 'juno', text: 'All that {colour}, and a clear floor in the middle. I danced with a napkin. I’ve no regrets.', mood: 'happy' },
      { who: 'wren', text: 'Somebody asked whose party it was. I pointed at Juno, and Juno was pointing at me.', mood: 'happy' },
    ] },
    { id: 'contest-them', to: 'cup', lines: [{ who: 'juno', text: '{judge} gave us nine each and wouldn’t say out of what. It’s that {colour} hat. You just don’t ask.', mood: 'happy' }] },
    { id: 'contest-you', to: 'cup', lines: [{ who: 'juno', text: 'You gave us nine each and wouldn’t say out of what. It’s that {colour} hat. I didn’t dare ask.', mood: 'happy' }] },
    { id: 'cup', to: 'side', lines: [{ who: 'wren', text: 'Next year there’ll be a cup. I’ve bought one. It has my name on, but only so it doesn’t get lost.' }] },
    { id: 'end-queue', to: 'side', lines: [
      { who: 'wren', text: 'Nobody came in. To either. They were all having such a nice time in the queue.' },
      { who: 'juno', text: 'So we went out and joined it.', mood: 'happy' },
    ] },
    { id: 'side', lines: [], go: (s) => `side-${['wren', 'juno'].includes(String(s.facts['parties.side'])) ? s.facts['parties.side'] : 'hats'}` },
    { id: 'side-wren', to: 'bye', lines: [
      { who: 'juno', text: 'You picked Wren, that first Friday. I’ve let it go.' },
      { who: 'wren', text: 'You bring it up every day.' },
      { who: 'juno', text: 'That’s me letting it go.' },
    ] },
    { id: 'side-juno', to: 'bye', lines: [
      { who: 'wren', text: 'You picked Juno, that first Friday. I’ve risen above it.' },
      { who: 'juno', text: 'You bring it up every day.' },
      { who: 'wren', text: 'From above.' },
    ] },
    { id: 'side-hats', to: 'bye', lines: [
      { who: 'juno', text: 'You can come in whichever hat you like now.' },
      { who: 'wren', text: 'Bring both. We’ve got fond of them.' },
    ] },
    { id: 'bye', effects: [{ do: 'run', fn: (g: Game) => setFacts(g, THREE, { 'parties.end': answerOf(g.store.state, THREE) ?? 'queue' }) }, everybodyHome((id) => dressFor(id, 'everyday')), fly(false), thank(THREE, 'wren', 14), thank(THREE, 'juno', 14), thank(THREE, 'pip', 6)], lines: [
      { who: 'pip', text: 'So are you friends now?' },
      { who: 'wren', text: 'We’re colleagues.' },
      { who: 'juno', text: 'Same time Friday?' },
      { who: 'wren', text: 'I’ll bring the napkins.', mood: 'happy' },
    ] },
  ],
  rewards: [
    { do: 'shells', amount: 240 }, { do: 'unlock', key: 'clothing:top-waistcoat' }, { do: 'feud', a: 'wren', b: 'juno', on: false }, { do: 'bond', a: 'wren', b: 'juno', like: 30 },
    { do: 'recipe', id: 'gift.two-parties', name: 'One bunting', maker: 'Wren and Juno', look: look('red', 'navy', 'white', 'stripe') },
  ],
  rewardText: 'The colours of one very long bunting, and a waistcoat for whoever is hosting. 240 shells.',
});

/* ---------- What it leaves behind ---------- */
const is = (key: string, value?: string) => (s: Readonly<GameState>) => (value ? s.facts[key] === value : typeof s.facts[key] === 'string');
smallTalk(
  { id: 'parties-which', who: 'wren', lines: ['You’re free on Friday, I hope.', 'For which one?', 'I’ll pretend you didn’t say that.'], when: (s) => is('parties.side')(s) && !is('parties.end')(s) },
  { id: 'parties-bunting', who: 'pip', lines: ['The bunting’s all one piece now.', 'Won’t it untie?', 'It doesn’t want to.'], when: is('parties.bunting') },
  { id: 'parties-colleagues', who: 'wren', lines: ['Juno is bringing a bucket on Friday.', 'What for?', 'Percussion. I’ve agreed to it. In writing.'], when: (s) => is('parties.end')(s) && junoAshore(s), mood: 'happy' },
  { id: 'parties-cup', who: 'juno', lines: ['I came second.', 'Out of how many?', 'Two. It was close.'], when: is('parties.end', 'contest'), mood: 'happy' },
);
habits({ id: 'juno-friday', who: ['juno'], act: 'party', from: 1150, to: 1240, house: (s) => s.player.house, when: (s) => is('parties.end')(s) && junoAshore(s), minutes: 100, days: (d) => d % 7 === 4 });
