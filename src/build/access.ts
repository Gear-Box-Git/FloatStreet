import type { Access, House, Id, Side } from '@/core/types';
import { PLINTH } from './contracts';
import { roomRect, turnSide } from './layout';

/** Ways up to a raised door, as plain geometry. The house drawing and the walking grid both read this. */
export interface AccessPoint { x: number; z: number; y: number; /** Clear width here. */ w: number }
/** One flat or sloping piece, along the middle. `landing` pieces are squares centred between a and b. */
export interface AccessLeg { kind: 'slope' | 'landing' | 'steps' | 'platform'; a: AccessPoint; b: AccessPoint; dir: Side }

export const STEP_RUN = 0.3;
export const STEP_COUNT = 3;
/** Front to back size of a hoist platform; room for a wheelchair and its feet. */
export const HOIST_DEPTH = 1.3;
export const WAY: Record<Side, [number, number]> = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };

/**
 * Ramps drop PLINTH evenly over the total length of their legs, starting at the door. A leg with a turn
 * is reached over a flat square landing. `turn` follows the house rule: 1 is anticlockwise from above.
 */
export function accessLegs(_house: House, access: Access): AccessLeg[] {
  const w = access.width, out: AccessLeg[] = [];
  let at: AccessPoint = { x: access.x, z: access.z, y: PLINTH, w }, dir = access.dir;
  const step = (kind: AccessLeg['kind'], length: number, y: number) => {
    const b = { x: at.x + WAY[dir][0] * length, z: at.z + WAY[dir][1] * length, y, w };
    out.push({ kind, a: at, b, dir }); at = b;
  };
  if (access.kind === 'steps') step('steps', STEP_RUN * STEP_COUNT, 0);
  else if (access.kind === 'hoist') step('platform', HOIST_DEPTH, PLINTH);
  else {
    const legs = (access.legs?.length ? access.legs : [{ length: PLINTH * 12, turn: 0 as const }]).filter((l) => l.length > 0);
    const total = legs.reduce((n, l) => n + l.length, 0);
    legs.forEach((leg, i) => {
      if (i > 0 && leg.turn) {
        step('landing', w, at.y);
        const next = turnSide(dir, leg.turn);
        // Leave by the side of the landing instead of its far edge.
        at = { ...at, x: at.x - (WAY[dir][0] * w) / 2 + (WAY[next][0] * w) / 2, z: at.z - (WAY[dir][1] * w) / 2 + (WAY[next][1] * w) / 2 };
        dir = next;
      }
      step('slope', leg.length, i === legs.length - 1 ? 0 : at.y - (PLINTH * leg.length) / total);
    });
  }
  return out;
}

/** The line someone follows from the door down to the deck. A hoist's path goes straight down its middle. */
export function accessPath(house: House, access: Access): AccessPoint[] {
  const legs = accessLegs(house, access), out: AccessPoint[] = [];
  const add = (p: AccessPoint) => { const q = out.at(-1); if (!q || Math.abs(q.x - p.x) + Math.abs(q.z - p.z) + Math.abs(q.y - p.y) > 1e-6) out.push(p); };
  for (const l of legs) {
    add(l.a);
    const mid = { x: (l.a.x + l.b.x) / 2, z: (l.a.z + l.b.z) / 2, y: l.a.y, w: l.a.w };
    if (l.kind === 'landing') add(mid);
    else if (l.kind === 'platform') { add(mid); add({ ...mid, y: 0 }); add({ ...l.b, y: 0 }); }
    else add(l.b);
  }
  return out;
}

/** Rise over run, for example 1/12. Steps and hoists have none. */
export function accessSlope(access: Access): number {
  const total = access.kind === 'ramp' ? (access.legs ?? []).reduce((n, l) => n + l.length, 0) || PLINTH * 12 : 0;
  return total ? PLINTH / total : 0;
}

/** A break in the deck railing: `from`..`to` metres along that side of the raft (x for n/s, z for e/w). */
export interface RailGap { side: Side; from: number; to: number }
/** Which edge the gangway crosses at each berth, by berth id. The world fills this in from its harbour plan; unknown berths use the right-hand side. */
export const gangwayEdges = new Map<Id, Side>();
/** Where the gangway to the jetty meets the raft: near the front of a side, or the middle of the front. */
export function gangwayOf(house: House): RailGap {
  const { w, d } = house.raft, side = gangwayEdges.get(house.berth) ?? 'e';
  return side === 's' || side === 'n' ? { side, from: w / 2 - 0.95, to: w / 2 + 0.95 } : { side, from: d - 2.25, to: d - 0.35 };
}
/** Every place people get on and off: the gangway, the swimming gap at the front, and any ramp that meets the edge. */
export function railGaps(house: House): RailGap[] {
  const { w, d } = house.raft, half = Math.min(1.6, w * 0.14);
  const gaps: RailGap[] = [gangwayOf(house), { side: 's', from: w / 2 - half, to: w / 2 + half }];
  for (const a of Object.values(house.access)) for (const l of accessLegs(house, a)) for (const p of [l.a, l.b]) {
    const r = a.width / 2 + 0.1;
    if (p.z > d - 0.5) gaps.push({ side: 's', from: p.x - r, to: p.x + r });
    if (p.z < 0.5) gaps.push({ side: 'n', from: p.x - r, to: p.x + r });
    if (p.x > w - 0.5) gaps.push({ side: 'e', from: p.z - r, to: p.z + r });
    if (p.x < 0.5) gaps.push({ side: 'w', from: p.z - r, to: p.z + r });
  }
  // A room hard against the edge is its own railing.
  for (const room of Object.values(house.rooms)) {
    if (room.level) continue;
    const r = roomRect(room);
    if (r.z < 0.6) gaps.push({ side: 'n', from: r.x, to: r.x + r.w });
    if (r.z + r.d > d - 0.6) gaps.push({ side: 's', from: r.x, to: r.x + r.w });
    if (r.x < 0.6) gaps.push({ side: 'w', from: r.z, to: r.z + r.d });
    if (r.x + r.w > w - 0.6) gaps.push({ side: 'e', from: r.z, to: r.z + r.d });
  }
  return gaps;
}
