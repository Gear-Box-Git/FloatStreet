import type { Game } from '@/core/game';
import type { ClothingLayer, GameState, House, Look, PlacedItem } from '@/core/types';
import { halfExtent } from '@/build/boxes';
import { itemBox } from '@/build/layout';
import { items } from '@/data/defs';
import { look } from '@/data/palette';
import { piece } from '@/content/people/starters';
import { quests, scenes, type Effect, type SceneTools } from '@/quests/contracts';
import { habits, smallTalk } from '@/quests/legacy';
import {
  answerOf, apart, checklist, colourWord, dressFor, freshItems, freshPieces, freshRooms, homeOf, inPlace, instead, isA, isDone, isBed, nearWindow, noteItems, noteOutfit, noteRooms, onTopOf,
  openTool, outfitFor, outfitOf, placeOf, rested, seatCount, setFacts, setVars, tally, thank, varsOf,
} from '@/quests/goals';
import { navOf } from '@/sim/nav';
import { shortName } from '@/sim/words';
import { odaCanGetHome } from './oda-front-step';

/** Finn and Oda, over a bowl of soup. Facts: finnoda.soup, finnoda.doors, finnoda.live, finnoda.wed. */
const HOUSE = 'oda-house', series = (part: number) => ({ id: 'small-boat', title: 'A very small boat', part, of: 3 });
const odas = (s: Readonly<GameState>): House | undefined => s.houses[HOUSE];
const SHOWS = ['dress', 'coat', 'top', 'legs', 'hat', 'scarf'] as const;
/** The colours people would remember somebody in. */
const coloursOn = (s: Readonly<GameState>, who: string, worn = outfitOf(s, who), layers: readonly ClothingLayer[] = SHOWS): Set<string> => new Set(layers.flatMap((l) => { const p = worn[l]; return p ? [p.look.c[0], ...(p.look.print ? [p.look.c[1]] : [])] : []; }));
const main = (l: Look): string[] => (l.print ? [l.c[0], l.c[1]] : [l.c[0]]);
const named = (i: PlacedItem): string => `${colourWord(i.look.c[0])} ${shortName(i.def)}`.trim();
/** Said from both sides, because an effect only reaches the first of the two. */
const fonder = (like: number, love: number): Effect[] => [{ do: 'bond', a: 'finn', b: 'oda', like, love }];
const COUNT = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];

/** Finn's boots are as much him as his coat is. */
const finnish = (s: Readonly<GameState>) => coloursOn(s, 'finn', outfitOf(s, 'finn'), [...SHOWS, 'shoes']);

/* ---------- 1. Soup for two ---------- */
const ONE = 'small-boat-1';
interface Supper { table: PlacedItem; seat?: PlacedItem; gap: boolean; on?: PlacedItem; fresh: boolean }
/** Tables out on the deck, best first. Oda brings a chair with her, so the place across from Finn has to be one she can roll into. */
function suppers(s: Readonly<GameState>): Supper[] {
  const h = homeOf(s), nav = navOf(h), land = nav.landing(true), out = inPlace(h, 'deck'), fresh = new Set(freshItems(s, ONE, h).map((i) => i.id));
  return out.filter((t) => !t.on && (items.get(t.def).top ?? 0) > 0.5).map((table) => {
    const b = itemBox(h, table), half = halfExtent(b), on = onTopOf(h, table).sort((p, q) => Number(isA(q, 'lights')) - Number(isA(p, 'lights')))[0];
    const seats = out.filter((c) => isA(c, 'seating') && apart(h, c, table) < Math.max(half.x, half.z) + 0.75);
    const gapFor = (seat: PlacedItem) => {
      const c = itemBox(h, seat), far = Math.hypot(b.x - c.x, b.z - c.z) || 1, ux = (b.x - c.x) / far, uz = (b.z - c.z) / far, out = Math.abs(ux) * half.x + Math.abs(uz) * half.z + 0.55;
      return !!land && !!nav.nearest({ x: b.x + ux * out, z: b.z + uz * out, y: 0 }, true, 0.5, nav.areaOf(land, true));
    };
    const seat = seats.find(gapFor) ?? seats[0];
    return { table, seat, gap: !!seat && gapFor(seat), on, fresh: fresh.has(table.id) || (!!seat && fresh.has(seat.id)) };
  }).sort((p, q) => score(q) - score(p));
}
const score = (p: Supper): number => Number(!!p.seat) + Number(p.gap) + Number(!!p.on) + Number(p.fresh);

