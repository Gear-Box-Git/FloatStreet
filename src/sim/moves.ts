/** Walking, turning, sitting down and getting up, riding a hoist, and going next door. */
import type { Id } from '@/core/types';
import type { NavPoint } from './contracts';
import { jettyEnd, jettyRoute, quayEnd, straighten, toHouse, toWorld } from './gangway';
import { angleTo, crowdOf, houseOf, navFor, roomFor, turnGap, type Ctx, type Mind, type Script } from './mind';
import { navOf, type HouseNav } from './nav';
import '@/life/contracts';
import { mooringsOf } from '@/life/moorings/contracts';

export const PACE = { easy: 1.05, brisk: 1.6 };
const RIDE = 0.2; // metres a second on the hoist
declare module '@/core/events' {
  interface EventMap {
    /** Someone is on the hoist. `height` runs from 0 at the deck to 1 at the door. */
    'hoist.ride': { house: Id; access: Id; resident: Id; height: number };
  }
}

export function turnTowards(m: Mind, to: number, dt: number, rate = 5): boolean {
  const gap = turnGap(m.actor.heading, to), step = rate * dt;
  // Ease out of the turn so heads do not snap to a stop.
  m.actor.heading += Math.sign(gap) * Math.min(Math.abs(gap), step * Math.min(1, 0.25 + Math.abs(gap)));
  return Math.abs(gap) < 0.04;
}
export function* face(m: Mind, to: number): Script {
  for (let t = 0; t < 2;) { const dt = yield; t += dt; if (turnTowards(m, to, dt)) break; }
  return true;
}
export function* wait(seconds: number, each?: (dt: number) => void): Script {
  for (let t = 0; t < seconds;) { const dt = yield; t += dt; each?.(dt); }
  return true;
}
const halt = (m: Mind): void => { m.v = 0; m.moving = false; m.actor.speed = 0; if (m.actor.anim === m.gait) m.actor.anim = 'idle'; };

