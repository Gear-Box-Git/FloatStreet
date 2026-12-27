import type { Side } from '@/core/types';
import { DECK_H } from '@/build/contracts';

/**
 * The harbour's plan, as data. World metres: x right, z towards the default camera, water at y = 0.
 * Finger jetties run back to a wide quay. Most houses lie alongside a finger; three face the quay,
 * which is where Lantern Night happens. The long finger in the west is the quiet water: four places
 * where the harbour builds something together, each with a mooring opposite that opens when it is done.
 * The finger to the east is kept for friends.
 */
export interface Berth {
  id: string;
  name: string;
  /** One warm line about the spot. */
  about: string;
  /** 0 = in the thick of it, 1 = silence. */
  quiet: number;
  /** How it opens. Open once `unlocks['berth:<id>']` is set. */
  locked?: string;
  /** Water kept for something the harbour builds together. Nobody lives there. */
  site?: true;
  /** Kept for the houses of friends who are here now. Nobody from this harbour can tie up. */
  friends?: true;
  /** Mooring point: where the gangway meets the edge of the raft. */
  x: number; z: number;
  /** Heading of the house, radians about y. */
  rot: number;
  /** Raft edge the gangway joins (house side). */
  edge: Extract<Side, 'e' | 'w' | 's'>;
  /** Where the other end of the gangway meets the jetty. */
  jetty: { x: number; z: number };
}
export interface Raft { w: number; d: number }
export interface Walkway { id: string; x0: number; z0: number; x1: number; z1: number }

/** Jetty, gangways and decks share one height, so wheels roll from one to the next. */
export const JETTY_Y = DECK_H;
export const GANGWAY_W = 1.6;
/** Clear water between a jetty and the rafts beside it. */
export const GAP = 2.2;
/** Centre of a side gangway, measured back from the front edge of the raft. */
export const GANGWAY_BACK = 1.3;
/** The largest raft a berth takes. */
export const MAX_RAFT: Raft = { w: 16, d: 14 };
/** The largest thing a project site takes. */
export const MAX_SITE: Raft = { w: 12, d: 12 };
export const largest = (b: Berth): Raft => (b.site ? MAX_SITE : MAX_RAFT);
/** Is this mooring still waiting to be opened? */
export const isLocked = (b: Berth, unlocks: Readonly<Record<string, true>>): boolean => !!b.locked && !unlocks[`berth:${b.id}`];

export const WALKWAYS: Walkway[] = [
  { id: 'main', x0: 0, z0: -51, x1: 2.6, z1: 16 },
  { id: 'west', x0: -26.6, z0: -51, x1: -24, z1: -21 },
  { id: 'quay', x0: -68.6, z0: -57, x1: 49, z1: -51 },
  { id: 'friends', x0: 42.5, z0: -51, x1: 46.5, z1: -5 },
  { id: 'quiet', x0: -68.6, z0: -51, x1: -66, z1: 12 },
];

type Spot = Omit<Berth, 'id' | 'x' | 'z' | 'rot' | 'edge' | 'jetty'>;
const left = (id: string, jettyX: number, front: number, spot: Spot): Berth => ({ id, ...spot, x: jettyX - GAP, z: front - GANGWAY_BACK, rot: 0, edge: 'e', jetty: { x: jettyX, z: front - GANGWAY_BACK } });
const right = (id: string, jettyX: number, front: number, spot: Spot): Berth => ({ id, ...spot, x: jettyX + GAP, z: front - GANGWAY_BACK, rot: 0, edge: 'w', jetty: { x: jettyX, z: front - GANGWAY_BACK } });
const facing = (id: string, x: number, spot: Spot): Berth => ({ id, ...spot, x, z: -57 - GAP, rot: 0, edge: 's', jetty: { x, z: -57 } });
/** Front edges along the quiet finger, from the far end in. Room for the largest raft and a rowing boat between. */
const FAR = [10.4, -5, -20.4, -35.8];