quests.add({
  id: ONE, title: 'Soup for two', kind: 'story', giver: 'finn', order: 11, series: series(1), visitors: ['finn'],
  summary: 'Finn is on your deck, holding a bowl',
  when: (s) => s.facts['oda.home'] === true && tally(s) >= 4,
  answers: [
    { id: 'table', label: 'A table for two', designed: true, legacy: 'Finn has supper at Oda’s most evenings.' },
    { id: 'dress', label: 'Dress him for it', designed: true, legacy: 'Finn owns something that isn’t the coat.' },
    { id: 'spoons', label: 'Tell her about the spoons', designed: false, legacy: 'Finn leaves both spoons out.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Finn about the bowl', talk: { with: 'finn', start: 'hello' }, marker: () => ({ resident: 'finn' }) },
    {
      id: 'table', phase: 1, task: 'Lay a table for two on your deck', talk: { with: 'finn', start: 'again' }, tool: () => ({ mode: 'decorate' }),
      goal: (game) => {
        const p = suppers(game.store.state)[0];
        return checklist([
          [!!p, 'Start with a table out on the deck, high enough for soup.'], [!!p?.seat, 'Pull up one seat, for Finn.'],
          [!!p?.gap, 'Leave the side across from him clear, for Oda’s own chair.'],
          [!!p?.on, 'Put something on the table to look at: a pot, a lamp, some flowers.'], [!!p?.fresh, 'Make it an occasion. Move the table, or give it or the seat a new colour.'],
        ]);
      },
      then: [{ do: 'run', fn: (g) => { const p = suppers(g.store.state)[0]; if (p?.seat) setVars(g, ONE, { seat: named(p.seat), thing: p.on ? shortName(p.on.def) : 'moon', lit: !!p.on && isA(p.on, 'lights') }); } }, { do: 'step', step: 'end' }],
    },
    {
      id: 'dress', phase: 1, task: 'Dress Finn for supper, in his party best', talk: { with: 'finn', start: 'again' }, tool: () => ({ mode: 'dress', args: { resident: 'finn' } }),
      goal: (game) => {
        const s = game.store.state, n = freshPieces(s, ONE, 'finn', 'party').length;
        return checklist([[s.residents.finn?.wearing === 'party', 'Choose Party at the top of his wardrobe.'], [n >= 1, 'Find him something he would never fish in.'], [n >= 2, 'One more thing, so it looks like a decision and not an accident.']]);
      },
      then: [{ do: 'run', fn: (g) => {
        const s = g.store.state, new_ = freshPieces(s, ONE, 'finn', 'party'), hers = coloursOn(s, 'oda'), both = new_.flatMap((p) => main(p.look)).find((c) => hers.has(c));
        const best = SHOWS.map((l) => new_.find((p) => p.layer === l)).find((p) => p) ?? new_[0];
        setVars(g, ONE, { colour: colourWord(both ?? best?.look.c[0] ?? 'navy'), match: !!both });
      } }, { do: 'step', step: 'end' }],
      marker: () => ({ resident: 'finn' }),
    },
    { id: 'spoons', phase: 1, task: 'Tell Oda about the spoons', talk: { with: 'oda', start: 'oda' }, marker: () => ({ house: HOUSE, resident: 'oda' }) },
    { id: 'end', phase: 2, task: 'Ask Finn how supper went', talk: { with: 'finn', start: 'end' }, marker: () => ({ resident: 'finn' }) },
  ],
  talk: [
    {
      id: 'hello', effects: [noteItems(ONE), noteOutfit(ONE, 'finn', 'party')], lines: [
        { who: 'finn', text: 'I’ve asked Oda to supper.' },
        { who: 'player', text: 'That’s lovely, Finn.', mood: 'happy' },
        { who: 'finn', text: 'I’ve got one bowl.' },
        { who: 'finn', text: 'I’d forgotten. When she was staying, we took turns with it. It’s been quiet since. I miss the soup.' },
        { who: 'player', text: 'You made the soup.' },
        { who: 'finn', text: '…Well. It isn’t the same soup.', mood: 'sad' },
      ],
      choices: [
        { id: 'table', text: 'Have her here. We’ll lay a table for two', icon: 'table', tone: 'primary', answer: 'table', to: 'table' },
        { id: 'dress', text: 'Never mind the bowl. What’ll you wear?', icon: 'tee', tone: 'warm', answer: 'dress', to: 'dress' },
        { id: 'spoons', text: 'Tell her about the second spoon', icon: 'chat', tone: 'plain', answer: 'spoons', to: 'spoons' },
      ],
    },
    { id: 'table', effects: [{ do: 'step', step: 'table' }, openTool], lines: [
      { who: 'finn', text: 'One chair, then. She brings her own. She’d be sharp with us if we put another in the way.' },
      { who: 'finn', text: 'And something in the middle. For when I’ve stopped talking and I’m not sure where to look.' },
    ] },
    { id: 'dress', effects: [dressFor('finn', 'party'), { do: 'step', step: 'dress' }, openTool], lines: [{ who: 'finn', text: 'I’ve got the coat. And for best, I’ve got the coat with all the buttons done up.' }] },
    { id: 'spoons', effects: [{ do: 'step', step: 'spoons' }], lines: [
      { who: 'player', text: 'You put two spoons out. Every night. I’ve seen you through the porthole.' },
      { who: 'finn', text: 'And then I put one back. It’s only habit.', mood: 'surprised' },
      { who: 'finn', text: 'You wouldn’t really tell her. I’d have to be out fishing at the time. On a different sea.' },
    ] },
    { id: 'again', lines: [{ who: 'finn', text: 'She’s coming at seven. I put the soup on at ten this morning, to be safe. How are we doing?' }], choices: [
      { id: 'on', text: 'Nearly ready', icon: 'star', tone: 'primary', effects: [openTool] },
      instead(ONE, 'table', 'Let’s lay a table instead', 'table'), instead(ONE, 'dress', 'Let’s find you something to wear', 'tee'),
      instead(ONE, 'spoons', 'I’m going to tell her about the spoons', 'chat', 'plain'),
    ] },
    { id: 'oda', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'player', text: 'Finn puts two spoons out every night. Then he puts one back.' },
      { who: 'oda', text: 'Does he.' },
      { who: 'player', text: 'He says it’s the soup he misses.' },
      { who: 'oda', text: 'It was dreadful soup. There was string in it.' },
      { who: 'oda', text: 'Tell him to leave the spoon where it is.', mood: 'love' },
    ] },
    { id: 'end', lines: [], go: (s) => { const v = varsOf(s, ONE), a = answerOf(s, ONE); return a === 'spoons' ? 'end-spoons' : a === 'dress' ? (v.match ? 'dress-match' : 'dress-plain') : v.lit ? 'table-lit' : 'table-look'; } },
    { id: 'table-lit', to: 'bowl', lines: [
      { who: 'finn', text: 'I had the {seat} and she rolled in across from me. Everybody looks well by a lamp. Even the soup did.', mood: 'happy' },
      { who: 'finn', text: 'It got dark and neither of us said so.' },
    ] },
    { id: 'table-look', to: 'bowl', lines: [
      { who: 'finn', text: 'I had the {seat} and she rolled in across from me. I ran out of talk by the bread, so I looked at the {thing}.' },
      { who: 'finn', text: 'Then I looked up, and she’d been looking at it as well.', mood: 'happy' },
    ] },
    { id: 'dress-match', to: 'one-bowl', lines: [{ who: 'finn', text: 'She said, “You’ve come out in my {colour}.” I said I’d seen it on somebody and liked it.', mood: 'happy' }] },
    { id: 'dress-plain', to: 'one-bowl', lines: [{ who: 'finn', text: 'She looked at all that {colour} for a good while. Then she said, “Turn round.” I did it twice, to be thorough.', mood: 'happy' }] },
    { id: 'one-bowl', to: 'bowl', lines: [{ who: 'finn', text: 'We’d still the one bowl. Two spoons, though. It takes longer that way. Nobody minded.' }] },
    { id: 'end-spoons', to: 'bowl', lines: [
      { who: 'finn', text: 'She came in, picked up the second spoon and said, “This one’s mine.” And sat there being right about it.', mood: 'happy' },
      { who: 'finn', text: 'I’d a thing ready to say about haddock. I didn’t need it.' },
    ] },
    { id: 'bowl', effects: [{ do: 'run', fn: (g) => { const s = g.store.state, v = varsOf(s, ONE); setFacts(g, ONE, { 'finnoda.soup': answerOf(s, ONE) ?? 'table', 'finnoda.seat': String(v.seat ?? 'chair'), 'finnoda.colour': String(v.colour ?? '') }); } }, dressFor('finn', 'everyday'), thank(ONE, 'finn', 12)], lines: [
      { who: 'finn', text: 'Only, there was a bowl on my deck this morning. One of hers. No note.' },
      { who: 'player', text: 'Has Oda ever left anything anywhere by accident?' },
      { who: 'finn', text: 'No.' },
      { who: 'finn', text: '…No. She hasn’t, has she?', mood: 'love' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 120 }, { do: 'unlock', key: 'wallStyle:sprig' }, ...fonder(12, 16)],
  rewardText: 'Sprig wallpaper, from a roll Finn was keeping for something. 120 shells.',
});

