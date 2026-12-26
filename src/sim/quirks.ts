import type { NeedId } from '@/core/types';

/** Something to do that needs no furniture. */
export interface Pastime {
  doing: string; anim: string; minutes: number; where: 'edge' | 'deck' | 'room' | 'plant';
  gives: Partial<Record<NeedId, number>>;
  /** Only between these minutes of the day. */
  from?: number; to?: number;
  says?: string[];
  /** Shells found, for people who look. */
  shells?: number;
}
export interface QuirkEffect {
  /** Bedtime and waking, in minutes of the day. */
  sleep?: [number, number];
  /** Multiplies how fast a need runs down. */
  drift?: Partial<Record<NeedId, number>>;
  /** Extra liking for item uses with these animations, and extra gain from them. */
  likes?: Record<string, number>;
  /** Multiplies company gained by talking: for themselves, and for whoever is listening. */
  talk?: number; heard?: number;
  /** How often they start a chat, 1 being usual. */
  chatty?: number;
  hugs?: number;
  /** Answers back when told what to do. */
  onOrder?: string[];
  pastimes?: Pastime[];
}

export const QUIRKS: Record<string, QuirkEffect> = {
  'early-tide': { sleep: [1290, 330], pastimes: [{ doing: 'Watching the sun come up', anim: 'idle', minutes: 25, where: 'edge', gives: { rest: 4, purpose: 8 }, from: 320, to: 480, says: ['Best bit of the day, this.'] }] },
  'night-owl': { sleep: [60, 540], drift: { rest: 0.9 }, pastimes: [{ doing: 'Thinking, quite loudly', anim: 'think', minutes: 20, where: 'deck', gives: { purpose: 14 }, from: 1260, to: 1440, says: ['Now I’m getting somewhere.'] }] },
  tinkerer: { likes: { 'work-hands': 8 }, pastimes: [{ doing: 'Tightening something that was already tight', anim: 'work-hands', minutes: 25, where: 'deck', gives: { purpose: 18 }, says: ['There. Much the same.', 'That was going to squeak one day.'] }] },
  'big-hugger': { talk: 1.15, hugs: 0.35, chatty: 1.15 },
  bookish: { likes: { read: 10 }, drift: { company: 0.85 }, chatty: 0.8 },
  'tea-first': { likes: { drink: 8 }, pastimes: [{ doing: 'Having the first mug of tea', anim: 'drink', minutes: 15, where: 'room', gives: { rest: 10, purpose: 4 }, from: 330, to: 660, says: ['Not yet.', 'Ah. There we are.'] }] },
  storyteller: { likes: { 'talk-big': 6 }, heard: 1.4, chatty: 1.2 },
  stubborn: { drift: { purpose: 0.85 }, onOrder: ['I was about to do that.', 'If you insist. And you do.', 'My idea, for the record.'] },
  'cake-maker': { likes: { cook: 10 }, pastimes: [{ doing: 'Planning a cake', anim: 'think', minutes: 12, where: 'room', gives: { purpose: 10 }, says: ['Lemon. No. Yes, lemon.'] }] },
  'old-salt': { likes: { fish: 9 }, pastimes: [{ doing: 'Fishing, in theory', anim: 'fish', minutes: 50, where: 'edge', gives: { rest: 6, purpose: 12 }, from: 330, to: 1200, says: ['Wind’s going round.', 'They’re down there. They’re just thinking.'] }] },
  'fish-tales': { heard: 1.2, chatty: 1.2 },
  worrier: { drift: { rest: 1.15 }, pastimes: [{ doing: 'Checking the ropes again', anim: 'work-hands', minutes: 12, where: 'edge', gives: { purpose: 14 }, says: ['Still tied. Good.', 'I’ll just do the other one.'] }] },
  'green-thumb': { likes: { garden: 10 }, pastimes: [{ doing: 'Having a word with a plant', anim: 'garden', minutes: 20, where: 'plant', gives: { purpose: 15, company: 3 }, says: ['Who’s a good leaf?', 'You’ve got taller.'] }] },
  optimist: { drift: { rest: 0.8, company: 0.8, purpose: 0.8 } },
  whistler: { drift: { purpose: 0.9 }, pastimes: [{ doing: 'Whistling the one with no ending', anim: 'idle', minutes: 12, where: 'deck', gives: { purpose: 9, company: 4 }, says: ['♪ dee dee, dum dee ♪', '♪ … and then I forget ♪'] }] },
  'show-off': { likes: { dance: 9 }, pastimes: [{ doing: 'Posing for a ferry', anim: 'pose', minutes: 10, where: 'edge', gives: { company: 10, purpose: 6 }, from: 540, to: 1320, says: ['They definitely looked.'] }] },
  magpie: { pastimes: [{ doing: 'Looking for shells', anim: 'work-hands', minutes: 15, where: 'edge', gives: { purpose: 14 }, from: 360, to: 1200, shells: 2, says: ['A whole one.', 'Finders keepers. Well, sharers.'] }] },
  splasher: { pastimes: [{ doing: 'Splashing about at the edge', anim: 'cheer', minutes: 15, where: 'edge', gives: { rest: 4, purpose: 10 }, from: 540, to: 1140, says: ['It’s warm once you’re wet.'] }] },
  'cat-person': { likes: { 'pet-cat': 10 }, pastimes: [{ doing: 'Calling for the cat', anim: 'wave', minutes: 6, where: 'deck', gives: { company: 8 }, says: ['Pss pss. Suit yourself.'] }] },
  homebody: { drift: { rest: 0.9, company: 0.9 }, likes: { 'sit-relax': 5 } },
  host: { talk: 1.3, chatty: 1.3 },
  stargazer: { sleep: [1410, 450], pastimes: [{ doing: 'Counting stars', anim: 'idle', minutes: 25, where: 'edge', gives: { rest: 8, purpose: 12 }, from: 1260, to: 1440, says: ['That one’s a mast light. That one’s Vega.'] }] },
  'just-so': { pastimes: [{ doing: 'Straightening things', anim: 'work-hands', minutes: 15, where: 'room', gives: { purpose: 16 }, says: ['Two degrees out. All day, it’s been like that.'] }] },
  chatterbox: { talk: 1.1, chatty: 1.8, drift: { company: 1.2 } },
};
/** Things anybody might do on a quiet afternoon. */
export const EVERYDAY: Pastime[] = [
  { doing: 'Looking at the water', anim: 'idle', minutes: 18, where: 'edge', gives: { rest: 6, purpose: 5 } },
  { doing: 'Getting some air', anim: 'idle', minutes: 14, where: 'deck', gives: { rest: 5, purpose: 4 } },
  { doing: 'Sweeping the deck', anim: 'work-hands', minutes: 16, where: 'deck', gives: { purpose: 13 }, from: 420, to: 1200 },
  { doing: 'Thinking about lunch', anim: 'think', minutes: 8, where: 'room', gives: { purpose: 3 }, from: 660, to: 760 },
];
const NONE: QuirkEffect = {};
export const effectsOf = (quirks: readonly string[]): QuirkEffect[] => quirks.map((q) => QUIRKS[q] ?? NONE);
export const factor = (fx: QuirkEffect[], pick: (e: QuirkEffect) => number | undefined): number => fx.reduce((n, e) => n * (pick(e) ?? 1), 1);
export const sleepOf = (fx: QuirkEffect[], child = false): [number, number] => fx.find((e) => e.sleep)?.sleep ?? (child ? [1230, 420] : [1350, 420]);
