/**
 * One cat's body and its small decisions, written as scripts in the same style as the sim's people.
 * It knows where it is, what it is standing on and who is about to walk into it.
 */
import { catDef, type CatDef } from '@/content/cats/cats';
import type { Cat, House, Id } from '@/core/types';
import { items } from '@/data/defs';
import type { NavPoint } from '@/sim/contracts';
import { gangwayOf, jettyEnd, toHouse, toWorld } from '@/sim/gangway';
import { angleTo, turnGap, type Ctx, type Mind, type Script } from '@/sim/mind';
import { fromItem, navOf, type HouseNav } from '@/sim/nav';
import { JETTY_Y, WALKWAYS } from '@/world/berths';
import type { Place } from './places';
import { fit, stillThere } from './places';
import type { CatAnim } from './pose';

export const CAT_PACE = { amble: 0.5, trot: 1.25, dash: 1.9 };
/** What a cat can see and do. The herd is the only one of these. */
export interface CatWorld {
  readonly people: Ctx | null;
  readonly all: ReadonlyMap<Id, Puss>;
  house(id: Id | null): House | undefined;
  /** Being towed: nobody gets on or off. */
  adrift(house: Id): boolean;
  rand(): number; minute(): number; now(): number;
  /** What somebody is called. */
  person(id: Id): string;
  sound(p: Puss, id: 'meow' | 'purr', volume?: number): void;
}

export class Puss {
  house: Id | null; x: number; y: number; z: number; heading = 0;
  anim: CatAnim = 'sit'; doing = 'Sitting very still'; speed = 0;
  /** 0..1 through a jump, and which side it favours just now. */
  part = 0; side: 1 | -1 = 1;
  /** Where it has settled. */
  place: Place | null = null;
  /** Where it is off to, so two cats never pick one cushion. */
  goal: { house: Id | null; x: number; z: number } | null = null;
  script: Script | null = null; pause = 1;
  /** Up to something that should not be interrupted by a whim. */
  busy = false; asleep = false;
  /** Walks with its tail in the air, which is how a cat says hello. */
  tailUp = false;
  /** Half way over a gangway, which is no place to stop. */
  crossing = false;
  /** The fish in front of it, in the same space as the cat. */
  fish: NavPoint | null = null;
  /** Keen on a fish, 0..1, and how much fuss it has had lately. */
  keen = 0.75; fuss = 0;
  look: { x: number; y: number; z: number } | null = null;
  /** The person it is waiting for, because they are on their way over. */
  waits: { who: Id; until: number } | null = null;
  readonly recent = new Map<string, number>();
  readonly def: CatDef | undefined;
  nav: HouseNav | null = null; private jumping = false; aside: Script | null = null; private last: House | undefined; stuck = 0;

  constructor(readonly w: CatWorld, readonly id: Id, cat: Cat) {
    this.def = catDef(id); this.house = cat.spot.house; this.x = cat.spot.x; this.y = cat.spot.y; this.z = cat.spot.z;
    this.heading = w.rand() * 6; this.side = w.rand() < 0.5 ? 1 : -1; this.last = w.house(this.house);
  }
  get at(): NavPoint { return { x: this.x, y: this.y, z: this.z }; }
  since(k: string): number { return this.w.now() - (this.recent.get(k) ?? -1e6); }
  note(k: string): void { this.recent.set(k, this.w.now()); }
  /** In the harbour's own space. */
  world(): { x: number; y: number; z: number; heading: number } { const h = this.w.house(this.house); return h ? toWorld(h, this.at, this.heading) : { ...this.at, heading: this.heading }; }

  start(s: Script | null): void { this.interrupt(); this.script = s; }
  /** Something it has agreed to: no whims, and no dodging the person it is with. */
  agree(s: Script, who: Id | null, seconds = 30): void { this.start(s); this.busy = true; if (who) this.waits = { who, until: this.w.now() + seconds }; }
  interrupt(): void { const { script, aside } = this; this.script = this.aside = null; aside?.return(false); script?.return(false); this.busy = this.asleep = false; this.speed = 0; this.goal = null; this.waits = null; this.fish = null; this.tailUp = false; if (this.anim === 'walk' || this.anim === 'trot') this.anim = 'stand'; }

