/**
 * The shape of one tow: who goes where at every moment. Pure sums, so the tests can walk through
 * it second by second. A trip is told in two halves with a short dip between, because the tug
 * pulls a house out of its mooring and pushes it into the next, and needs a moment to go round.
 */
import type { Box } from '@/build/boxes';
import type { GameState, House, Id } from '@/core/types';
import { clamp } from '@/core/util';
import { BERTHS, MAX_SITE, type Raft } from '@/world/berths';
import type { Pose } from './contracts';
import { atBerth } from './plan';
import { along, berthPose, boxAt, free, MARGIN, measured, route, type Route } from './route';

/** Seconds: ropes off, pulled out, brought in, tied up. */
export const TIMES = { off: 2.5, out: 5.5, in: 5.8, tied: 2.1 };
export const TOTAL = TIMES.off + TIMES.out + TIMES.in + TIMES.tied;
/** Half of the dip, either side of the change. */
export const DIP = 0.5;
/** Most of a trip to show in each half. Longer ones lose their middle, which is only water. */
const SHOWN = { out: 26, in: 23 };
const TUG = { half: 2.75, beam: 2.3 }, HULL: Raft = { w: TUG.beam, d: TUG.half * 2 }, LINES = [3.4, 2.2, 1.2];

export interface TugPose extends Pose { speed: number }
export interface Moment { at: Pose; speed: number; dx: number; dz: number; tug: TugPose | null; /** Which edge of the raft the tow line runs from, or null while pushing. */ line: Face | null }
type Face = 'n' | 'e' | 's' | 'w';
/** How the tug works in one half. `hip` is lashed alongside, for when there is no water ahead or behind. */
interface Rig { way: 'line' | 'push' | 'hip'; face: Face; line: number; /** Clear water it has to come from or back off into. */ room: number }
interface Half { path: Route; from: number; to: number; tug: Rig | null }
export interface Trip { house: Id; raft: Raft; from: Id; to: Id; out: Half; in: Half; /** Hemmed in: only nudged, and the rest is left to the skipper. */ tight: boolean }
export interface Voyage { main: Trip; other: Trip | null; /** Share of its own half that the neighbour is held back or ahead. */ lag: { out: number; in: number }; metres: number }

const FACE: Record<Face, [number, number]> = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };
const outward = (p: Pose, f: Face): [number, number] => { const [x, z] = FACE[f], c = Math.cos(p.rot), s = Math.sin(p.rot); return [c * x + s * z, -s * x + c * z]; };
const reach = (r: Raft, f: Face): number => (f === 'e' || f === 'w' ? r.w : r.d) / 2;
const FACES = Object.keys(FACE) as Face[];

/** One half of a trip, with the first way of working the tug that keeps it off everything. */
function half(path: Route, from: number, to: number, stage: 'out' | 'in', raft: Raft, solid: Box[]): Half {
  const h: Half = { path, from, to, tug: null }, pulling = stage === 'out', a = along(path, from), b = along(path, to), mid = along(path, from + (to - from) * (pulling ? 0.7 : 0.45));
  // Pull towards where the first stretch goes, and push from where the last one came.
  const dx = pulling ? mid.x - a.x : mid.x - b.x, dz = pulling ? mid.z - a.z : mid.z - b.z, home = pulling ? a : b, n = Math.hypot(dx, dz) || 1;
  const fit = FACES.map((face) => { const [x, z] = outward(home, face); return { face, by: (x * dx + z * dz) / n }; }).sort((p, q) => q.by - p.by);
  const rigs: Rig[] = [
    ...LINES.flatMap((line) => fit.filter((f) => f.by > 0.3).map(({ face }): Rig => ({ way: pulling ? 'line' : 'push', face, line, room: 0 }))),
    ...[...fit].sort((p, q) => Math.abs(p.by) - Math.abs(q.by)).map(({ face }): Rig => ({ way: 'hip', face, line: 0, room: 0 })),
  ];
  for (const rig of rigs) {
    let ok = true;
    for (let u = 0; ok && u <= 1.001; u += 0.025) { const m = sail(h, stage, u, rig, raft); ok = !!m.tug && free(m.tug, HULL, [...solid, boxAt(m.at, raft)], 0); }
    if (!ok) continue;
    const start = sail(h, stage, pulling ? 0 : 1, rig, raft), away = offing(start.tug!, rig, home);
    while (rig.room < 11 && free({ x: start.tug!.x + away[0] * (rig.room + 0.5), z: start.tug!.z + away[1] * (rig.room + 0.5), rot: start.tug!.rot }, HULL, solid, 0.1)) rig.room += 0.5;
    h.tug = rig;
    break;
  }
  return h;
}
/** Which way the tug comes from before a tow and backs off after one. */
export const offing = (t: Pose, rig: Pick<Rig, 'way' | 'face'>, raftAt: Pose): [number, number] => (rig.way === 'hip' ? outward(raftAt, rig.face) : rig.way === 'line' ? [Math.sin(t.rot), Math.cos(t.rot)] : [-Math.sin(t.rot), -Math.cos(t.rot)]);
/** Longest clear stretch at one end of a route, in metres. */
function clearFor(path: Route, raft: Raft, solid: Box[], end: 'start' | 'finish', most: number): number {
  let ok = 0;
  for (let s = 0; s <= most; s += 0.4) { if (!free(along(path, end === 'start' ? s : path.length - s), raft, solid, MARGIN * 0.5)) break; ok = s; }
  return ok;
}
/** Hemmed in on every side: slide a little way towards whichever water there is. */
function nudge(home: Pose, raft: Raft, solid: Box[]): Route {
  let best: Pose = home, far = 0;
  for (const f of ['s', 'n', 'w', 'e'] as Face[]) {
    const [x, z] = outward(home, f);
    let d = 0;
    while (d < 5 && free({ x: home.x + x * (d + 0.25), z: home.z + z * (d + 0.25), rot: home.rot }, raft, solid, 0.2)) d += 0.25;
    if (d > far + 0.5) { far = d; best = { x: home.x + x * d, z: home.z + z * d, rot: home.rot }; }
  }
  return measured([home, best]);
}
const reversed = (r: Route): Route => ({ length: r.length, points: r.points.map((p) => ({ ...p, s: r.length - p.s })).reverse() });