type End = 'there' | 'changed' | 'blocked';
/** Follow a line of points at an even pace, slowing for sharp turns and at the end. */
function* follow(c: Ctx, m: Mind, path: NavPoint[], nav: HouseNav | null, pace: number, patient: boolean, /** Asked before each step: is this still the way to go? */ astray?: (leg: number) => boolean): Generator<void, End, number> {
  const a = m.actor;
  let i = 1, held = 0, waiting = false;
  // Told to go somewhere else while walking: carry on from the pace they had, as far as it is the same way.
  if (m.coast && c.now() - m.coast.at < 0.25 && path.length > 1) m.v = m.coast.v * easeOff(Math.abs(turnGap(a.heading, angleTo(a, aim(path, 1, a)))));
  m.coast = null;
  const left: number[] = Array(path.length).fill(0);
  for (let k = path.length - 2; k >= 0; k--) left[k] = left[k + 1] + Math.hypot(path[k + 1].x - path[k].x, path[k + 1].z - path[k].z);
  while (i < path.length) {
    m.moving = true;
    const dt = yield;
    if ((nav && navFor(c, m) !== nav) || astray?.(i)) return 'changed';
    const p = path[i], prev = path[i - 1], flat = Math.hypot(p.x - prev.x, p.z - prev.z);
    if (flat < 1e-3 && Math.abs(p.y - prev.y) > 0.2) {
      // A ride: hold still and let the platform do the work. Turn to face the way off.
      halt(m); a.anim = 'idle';
      const next = path[i + 1], way = Math.sign(p.y - a.y), on = nav?.wayAt(p.x, p.z);
      if (next) turnTowards(m, angleTo(a, next), dt, 2);
      a.y += way * Math.min(RIDE * dt, Math.abs(p.y - a.y));
      if (on && a.house) c.game.bus.emit('hoist.ride', { house: a.house, access: on.way.id, resident: m.id, height: Math.max(0, Math.min(1, a.y / Math.max(p.y, prev.y))) });
      if (Math.abs(a.y - p.y) < 1e-3) { a.y = p.y; i++; }
      continue;
    }
    // Right on top of the last point there is no telling which way it lies, so keep facing the same way.
    const to = aim(path, i, a), heading = Math.hypot(to.x - a.x, to.z - a.z) > 0.05 ? angleTo(a, to) : a.heading, off = Math.abs(turnGap(a.heading, heading));
    // Let someone else through rather than walk into them.
    const inWay = [...c.minds.values()].some((o) => {
      if (o === m || o.actor.house !== a.house || held > 1.6) return false;
      const d = Math.hypot(o.actor.x - a.x, o.actor.z - a.z);
      // Once stopped, wait for a clear gap: starting and stopping on the same line looks like a stutter.
      if (d > (m.wheels || o.wheels ? 1 : 0.75) + (waiting ? 0.2 : 0) || Math.abs(turnGap(heading, angleTo(a, o.actor))) > 0.9) return false;
      return o.v < 0.05 || o.id < m.id;
    });
    // Two people setting off together fall into step, one behind the other.
    const abreast = [...c.minds.values()].some((o) => o.id < m.id && o.v > 0.05 && o.actor.house === a.house && Math.hypot(o.actor.x - a.x, o.actor.z - a.z) < 0.55);
    const remaining = left[i] + Math.hypot(p.x - a.x, p.z - a.z), wait = inWay && remaining > 0.4 && held < 1.6; waiting = wait;
    if (wait) { held += dt; if (held > 0.7 && patient) return 'blocked'; }
    const want = wait ? 0 : Math.min(pace, 0.18 + Math.sqrt(2 * 2.2 * remaining)) * easeOff(off) * (abreast ? 0.45 : 1);
    // A turn right round is a plant of the foot and a swing about, not a glide.
    m.v += Math.max((off > 1.2 ? -12 : -4) * dt, Math.min(2.6 * dt, want - m.v));
    turnTowards(m, heading, dt, 6.5);
    let go = m.v * dt;
    while (go > 0 && i < path.length) {
      const q = path[i], d = Math.hypot(q.x - a.x, q.z - a.z);
      if (d <= go) { a.x = q.x; a.z = q.z; a.y = q.y; go -= d; i++; if (path[i] && Math.hypot(path[i].x - q.x, path[i].z - q.z) < 1e-3) break; } else { const t = go / d; a.x += (q.x - a.x) * t; a.z += (q.z - a.z) * t; a.y += (q.y - a.y) * t; go = 0; }
    }
    a.speed = m.v; a.anim = m.v > 0.03 ? m.gait : 'idle';
  }
  return 'there';
}
/** How much of their pace they keep with this much of a turn still to make. Facing the wrong way they turn round first, rather than set off backwards. */
const easeOff = (off: number): number => { const k = Math.max(0, Math.min(1, (1.35 - off) / 1.05)); return k * k * (3 - 2 * k); };
/** A point a little way ahead on the line, so bends are taken smoothly. */
function aim(path: NavPoint[], i: number, from: { x: number; z: number }): { x: number; z: number } {
  let left = 0.28 - Math.hypot(path[i].x - from.x, path[i].z - from.z), k = i;
  while (left > 0 && k < path.length - 1) {
    const d = Math.hypot(path[k + 1].x - path[k].x, path[k + 1].z - path[k].z);
    if (d < 1e-3) break;
    if (d >= left) return { x: path[k].x + (path[k + 1].x - path[k].x) * left / d, z: path[k].z + (path[k + 1].z - path[k].z) * left / d };
    left -= d; k++;
  }
  return path[k];
}