  /* ---------- One moment ---------- */
  step(dt: number, decide: (p: Puss) => Script | null): void {
    this.settle(dt);
    if (this.aside) { if (this.aside.next(dt).done) this.aside = null; return; }
    if (!this.jumping && !this.busy) { const dodge = this.inTheWay(); if (dodge) { this.aside = this.makeRoom(dodge); return; } }
    if (!this.script) { if ((this.pause -= dt) > 0) return; this.script = decide(this); if (!this.script) { this.pause = 3; return; } }
    const s = this.script;
    let done = true;
    try { done = !!s.next(dt).done; } catch (err) { console.error(`${this.id} forgot what it was doing`, err); }
    if (done && this.script === s) { this.script = null; this.busy = this.asleep = this.tailUp = false; this.goal = null; this.fish = null; this.speed = 0; this.pause = 0.5 + this.w.rand() * 2; if (this.anim === 'walk' || this.anim === 'trot' || this.anim === 'jump') this.anim = this.place ? 'sit' : 'stand'; }
  }

  /** Keep to solid ground when a house is changed, towed or taken away. */
  private settle(dt: number): void {
    const h = this.w.house(this.house);
    if (this.house && !h) {
      // The house has gone. The jetty it was tied to has not.
      this.interrupt(); this.place = null; this.jumping = false; this.nav = null; const e = this.last ? jettyEnd(this.last) : { x: 0, y: JETTY_Y, z: -8 }, walk = ashore(e);
      Object.assign(this, { house: null, x: walk.x, y: JETTY_Y, z: walk.z, anim: 'sit' }); return;
    }
    if (!h) { this.nav = null; return; }
    this.last = h;
    if (this.jumping) return;
    const nav = navOf(h);
    if (nav === this.nav && this.stuck <= 0) return;
    const fresh = nav !== this.nav; this.nav = nav;
    if (this.place?.house === this.house && (this.place.from ? stillThere(this.place, nav) : nav.clearance(this.at) > -0.1 && Math.abs(nav.heightAt(this.x, this.z, nav.levelOf(this.y)) - this.y) < 0.12)) { this.stuck = 0; return; }
    const floor = nav.heightAt(this.x, this.z, nav.levelOf(this.y)), good = !this.place?.from && nav.clearance(this.at) > -0.1 && Math.abs(floor - this.y) < 0.12;
    if (good) { this.stuck = 0; return; }
    // Something is being dragged about. Give it a moment, then hop clear.
    if (fresh) this.stuck = 0.01;
    this.stuck += dt;
    if (this.stuck < 0.3) return;
    this.stuck = 0;
    const land = nav.landing(false), to = nav.nearest({ x: this.x, y: floor, z: this.z }, false, 3, land ? nav.areaOf(land) : 0) ?? nav.nearest({ x: this.x, y: floor, z: this.z }, false, 3) ?? land;
    this.interrupt(); this.place = null;
    if (!to) { const e = ashore(jettyEnd(h)); Object.assign(this, { house: null, x: e.x, y: JETTY_Y, z: e.z }); return; }
    if (Math.hypot(to.x - this.x, to.z - this.z) < 2.2) { this.doing = 'Moving somewhere quieter'; this.script = this.leap(to); } else Object.assign(this, to);
  }

