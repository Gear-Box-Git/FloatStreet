import type { Id, Look } from '@/core/types';
import { look } from '@/data/palette';
import type { CAT_WAYS } from '@/life/contracts';

/** What draws a cat to a spot. See life/cats/places.ts. */
export type Draw = 'sun' | 'soft' | 'bed' | 'edge' | 'plant' | 'warm' | 'top' | 'box' | 'rail' | 'bench' | 'jetty' | 'wall';
/** One of the harbour's own cats, as it is when a harbour first gets cats. */
export interface CatDef {
  id: Id; name: string; coat: string; way: (typeof CAT_WAYS)[number];
  /** Two lines for its card. */
  about: string;
  collar: Look;
  /** How much more (or less) it likes some spots than other cats do. */
  likes: Partial<Record<Draw, number>>;
  /** Houses it already calls at, and people it has already decided about. */
  haunts: Record<Id, number>; knows: Record<Id, number>;
  /** Where it starts: on the jetty, or in a house. */
  start: { house: Id | null; x: number; z: number };
  /** Its own words for a few habits, instead of the usual ones. */
  says: Partial<Record<Draw | 'groom' | 'patrol' | 'stare' | 'play', string[]>>;
  /** Hours it keeps for a round of the jetties, in minutes of the day. */
  rounds?: number[];
}

export const CATS: CatDef[] = [
  {
    id: 'cat-barnacle', name: 'Barnacle', coat: 'coat-grey', way: 'nosy', collar: look('coral', 'sun', 'white'),
    about: 'Supervises all fishing. Has never been asked to.',
    likes: { plant: 6, edge: 4, jetty: 3 }, haunts: { home: 6 }, knows: { finn: 34, mara: 8 }, start: { house: null, x: 2.2, z: 0.9 },
    says: { edge: ['Supervising the fish', 'Counting fish. One. Same one'], plant: ['Guarding the planter from nobody', 'Being part of the flower arrangement'], jetty: ['Checking who comes and goes'] },
  },
  {
    id: 'cat-biscuit', name: 'Biscuit', coat: 'coat-ginger', way: 'daft', collar: look('lagoon', 'white', 'white'),
    about: 'Steals warm seats, then looks surprised to be in them.',
    likes: { soft: 6, warm: 5, box: 5 }, haunts: { home: 5, 'oda-house': 1 }, knows: { noor: 22, ellis: 5 }, start: { house: 'home', x: 9.2, z: 10.9 },
    says: { stare: ['Staring at a bit of wall', 'Listening to the skirting board'], soft: ['Claiming a cushion', 'Keeping somebody’s seat warm. Not for them'], play: ['Losing a fight with a shadow'], groom: ['Washing the same paw again'] },
  },
  {
    id: 'cat-pocket', name: 'Mrs Pocket', coat: 'coat-tortie', way: 'grand', collar: look('violet', 'sun', 'white'),
    about: 'Takes the best seat in any house. Leaves when the talk gets dull.',
    likes: { bed: 5, soft: 5, top: 2, edge: -2 }, haunts: { 'oda-house': 5, home: 2 }, knows: { oda: 40 }, start: { house: 'oda-house', x: 3.2, z: 9.4 },
    says: { soft: ['Receiving visitors', 'Holding court on the cushions'], bed: ['Not to be disturbed'], top: ['Looking down on everyone, kindly'] },
  },
  {
    id: 'cat-bosun', name: 'Bosun', coat: 'coat-tuxedo', way: 'bold', collar: look('red', 'white', 'white'),
    about: 'Walks the whole jetty twice a day and inspects every knot.',
    likes: { rail: 7, bench: 4, jetty: 3, bed: -2 }, haunts: { home: 3, 'oda-house': 3 }, knows: { finn: 15, wren: 18 }, start: { house: null, x: 0.5, z: -16 },
    says: { patrol: ['Doing the rounds', 'Inspecting the knots'], rail: ['On watch', 'Keeping a lookout'], jetty: ['Between inspections'] }, rounds: [430, 1130],
  },
  {
    id: 'cat-wisp', name: 'Wisp', coat: 'coat-points', way: 'shy', collar: look('sky', 'chalk', 'white'),
    about: 'Mostly a pair of blue eyes at dusk. Worth waiting for.',
    likes: { edge: 4, plant: 5, sun: 2, soft: -3 }, haunts: { 'oda-house': 2, home: 2 }, knows: { theo: 26, pip: 12 }, start: { house: null, x: 2.2, z: -24 },
    says: { plant: ['Being invisible behind a leaf', 'Hiding, mostly'], edge: ['Watching the last of the light'], jetty: ['Watching you from exactly far enough away'] },
  },
];
export const catDef = (id: Id): CatDef | undefined => CATS.find((c) => c.id === id);

/** A cat's way, in words for its card. */
export const WAY_WORDS: Record<(typeof CAT_WAYS)[number], { name: string; text: string }> = {
  bold: { name: 'Bold', text: 'First aboard, last to leave. Afraid of nothing except the bath.' },
  shy: { name: 'Shy', text: 'Comes closer if you don’t look. Slow to trust, and means it.' },
  lazy: { name: 'Lazy', text: 'Asleep, or on the way there.' },
  nosy: { name: 'Nosy', text: 'If something is happening, it is already watching.' },
  grand: { name: 'Grand', text: 'Would like the good cushion, thank you.' },
  daft: { name: 'Daft', text: 'All heart. The rest is still on order.' },
};
