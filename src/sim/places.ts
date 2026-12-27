/** Where people may stop on the jetty and the quay without being in anybody's way. World metres. */
import type { Id } from '@/core/types';
import { BERTHS, JETTY_Y, WALKWAYS } from '@/world/berths';
import { BENCHES, clearEdge, POSTS } from '@/world/quay';
import type { NavPoint } from './contracts';
import { jettyRoute } from './gangway';

export type PlaceKind = 'bench' | 'end' | 'rail' | 'natter' | 'stage';
export interface Place { id: string; kind: PlaceKind; x: number; z: number; face: number }
const SEAT = 0.46;
export const BENCH_TOP = JETTY_Y + SEAT;

const quay = WALKWAYS.find((w) => w.id === 'quay')!, fingers = WALKWAYS.filter((w) => w !== quay), mid = (quay.z0 + quay.z1) / 2;
/** Gangways are for getting on and off by. */
const clear = (x: number, z: number, room = 1.7): boolean => Object.values(BERTHS).every((b) => Math.hypot(b.jetty.x - x, b.jetty.z - z) > room);
const clearPost = (x: number, z: number): boolean => POSTS.every((p) => Math.hypot(p.x - x, p.z - z) > 0.6);
const all: Place[] = [];
// Two to a bench.
for (const [i, b] of BENCHES.entries()) for (const s of [-1, 1]) all.push({ id: `bench${i}${s < 0 ? 'a' : 'b'}`, kind: 'bench', x: b.x + s * 0.42, z: b.z + (b.back ? -0.02 : 0.02), face: b.back ? Math.PI : 0 });
for (const w of fingers) {
  const cx = (w.x0 + w.x1) / 2;
  for (const s of [-1, 1]) all.push({ id: `end.${w.id}${s}`, kind: 'end', x: cx + s * 0.7, z: w.z1 - 0.45, face: 0 });
  // The middle is for walking. Leaning and nattering happen along the edges.
  for (let z = w.z1 - 4; z > w.z0 + 4; z -= 5) for (const s of [-1, 1]) {
    const x = s < 0 ? w.x0 + 0.38 : w.x1 - 0.38;
    if (clear(x, z) && clearPost(x, z)) all.push({ id: `rail.${w.id}.${Math.round(z)}.${s}`, kind: 'rail', x, z, face: (s * Math.PI) / 2 });
    if (clear(x, z - 2.5, 2.2) && clearPost(x, z - 2.5)) all.push({ id: `natter.${w.id}.${Math.round(z)}.${s}`, kind: 'natter', x, z: z - 2.5, face: (s * Math.PI) / 2 });
  }
}
for (let x = quay.x0 + 3; x < quay.x1 - 2; x += 7) {
  if (clear(x, quay.z0 + 0.5, 2.6) && clearEdge(x, 'north', 1) && clearPost(x, quay.z0 + 0.7)) all.push({ id: `natter.quay.${Math.round(x)}`, kind: 'natter', x, z: quay.z0 + 0.7, face: Math.PI });
  if (fingers.every((w) => x < w.x0 - 1.5 || x > w.x1 + 1.5) && clearEdge(x, 'south', 0.6) && clearPost(x, quay.z1 - 0.45)) all.push({ id: `rail.quay.${Math.round(x)}`, kind: 'rail', x, z: quay.z1 - 0.45, face: 0 });
}
all.push({ id: 'stage', kind: 'stage', x: -28.5, z: mid - 0.4, face: Math.PI });
export const PLACES: readonly Place[] = all;

/** Where to stand for a place. For a bench that is just in front of it. */
export const pointOf = (p: Place): NavPoint => ({ x: p.x, y: JETTY_Y, z: p.kind === 'bench' ? p.z + Math.cos(p.face) * 0.55 : p.z });
/** Metres on foot between two points on the jetties. */
export function onFoot(from: { x: number; z: number }, to: { x: number; z: number }): number {
  const pts = jettyRoute(from, to);
  return pts.slice(1).reduce((n, p, i) => n + Math.hypot(p.x - pts[i].x, p.z - pts[i].z), 0);
}

/** Who has which place, so two people never stand in one spot. */
export class Places {
  private taken = new Map<string, Id>();
  has(id: string): Id | undefined { return this.taken.get(id); }
  free(kind: PlaceKind): Place[] { return PLACES.filter((p) => p.kind === kind && !this.taken.has(p.id)); }
  claim(p: Place, who: Id): void { this.taken.set(p.id, who); }
  leave(p: Place, who: Id): void { if (this.taken.get(p.id) === who) this.taken.delete(p.id); }
  /** The nearest free place of a kind, with a little luck in it so people do not always choose the same one. */
  pick(kind: PlaceKind, near: { x: number; z: number }, rand: () => number): Place | null {
    return this.free(kind).map((p) => ({ p, far: Math.hypot(p.x - near.x, p.z - near.z) * (0.7 + rand() * 0.6) + rand() * 8 })).sort((a, b) => a.far - b.far)[0]?.p ?? null;
  }
}