  /* ---------- Other people ---------- */
  /** Somebody about to come through here, or who wants this seat. */
  private inTheWay(): Mind | null {
    const c = this.w.people;
    if (!c) return null;
    for (const m of c.minds.values()) {
      if (m.actor.house !== this.house || m.id === this.waits?.who) continue;
      const a = m.actor, dx = this.x - a.x, dz = this.z - a.z, d = Math.hypot(dx, dz);
      if (d > 2.4) continue;
      if (this.place?.from) {
        // Up on something. Only somebody who wants this very seat matters.
        if (!this.place.item) continue;
        const wants = a.using?.item === this.place.item ? d < 0.42 : [...c.slots].some(([k, who]) => who === m.id && k.startsWith(this.seatKey)) && this.sameSeat(m);
        if (wants) return m;
        continue;
      }
      if (m.perch) continue;
      const wide = m.wheels ? 0.62 : 0.44;
      if (d < wide * 0.75 && this.speed < 0.05) return m;
      if (m.claim && m.v > 0.05 && d < 1.6 && Math.hypot(m.claim.x - this.x, m.claim.z - this.z) < wide) return m;
      if (m.v < 0.05 && !m.moving) continue;
      const ahead = dx * Math.sin(a.heading) + dz * Math.cos(a.heading), off = Math.abs(dx * Math.cos(a.heading) - dz * Math.sin(a.heading));
      if (ahead > 0 && ahead < (m.wheels ? 1.7 : 1.35) && off < wide && this.speed < 0.05) return m;
    }
    return null;
  }
  /** How the sim's list of taken seats begins for the thing it is on. */
  private get seatKey(): string { return `${this.house}:${this.place?.item}:`; }
  /** Will they sit where it is sitting, or further along? */
  private sameSeat(m: Mind): boolean {
    const c = this.w.people!, h = this.w.house(this.house), it = h?.items[this.place!.item!];
    if (!it || !this.nav) return true;
    const key = [...c.slots].find(([k, who]) => who === m.id && k.startsWith(this.seatKey))?.[0].slice(this.seatKey.length), spot = seatOf(this.nav, it.def, it.id, key ?? '');
    return !spot || Math.hypot(spot.x - this.x, spot.z - this.z) < 0.42;
  }
  private *makeRoom(m: Mind): Script {
    const slept = this.asleep, was = this.doing; this.asleep = false; this.doing = slept ? 'Getting out of the way, with a look' : 'Getting out of the way';
    if (this.place?.from) { yield* this.down(); this.script?.return(false); this.script = null; return true; }
    const a = m.actor, nav = this.nav, sideways = (x: number, z: number) => Math.abs((x - a.x) * Math.cos(a.heading) - (z - a.z) * Math.sin(a.heading)), clear = m.wheels ? 0.8 : 0.6;
    let best: NavPoint | null = null, score = 1e9;
    for (let i = 0; i < 14; i++) for (const r of [0.5, 0.8, 1.15]) {
      const x = this.x + Math.sin(i / 14 * Math.PI * 2) * r, z = this.z + Math.cos(i / 14 * Math.PI * 2) * r, gap = Math.hypot(x - a.x, z - a.z);
      if (gap < 0.55 || (nav && nav.clearance({ x, y: this.y, z }) < 0) || !straight(nav, this.at, { x, y: this.y, z })) continue;
      const s = r + Math.max(0, clear - sideways(x, z)) * 6 + (m.claim && Math.hypot(m.claim.x - x, m.claim.z - z) < 0.6 ? 3 : 0) + ([...this.w.all.values()].some((o) => o !== this && o.house === this.house && Math.hypot(o.x - x, o.z - z) < 0.45) ? 2 : 0);
      if (s < score) { score = s; best = { x, y: this.y, z }; }
    }
    this.place = null;
    if (best) yield* this.along([this.at, best], CAT_PACE.trot, null);
    this.anim = 'stand'; this.speed = 0;
    // Whatever it was doing, it was doing it there.
    if (this.script && !this.goal) { this.script.return(false); this.script = null; this.pause = 1.5; } else if (this.script) this.doing = was;
    return true;
  }