/* ---------- 2. Two front doors ---------- */
const TWO = 'small-boat-2';
interface Berth { room: string; seat?: PlacedItem; more: number; his: number }
/** What has been made for Finn in each of Oda's rooms, best first. */
function berths(s: Readonly<GameState>): Berth[] {
  const h = odas(s); if (!h) return [];
  const fresh = freshItems(s, TWO, h, 'hers'), done = new Set(freshRooms(s, TWO, h, 'herRooms').map((r) => r.id)), his = finnish(s);
  return Object.values(h.rooms).map((r) => {
    const here = fresh.filter((i) => placeOf(i) === r.id), seat = here.filter((i) => isBed(i) || isA(i, 'seating')).sort((a, b) => Number(his.has(b.look.c[0])) - Number(his.has(a.look.c[0])))[0];
    return { room: r.id, seat, more: here.length - (seat ? 1 : 0), his: here.filter((i) => his.has(i.look.c[0])).length + (done.has(r.id) ? Number(his.has(r.wall.c[0])) + Number(his.has(r.floor.c[0])) : 0) };
  }).sort((a, b) => Number(!!b.seat) - Number(!!a.seat) || Math.min(b.more, 2) + Math.min(b.his, 2) - Math.min(a.more, 2) - Math.min(a.his, 2));
}
const finnWords = (s: Readonly<GameState>): string => [...new Set([...finnish(s)].map(colourWord))].slice(0, 3).join(', ').replace(/, ([^,]*)$/, ' or $1');
const lampAt = (s: Readonly<GameState>, h: House | undefined, key: string): PlacedItem | undefined => (h ? freshItems(s, TWO, h, key).find((i) => placeOf(i) === 'deck' && isA(i, 'lights')) : undefined);

