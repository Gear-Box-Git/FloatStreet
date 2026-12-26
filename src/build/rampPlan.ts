/** Changes the player can make to a ramp or hoist, and where each one starts out. Pure. */
import type { Access, House, Side } from '@/core/types';
import { clamp } from '@/core/util';
import { look } from '@/data/palette';
import { accessLegs } from './access';
import { boxOf, DIR, inBox, type Point } from './boxes';
import { roomRect, turnSide } from './layout';
import { accessObstacle, type RaisedDoor } from './wayUp';

export type RampAction = 'longer' | 'shorter' | 'turn' | 'add-leg' | 'drop-leg' | 'wider' | 'narrower' | 'rail' | 'left' | 'right';
export const LEG = { min: 0.5, max: 8, most: 5 }, WIDTH = { min: 0.8, max: 1.6 };
const tidy = (v: number) => Math.round(v * 10) / 10;
export const legsOf = (a: Access): NonNullable<Access['legs']> => a.legs ?? [{ length: 2.7, turn: 0 }];

/** Metres of open deck straight ahead of a point. */
function roomAhead(house: House, p: Point, dir: Side): number {
  const [dx, dz] = DIR[dir], rooms = Object.values(house.rooms).filter((r) => r.level === 0).map((r) => { const q = roomRect(r); return boxOf(q.x, q.z, q.w, q.d); });
  let far = 0;
  for (let t = 0.1; t < 20; t += 0.1) {
    const q = { x: p.x + dx * t, z: p.z + dz * t };
    if (q.x < 0 || q.z < 0 || q.x > house.raft.w || q.z > house.raft.d || rooms.some((b) => inBox(b, q))) break;
    far = t;
  }
  return far;
}
/** The side with more deck to run along, from the end of the last leg. */
export function betterTurn(house: House, a: Access): 1 | -1 {
  const end = accessLegs(house, a).at(-1)!, p = { x: end.b.x + DIR[end.dir][0] * 0.1, z: end.b.z + DIR[end.dir][1] * 0.1 };
  return roomAhead(house, p, turnSide(end.dir, 1)) > roomAhead(house, p, turnSide(end.dir, -1)) ? 1 : -1;
}

/** Straight out and far too steep, so there is something to design. */
export function firstRamp(house: House, door: RaisedDoor, id: string): Access {
  const space = roomAhead(house, door, door.wall.side);
  return { id, kind: 'ramp', look: look('oak', 'white', 'oak'), x: door.x, z: door.z, dir: door.wall.side, width: 1, rail: false, legs: [{ length: tidy(clamp(space - 1, 1, 2.7)), turn: 0 }] };
}
/** Beside the door rather than at it, on the side with more wall. */
export function firstHoist(house: House, door: RaisedDoor, id: string): Access {
  const r = roomRect(house.rooms[door.room]), side = door.wall.side, flat = side === 'n' || side === 's', at = flat ? door.x - r.x : door.z - r.z, len = flat ? r.w : r.d;
  const away = at < len / 2 ? 1 : -1, shift = away * Math.min(1.5, (away > 0 ? len - at : at) - 0.55);
  return { id, kind: 'hoist', look: look('white', 'sun', 'slate'), x: door.x + (flat ? shift : 0), z: door.z + (flat ? 0 : shift), dir: side, width: 1.1 };
}

/**
 * A ramp soon runs out of deck in a straight line. Cut the last leg back to where a corner fits, and
 * carry on round it. Null if there is no such corner.
 */
function bend(house: House, a: Access, extra: number, total: number, fits: Fits): Access | null {
  const legs = legsOf(a), last = legs[legs.length - 1], first = betterTurn(house, a);
  if (legs.length >= LEG.most) return null;
  for (let cut = last.length; cut >= LEG.min; cut = tidy(cut - 0.1)) for (const turn of [first, -first] as const) {
    const length = tidy(Math.max(LEG.min, extra, total - (slopeOf(legs) - last.length) - cut)), next: Access = { ...a, legs: [...legs.slice(0, -1), { ...last, length: cut }, { length, turn: turn as 1 | -1 }] };
    if (fits(house, next)) return next;
  }
  return null;
}
const slopeOf = (legs: readonly { length: number }[]) => legs.reduce((n, l) => n + l.length, 0);

/** Whether a ramp could stand as drawn, never mind how steep. */
export type Fits = (house: House, a: Access) => boolean;
const clear: Fits = (house, a) => !accessObstacle(house, a);