  /* ---------- Getting about ---------- */
  turn(to: number, dt: number, rate = 4.5): boolean { const gap = turnGap(this.heading, to); this.heading += Math.sign(gap) * Math.min(Math.abs(gap), rate * dt * Math.min(1, 0.3 + Math.abs(gap))); return Math.abs(gap) < 0.05; }
  *face(to: number): Script {
    if (Math.abs(turnGap(this.heading, to)) < 0.15) { this.heading = to; return true; }
    if (this.anim !== 'greet' && this.anim !== 'stroked') this.anim = 'walk';
    for (let t = 0; t < 3;) { const dt = yield; t += dt; this.speed = 0.12; if (this.turn(to, dt, 3.6)) break; }
    this.speed = 0; if (this.anim === 'walk') this.anim = 'stand';
    return true;
  }
  *wait(seconds: number, each?: (dt: number) => boolean | void): Script { for (let t = 0; t < seconds;) { const dt = yield; t += dt; if (each?.(dt) === false) return false; } return true; }
  private someoneAhead(heading: number): boolean {
    for (const m of this.w.people?.minds.values() ?? []) if (m.actor.house === this.house && !m.perch) { const d = Math.hypot(m.actor.x - this.x, m.actor.z - this.z); if (d < 0.6 && Math.abs(turnGap(heading, angleTo(this, m.actor))) < 0.8) return true; }
    return false;
  }
  /** Follow points at a steady pace. False if the house changed underfoot. */
  *along(path: NavPoint[], pace: number, nav: HouseNav | null): Script {
    let i = 1, v = this.speed, held = 0;
    this.place = null;
    while (i < path.length) {
      const { x, z } = this, dt = yield;
      // Stepped aside for somebody: the old line may now run through a table.
      if (nav && Math.hypot(this.x - x, this.z - z) > 0.02) { this.speed = 0; return false; }
      if (nav && (!this.nav || this.nav !== nav)) { this.speed = 0; return false; }
      const p = path[i], prev = path[i - 1];
      if (Math.hypot(p.x - prev.x, p.z - prev.z) < 1e-3 && Math.abs(p.y - prev.y) > 0.2) {
        // People wait for the hoist here. A cat does not.
        const on = path[i + 1] && Math.hypot(path[i + 1].x - this.x, path[i + 1].z - this.z) < 1.5 ? i + 1 : i; this.speed = 0;
        yield* this.leap({ ...path[on], y: p.y }); this.place = null; i = on + 1; v = 0; continue;
      }
      let left = Math.hypot(p.x - this.x, p.z - this.z); for (let k = i; k < path.length - 1 && left < 1.2; k++) left += Math.hypot(path[k + 1].x - path[k].x, path[k + 1].z - path[k].z);
      const heading = Math.hypot(p.x - this.x, p.z - this.z) > 0.02 ? angleTo(this, p) : this.heading, off = Math.abs(turnGap(this.heading, heading));
      const wait = held < 1.4 && left > 0.5 && this.someoneAhead(heading); if (wait) held += dt;
      const want = wait ? 0 : Math.min(pace, 0.2 + Math.sqrt(3 * left)) * (off > 1.3 ? 0.1 : off > 0.6 ? 0.5 : 1);
      v += Math.max(-5 * dt, Math.min(3 * dt, want - v)); this.turn(heading, dt, 6.5);
      let go = v * dt;
      while (go > 0 && i < path.length) {
        const q = path[i], d = Math.hypot(q.x - this.x, q.z - this.z);
        if (d <= go) { this.x = q.x; this.y = Math.abs(q.y - this.y) < 0.2 ? q.y : this.y; this.z = q.z; go -= d; i++; if (path[i] && Math.hypot(path[i].x - q.x, path[i].z - q.z) < 1e-3) break; } else { const t = go / d; this.x += (q.x - this.x) * t; this.z += (q.z - this.z) * t; this.y += (q.y - this.y) * t; go = 0; }
      }
      this.speed = v; this.anim = v > 0.86 ? 'trot' : v > 0.04 ? 'walk' : 'stand';
    }
    this.speed = 0;
    return true;
  }
  /** In one bound, to a floor or a cushion. */
  *leap(to: NavPoint, face?: number): Script {
    const from = this.at, far = Math.hypot(to.x - from.x, to.z - from.z), rise = to.y - from.y;
    if (far > 0.12) yield* this.face(angleTo(from, to));
    const time = 0.62 + far * 0.16 + Math.abs(rise) * 0.22, hop = 0.1 + far * 0.08 + Math.max(0, rise) * 0.24, h0 = this.heading;
    this.jumping = true; this.anim = 'jump'; this.speed = 0;
    try {
      for (let t = 0; t < time;) {
        t += yield; this.part = Math.min(1, t / time);
        const k = Math.max(0, Math.min(1, (this.part - 0.22) / 0.56)), arc = rise > 0 ? 1 - (1 - k) ** 2 : rise < 0 ? k * k : k;
        this.x = from.x + (to.x - from.x) * k; this.z = from.z + (to.z - from.z) * k; this.y = from.y + rise * arc + hop * 4 * k * (1 - k);
        if (face !== undefined) this.heading = h0 + turnGap(h0, face) * k * k;
      }
      Object.assign(this, { x: to.x, y: to.y, z: to.z });
      return true;
    } finally {
      this.jumping = false; this.part = 0;
      // Called away in mid-air: it still lands, on its feet, as they do.
      if (this.y !== to.y || this.x !== to.x) Object.assign(this, { x: to.x, y: to.y, z: to.z });
      this.anim = 'stand';
    }
  }
  /** Back to the floor from wherever it has got up to. */
  *down(): Script {
    const p = this.place;
    this.asleep = false;
    if (!p?.from) {
      this.place = null;
      // Still up on something it was called away from: hop off before going anywhere.
      const floor = this.nav && !this.nav.wayAt(this.x, this.z) ? this.nav.nearest(this.at, false, 1.5) : null;
      if (floor && this.y - floor.y > 0.25 && this.y - floor.y < 1.4 && this.nav!.levelOf(this.y) === this.nav!.levelOf(floor.y) && Math.hypot(floor.x - this.x, floor.z - this.z) > 0.05) yield* this.leap(floor);
      return true;
    }
    const ok = this.nav ? this.nav.nearest(p.from, false, 2) : p.from;
    if (!ok) return false;
    yield* this.leap({ ...ok }); this.place = null;
    return true;
  }
  /** To a spot on the floor of the house it is in. */
  *walk(to: NavPoint, pace = CAT_PACE.amble): Script {
    yield* this.down();
    for (let tries = 0; tries < 9; tries++) {
      if (!this.nav) { if (!this.house) return false; yield; continue; }
      const nav = this.nav, crowd = [...this.w.people?.minds.values() ?? []].filter((m) => m.actor.house === this.house && m.v < 0.05).map((m) => ({ x: m.actor.x, z: m.actor.z, r: 0.42 }));
      if (Math.hypot(to.x - this.x, to.z - this.z) < 0.05 && Math.abs(to.y - this.y) < 0.2) return true;
      const path = nav.path(this.at, to, false, crowd);
      if (!path) return false;
      this.goal = { house: this.house, x: to.x, z: to.z };
      if (Math.hypot(path[0].x - this.x, path[0].z - this.z) > 0.02) path.unshift(this.at);
      if (yield* this.along(path, pace, nav)) return true;
    }
    return false;
  }
  /** Off one raft, along the edge of the jetty where nobody treads on it, and on to the next. */
  *travel(house: Id | null, spot?: NavPoint, pace = CAT_PACE.amble): Script {
    if (this.house === house && (house || !spot)) return true;
    if ((this.house && this.w.adrift(this.house)) || (house && this.w.adrift(house))) return false;
    const from = this.w.house(this.house);
    if (from) {
      yield* this.down();
      const edge = this.nav?.landing(false);
      if (!edge || !(yield* this.walk(edge, pace)) || this.w.adrift(from.id)) return false;
      const w = toWorld(from, this.at, this.heading);
      Object.assign(this, { house: null, x: w.x, y: w.y, z: w.z, heading: w.heading, nav: null, place: null });
      // Straight over the gangway. If the house is cast off now, it is already on its way across.
      if (!(yield* this.cross(jettyEnd(from), pace))) return false;
    } else yield* this.down();
    const target = this.w.house(house), end = target ? jettyEnd(target) : spot;
    if (!end) return false;
    this.goal = { house: null, x: end.x, z: end.z };
    if (!(yield* this.along(this.route(this.at, end), pace, null))) return false;
    if (!target || !house) return !house;
    const now = this.w.house(house);
    // It may have been towed away, or be on its way, by the time a cat gets there.
    if (!now || now.berth !== target.berth || this.w.adrift(house)) { yield* this.along([this.at, ashore(this.at)], pace, null); return false; }
    const nav = navOf(now), land = nav.landing(false) ?? gangwayOf(now), w = toWorld(now, land);
    if (!(yield* this.cross({ x: w.x, y: w.y, z: w.z }, pace))) return false;
    const there = this.w.house(house);
    if (!there || there.berth !== now.berth || this.w.adrift(house)) { Object.assign(this, ashore(jettyEnd(now))); return false; }
    const p = toHouse(there, this.at, this.heading);
    Object.assign(this, { house, x: p.x, y: 0, z: p.z, heading: p.heading, nav: null, place: null });
    this.settle(0);
    return true;
  }
  /** Along the jetties to a spot nearby: straight there if it is planks all the way. */
  *over(q: NavPoint, pace: number): Script { return yield* this.along(straight(null, this.at, q) ? [this.at, q] : this.route(this.at, q), pace, null); }
  private *cross(to: NavPoint, pace: number): Script { this.crossing = true; try { return yield* this.along([this.at, to], Math.max(pace, 0.8), null); } finally { this.crossing = false; } }
  /** People keep to the middle of the planks, so cats keep to the edge. Every leg stays on boards. */
  private route(from: NavPoint, to: NavPoint): NavPoint[] {
    const a = walkOf(from), b = walkOf(to), quay = walkOf({ x: 0, z: -54 }), edge = (w: Walk, p: Pt) => (p.x < (w.x0 + w.x1) / 2 ? w.x0 + 0.42 : w.x1 - 0.42), lane = (a === quay ? from.z : -99) > -53 || (b === quay ? to.z : -99) > -53 ? quay.z1 - 1 : quay.z0 + 1.7, pts: Pt[] = [from];
    if (a === b && Math.hypot(to.x - from.x, to.z - from.z) < 2.5) return [from, to];
    if (a === quay) pts.push({ x: from.x, z: lane }); else { const x = edge(a, from); pts.push({ x, z: Math.min(a.z1 - 0.3, Math.max(a.z0, from.z)) }); if (b !== a) pts.push({ x, z: lane }); }
    if (b === quay) pts.push({ x: to.x, z: lane }); else { const x = a === b ? edge(a, from) : edge(b, to); if (b !== a) pts.push({ x, z: lane }); pts.push({ x, z: Math.min(b.z1 - 0.3, Math.max(b.z0, to.z)) }); }
    pts.push(to);
    return pts.filter((p, i) => !i || Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z) > 0.05).map((p) => ({ x: p.x, z: p.z, y: JETTY_Y }));
  }

  /* ---------- With somebody ---------- */
  /** Has got to where it was asked to be. */
  ready = false;
  private who(a: { x: number; z: number; y: number }): void { this.look = { x: a.x, y: a.y + 1.3, z: a.z }; }
  /** Stay put: somebody is on their way over. */
  *attend(m: Mind): Script {
    this.asleep = false; this.ready = false; this.doing = `Waiting to see what ${this.w.person(m.id)} wants`;
    if (this.anim === 'curl' || this.anim === 'sprawl' || this.anim === 'groom' || this.anim === 'bat' || this.anim === 'hunt') this.anim = this.place ? 'sit' : 'stand';
    if (!this.place) yield* this.down();
    for (let t = 0; t < 240;) { t += yield; if (t > 1.5 && this.anim === 'stand') this.anim = 'sit'; if (m.actor.house === this.house) this.who(m.actor); }
    return true;
  }
  *comeTo(q: NavPoint, face: () => number): Script {
    this.ready = false; this.doing = 'Coming to say hello'; this.tailUp = true;
    if (this.house) { if (!(yield* this.walk(q))) return false; } else { yield* this.down(); if (Math.hypot(q.x - this.x, q.z - this.z) > 0.05) yield* this.over(q, CAT_PACE.amble); }
    yield* this.face(face()); this.anim = 'greet'; this.ready = true;
    yield* this.wait(20);
    return true;
  }
  *fussed(anim: CatAnim): Script { this.doing = 'Being made a fuss of'; this.anim = anim; this.look = null; if (this.w.rand() < 0.4) this.w.sound(this, 'meow', 0.5); yield* this.wait(20); return true; }
  *eats(): Script {
    this.doing = 'Eating a little fish'; const f = 0.33; this.fish = { x: this.x + Math.sin(this.heading) * f, y: this.y, z: this.z + Math.cos(this.heading) * f };
    this.anim = 'stand'; this.look = null; yield* this.wait(0.7); this.anim = 'eat'; yield* this.wait(5.2); this.fish = null; this.anim = 'sit'; yield* this.wait(20);
    return true;
  }
  /** Looks at the fish. Looks away from the fish. */
  *sniff(a: NavPoint): Script { this.doing = 'Not hungry, thank you'; const f = 0.33; this.fish = { x: this.x + Math.sin(this.heading) * f, y: this.y, z: this.z + Math.cos(this.heading) * f }; this.anim = 'eat'; this.look = null; yield* this.wait(1.1); this.anim = 'sit'; this.look = { x: this.x + (this.z - a.z) * 3, y: this.y + 0.4, z: this.z - (this.x - a.x) * 3 }; yield* this.wait(20); return true; }
  *backAway(a: NavPoint): Script {
    this.doing = 'Not today'; yield* this.down();
    const to = this.stepOff(a, 1.1);
    if (to) yield* this.along([this.at, to], CAT_PACE.trot, null);
    yield* this.face(angleTo(this, a)); this.anim = 'sit'; this.who(a); yield* this.wait(9 + this.w.rand() * 8);
    return true;
  }
  private stepOff(a: { x: number; z: number }, far: number): NavPoint | null {
    let best: NavPoint | null = null, score = 0;
    for (let i = 0; i < 16; i++) { const t = (i / 16) * Math.PI * 2, x = this.x + Math.sin(t) * far, z = this.z + Math.cos(t) * far, d = Math.hypot(x - a.x, z - a.z); if (d > score && straight(this.nav, this.at, { x, y: this.y, z })) { score = d; best = { x, y: this.y, z }; } }
    return best;
  }

  /** To a place, however many jumps and jetties away. */
  *goTo(p: Place, pace = CAT_PACE.amble): Script {
    this.goal = { house: p.house, x: p.at.x, z: p.at.z };
    if (this.place && p.from && this.place.item === p.item && this.house === p.house && Math.hypot(p.at.x - this.x, p.at.z - this.z) < 0.3) return true; // there already
    const keep = () => { this.goal = { house: p.house, x: p.at.x, z: p.at.z }; };
    if (p.house) {
      if (this.house !== p.house && !(yield* this.travel(p.house, undefined, pace))) return false;
      keep();
      if (!(yield* this.walk(p.from ?? p.at, pace))) return false;
      keep();
      if (!this.nav || !stillThere(p, this.nav)) return false;
    } else if (!(yield* this.travel(null, p.from ?? p.at, pace))) return false;
    keep();
    if (p.from) { this.anim = 'stand'; yield* this.wait(0.25 + this.w.rand() * 0.5); 
      // Called away in mid-air, it still lands up there, and has to know it.
      try { yield* this.leap(p.at, p.face); } finally { if (this.x === p.at.x && this.y === p.at.y && this.z === p.at.z) this.place = p; }
      if (p.house && (!this.nav || !this.w.house(p.house))) { this.place = null; return false; }
    }
    this.place = p; this.goal = null;
    yield* this.face(p.from || !this.nav || p.draw === 'wall' ? p.face : fit(this.nav, p.at, p.face));
    return true;
  }
}
const seatOf = (nav: HouseNav, def: string, item: Id, use: string): { x: number; z: number } | null => { const b = nav.boxes.get(item), u = items.find(def)?.uses?.find((q) => q.id === use); return b && u ? fromItem(b, u.spot.x, u.spot.z) : null; };