/** Slide between standing and sitting. */
export function* shift(m: Mind, to: NavPoint, heading: number, seconds = 0.55): Script {
  const a = m.actor, s = { x: a.x, y: a.y, z: a.z };
  for (let t = 0; t < seconds;) {
    const dt = yield; t += dt;
    const k = Math.min(1, t / seconds), e = k * k * (3 - 2 * k);
    a.x = s.x + (to.x - s.x) * e; a.y = s.y + (to.y - s.y) * e; a.z = s.z + (to.z - s.z) * e;
    turnTowards(m, heading, dt, 7);
  }
  a.heading = heading;
  return true;
}
/** Further than this from where they stand to where they sit, and they walk the difference. */
export const STEP_IN = 0.75;
/** Just in front of a seat, with room to sit back. */
export const edgeOf = (seat: { x: number; z: number }, facing: number): { x: number; z: number } => ({ x: seat.x + Math.sin(facing) * 0.36, z: seat.z + Math.cos(facing) * 0.36 });
/** A few steps through somewhere too tight for the floor plan, such as between a sofa and its table. */
export function* sidle(m: Mind, to: NavPoint): Script {
  const way = angleTo(m.actor, to), far = Math.hypot(to.x - m.actor.x, to.z - m.actor.z);
  if (far < 0.05) return true;
  yield* face(m, way);
  const seconds = Math.max(0.5, far / 0.85); m.actor.speed = far / seconds;
  try { return yield* shift(m, to, way, seconds); } finally { m.actor.speed = 0; }
}
export function* standUp(c: Ctx, m: Mind): Script {
  const p = m.perch, rest = m.rest;
  m.asleep = false; m.rest = null;
  if (!p) return true;
  // Called away in the middle of it, they are still sitting or lying there, so that is where they get up from.
  if (rest && !m.actor.using && houseOf(c, m.actor.house)?.items[rest.using.item]) Object.assign(m.actor, rest);
  // Nobody rises from a bed like a plank: sit up first.
  if (m.actor.using && m.actor.anim === 'sleep') { m.actor.anim = 'sit-stretch'; yield* wait(0.9); }
  const sat = !!m.actor.using, inBed = sat && m.actor.anim === 'sit-stretch';
  m.actor.using = null; m.actor.anim = 'idle';
  const nav = navFor(c, m);
  // The way they sat down may have a cupboard on it now.
  const to = nav && nav.clearance(p, m.wheels) < -0.02 ? nav.nearest(p, m.wheels, 2.5) ?? p : p;
  const far = Math.hypot(to.x - m.actor.x, to.z - m.actor.z);
  if (far > STEP_IN && !inBed) { if (sat) yield* shift(m, { ...edgeOf(m.actor, m.actor.heading), y: to.y }, m.actor.heading, 0.65); yield* sidle(m, to); }
  else yield* shift(m, to, m.actor.heading, Math.max(0.65, far / 1.1));
  // Only now: someone interrupted half way still needs to finish getting up.
  m.perch = null;
  return true;
}

/**
 * A route starts from the nearest clear bit of floor. Pressed up against a wall or a table that can be
 * a step behind them, so leave it out if they can simply walk off without getting any closer to it.
 */
function skipBack(nav: HouseNav, path: NavPoint[], wheels: boolean): void {
  const [a] = path, least = Math.min(0.01, nav.clearance(a, wheels)) - 0.015;
  for (let k = Math.min(path.length - 1, 6); k > 1; k--) {
    const b = path[k], far = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(far / 0.07);
    if (far < 0.05 || path.slice(0, k + 1).some((p) => Math.abs(p.y - a.y) > 0.02)) continue;
    let low = least, ok = true;
    for (let i = 1; i <= n && ok; i++) { const c = nav.clearance({ x: a.x + (b.x - a.x) * i / n, z: a.z + (b.z - a.z) * i / n, y: a.y }, wheels); ok = c >= low; low = Math.min(0.01, Math.max(low, c - 0.015)); }
    if (ok) { path.splice(1, k - 1); return; }
  }
}
/** Walk to a point in the house they are in. */
export function* walkTo(c: Ctx, m: Mind, to: NavPoint, pace = PACE.easy): Script {
  yield* standUp(c, m);
  try {
    for (let tries = 0; tries < 8; tries++) {
      const nav = navFor(c, m);
      if (!nav) return false;
      const here = { x: m.actor.x, y: m.actor.y, z: m.actor.z };
      if (Math.hypot(here.x - to.x, here.z - to.z) < 0.04 && Math.abs(here.y - to.y) < 0.3) return true;
      const path = nav.path(here, to, m.wheels, tries ? crowdOf(c, m) : null);
      if (!path) return false;
      const end = path.at(-1)!;
      m.claim = { x: end.x, z: end.z };
      if (Math.hypot(path[0].x - here.x, path[0].z - here.z) > 0.02) path.unshift(here);
      skipBack(nav, path, m.wheels);
      const how = yield* follow(c, m, path, nav, pace, tries < 3);
      if (how === 'there') return true;
      // The floor plan changed under them: think again, but keep walking.
      if (how === 'changed' && m.v > 0.1) m.coast = { v: m.v, at: c.now() };
      halt(m);
    }
    return false;
  } finally {
    halt(m);
    // The slope they stopped on may have been taken away.
    const y = navFor(c, m)?.heightAt(m.actor.x, m.actor.z, navFor(c, m)!.levelOf(m.actor.y)) ?? m.actor.y;
    if (Math.abs(y - m.actor.y) < 0.12) m.actor.y = y;
  }
}