export function changeRamp(house: House, a: Access, action: RampAction, fits: Fits = clear): Access {
  const legs = legsOf(a).map((l) => ({ ...l })), last = legs[legs.length - 1], next: Access = { ...a, legs };
  switch (action) {
    case 'longer': {
      const was = last.length, to = (more: number): Access => { last.length = tidy(Math.min(LEG.max, was + more)); return next; };
      for (const more of [0.5, 0.4, 0.3, 0.2, 0.1]) if (fits(house, to(more))) return next;
      // Turning a corner beats running into the sea.
      to(0.5);
      // One dragged far out to sea may not fold up at its full length, so take the longest that will.
      for (let total = slopeOf(legs); total >= LEG.min * 2; total = tidy(total - 0.5)) { const bent = bend(house, a, 0, total, fits); if (bent && (slopeOf(legsOf(bent)) > slopeOf(legsOf(a)) || !fits(house, a))) return bent; }
      return next;
    }
    case 'shorter': if (last.length <= LEG.min && legs.length > 1) legs.pop(); else last.length = tidy(Math.max(LEG.min, last.length - 0.5)); break;
    case 'add-leg': {
      if (legs.length >= LEG.most) break;
      legs.push({ length: 1.5, turn: betterTurn(house, a) });
      if (!fits(house, next)) return bend(house, a, 1.5, 0, fits) ?? next;
      break;
    }
    case 'drop-leg': if (legs.length > 1) legs.pop(); break;
    case 'turn': {
      if (legs.length < 2) return changeRamp(house, a, 'add-leg', fits);
      const before = legs[legs.length - 2], [far, along] = [before.length, last.length];
      last.turn = last.turn === 1 ? -1 : 1;
      // Going the other way may need the corner nearer the door.
      for (let cut = far; cut >= LEG.min; cut = tidy(cut - 0.1)) { before.length = cut; last.length = tidy(Math.min(LEG.max, along + far - cut)); if (fits(house, next)) return next; }
      before.length = far; last.length = along;
      break;
    }
    case 'wider': next.width = tidy(Math.min(WIDTH.max, a.width + 0.1)); break;
    case 'narrower': next.width = tidy(Math.max(WIDTH.min, a.width - 0.1)); break;
    case 'rail': next.rail = !a.rail; break;
  }
  return next;
}

/**
 * Pull the end of one leg to a point. Pulling the last leg sideways bends the ramp there and starts
 * a new leg; pushing a leg back to nothing takes it away. Returns the leg now in hand.
 */
export function pullLeg(house: House, a: Access, leg: number, to: Point, fine: boolean): { access: Access; leg: number } {
  const legs = legsOf(a).map((l) => ({ ...l })), s = accessLegs(house, a).filter((l) => l.kind === 'slope')[leg];
  if (!s) return { access: a, leg };
  const [dx, dz] = DIR[s.dir], rx = to.x - s.a.x, rz = to.z - s.a.z, along = rx * dx + rz * dz, round = fine ? (v: number) => Math.round(v * 100) / 100 : tidy;
  const left = DIR[turnSide(s.dir, 1)], aside = rx * left[0] + rz * left[1], last = leg === legs.length - 1;
  if (last && leg > 0 && along < 0.25) { legs.pop(); return { access: { ...a, legs }, leg: leg - 1 }; }
  if (last && legs.length < LEG.most && Math.abs(aside) > a.width / 2 + 0.55 && along > 0) {
    legs[leg].length = round(clamp(along - a.width / 2, LEG.min, LEG.max));
    legs.push({ length: round(clamp(Math.abs(aside) - a.width / 2, LEG.min, LEG.max)), turn: aside > 0 ? 1 : -1 });
    return { access: { ...a, legs }, leg: leg + 1 };
  }
  legs[leg].length = round(clamp(along, LEG.min, LEG.max));
  return { access: { ...a, legs }, leg };
}
/** Slide a hoist along its wall, catching on the middle of the door. */
export function slideHoist(house: House, a: Access, door: RaisedDoor, to: Point, snap: boolean): Access {
  const r = roomRect(house.rooms[door.room]), flat = a.dir === 'n' || a.dir === 's', half = a.width / 2;
  const [lo, hi, mid] = flat ? [r.x + half, r.x + r.w - half, door.x] : [r.z + half, r.z + r.d - half, door.z];
  let t = clamp(flat ? to.x : to.z, Math.max(lo, mid - 2.5), Math.min(hi, mid + 2.5));
  if (snap) t = Math.abs(t - mid) < 0.22 ? mid : tidy(t);
  return flat ? { ...a, x: t } : { ...a, z: t };
}