quests.add({
  id: TWO, title: 'Two front doors', kind: 'story', giver: 'finn', order: 12, series: series(2), visitors: ['finn', 'oda'],
  summary: 'Finn and Oda are on your deck, not quite arguing',
  // He cannot lie awake under a drip on the boat once he has gone to live at Oda’s.
  when: (s) => rested(s, ONE, 2) && isDone(s, 'finn-drip') && !!odas(s),
  answers: [
    { id: 'corner', label: 'A place for Finn at Oda’s', designed: true, legacy: 'There is a hook at Oda’s with Finn’s coat on it.' },
    { id: 'lights', label: 'A light on each deck', designed: true, legacy: 'Two lights go on along the jetty every evening.' },
    { id: 'argue', label: 'Let them argue', designed: false, legacy: 'Finn and Oda argue on Thursdays.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Find out what the matter is', talk: { with: 'finn', start: 'hello' }, marker: () => ({ resident: 'finn' }) },
    {
      id: 'corner', phase: 1, task: 'Make Finn a place of his own at Oda’s', talk: { with: 'finn', start: 'again' }, tool: () => ({ mode: 'decorate', args: { house: HOUSE } }),
      goal: (game) => {
        const s = game.store.state, b = berths(s)[0], way = odaCanGetHome(game);
        return checklist([
          [!!b?.seat, 'A seat or a bed for Finn, indoors at Oda’s. New, or moved.'],
          [(b?.more ?? 0) >= 2, `Two more things for him in the same room: a lamp, a shelf, some hooks. ${b?.more ?? 0} so far.`],
          [(b?.his ?? 0) >= 2, `Make two of them his, in ${finnWords(s)}. ${b?.his ?? 0} so far.`],
          [way.done, way.hint ?? 'Leave Oda a way through.'],
        ]);
      },
      then: [{ do: 'run', fn: (g) => {
        const s = g.store.state, h = odas(s), b = berths(s)[0]; if (!h || !b?.seat) return;
        const his = finnish(s), r = h.rooms[b.room], c = [b.seat.look.c[0], r.wall.c[0], ...freshItems(s, TWO, h, 'hers').map((i) => i.look.c[0])].find((x) => his.has(x));
        setVars(g, TWO, { colour: colourWord(c ?? 'navy'), seat: shortName(b.seat.def), view: nearWindow(h, b.seat, 1.9), room: !String(varsOf(s, TWO).herRooms ?? '').split('|').some((x) => x.startsWith(`${r.id}:`)) });
      } }, { do: 'step', step: 'end' }],
      marker: () => ({ house: HOUSE }),
    },
    {
      id: 'lights', phase: 1, task: 'Put a lamp on Oda’s deck and one on yours', talk: { with: 'finn', start: 'again' },
      tool: (s) => (lampAt(s, odas(s), 'hers') ? { mode: 'decorate' } : { mode: 'decorate', args: { house: HOUSE } }),
      goal: (game) => {
        const s = game.store.state;
        return checklist([[!!lampAt(s, odas(s), 'hers'), 'Stand a lamp out on Oda’s deck.'], [!!lampAt(s, homeOf(s), 'had'), 'Now one on your own deck, where Oda can see it from her window.']]);
      },
      then: [{ do: 'run', fn: (g) => { const s = g.store.state, a = colourWord(lampAt(s, odas(s), 'hers')?.look.c[0] ?? 'cream'), b = colourWord(lampAt(s, homeOf(s), 'had')?.look.c[0] ?? 'cream'); setVars(g, TWO, { hers: a, his: b, same: a === b }); } }, { do: 'step', step: 'end' }],
    },
    { id: 'end', phase: 2, task: 'See what Finn and Oda think', talk: { with: 'finn', start: 'end' }, marker: () => ({ resident: 'finn' }) },
  ],
  talk: [
    { id: 'hello', lines: [], effects: [noteItems(TWO), noteItems(TWO, odas, 'hers'), noteRooms(TWO, odas, 'herRooms')], go: (s) => `hello-${['dress', 'spoons'].includes(String(s.facts['finnoda.soup'])) ? s.facts['finnoda.soup'] : 'table'}` },
    { id: 'hello-table', to: 'news', lines: [
      { who: 'finn', text: 'We’ve had supper every night since. I still think about that {finnoda.seat}.' },
      { who: 'oda', text: 'He thinks about the chair. I was across from it.' },
    ] },
    { id: 'hello-dress', to: 'news', lines: [
      { who: 'oda', text: 'He wore the {finnoda.colour} again on Thursday. To post a letter.' },
      { who: 'finn', text: 'It was to you.' },
    ] },
    { id: 'hello-spoons', to: 'news', lines: [
      { who: 'finn', text: 'I don’t put the spoon back any more. I thought you’d want to know.' },
      { who: 'oda', text: 'We’re up to four spoons. It’s practically a banquet.' },
    ] },
    { id: 'news', lines: [
      { who: 'finn', text: 'We’re getting married.', mood: 'happy' },
      { who: 'oda', text: 'He asked. It took him so long that I’d answered before he got to the end.', mood: 'happy' },
      { who: 'oda', text: 'There’s one snag. I’m not leaving my house. I’ve only just got into it.' },
      { who: 'finn', text: 'And I can’t leave the boat. It’d fret.' },
      { who: 'oda', text: 'It’s tied to a post, Finn.' },
      { who: 'finn', text: 'That’s what it frets about.' },
    ], choices: [
      { id: 'corner', text: 'Oda’s house could have some Finn in it', icon: 'armchair', tone: 'primary', answer: 'corner', to: 'corner' },
      { id: 'lights', text: 'Keep both, with a light on each', icon: 'lamp', tone: 'warm', answer: 'lights', to: 'lights' },
      { id: 'argue', text: 'You’re both enjoying this', icon: 'chat', tone: 'plain', answer: 'argue', to: 'argue' },
    ] },
    { id: 'corner', effects: [{ do: 'lend', house: HOUSE, on: true }, { do: 'step', step: 'corner' }, openTool], lines: [
      { who: 'oda', text: 'Somewhere he can sit and be Finn. In his own colours, or he’ll think he’s visiting.' },
      { who: 'finn', text: 'I don’t take up much. I fold.' },
    ] },
    { id: 'lights', effects: [{ do: 'lend', house: HOUSE, on: true }, { do: 'step', step: 'lights' }, openTool], lines: [
      { who: 'finn', text: 'When I’m in, I’ll put mine on. It’ll have to stand on your deck. She can’t see the boat past your roof.' },
      { who: 'oda', text: 'And when I’m in, I’ll put on mine. And when I’m cross, I’ll put it on and off.' },
    ] },
    { id: 'argue', effects: [{ do: 'step', step: 'end' }], lines: [
      { who: 'oda', text: 'Certainly not.' },
      { who: 'finn', text: 'A bit.' },
      { who: 'oda', text: '…Go and put the tea on, {me}. We may be some time.', mood: 'happy' },
    ] },
    { id: 'again', lines: [{ who: 'finn', text: 'I went back to tell the boat not to worry. How is it coming on?' }], choices: [
      { id: 'on', text: 'Nearly there', icon: 'hammer', tone: 'primary', effects: [openTool] },
      instead(TWO, 'corner', 'What about a corner at Oda’s?', 'armchair'), instead(TWO, 'lights', 'What about a light on each deck?', 'lamp'),
      instead(TWO, 'argue', 'I think you two should talk it over', 'chat', 'plain'),
    ] },
    { id: 'end', lines: [], go: (s) => { const v = varsOf(s, TWO), a = answerOf(s, TWO); return a === 'argue' ? 'end-argue' : a === 'lights' ? (v.same ? 'lights-same' : 'lights-odd') : v.room ? 'corner-room' : 'corner-small'; } },
    { id: 'corner-room', lines: [{ who: 'finn', text: 'A whole room. I haven’t had a door I didn’t have to duck under since I was ten.', mood: 'happy' }], go: view },
    { id: 'corner-small', lines: [{ who: 'finn', text: 'A corner’s plenty. A boat’s all corners. You only notice when you stand up.', mood: 'happy' }], go: view },
    { id: 'view', to: 'together', lines: [{ who: 'finn', text: 'And I can see the boat from the {seat}. It wasn’t fretting at all. It was just bobbing.' }] },
    { id: 'no-view', to: 'together', lines: [{ who: 'oda', text: 'He gets up off the {seat} every hour to check the boat’s still there. It’s doing wonders for his knees.' }] },
    { id: 'together', to: 'boat', lines: [{ who: 'oda', text: 'All that {colour} about the place. It looks like him even when he’s out. I’ll say no more than that.', mood: 'love' }] },
    { id: 'lights-same', to: 'apart', lines: [{ who: 'finn', text: 'Two {hers} lights. If they’re both on, we’re both in. If they’re both on at midnight, we’re both pretending to read.', mood: 'happy' }] },
    { id: 'lights-odd', to: 'apart', lines: [{ who: 'oda', text: 'Mine’s {hers} and his is {his}. They went out at the same moment last night. I expect there’ll be talk.', mood: 'happy' }] },
    { id: 'end-argue', to: 'apart', lines: [
      { who: 'oda', text: 'I said never. He said he quite saw that. I said, don’t you quite see that at me.' },
      { who: 'finn', text: 'It went very well. We’re doing it again on Thursday.', mood: 'happy' },
    ] },
    { id: 'apart', to: 'boat', lines: [{ who: 'oda', text: 'Married, with a front door each. My mother would have called that luxury.' }] },
    { id: 'boat', effects: [{ do: 'run', fn: (g) => { const a = answerOf(g.store.state, TWO) ?? 'argue'; setFacts(g, TWO, { 'finnoda.doors': a, 'finnoda.live': a === 'corner' ? 'together' : 'apart' }); } }, thank(TWO, 'finn', 8), thank(TWO, 'oda', 8)], lines: [
      { who: 'finn', text: 'So that only leaves the wedding. We’d like it on the boat.' },
      { who: 'player', text: 'How many does the boat hold?' },
      { who: 'oda', text: 'Two and a half.' },
      { who: 'finn', text: 'We’ve asked everybody.' },
    ] },
  ],
  rewards: [{ do: 'shells', amount: 140 }, { do: 'unlock', key: 'opening:win-arch' }, ...fonder(10, 16)],
  rewardText: 'An arched window, from the chapel they aren’t using. 140 shells.',
});
function view(s: Readonly<GameState>): string { return varsOf(s, TWO).view ? 'view' : 'no-view'; }