/** A place out on open water that any house can be brought to or fetched from. */
function roads(near: Pose, raft: Raft, solid: Box[]): Pose[] {
  const all = Object.keys(BERTHS).map((b) => berthPose(b, raft)), x0 = Math.min(...all.map((p) => p.x)), x1 = Math.max(...all.map((p) => p.x)), z0 = Math.min(...all.map((p) => p.z)), z1 = Math.max(...all.map((p) => p.z));
  const spots: Pose[] = [{ x: near.x, z: z1 + 26, rot: near.rot }, { x: x0 - 20, z: near.z, rot: near.rot }, { x: x1 + 20, z: near.z, rot: near.rot }, { x: near.x, z: z0 - 20, rot: near.rot }];
  return spots.filter((p) => free(p, raft, solid, 1)).sort((a, b) => Math.hypot(a.x - near.x, a.z - near.z) - Math.hypot(b.x - near.x, b.z - near.z)).slice(0, 2);
}

/** `rest` stays put throughout. `them` is the neighbour changing places: at our goal while we leave, at our old berth while we arrive. */
function trip(house: House, to: Id, rest: Box[], them: House | null): Trip {
  const raft = house.raft, a = berthPose(house.berth, raft), b = berthPose(to, raft), whole = route(a, b, raft, rest);
  const before = them ? [...rest, boxAt(berthPose(to, them.raft), them.raft)] : rest, after = them ? [...rest, boxAt(berthPose(house.berth, them.raft), them.raft)] : rest;
  let out: Route | null = null, back: Route | null = null, tight = false;
  if (whole) {
    const most = whole.length / 2;
    // With a neighbour about to come the other way, each half has to be clear of where they lie at the time.
    if (clearFor(whole, raft, before, 'start', most) > Math.min(most, 9) - 0.5) out = whole;
    if (clearFor(whole, raft, after, 'finish', most) > Math.min(most, 9) - 0.5) back = whole;
  }
  if (!out) for (const r of roads(a, raft, before)) if ((out = route(a, r, raft, before))) break;
  if (!back) for (const r of roads(b, raft, after)) if ((back = route(r, b, raft, after))) break;
  if (!out) { out = nudge(a, raft, before); tight = true; }
  if (!back) { back = reversed(nudge(b, raft, after)); tight = true; }
  const shown = (r: Route, most: number) => Math.min(most, r === whole ? r.length / 2 : r.length);
  const first = clearFor(out, raft, before, 'start', shown(out, SHOWN.out)), last = clearFor(back, raft, after, 'finish', shown(back, SHOWN.in));
  return { house: house.id, raft, from: house.berth, to, out: half(out, 0, first, 'out', raft, before), in: half(back, back.length - last, back.length, 'in', raft, after), tight };
}

/** What the harbour builds together stands in the water too, and so do the piles it starts from. */
export const sites = (): Box[] => Object.values(BERTHS).filter((b) => b.site).map((b) => boxAt(berthPose(b.id, MAX_SITE), MAX_SITE));
/** Everything that lies still on the water while these houses are out. */
const others = (s: Readonly<GameState>, but: Id[]): Box[] => [...sites(), ...Object.values(s.houses).filter((h) => !but.includes(h.id) && BERTHS[h.berth]).map((h) => boxAt(berthPose(h.berth, h.raft), h.raft))];

