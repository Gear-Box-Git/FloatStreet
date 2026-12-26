import type { Side } from '@/core/types';
import { DECK_H } from '@/build/contracts';

/**
 * The harbour's plan, as data. World metres: x right, z towards the default camera, water at y = 0.
 * Finger jetties run back to a wide quay. Most houses lie alongside a finger; the last three face
 * the quay, which is where Lantern Night happens. The finger to the east is kept for friends.
 */
export interface Berth {
  id: string;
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

export const WALKWAYS: Walkway[] = [
  { id: 'main', x0: 0, z0: -51, x1: 2.6, z1: 16 },
  { id: 'west', x0: -26.6, z0: -51, x1: -24, z1: -21 },
  { id: 'quay', x0: -44, z0: -57, x1: 49, z1: -51 },
  { id: 'friends', x0: 42.5, z0: -51, x1: 46.5, z1: -5 },
];

const left = (id: string, jettyX: number, front: number): Berth => ({ id, x: jettyX - GAP, z: front - GANGWAY_BACK, rot: 0, edge: 'e', jetty: { x: jettyX, z: front - GANGWAY_BACK } });
const right = (id: string, jettyX: number, front: number): Berth => ({ id, x: jettyX + GAP, z: front - GANGWAY_BACK, rot: 0, edge: 'w', jetty: { x: jettyX, z: front - GANGWAY_BACK } });
const facing = (id: string, x: number): Berth => ({ id, x, z: -57 - GAP, rot: 0, edge: 's', jetty: { x, z: -57 } });

export const BERTHS: Record<string, Berth> = Object.fromEntries([
  left('b1', 0, 0), left('b2', 0, -20), right('b3', 2.6, -14), right('b4', 2.6, -34), left('b5', -26.6, -24),
  facing('b6', -32), facing('b7', -13), facing('b8', 6),
  // Four houses moored together. Every device puts a friend in the same place.
  left('f1', 42.5, -8), right('f2', 46.5, -8), left('f3', 42.5, -30), right('f4', 46.5, -30),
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
export const HARBOUR = { x0: -52, z0: -78, x1: 74, z1: 14 };