/* ---------- 3. A very small boat ---------- */
const THREE = 'small-boat-3', WEDDING = 'small-boat-wedding';
const inBest = (s: Readonly<GameState>, who: string): boolean => s.residents[who]?.wearing === 'party' && freshPieces(s, THREE, who, 'party').length > 0;
/** Something the two of them share: a colour that shows, or a print. */
function together(s: Readonly<GameState>): { colour?: string; print?: string } {
  const a = outfitFor(s, 'finn', 'party') ?? {}, b = outfitFor(s, 'oda', 'party') ?? {}, his = coloursOn(s, 'finn', a), hers = coloursOn(s, 'oda', b);
  const prints = (o: typeof a) => SHOWS.flatMap((l) => o[l]?.look.print ?? []);
  return { colour: [...his].find((c) => hers.has(c)), print: prints(a).find((p) => prints(b).includes(p)) };
}
const festive = (s: Readonly<GameState>): PlacedItem[] => freshItems(s, THREE, homeOf(s)).filter((i) => placeOf(i) === 'deck' && isA(i, 'lights', 'plants', 'rugs'));
const wed: Effect[] = [{ do: 'set', key: `seen.${WEDDING}`, value: false }, { do: 'step', step: 'wed' }, { do: 'scene', scene: WEDDING }];

