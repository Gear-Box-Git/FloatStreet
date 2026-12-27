import type { House, Id } from '@/core/types';
import { BERTHS, berthOrigin, JETTY_Y, mooring, WALKWAYS } from '@/world/berths';
import type { NavPoint } from './contracts';

/** Where the gangway from the jetty lands, half a step in from the edge of the deck. */
export function gangwayOf(house: House): NavPoint {
  const m = mooring(BERTHS[house.berth] ?? BERTHS.b1, house.raft), inset = 0.5;
  return { x: m.edge === 'e' ? m.x - inset : m.edge === 'w' ? m.x + inset : m.x, z: m.edge === 's' ? m.z - inset : m.z, y: 0 };
}
const origin = (house: House) => berthOrigin(BERTHS[house.berth] ?? BERTHS.b1, house.raft);
export function toWorld(house: House, p: NavPoint, heading = 0): NavPoint & { heading: number } {
  const o = origin(house), c = Math.cos(o.rot), s = Math.sin(o.rot);
  return { x: o.x + c * p.x + s * p.z, y: o.y + p.y, z: o.z - s * p.x + c * p.z, heading: heading + o.rot };
}
export function toHouse(house: House, p: NavPoint, heading = 0): NavPoint & { heading: number } {
  const o = origin(house), c = Math.cos(o.rot), s = Math.sin(o.rot), x = p.x - o.x, z = p.z - o.z;
  return { x: c * x - s * z, y: p.y - o.y, z: s * x + c * z, heading: heading - o.rot };
}

/** People keep to one side of the planks, so two walkers never meet head on. */
const LANE = 0.45;
type Pt = { x: number; z: number };
const nearestWalk = (p: Pt) => {
  let best = { walk: WALKWAYS[0], x: 0, z: 0 }, far = Infinity;
  for (const walk of WALKWAYS) {
    const along = walk.z1 - walk.z0 > walk.x1 - walk.x0;
    const x = along ? (walk.x0 + walk.x1) / 2 : Math.max(walk.x0 + 0.5, Math.min(walk.x1 - 0.5, p.x));
    const z = along ? Math.max(walk.z0 + 0.5, Math.min(walk.z1 - 0.5, p.z)) : (walk.z0 + walk.z1) / 2;
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < far) { far = d; best = { walk, x, z }; }
  }
  return best;
};
/** Keeping to one side can put a corner a step behind them. Nobody goes back for it. */
export function straighten<P extends Pt>(path: P[]): P[] {
  const all = [...path];
  for (let i = 1; i < all.length - 1;) {
    const [a, p, b] = [all[i - 1], all[i], all[i + 1]], ax = p.x - a.x, az = p.z - a.z, bx = b.x - p.x, bz = b.z - p.z, la = Math.hypot(ax, az), lb = Math.hypot(bx, bz);
    if (Math.min(la, lb) < 1.2 && ax * bx + az * bz < -0.5 * la * lb) { all.splice(i, 1); i = Math.max(1, i - 1); } else i++;
  }
  return all;
}
/** Walk along the jetties between two world points. */
export function jettyRoute(from: Pt, to: Pt): NavPoint[] {
  const a = nearestWalk(from), b = nearestWalk(to), pts: Pt[] = [from, a];
  if (a.walk.id !== b.walk.id) {
    const quay = WALKWAYS.find((w) => w.id === 'quay')!, z = (quay.z0 + quay.z1) / 2;
    if (a.walk.id !== 'quay') pts.push({ x: a.x, z });
    if (b.walk.id !== 'quay') pts.push({ x: b.x, z });
  }
  pts.push(b, to);
  const mid = pts.slice(1, -1).map((p, i, all) => {
    const n = all[i + 1] ?? all[i - 1] ?? p, way = all[i + 1] ? 1 : -1, dx = (n.x - p.x) * way, dz = (n.z - p.z) * way;
    return Math.abs(dz) > Math.abs(dx) ? { x: p.x - Math.sign(dz) * LANE, z: p.z } : { x: p.x, z: p.z + Math.sign(dx) * LANE };
  });
  const all = straighten([from, ...mid, to]);
  const out: NavPoint[] = [];
  for (const p of all) { const l = out.at(-1); if (!l || Math.hypot(l.x - p.x, l.z - p.z) > 0.05) out.push({ x: p.x, z: p.z, y: JETTY_Y }); }
  return out;
}
/** The jetty end of a house's gangway, in the world. */
export const jettyEnd = (house: House): NavPoint => { const b = BERTHS[house.berth] ?? BERTHS.b1; return { ...b.jetty, y: JETTY_Y }; };
/** Neighbours without a house on this stretch come and go along the quay. */
const QUAY_ENDS: Record<string, number> = { finn: 14, noor: -12, theo: 9, wren: -18, pip: 11 };
export const quayEnd = (id: Id): NavPoint => ({ x: QUAY_ENDS[id] ?? 12, y: JETTY_Y, z: -54 });
