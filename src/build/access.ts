import type { Access, House, Side } from '@/core/types';
import { DIR, SIDE_LIST, type Box } from './boxes';
import { PLINTH } from './contracts';

/** One straight or flat stretch of a way up. (x0,z0) is the middle of its top edge, (x1,z1) of its bottom edge. */
export interface AccessPiece {
  kind: 'slope' | 'landing' | 'steps' | 'platform';
  x0: number; z0: number; y0: number;
  x1: number; z1: number; y1: number;
  dir: Side; width: number; length: number;
  /** Which leg of the ramp this belongs to; a landing belongs to the leg that leaves it. */
  leg: number;
}
export interface AccessPath { pieces: AccessPiece[]; /** Metres of slope, landings left out. */ slopeLength: number; end: { x: number; z: number; dir: Side } }

export const STEP_GOING = 0.3;
export const HOIST_DEPTH = 1.3;
/** Turn +1 is to the left as you come down, which is anticlockwise from above, the same way as every other turn in the game. */
export const turnDir = (dir: Side, turn: number): Side => SIDE_LIST[(SIDE_LIST.indexOf(dir) - turn + 4) % 4];

/**
 * Where a way up goes. A ramp falls evenly over the total length of its legs; the first leg
 * starts at the door and runs `dir`; each turn puts a flat square of `width` before the next leg.
 */
export function accessPath(_house: House | null, a: Access): AccessPath {
  const pieces: AccessPiece[] = [];
  let dir = a.dir, x = a.x, z = a.z, y = PLINTH;
  const lay = (kind: AccessPiece['kind'], length: number, y1: number, leg: number) => {
    const [dx, dz] = DIR[dir], x1 = x + dx * length, z1 = z + dz * length;
    pieces.push({ kind, x0: x, z0: z, y0: y, x1, z1, y1, dir, width: a.width, length, leg });
    x = x1; z = z1; y = y1;
  };
  if (a.kind === 'steps') lay('steps', STEP_GOING * 3, 0, 0);
  else if (a.kind === 'hoist') lay('platform', HOIST_DEPTH, 0, 0);
  else {
    const legs = a.legs?.length ? a.legs : [{ length: PLINTH * 10, turn: 0 as const }];
    const total = legs.reduce((sum, l) => sum + l.length, 0) || 1;
    legs.forEach((leg, i) => {
      if (leg.turn) {
        lay('landing', a.width, y, i);
        // Leave the square by its side, not its far edge.
        const [ox, oz] = DIR[dir];
        dir = turnDir(dir, leg.turn);
        const [nx, nz] = DIR[dir];
        x += (-ox + nx) * a.width / 2; z += (-oz + nz) * a.width / 2;
      }
      lay('slope', leg.length, i === legs.length - 1 ? 0 : y - (PLINTH * leg.length) / total, i);
    });
  }
  const slopeLength = pieces.reduce((sum, p) => sum + (p.kind === 'slope' ? p.length : 0), 0);
  return { pieces, slopeLength, end: { x, z, dir } };
}
export const pieceBox = (p: Pick<AccessPiece, 'x0' | 'z0' | 'x1' | 'z1' | 'dir' | 'width' | 'length'>): Box => ({
  x: (p.x0 + p.x1) / 2, z: (p.z0 + p.z1) / 2, rot: 0,
  w: DIR[p.dir][0] ? p.length : p.width, d: DIR[p.dir][0] ? p.width : p.length,
});