export function planVoyage(s: Readonly<GameState>, house: Id, to: Id): Voyage {
  const me = s.houses[house], them = atBerth(s, to) ?? null, rest = others(s, them ? [house, them.id] : [house]);
  const main = trip(me, to, rest, them), other = them ? trip(them, me.berth, rest, me) : null, v: Voyage = { main, other, lag: { out: 1, in: 1 }, metres: main.out.path === main.in.path ? main.out.path.length : 120 };
  if (other) {
    // Let the neighbour share as much of the picture as fits without the two ever touching.
    for (const lag of [0.35, 0.5, 0.65, 0.8]) { v.lag.out = lag; if (apart(v, 'out')) break; v.lag.out = 1; }
    for (const lag of [0, 0.2, 0.4, 0.6, 0.8]) { v.lag.in = lag; if (apart(v, 'in')) break; v.lag.in = 1; }
  }
  return v;
}
/** Boats and houses of both parties, all through one half. */
function apart(v: Voyage, stage: 'out' | 'in'): boolean {
  for (let u = 0; u <= 1.001; u += 0.02) {
    const a = moment(v, 'main', stage, u), b = moment(v, 'other', stage, u), mine = boxAt(a.at, v.main.raft), theirs = boxAt(b.at, v.other!.raft);
    if (!free(a.at, v.main.raft, b.tug ? [theirs, tugBox(b.tug)] : [theirs], 1)) return false;
    if (a.tug && !free(a.tug, HULL, b.tug ? [theirs, tugBox(b.tug)] : [theirs], 0.4)) return false;
    if (b.tug && !free(b.tug, HULL, [mine], 0.4)) return false;
  }
  return true;
}
export const tugBox = (t: Pose): Box => ({ x: t.x, z: t.z, w: TUG.beam, d: TUG.half * 2, rot: t.rot });

const gather = (u: number): number => u ** 1.55, settle = (u: number): number => 1 - (1 - u) ** 1.85;
/** Where one party is, `u` of the way through a half. */
export function moment(v: Voyage, who: 'main' | 'other', stage: 'out' | 'in', u: number): Moment {
  const t = who === 'main' ? v.main : v.other!, h = t[stage], lag = who === 'main' ? 0 : v.lag[stage];
  // Going out the neighbour starts late; coming in they are ahead by as much.
  const k = lag >= 1 ? (stage === 'out' ? 0 : 1) : stage === 'out' ? clamp((u - lag) / (1 - lag)) : clamp(lag + u * (1 - lag));
  const m = sail(h, stage, k, h.tug, t.raft);
  m.speed *= lag >= 1 ? 0 : stage === 'out' ? 1 / (1 - lag) : 1 - lag;
  // One that never leaves its place in this half has not called for a tug yet, or has finished with it.
  return lag >= 1 ? { ...m, tug: null, line: null } : m;
}
function sail(h: Half, stage: 'out' | 'in', k: number, rig: Rig | null, raft: Raft): Moment {
  const span = h.to - h.from, ease = stage === 'out' ? gather : settle, s = h.from + span * ease(k), at = along(h.path, s), a = along(h.path, s - 0.6), b = along(h.path, s + 0.6), n = Math.hypot(b.x - a.x, b.z - a.z);
  const dx = n > 0.01 ? (b.x - a.x) / n : 0, dz = n > 0.01 ? (b.z - a.z) / n : 1, rate = (ease(Math.min(1, k + 0.01)) - ease(Math.max(0, k - 0.01))) / 0.02, speed = k <= 0 || k >= 1 ? 0 : (span * rate) / TIMES[stage];
  return { at, speed, dx, dz, tug: rig && { ...tugAt(rig, raft, at, dx, dz, k), speed }, line: rig?.way === 'line' ? rig.face : null };
}
/** Pulling, it leads on a line and starts each turn first. Pushing, it leans its tyre on the far side. */
function tugAt(rig: Rig, raft: Raft, at: Pose, dx: number, dz: number, k: number): Pose {
  const [fx, fz] = outward(at, rig.face), out = reach(raft, rig.face);
  if (rig.way === 'push') { const d = out + TUG.half + 0.12; return { x: at.x + fx * d, z: at.z + fz * d, rot: Math.atan2(-fx, -fz) }; }
  if (rig.way === 'hip') { const d = out + TUG.beam / 2 + 0.3, side = dx * -fz + dz * fx >= 0 ? 1 : -1; return { x: at.x + fx * d, z: at.z + fz * d, rot: Math.atan2(-fz * side, fx * side) }; }
  // It sets off square to the raft and bends round to where the path goes.
  const lead = clamp(k * 2.2) * 0.62, wx = fx * (1 - lead) + dx * lead, wz = fz * (1 - lead) + dz * lead, n = Math.hypot(wx, wz) || 1, d = rig.line + TUG.half;
  return { x: at.x + fx * out + (wx / n) * d, z: at.z + fz * out + (wz / n) * d, rot: Math.atan2(wx, wz) };
}
/** Bollards at either end of an edge, in house space. */
export function bollards(r: Raft, f: Face): { a: [number, number]; b: [number, number] } {
  const i = 0.42, far = r.w - i, deep = r.d - i;
  return f === 'n' ? { a: [i, i], b: [far, i] } : f === 's' ? { a: [i, deep], b: [far, deep] } : f === 'w' ? { a: [i, i], b: [i, deep] } : { a: [far, i], b: [far, deep] };
}