quests.add({
  id: THREE, title: 'A very small boat', kind: 'story', giver: 'oda', order: 13, series: series(3), visitors: ['finn', 'oda'],
  summary: 'Oda has a list. Finn is holding the other end of it',
  when: (s) => rested(s, TWO, 2) && !!odas(s),
  answers: [
    { id: 'match', label: 'Dress the pair of them', designed: true, legacy: 'Finn and Oda are married, and it shows.' },
    { id: 'deck', label: 'Seats for everyone who won’t fit', designed: true, legacy: 'Finn and Oda are married, and everybody saw.' },
    { id: 'ferry', label: 'Between two buoys', designed: false, legacy: 'Finn and Oda are married, in passing.' },
  ],
  start: 'hello',
  steps: [
    { id: 'ask', phase: 0, task: 'Ask Oda about the list', talk: { with: 'oda', start: 'hello' }, marker: () => ({ resident: 'oda' }) },
    {
      id: 'match', phase: 1, task: 'Dress Finn and Oda to match', talk: { with: 'oda', start: 'again' }, tool: (s) => ({ mode: 'dress', args: { resident: inBest(s, 'finn') && !inBest(s, 'oda') ? 'oda' : 'finn' } }),
      goal: (game) => {
        const s = game.store.state, t = together(s);
        return checklist([
          [inBest(s, 'finn'), 'Finn first: something new, on his Party rail.'], [inBest(s, 'oda'), 'Now Oda. Tap the tick, then the card, to change over. She’s on her Party rail too.'],
          [!!t.colour || !!t.print, 'They should match somehow: one colour they both wear, or the same print.'],
        ]);
      },
      then: [{ do: 'run', fn: (g) => { const t = together(g.store.state); setVars(g, THREE, { colour: colourWord(t.colour ?? 'white'), print: !!t.print }); } }, ...wed],
    },
    {
      id: 'deck', phase: 1, task: 'Put seats for five and decorations on deck', talk: { with: 'oda', start: 'again' }, tool: () => ({ mode: 'decorate' }),
      goal: (game) => {
        const s = game.store.state, n = seatCount(inPlace(homeOf(s), 'deck')), f = festive(s).length;
        return checklist([[n >= 5, `Seats for five, out on the deck. ${n} so far. A bench takes two.`], [f >= 2, `Two decorations: lights, plants or a rug, new or repainted. ${f} so far.`]]);
      },
      then: [{ do: 'run', fn: (g) => { const s = g.store.state, n = seatCount(inPlace(homeOf(s), 'deck')); setVars(g, THREE, { seats: COUNT[n] ?? 'dozens', lit: festive(s).some((i) => isA(i, 'lights')) }); } }, ...wed],
    },
    { id: 'wed', phase: 1, task: 'Stand by, and try not to cry', goal: (game) => ({ done: varsOf(game.store.state, THREE)[`seen.${WEDDING}`] === true }), then: [{ do: 'step', step: 'end' }], marker: () => ({ resident: 'oda' }) },
    { id: 'end', phase: 2, task: 'Congratulate them', talk: { with: 'oda', start: 'end', auto: true }, marker: () => ({ resident: 'oda' }) },
  ],
  talk: [
    { id: 'hello', lines: [], effects: [noteItems(THREE), noteOutfit(THREE, 'finn', 'party'), noteOutfit(THREE, 'oda', 'party')], go: (s) => `hello-${['corner', 'lights'].includes(String(s.facts['finnoda.doors'])) ? s.facts['finnoda.doors'] : 'argue'}` },
    { id: 'hello-corner', to: 'plan', lines: [{ who: 'oda', text: 'He’s been round to measure my hall for his boots. After the wedding, I said. He’s told the boots.' }] },
    { id: 'hello-lights', to: 'plan', lines: [
      { who: 'finn', text: 'I put my light on at nine last night, and hers was on already.' },
      { who: 'oda', text: 'I’d been in bed an hour. I left it on so you’d think I was up.', mood: 'love' },
    ] },
    { id: 'hello-argue', to: 'plan', lines: [{ who: 'oda', text: 'We’ve not settled the house. Last Thursday we got as far as the letterbox, and then he made me laugh.' }] },
    { id: 'plan', lines: [
      { who: 'finn', text: 'It’s today. The boat’s tied up just there. I’ve made her a gangplank. One in ten. I measured it with a haddock.' },
      { who: 'oda', text: 'We’ll say it from your deck, and then go off in the boat. It holds two and a half, and I’m not marrying him over somebody’s knees.' },
      { who: 'oda', text: 'I want it done properly and I don’t want any fuss. You see the difficulty.' },
    ], choices: [
      { id: 'match', text: 'Let me dress the pair of you', icon: 'tee', tone: 'primary', answer: 'match', to: 'match' },
      { id: 'deck', text: 'Everybody else can watch from here', icon: 'armchair', tone: 'warm', answer: 'deck', to: 'deck' },
      { id: 'ferry', text: 'The ferry captain can marry people', icon: 'flag', tone: 'plain', answer: 'ferry', to: 'ferry' },
    ] },
    { id: 'match', effects: [dressFor('finn', 'party'), dressFor('oda', 'party'), { do: 'step', step: 'match' }, openTool], lines: [
      { who: 'oda', text: 'Not twins. Just enough that a stranger could tell which one to give me back to.' },
      { who: 'finn', text: 'I’ve polished the buttons. Both of them.' },
    ] },
    { id: 'deck', effects: [{ do: 'step', step: 'deck' }, openTool], lines: [
      { who: 'finn', text: 'Seats for five. The rest can stand. They’ll want to, once Oda gets going.' },
      { who: 'oda', text: 'And something pretty, so they’ve somewhere to look while Finn finds his place.' },
    ] },
    { id: 'ferry', effects: wed, lines: [
      { who: 'player', text: 'The ferry goes by at noon. It could be done from the bridge, with a loudhailer.' },
      { who: 'finn', text: 'There’d only be time between one buoy and the next.' },
      { who: 'oda', text: 'Then we’ll leave out the bit about obeying. Wave.', mood: 'happy' },
    ] },
    { id: 'again', lines: [{ who: 'oda', text: 'He’s been practising his vows on a cormorant. It left. How are we getting on?' }], choices: [
      { id: 'on', text: 'Nearly ready for you', icon: 'heart', tone: 'primary', effects: [openTool] },
      instead(THREE, 'match', 'Let’s dress the two of you instead', 'tee'), instead(THREE, 'deck', 'Let’s make room for a crowd instead', 'armchair'),
      instead(THREE, 'ferry', 'I’ll wave the ferry down', 'flag', 'plain'),
    ] },
    { id: 'end', lines: [], go: (s) => { const v = varsOf(s, THREE), a = answerOf(s, THREE); return a === 'ferry' ? 'end-ferry' : a === 'match' ? (v.print ? 'match-print' : 'match-colour') : v.lit ? 'deck-lit' : 'deck-green'; } },
    { id: 'match-colour', to: 'home', lines: [{ who: 'oda', text: 'Both of us in {colour}. Pip wanted to know what team we were, and whether we were winning.', mood: 'happy' }] },
    { id: 'match-print', to: 'home', lines: [{ who: 'finn', text: 'Same pattern on the two of us. When we stood close you couldn’t see the join.', mood: 'love' }] },
    { id: 'deck-lit', to: 'home', lines: [
      { who: 'finn', text: 'Seats for {seats}, and every one of you stood up. And then the lights. We could see them right out past the second buoy.', mood: 'happy' },
      { who: 'oda', text: 'One small bright square with everybody in it. He had to stop rowing.' },
    ] },
    { id: 'deck-green', to: 'home', lines: [
      { who: 'oda', text: 'Seats for {seats}, and every one of you stood up. I could see nothing but elbows and Theo crying on Pip.', mood: 'happy' },
      { who: 'finn', text: 'It was the best-looking crowd I’ve ever rowed away from.' },
    ] },
    { id: 'end-ferry', to: 'home', lines: [
      { who: 'finn', text: 'It was all done with half a minute to go before the second buoy. We didn’t know what to do with it.', mood: 'happy' },
      { who: 'oda', text: 'We held hands, Finn. It was this morning. Do keep up.', mood: 'love' },
    ] },
    { id: 'home', lines: [], go: (s) => (s.facts['finnoda.live'] === 'together' ? 'home-one' : s.facts['finnoda.doors'] === 'lights' ? 'home-lights' : 'home-argue') },
    { id: 'home-one', to: 'bye', lines: [
      { who: 'oda', text: 'He’s moving in tonight. He’s brought one box. It’s all hooks.' },
      { who: 'finn', text: 'And the bowl. So that’s both bowls, on the one shelf.', mood: 'love' },
    ] },
    { id: 'home-lights', to: 'bye', lines: [
      { who: 'finn', text: 'I’ll row her home, and then I’ll go home. And she’ll put her light on, and I’ll put on mine.' },
      { who: 'oda', text: 'And that’s us, saying goodnight. You’re all welcome to look.', mood: 'love' },
    ] },
    { id: 'home-argue', to: 'bye', lines: [
      { who: 'finn', text: 'We’ve still not settled whose house.' },
      { who: 'oda', text: 'No. I’ve told him it could take us thirty years. He said he’d nothing on.', mood: 'love' },
    ] },
    { id: 'bye', effects: [{ do: 'run', fn: married }, dressFor('finn', 'everyday'), dressFor('oda', 'everyday'), thank(THREE, 'finn', 12), thank(THREE, 'oda', 12)], lines: [
      { who: 'oda', text: 'I told stories for forty years, {me}, and I’d never have got away with this one. They’d have believed the boat.' },
      { who: 'oda', text: 'It’s the bowl they wouldn’t have swallowed.' },
      { who: 'finn', text: 'Mind the third plank, Mrs… What do I call you now?' },
      { who: 'oda', text: 'Oda.', mood: 'happy' },
    ] },
  ],
  rewards: [
    { do: 'shells', amount: 240 }, { do: 'unlock', key: 'print:scallops' }, { do: 'unlock', key: 'clothing:dress-party' }, { do: 'unlock', key: 'clothing:hat-flowers' }, ...fonder(20, 30),
    { do: 'recipe', id: 'gift.small-boat', name: 'Both bowls', maker: 'Finn and Oda', look: look('navy', 'salmon', 'sun', 'scallops') },
  ],
  rewardText: 'The Scallops print, a party dress, a flower crown, and the colours of both bowls. 240 shells.',
  after: { title: 'Just married', task: 'Have a look at the flags. Somebody has been changing them.' },
});
function married(g: Game): void {
  const s = g.store.state, one = s.facts['finnoda.live'] === 'together';
  g.store.dispatch('quest.apply', { quest: THREE, key: 'married', effects: [
    { do: 'fact', key: 'finnoda.wed', value: answerOf(s, THREE) ?? 'ferry' },
    ...(one && odas(s) ? [{ do: 'moveIn', resident: 'finn', house: HOUSE } as const] : []),
  ] });
}