/** Is this house out on the water, with nothing to step across on? */
const loose = (c: Ctx, id: Id | null): boolean => !!id && !!mooringsOf(c.game.services)?.loose(id);
/** Stand and watch a house go by until it is tied up again. */
function* watchTow(c: Ctx, m: Mind, id: Id): Script {
  const { doing } = m.actor;
  halt(m);
  m.actor.doing = m.actor.house === id ? 'Enjoying the ride' : `Watching ${houseOf(c, id)?.name ?? 'the house'} go by`;
  while (loose(c, id)) {
    const dt = yield, h = houseOf(c, id), at = c.game.services.find('world')?.house(id)?.group.position;
    if (m.actor.house === id || !h) continue;
    turnTowards(m, angleTo(m.actor, at ?? toWorld(h, { x: h.raft.w / 2, y: 0, z: h.raft.d / 2 })), dt, 2);
  }
  m.actor.doing = doing;
  return true;
}

/** Off this raft, along the jetty, and on to another (or to a place on the jetty itself). Houses may be towed away meanwhile. */
export function* travel(c: Ctx, m: Mind, house: Id | null, jetty?: NavPoint, pace = PACE.easy): Script {
  const a = m.actor;
  if (house && a.house === house) return true;
  yield* standUp(c, m);
  const from = a.house;
  if (houseOf(c, from)) {
    // Nobody steps off until there is something to step on to, and by then the way off may be on the other side.
    for (;;) {
      const edge = navFor(c, m)?.landing(m.wheels), berth = houseOf(c, from)?.berth;
      if (!edge || !(yield* walkTo(c, m, edge, pace))) return false;
      if (loose(c, from)) yield* watchTow(c, m, from!); else if (houseOf(c, from)?.berth === berth) break;
    }
    const h = houseOf(c, from)!, w = toWorld(h, a, a.heading);
    a.house = null; a.x = w.x; a.y = w.y; a.z = w.z; a.heading = w.heading; m.claim = null;
  }
  let start = houseOf(c, from) ? jettyEnd(houseOf(c, from)!) : null;
  for (;;) {
    if (house && loose(c, house)) yield* watchTow(c, m, house);
    const target = houseOf(c, house), end = target ? jettyEnd(target) : jetty ?? quayEnd(m.id), berth = target?.berth;
    const pts = straighten([{ x: a.x, y: a.y, z: a.z }, ...jettyRoute(start ?? a, end), ...(target ? [landingOf(c, m, target.id)] : [])]);
    // Nobody dawdles all the way round the harbour.
    if (pts.slice(1).reduce((n, p, i) => n + Math.hypot(p.x - pts[i].x, p.z - pts[i].z), 0) > 40) pace = Math.max(pace, PACE.brisk);
    // Once on the gangway they carry on across; a tow waits for them.
    const off = target ? (leg: number) => leg < pts.length - 1 && (loose(c, house) || houseOf(c, house)?.berth !== berth) : undefined;
    let how: End;
    try { how = yield* follow(c, m, pts, null, pace, false, off); } finally { halt(m); }
    if (how !== 'changed') break;
    start = null;
  }
  const there = houseOf(c, house);
  if (!there) return !house;
  // If it slipped its ropes in that last second, they jumped.
  const p = toHouse(there, a, a.heading), l = navOf(there).landing(m.wheels) ?? navOf(there).gangway, near = Math.hypot(p.x - l.x, p.z - l.z) < 1.5;
  a.house = there.id; a.x = near ? p.x : l.x; a.y = 0; a.z = near ? p.z : l.z; a.heading = p.heading;
  // Somebody may be chatting right where the gangway lands.
  if (!roomFor(c, m)(a.x, a.z)) { const aside = freeSpot(c, m, { x: a.x, y: 0, z: a.z }); if (aside) yield* walkTo(c, m, aside, pace); }
  return true;
}
function landingOf(c: Ctx, m: Mind, house: Id): NavPoint {
  const h = houseOf(c, house)!, nav = navOf(h), w = toWorld(h, nav.landing(m.wheels) ?? nav.gangway);
  return { x: w.x, y: w.y, z: w.z };
}

/** Make room for another: a free bit of floor near a point, in reach of where they stand. */
export function freeSpot(c: Ctx, m: Mind, near: NavPoint, reach = 2.5, ok?: (x: number, z: number) => boolean): NavPoint | null {
  const nav = navFor(c, m);
  if (!nav) return null;
  const free = roomFor(c, m), stand = m.perch ?? m.actor, here = nav.nearest(stand, m.wheels, 1.2);
  if (!here) return null;
  return nav.nearest(near, m.wheels, reach, nav.areaOf(here, m.wheels), (x, z) => free(x, z) && (!ok || ok(x, z)));
}