type Pt = { x: number; z: number }; type Walk = (typeof WALKWAYS)[number];
const walkOf = (p: Pt): Walk => { let best = WALKWAYS[0], far = Infinity; for (const w of WALKWAYS) { const d = Math.hypot(Math.max(w.x0 - p.x, 0, p.x - w.x1), Math.max(w.z0 - p.z, 0, p.z - w.z1)); if (d < far) { far = d; best = w; } } return best; };
/** Can it go straight from here to there without brushing a table? */
export function straight(nav: HouseNav | null, a: NavPoint, b: NavPoint): boolean {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.1);
  for (let i = 1; i <= n; i++) { const p = { x: a.x + ((b.x - a.x) * i) / n, y: a.y, z: a.z + ((b.z - a.z) * i) / n }; if (nav ? nav.clearance(p) < -0.02 || Math.abs(nav.heightAt(p.x, p.z, nav.levelOf(a.y)) - a.y) > 0.05 : !dry(p.x, p.z)) return false; }
  return !nav || nav.openLine(a, b);
}
/** On a jetty or the quay, with a paw's width to spare. */
export const dry = (x: number, z: number, edge = 0.2): boolean => WALKWAYS.some((w) => x >= w.x0 + edge && x <= w.x1 - edge && z >= w.z0 + edge && z <= w.z1 - edge);
/** The nearest bit of jetty to a point. */
export function ashore(p: { x: number; z: number }): NavPoint {
  let best = { x: 1.3, z: -8 }, far = Infinity;
  for (const w of WALKWAYS) { const x = Math.max(w.x0 + 0.5, Math.min(w.x1 - 0.5, p.x)), z = Math.max(w.z0 + 0.5, Math.min(w.z1 - 0.5, p.z)), d = Math.hypot(x - p.x, z - p.z); if (d < far) { far = d; best = { x, z }; } }
  return { ...best, y: JETTY_Y };
}