/** Side by side at the front of the deck, with room for wheels, and somebody to see it. */
function altar(h: House) {
  const nav = navOf(h), roll = nav.landing(true), walk = nav.landing(false);
  if (!roll || !walk) return null;
  const out = (x: number, z: number) => !nav.roomAt(x, z) && !nav.wayAt(x, z), off = (p: { x: number; z: number }, x: number, z: number) => Math.hypot(p.x - x, p.z - z) > 0.95;
  const oda = nav.nearest({ x: h.raft.w * 0.6, z: h.raft.d - 0.9, y: 0 }, true, 6, nav.areaOf(roll, true), out); if (!oda) return null;
  const finn = nav.nearest({ x: oda.x - 1.1, z: oda.z, y: 0 }, false, 3, nav.areaOf(walk), (x, z) => out(x, z) && off(oda, x, z)); if (!finn) return null;
  const me = nav.nearest({ x: (oda.x + finn.x) / 2, z: oda.z - 1.4, y: 0 }, false, 3, nav.areaOf(walk), (x, z) => out(x, z) && off(oda, x, z) && off(finn, x, z));
  return { oda, finn, me };
}
/** Everybody who can get here, spread along the deck behind the two of them. Whoever was up already keeps out of the way. */
function guests(g: Game, h: House, at: NonNullable<ReturnType<typeof altar>>): void {
  const s = g.store.state, sim = g.services.get('sim'), nav = navOf(h), walk = nav.landing(false), mid = (at.oda.x + at.finn.x) / 2;
  if (!walk) return;
  const taken: { x: number; z: number }[] = [at.oda, at.finn, ...(at.me ? [at.me] : [])], area = nav.areaOf(walk);
  for (const [i, id] of ['pip', 'theo', 'noor', 'wren', 'mara', 'ellis', 'juno'].entries()) {
    if (!s.residents[id] || id === s.player.active) continue;
    // Left and right by turns, a little further out each time, so the middle stays clear.
    const want = { x: mid + (i % 2 ? 1 : -1) * (1.7 + Math.floor(i / 2) * 0.9), z: at.oda.z - 1 - (i % 3) * 0.3, y: 0 };
    const p = nav.nearest(want, false, 4, area, (x, z) => !nav.roomAt(x, z) && !nav.wayAt(x, z) && taken.every((o) => Math.hypot(o.x - x, o.z - z) > 0.8));
    if (!p) continue;
    taken.push(p); sim.hold(id, 'scene'); sim.place(id, h.id, p, Math.atan2(mid - p.x, at.oda.z - p.z));
  }
}
/** Their best clothes on for it, and back in their ordinary ones after. */
const BEST = {
  finn: { top: piece('top-waistcoat', 'sun', 'white', 'navy'), coat: piece('coat-blazer', 'navy', 'navy', 'sun'), legs: piece('legs-trousers', 'slate', 'slate', 'slate'), shoes: piece('shoes-loafers', 'bark', 'ink', 'ink') },
  oda: { dress: piece('dress-party', 'sun', 'white', 'marigold'), hat: piece('hat-flowers', 'white', 'sun', 'fern'), shoes: piece('shoes-loafers', 'white', 'cream', 'ink'), glasses: piece('glasses-round', 'sun', 'sun', 'sun') },
};
const dressUp = (g: Game, on: boolean): void => {
  // Whatever the player chose for them comes first. Failing that, they each had something at the back of a cupboard.
  if (on) g.store.dispatch('sim.write', { apply: (s) => { for (const id of ['finn', 'oda'] as const) { const r = s.residents[id]; if (r && !Object.keys(r.outfits.party ?? {}).length) r.outfits.party = structuredClone(BEST[id]); } } });
  for (const id of ['finn', 'oda']) if (g.store.state.residents[id]) g.store.dispatch('resident.occasion', { resident: id, occasion: on ? 'party' : 'everyday' });
};
type Said = [who: 'finn' | 'oda' | 'me', text: string][];
const VOWS: Record<string, Said> = {
  match: [['finn', 'I wrote it all down. It’s gone in the sea.'], ['oda', 'Then say the short one.'], ['finn', 'Yes.'], ['oda', 'That’ll do. Yes.']],
  deck: [['finn', 'There’s a lot of people looking.'], ['oda', 'They’re looking at me.'], ['finn', 'So am I.'], ['oda', '…Yes. All right. Yes.']],
  ferry: [['me', 'The captain says, do you?'], ['finn', 'Do I what?'], ['oda', 'He does. So do I.'], ['me', 'You’re married, apparently. And mind the buoy.']],
};
scenes.add({
  id: WEDDING,
  async play(t: SceneTools) {
    const { game, wait, says } = t, sim = game.services.get('sim'), s = game.store.state, h = homeOf(s), me = s.player.active, at = altar(h), world = game.services.find('world');
    for (const id of ['oda', 'finn', me]) sim.hold(id, 'scene');
    dressUp(game, true);
    if (at) guests(game, h, at);
    if (at) {
      if (world) { world.focus(h.id); const c = world.toWorld(h.id, (at.oda.x + at.finn.x) / 2, 0.9, at.oda.z); void world.rig.frame([c.x, c.y, c.z], (world.rig.camera as { aspect?: number }).aspect! < 1 ? [2.6, 2.2, 1.6] : [4.4, 2.4, 3], { seconds: 1.2 }); }
      const go = [['oda', at.oda], ['finn', at.finn], ...(at.me ? [[me, at.me] as const] : [])] as [string, typeof at.oda][];
      // Nobody is late for this: anyone still on the way after a few seconds is simply there.
      await Promise.race([Promise.all(go.map(([id, p]) => sim.goTo(id, h.id, p))), wait(3.2)]);
      if (t.over) return;
      sim.place('oda', h.id, at.oda, Math.atan2(at.finn.x - at.oda.x, at.finn.z - at.oda.z)); sim.place('finn', h.id, at.finn, Math.atan2(at.oda.x - at.finn.x, at.oda.z - at.finn.z));
      if (at.me) sim.place(me, h.id, at.me, Math.atan2((at.oda.x + at.finn.x) / 2 - at.me.x, at.oda.z - at.me.z));
    }
    for (const [who, text] of VOWS[answerOf(s, THREE) ?? 'deck'] ?? VOWS.deck) {
      if (t.over) return;
      const id = who === 'me' ? me : who, a = game.actors.get(id);
      if (a) a.anim = 'talk';
      says(id, text, who === 'me' ? 'happy' : 'love');
      await wait(1.7);
      if (a && !t.over) a.anim = 'idle';
    }
    for (const id of ['oda', 'finn', me]) { const a = game.actors.get(id); if (a && !t.over) a.anim = id === me ? 'cheer' : 'laugh'; }
    for (const [id, a] of game.actors) if (a.held === 'scene' && !['oda', 'finn', me].includes(id) && !t.over) a.anim = 'cheer';
    await wait(1.4);
  },
  settle(game) {
    const sim = game.services.find('sim'), h = homeOf(game.store.state), at = altar(h);
    dressUp(game, false);
    if (!sim) return;
    if (at) for (const id of ['oda', 'finn'] as const) if (game.actors.get(id)?.house !== h.id) sim.place(id, h.id, at[id]);
    for (const [id, a] of game.actors) if (a.held === 'scene') sim.hold(id, null);
  },
});