export const BERTHS: Record<string, Berth> = Object.fromEntries([
  left('b1', 0, 0, { name: 'Kittiwake berth', about: 'Everyone walks past, and most of them stop.', quiet: 0.45 }),
  left('b2', 0, -20, { name: 'The storyteller’s berth', about: 'Out of the wind, in earshot of everything.', quiet: 0.35 }),
  right('b3', 2.6, -14, { name: 'Sunrise side', about: 'First light on the breakfast table.', quiet: 0.5 }),
  right('b4', 2.6, -34, { name: 'Bread corner', about: 'When Noor opens the oven, you will know.', quiet: 0.3 }),
  left('b5', -26.6, -24, { name: 'Garden reach', about: 'Sun all day, and the smell of tomato leaves.', quiet: 0.6 }),
  facing('b6', -32, { name: 'Ferry corner', about: 'The six o’clock ferry is your alarm clock.', quiet: 0.15 }),
  facing('b7', -13, { name: 'Middle of the quay', about: 'If something is happening, it is happening here.', quiet: 0.05 }),
  facing('b8', 6, { name: 'Old moorings', about: 'The oldest rings in the harbour. Mind the third plank.', quiet: 0.25 }),
  // The quiet finger. Appended in pairs: the site, then the mooring across the planks from it.
  left('p4', -68.6, FAR[3], { name: 'The landing', about: 'Where the ferry could put in for people who like the long way round.', quiet: 0.6, site: true }),
  right('landing-side', -66, FAR[3], { name: 'Landing side', about: 'Near enough to wave at the ferry, far enough not to be asked to help.', quiet: 0.62, locked: 'Opens when the landing is built.' }),
  left('p1', -68.6, FAR[2], { name: 'The boathouse', about: 'Four old piles and a lot of opinions about them.', quiet: 0.7, site: true }),
  right('boathouse-side', -66, FAR[2], { name: 'Boathouse side', about: 'A bit of hammering by day. Owls after that.', quiet: 0.72, locked: 'Opens when the boathouse is built.' }),
  left('p3', -68.6, FAR[1], { name: 'The book barge', about: 'Flat water, good light and nobody saying shush.', quiet: 0.85, site: true }),
  right('barge-side', -66, FAR[1], { name: 'Barge side', about: 'Two steps from a new chapter.', quiet: 0.86, locked: 'Opens when the book barge is moored.' }),
  left('p2', -68.6, FAR[0], { name: 'The harbour light', about: 'The last of the planks. After this it is all sea.', quiet: 0.95, site: true }),
  right('light-side', -66, FAR[0], { name: 'Light side', about: 'Nothing out here but water, stars and a very polite seal.', quiet: 1, locked: 'Opens when the harbour light is lit.' }),
  // Four houses moored together. Every device puts a friend in the same place.
  left('f1', 42.5, -8, { name: 'Lantern end', about: 'First to see who is coming up the friends’ jetty.', quiet: 0.4, friends: true }),
  right('f2', 46.5, -8, { name: 'Kettle end', about: 'Somebody across the planks always has one on.', quiet: 0.4, friends: true }),
  left('f3', 42.5, -30, { name: 'Borrowed sugar', about: 'Close enough to pass a cup across.', quiet: 0.35, friends: true }),
  right('f4', 46.5, -30, { name: 'Long goodbyes', about: 'Nobody has ever left from here in under ten minutes.', quiet: 0.35, friends: true }),
].map((b) => [b.id, b]));

/** Where the gangway steps on board, in house space, and which edge it crosses. */
export function mooring(berth: Berth, raft: Raft): { x: number; z: number; edge: Berth['edge'] } {
  if (berth.edge === 's') return { x: raft.w / 2, z: raft.d, edge: 's' };
  return { x: berth.edge === 'e' ? raft.w : 0, z: raft.d - GANGWAY_BACK, edge: berth.edge };
}
/** World position of a house's origin (back-left corner of the raft, at deck height). */
export function berthOrigin(berth: Berth, raft: Raft): { x: number; y: number; z: number; rot: number } {
  const m = mooring(berth, raft), c = Math.cos(berth.rot), s = Math.sin(berth.rot);
  return { x: berth.x - (c * m.x + s * m.z), y: DECK_H, z: berth.z - (-s * m.x + c * m.z), rot: berth.rot };
}
/** The water a raft covers, as a world rectangle. */
export function berthRect(berth: Berth, raft: Raft): { x0: number; z0: number; x1: number; z1: number } {
  const o = berthOrigin(berth, raft), c = Math.cos(o.rot), s = Math.sin(o.rot);
  const xs = [0, c * raft.w, s * raft.d, c * raft.w + s * raft.d].map((v) => o.x + v), zs = [0, -s * raft.w, c * raft.d, -s * raft.w + c * raft.d].map((v) => o.z + v);
  return { x0: Math.min(...xs), z0: Math.min(...zs), x1: Math.max(...xs), z1: Math.max(...zs) };
}
/** Where the camera's subject may wander. */
export const HARBOUR = { x0: -84, z0: -78, x1: 74, z1: 16 };