/* ---------- What it leaves behind ---------- */
const is = (key: string, value?: string) => (s: Readonly<GameState>) => (value ? s.facts[key] === value : typeof s.facts[key] === 'string'), wedded = is('finnoda.wed');
smallTalk(
  { id: 'boat-two-bowls', who: 'finn', lines: ['I’ve two bowls now.', 'When did you buy another?', 'I didn’t. It arrived.'], when: (s) => is('finnoda.soup')(s) && !wedded(s), mood: 'happy' },
  { id: 'boat-finn-hook', who: 'finn', lines: ['I’ve a hook at Oda’s.', 'Only the one?', 'It was only the one bowl, to begin with.'], when: (s) => is('finnoda.live', 'together')(s) && !wedded(s), mood: 'happy' },
  { id: 'boat-odas-light', who: 'finn', lines: ['Oda’s light’s on.', 'Are you going over?', 'No. I just like it on.'], when: is('finnoda.doors', 'lights'), mood: 'happy' },
  { id: 'boat-thursday', who: 'oda', lines: ['It’s Thursday tomorrow.', 'What happens on Thursday?', 'I win. Don’t tell Finn, he’s been practising.'], when: (s) => s.facts['finnoda.doors'] === 'argue' && s.clock.day % 7 === 2 },
  { id: 'boat-moved-bowl', who: 'finn', lines: ['Oda’s moved my bowl.', 'Where to?', 'Next to hers.'], when: wedded, mood: 'happy' },
);
habits(
  { id: 'boat-finn-supper', who: ['finn'], act: 'tea', from: 1050, to: 1120, house: () => HOUSE, when: (s) => is('finnoda.soup')(s) && s.residents.finn?.home !== HOUSE, minutes: 90 },
  { id: 'boat-the-weds', who: ['finn', 'oda'], act: 'tea', from: 860, to: 930, house: (s) => s.player.house, when: wedded, minutes: 60, days: (d) => d % 4 === 2 },
);
