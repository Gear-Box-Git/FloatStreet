/**
 * Going to work and coming home. One shift is one fact in the save, `work.<id>`, so a game that is
 * closed at noon opens again with the same people out. The walking is done by scripts; if anything
 * else needs somebody, the script stops and the day simply counts for what was done of it.
 */
import type { Id, Resident } from '@/core/types';
import type { JobDef } from '@/data/defs';
import { usesHere, useItem } from '@/sim/acts';
import { bedtime, goHome } from '@/sim/brain';
import { DAY } from '@/sim/clock';
import type { NavPoint } from '@/sim/contracts';
import { quayEnd } from '@/sim/gangway';
import { houseOf, isWheels, resident, type Ctx, type Mind, type Script } from '@/sim/mind';
import { face, PACE, shift as slide, travel, turnTowards } from '@/sim/moves';
import { BERTHS, JETTY_Y } from '@/world/berths';
import { isForeign } from '@/net/doc';
import type { Working } from './contracts';
import { expected } from '../ages/rules';
import { LaunchBoat, STEP } from './launch';
import { backText, employable, isChild, jobOf, JOB_STEPS, JOB_XP, JOB_XP_SUITED, ofHome, payOf, rankAt, suitedBy, xpOf } from './rules';
import type { Crafts } from './crafts';

type Phase = 'out' | 'away' | 'quay' | 'back';
interface Shift { job: string; from: number; until: number; phase: Phase; doing: string; /** What they had on before. */ wore: string }
const key = (id: Id) => `work.${id}`;
export function readShift(v: unknown): Shift | null {
  if (typeof v !== 'string') return null;
  const [job, from, until, phase, wore = '', doing = ''] = v.split('|');
  return Number.isFinite(Number(until)) && until !== undefined && ['out', 'away', 'quay', 'back'].includes(phase) ? { job, from: Number(from), until: Number(until), phase: phase as Phase, wore, doing } : null;
}
/** The way out on foot. */
const STEPS_ASHORE: NavPoint = { x: 17, y: JETTY_Y, z: -54.2 };
/** Homes along the main jetty use the launch. From anywhere else the quay is nearer. */
const nearLaunch = (berth: string): boolean => { const b = BERTHS[berth]; return !!b && b.jetty.x >= 0 && b.jetty.x <= 2.6 && b.jetty.z > -30; };
const GRACE = 40;
const pick = <T,>(c: Ctx, l: T[]): T => l[Math.floor(c.rand() * l.length)];

/** A straight walk over open planks, for getting about the quay. */
function* pace(m: Mind, to: { x: number; z: number }, speed = PACE.easy): Script {
  const a = m.actor;
  for (let t = 0; t < 40;) {
    const dt = yield, dx = to.x - a.x, dz = to.z - a.z, d = Math.hypot(dx, dz); t += dt;
    if (d < 0.05) break;
    const facing = turnTowards(m, Math.atan2(dx, dz), dt, 6.5), go = Math.min(d, speed * dt * (facing || d < 0.3 ? 1 : 0.6));
    a.x += (dx / d) * go; a.z += (dz / d) * go; a.speed = speed; a.anim = m.gait; m.v = speed;
  }
  a.speed = 0; m.v = 0; a.anim = 'idle';
  return true;
}

export class Shifts {
  readonly boat = new LaunchBoat();
  private mine = new Map<Id, Script>();
  /** Day each person was last seen off, or had something better to do. */
  private tried = new Map<Id, number>();
  private ordered = new Map<Id, number>(); private bench = new Map<Id, { day: number; minutes: number; from: number }>();
  private restore = true; private clock = 0;
  constructor(readonly crafts: Crafts) {}

  /** The harbour was loaded or replaced: whoever was out is put back where they were, before anyone looks. */
  reset(): void { this.restore = true; this.mine.clear(); this.boat.phase = 'gone'; this.boat.booked = this.boat.aboard = null; this.boat.at.on = null; }

  private s(c: Ctx) { return c.game.store.state; }
  private stamp(c: Ctx): number { const k = this.s(c).clock; return k.day * DAY + k.minute; }
  of(c: Ctx, id: Id): Shift | null { return readShift(this.s(c).facts[key(id)]); }
  private put(c: Ctx, id: Id, v: Shift | null): void {
    c.game.store.dispatch('sim.write', { apply: (s) => { if (v) s.facts[key(id)] = [v.job, v.from, v.until, v.phase, v.wore, v.doing].join('|'); else delete s.facts[key(id)]; } });
  }

  /* ---------- Who, and when ---------- */
  /** Minutes it takes to get from the front door to work. */
  private lead(r: Resident, job: JobDef, berth: string): number { return job.where === 'home' ? 0 : this.rides(r, job, berth) ? 34 : 48; }
  private rides(r: Resident, job: JobDef, berth: string): boolean { return job.where === 'away' && job.by !== 'foot' && !isWheels(r) && nearLaunch(berth); }
  /** Something in the harbour needs them where they are. */
  needed(c: Ctx, id: Id, from: number, to: number): boolean {
    const s = this.s(c);
    if (s.facts[`visit.${id}`] || s.facts[`stay.${id}`] || /^(asks|going)/.test(String(s.facts[`voyage.${id}`] ?? ''))) return true;
    const quests = c.game.services.find('quests');
    if (quests?.talk()?.with === id) return true;
    for (const [q, st] of Object.entries(s.quests)) if (st.status === 'active' && this.crafts.wanted(q, st.step, id)) return true;
    const day = s.clock.day, home = resident(c, id)?.home;
    return (c.game.services.find('company')?.gatherings() ?? []).some((g) => g.state !== 'over' && g.day === day && g.from < to + 40 && g.to > from - 40 && (g.house === home || g.guests.includes(id)));
  }
  private workDay(c: Ctx, job: JobDef, day = this.s(c).clock.day): boolean { return job.days.includes(((day % 7) + 7) % 7); }
  private due(c: Ctx, r: Resident, job: JobDef): boolean {
    const { day, minute } = this.s(c).clock, h = houseOf(c, r.home);
    if (r.home === this.s(c).player.house && day <= Number(this.s(c).facts['jobs.from'] ?? -1)) return false;
    return this.workDay(c, job, day) && this.tried.get(r.id) !== day && this.s(c).crafts[r.id]?.worked !== day && minute >= job.from - this.lead(r, job, h?.berth ?? '') && minute < job.from + (job.to - job.from) / 2;
  }
  /** One at a time, so there is always somebody in. Whoever has waited longest goes first. */
  private turn(c: Ctx, r: Resident, job: JobDef): boolean {
    const s = this.s(c), family = ofHome(s, r), day = s.clock.day;
    if (family.length < 2) return true;
    const gone = family.filter((o) => { const f = readShift(s.facts[key(o.id)]); return !!f && jobOf(o)?.where !== 'home'; }).length;
    if (gone >= Math.max(1, Math.floor(family.length / 2))) return false;
    if (!family.some((o) => o.id !== r.id && c.minds.get(o.id)?.actor.house === r.home)) return false;
    const last = (id: Id) => s.crafts[id]?.worked ?? -1;
    return !family.some((o) => { const j = o.id !== r.id && !isChild(o) ? jobOf(o) : undefined; return !!j && !isChild(r) && j.where !== 'home' && this.workDay(c, j, day) && s.crafts[o.id]?.worked !== day && this.tried.get(o.id) !== day && j.from < job.to && job.from < j.to && last(o.id) < last(r.id); });
  }

  /* ---------- Once a minute ---------- */
  tick(c: Ctx): void {
    const s = this.s(c), now = this.stamp(c);
    if (this.restore) this.putBack(c);
    for (const [k, v] of Object.entries(s.facts)) if (k.startsWith('work.')) { const id = k.slice(5), f = readShift(v); if (!f || !resident(c, id)) { if (f || !resident(c, id)) this.put(c, id, null); } else this.follow(c, id, f, now); }
    // The shift was undone from under them: stop where they are, on something solid.
    for (const id of this.mine.keys()) if (!s.facts[key(id)]) { const m = c.minds.get(id); if (m && this.doingMine(m)) c.interrupt(m); this.mine.delete(id); this.boat.forget(id); }
    for (const m of c.minds.values()) if (m.kind === 'order' || m.actor.held) this.ordered.set(m.id, now);
    const waiting = expected(s);
    for (const r of Object.values(s.residents)) {
      const job = jobOf(r);
      if (waiting && r.home === s.player.house) continue;
      if (!job || job.where === 'home' || String(s.facts[`voyage.${r.id}`] ?? '').startsWith('gone') || s.facts[key(r.id)] || !this.due(c, r, job)) continue;
      const home = houseOf(c, r.home), m = c.minds.get(r.id);
      if (this.needed(c, r.id, job.from, job.to) || (home?.owner === 'guest')) continue;
      if (!home) { this.neighbour(c, r, job, m); continue; }
      if (!m) continue;
      if (m.actor.house !== r.home || m.kind === 'order' || m.actor.held || m.chat || m.asleep || m.visit || now - (this.ordered.get(r.id) ?? -999) < GRACE || !this.turn(c, r, job)) continue;
      // Let them finish their breakfast, unless it has turned into lunch.
      if (/^(eat|wash)$/.test(m.actor.anim) && s.clock.minute < job.from + 20) continue;
      this.begin(c, m, r, job, home.berth);
    }
  }
  private neighbour(c: Ctx, r: Resident, job: JobDef, m: Mind | undefined): void {
    const now = this.stamp(c), start = Math.floor(now / DAY) * DAY, day = Math.floor(now / DAY);
    if (m || (now - start < job.from)) return;
    this.tried.set(r.id, day);
    const doing = pick(c, job.doing), until = start + job.to;
    if (job.where === 'away') { this.put(c, r.id, { job: job.id, from: now, until, phase: 'away', doing, wore: '' }); c.sendAway(r.id, until + 2, doing); return; }
    // Anybody can watch these.
    const p = quayEnd(r.id), q = c.appear(r.id, p);
    if (!q) return;
    this.put(c, r.id, { job: job.id, from: now, until, phase: 'quay', doing, wore: '' });
    q.visit = { house: '', until: until + 60, act: 'work' };
    this.run(c, q, this.atQuay(c, q, job, until));
  }
  private run(c: Ctx, m: Mind, script: Script): void { this.mine.set(m.id, script); c.start(m, script); }
  private doingMine(m: Mind): boolean { return !!m.script && this.mine.get(m.id) === m.script; }

  private begin(c: Ctx, m: Mind, r: Resident, job: JobDef, berth: string): void {
    const s = this.s(c), from = Math.max(this.stamp(c), s.clock.day * DAY + job.from), until = s.clock.day * DAY + job.to;
    this.tried.set(r.id, s.clock.day);
    const dressed = !!r.outfits.work && r.wearing === 'everyday';
    this.put(c, r.id, { job: job.id, from, until, phase: 'out', doing: pick(c, job.doing), wore: dressed ? r.wearing : '' });
    if (dressed) c.game.store.dispatch('sim.write', { apply: (d) => { d.residents[r.id].wearing = 'work'; } });
    m.visit = { house: r.home, until: until + 90, act: 'work' };
    if (job.off && c.rand() < 0.75) c.says(r.id, pick(c, job.off), 'happy');
    this.run(c, m, job.where === 'quay' ? this.toQuay(c, m, job, until) : this.toWork(c, m, job, this.rides(r, job, berth) && this.boat.free));
  }

  /* ---------- Out ---------- */
  private *toWork(c: Ctx, m: Mind, job: JobDef, launch: boolean): Script {
    const a = m.actor, f = () => this.of(c, m.id)!;
    a.doing = `Off to ${job.place}`;
    if (!launch) {
      if (!(yield* travel(c, m, null, STEPS_ASHORE, PACE.brisk))) return false;
      this.put(c, m.id, { ...f(), phase: 'away' });
      return yield* this.gone(m);
    }
    this.boat.call(m.id, false);
    let done = false;
    try {
      if (!(yield* travel(c, m, null, STEP, PACE.brisk))) return false;
      a.doing = `Waiting for the launch to ${job.place}`;
      yield* face(m, 0);
      for (let t = 0; this.boat.phase !== 'moored'; t += yield) if (t > 60) return false;
      yield* this.aboard(m);
      a.doing = `On the launch to ${job.place}`; a.anim = 'sit';
      this.boat.leave();
      // Once round, and a wave as the house goes by.
      const off = () => (this.boat.phase as string) === 'out';
      for (let t = 0; off(); t += yield) a.anim = t > 9.5 && t < 13 ? 'wave' : 'sit';
      done = true;
      this.put(c, m.id, { ...f(), phase: 'away' });
      return yield* this.gone(m);
    } finally { if (!done) { this.ashore(m); this.boat.forget(m.id); } }
  }
  /** Out of sight. Nobody can be taken off the map by their own script, so they wait here for the next minute. */
  private *gone(m: Mind): Script { try { for (;;) yield; } finally { this.ashore(m); } }
  private *aboard(m: Mind): Script {
    const p = this.boat.seat();
    yield* slide(m, { x: p.x, y: p.y, z: p.z }, p.heading, 0.9);
    this.boat.aboard = m.id;
    return true;
  }
  /** Nobody is ever left standing on the water. */
  private ashore(m: Mind): void { if (m.actor.house === null && m.actor.y < JETTY_Y - 0.1) Object.assign(m.actor, { x: STEP.x, y: STEP.y, z: STEP.z, speed: 0 }); }

  private *toQuay(c: Ctx, m: Mind, job: JobDef, until: number): Script {
    m.actor.doing = `Off to ${job.place}`;
    const first = job.via?.[0] ?? job.spots![0];
    if (!(yield* travel(c, m, null, { x: first.x, y: JETTY_Y, z: first.z }, PACE.brisk))) return false;
    this.put(c, m.id, { ...this.of(c, m.id)!, phase: 'quay' });
    return yield* this.atQuay(c, m, job, until);
  }
  /** Round and round the spots until it is time to go home. */
  private *atQuay(c: Ctx, m: Mind, job: JobDef, until: number): Script {
    const spots = job.spots!, a = m.actor, f = this.of(c, m.id);
    const near = () => spots.some((q) => Math.hypot(q.x - a.x, q.z - a.z) < 2.6);
    if (!near()) { a.doing = `Off to ${job.place}`; const p = job.via?.[0] ?? spots[0]; yield* travel(c, m, null, { x: p.x, y: JETTY_Y, z: p.z }); }
    if (job.via && Math.hypot(a.x - spots[0].x, a.z - spots[0].z) > 1.2) for (const p of job.via.slice(1)) yield* pace(m, p);
    m.gain = { purpose: 9, company: 5 }; m.light = false;
    try {
      const each = Math.max(12, Math.min(34, (until - this.stamp(c)) / spots.length));
      for (let i = 0; this.stamp(c) < until; i++) {
        const q = spots[i % spots.length], far = Math.hypot(q.x - a.x, q.z - a.z);
        if (far > 6) { a.doing = 'On to the next one'; yield* travel(c, m, null, { x: q.x, y: JETTY_Y, z: q.z }); } else if (far > 0.05) yield* pace(m, q);
        yield* face(m, q.face);
        a.anim = q.anim ?? job.anims?.[0] ?? 'work-hands'; a.doing = q.doing ?? (i === 0 && f?.doing ? f.doing : pick(c, job.doing));
        const anim = a.anim, end = c.now() + each * (0.8 + c.rand() * 0.4);
        while (c.now() < end && this.stamp(c) < until) { yield; if (a.anim !== anim && !m.aside) a.anim = anim; }
      }
    } finally { m.gain = {}; m.light = true; a.anim = 'idle'; }
    if (job.via) for (const p of [...job.via].reverse()) yield* pace(m, p);
    const now = this.of(c, m.id);
    if (now) this.put(c, m.id, { ...now, phase: 'back' });
    return yield* this.walkHome(c, m, job);
  }

  /* ---------- Back ---------- */
  private *walkHome(c: Ctx, m: Mind, job: JobDef): Script {
    const r = resident(c, m.id)!, home = houseOf(c, r.home);
    m.actor.doing = `Back from ${job.place}`;
    if (!home) { this.pay(c, m.id); return yield* goHome(c, m); }
    m.gait = 'carry';
    try { return yield* travel(c, m, home.id, undefined, PACE.easy + 0.2); } finally { m.gait = 'walk'; }
  }
  private *rideHome(c: Ctx, m: Mind, job: JobDef): Script {
    const a = m.actor; let done = false;
    a.doing = `On the launch from ${job.place}`;
    try {
      for (; this.boat.phase === 'in'; yield) a.anim = 'sit';
      a.anim = 'idle'; this.boat.aboard = null;
      yield* slide(m, STEP, Math.PI, 0.9);
      done = true; this.boat.forget(m.id);
      return yield* this.walkHome(c, m, job);
    } finally { if (!done) { this.ashore(m); this.boat.forget(m.id); } }
  }
  private comeHome(c: Ctx, id: Id, f: Shift): void {
    const r = resident(c, id)!, job = jobOf(r), home = houseOf(c, r.home);
    if (!home || !job) { c.release(id); this.pay(c, id); return; }
    const ride = this.rides(r, job, home.berth) && this.boat.free, at = ride ? { x: -66, y: 0.17, z: 12 } : STEPS_ASHORE;
    c.release(id);
    const m = c.appear(id, at);
    if (!m) return;
    m.visit = { house: r.home, until: f.until + 120, act: 'work' };
    this.put(c, id, { ...f, phase: 'back' });
    if (ride) { this.boat.call(id, true); const p = this.boat.seat(); Object.assign(m.actor, { x: p.x, y: p.y, z: p.z, heading: p.heading, anim: 'sit' }); this.run(c, m, this.rideHome(c, m, job)); } else this.run(c, m, this.walkHome(c, m, job));
  }

  /** Where a shift has got to, whatever has happened to it since the last minute. */
  private follow(c: Ctx, id: Id, f: Shift, now: number): void {
    const m = c.minds.get(id), r = resident(c, id)!, job = jobOf(r);
    if (!job || job.id !== f.job || isForeign(id)) { if (m && this.doingMine(m)) c.interrupt(m); c.release(id); this.over(c, id, f); return; }
    if (f.phase === 'out' && (!m || !this.doingMine(m))) { this.over(c, id, f); return; }
    if (f.phase === 'away') {
      if (m && this.doingMine(m)) { this.mine.delete(id); this.boat.forget(id); c.sendAway(id, f.until + 2, f.doing, STEPS_ASHORE); return; }
      if (m) { this.put(c, id, { ...f, phase: 'back' }); return; }
      if (now >= f.until) this.comeHome(c, id, f); else if (!c.absent(id)) c.sendAway(id, f.until + 2, f.doing, houseOf(c, r.home) ? STEPS_ASHORE : undefined);
      return;
    }
    if (f.phase === 'quay' && (!m || !this.doingMine(m))) { this.put(c, id, { ...f, phase: 'back' }); return; }
    if (f.phase !== 'back') return;
    if (m && m.actor.house === null && !m.script && !m.actor.held && m.kind === 'auto') { m.visit = null; return; }
    if ((m && m.actor.house === r.home) || !m || now > f.until + 240) this.pay(c, id);
  }
  /** The day is done with. Half of it counts as all of it, because nobody here is counting. */
  private pay(c: Ctx, id: Id): void {
    const f = this.of(c, id), m = c.minds.get(id);
    if (!f) return;
    const done = Math.min(this.stamp(c), f.until) - f.from;
    this.over(c, id, f);
    if (m?.visit?.act === 'work') m.visit = null;
    const job = jobOf(resident(c, id));
    if (job && done >= (f.until - f.from) / 2) this.earn(c, id, job);
  }
  private over(c: Ctx, id: Id, f: Shift): void {
    this.put(c, id, null); this.mine.delete(id); this.boat.forget(id);
    if (f.wore) c.game.store.dispatch('sim.write', { apply: (d) => { const r = d.residents[id]; if (r?.wearing === 'work') r.wearing = f.wore as Resident['wearing']; } });
  }
  private earn(c: Ctx, id: Id, job: JobDef): void {
    const s = this.s(c), r = resident(c, id)!, ours = employable(s, r), pay = ours ? payOf(s, id, job) : 0, day = s.clock.day, before = rankAt(xpOf(s, id, job.id), JOB_STEPS), school = isChild(r);
    c.game.store.dispatch('sim.write', {
      apply: (d) => {
        const k = (d.crafts[id] ??= { xp: {} }), n = d.residents[id].needs;
        k.worked = day; k.days = (k.days ?? 0) + 1;
        if (!school) k.xp[job.id] = (k.xp[job.id] ?? 0) + (suitedBy(r, 'job', job.id) ? JOB_XP_SUITED : JOB_XP);
        d.shells += pay;
        // Tired, but in a good way.
        n.purpose = Math.min(100, n.purpose + 22); n.company = Math.min(100, n.company + 10); n.rest = Math.max(Math.min(n.rest, 34), n.rest - 16);
      },
    });
    if (!ours) return;
    const tale = this.crafts.tale(c, id, job), m = c.minds.get(id);
    if (m && !m.actor.held && !m.chat) { c.says(id, tale, 'happy'); m.pause = Math.max(m.pause, 3); }
    c.game.bus.emit('work.home', { resident: id, job: job.id, pay, tale });
    if (!school) this.crafts.ranked(c, id, 'job', job.id, before);
  }

  /** After a load the sim has everyone where they last stood. People at work belong at work. */
  putBack(c: Ctx): void {
    this.restore = false;
    const now = this.stamp(c);
    for (const [k, v] of Object.entries(this.s(c).facts)) {
      const f = k.startsWith('work.') ? readShift(v) : null, id = k.slice(5), r = resident(c, id), job = jobOf(r);
      if (!f || !r || !job || job.id !== f.job) continue;
      this.tried.set(id, Math.floor(f.from / DAY));
      const p = job.via?.[0] ?? job.spots?.[0], home = houseOf(c, r.home);
      if (f.phase === 'back' || now >= f.until) { this.put(c, id, { ...f, phase: 'back' }); continue; }
      if (job.where === 'away') { if (f.phase === 'out') this.put(c, id, { ...f, phase: 'away' }); c.sendAway(id, f.until + 2, f.doing, home ? STEPS_ASHORE : undefined); continue; }
      const m = p && (c.minds.get(id) ?? c.appear(id, { x: p.x, y: JETTY_Y, z: p.z }));
      if (!m || !p) continue;
      c.interrupt(m); m.perch = null; m.nav = null; m.claim = null;
      Object.assign(m.actor, { house: null, x: p.x, y: JETTY_Y, z: p.z, heading: 0 });
      m.visit = { house: r.home, until: f.until + 90, act: 'work' };
      this.put(c, id, { ...f, phase: 'quay' });
      this.run(c, m, this.atQuay(c, m, job, f.until));
    }
  }

  /* ---------- At home ---------- */
  /** Work done at a desk, bench or easel, in stretches, with breaks for lunch and gossip. */
  atHome(c: Ctx, m: Mind): { score: number; go: () => Script | null }[] {
    const r = resident(c, m.id), job = jobOf(r), s = this.s(c), { day, minute } = s.clock;
    if (!r || job?.where !== 'home' || m.actor.house !== r.home || !this.workDay(c, job) || minute < job.from || minute > job.to || day <= Number(s.facts['jobs.from'] ?? -1) || s.crafts[r.id]?.worked === day || this.needed(c, r.id, job.from, job.to) || this.stamp(c) - (this.ordered.get(r.id) ?? -999) < GRACE) return [];
    return usesHere(c, m, (u, it) => !!job.items?.includes(it.def) && /^(work-hands|type|paint)$/.test(u.anim)).slice(0, 2).map(({ it, use }) => ({
      score: 40, go: () => useItem(c, m, it.id, use.id, { minutes: 50 + c.rand() * 25, anim: it.def === 'easel' ? 'paint' : job.anims?.[0] === 'paint' ? 'paint' : job.anims?.[0], doing: pick(c, job.doing), gives: { purpose: 13 } }),
    }));
  }
  private atBench(c: Ctx, m: Mind): JobDef | null { const job = jobOf(resident(c, m.id)); return job?.where === 'home' && !!m.actor.using && job.doing.includes(m.actor.doing) ? job : null; }
  /** Minutes at the bench add up. Half a day's worth is a day's work. */
  count(c: Ctx): void {
    const { day } = this.s(c).clock;
    for (const m of c.minds.values()) {
      const job = this.atBench(c, m), b = this.bench.get(m.id);
      if (job) { if (b?.day === day) b.minutes++; else this.bench.set(m.id, { day, minutes: 1, from: this.stamp(c) }); } else if (b?.day === day && b.minutes >= 95) { this.bench.delete(m.id); const mine = jobOf(resident(c, m.id)); if (mine?.where === 'home' && this.s(c).crafts[m.id]?.worked !== day) this.earn(c, m.id, mine); }
    }
  }

  /* ---------- Early starts ---------- */
  /** When they need to be up for work tomorrow or today, if that is before they would be. */
  wake(c: Ctx, r: Resident, day: number): number | null {
    const job = jobOf(r), h = houseOf(c, r.home);
    return job && job.where !== 'home' && h && day > Number(this.s(c).facts['jobs.from'] ?? -1) && this.workDay(c, job, day) ? job.from - this.lead(r, job, h.berth) - 38 : null;
  }
  /** Early to bed before an early start, and up in time for toast. */
  early(c: Ctx, m: Mind): { sleep: number; until: number } | null {
    const r = resident(c, m.id), { day, minute } = this.s(c).clock;
    if (!r || m.actor.house !== r.home) return null;
    const [bed, up] = bedtime(c, m), morning = minute < 720, w = this.wake(c, r, morning ? day : day + 1);
    if (w === null || w >= up || this.needed(c, r.id, 0, 0)) return null;
    const from = Math.min(bed > 720 ? bed : bed + DAY, w + DAY - 480);
    return morning ? (minute < w ? { sleep: 0, until: w } : null) : minute >= from ? { sleep: from, until: w } : null;
  }
  rouse(c: Ctx): void {
    const { day, minute } = this.s(c).clock;
    for (const m of c.minds.values()) if (m.asleep && m.kind === 'auto' && !m.actor.held) { const r = resident(c, m.id), w = r && this.wake(c, r, day); if (r && w !== null && w !== undefined && minute === w && bedtime(c, m)[1] > w && !this.needed(c, r.id, 0, 0)) { this.up.set(m.id, day); c.interrupt(m); } }
  }
  /** Up already, so not to be sent back to bed by the usual hours. */
  readonly up = new Map<Id, number>();

  /* ---------- For everyone else ---------- */
  working(c: Ctx, id: Id): Working | null {
    const m = c.minds.get(id), f = this.of(c, id), job = jobOf(resident(c, id)), now = this.stamp(c);
    if (!job) return null;
    if (f && f.phase !== 'back') return { resident: id, job: job.id, doing: m ? m.actor.doing : f.doing, where: f.phase === 'quay' || job.where === 'quay' ? 'quay' : 'away', until: f.until, back: backText(now, f.until) };
    return m && this.atBench(c, m) ? { resident: id, job: job.id, doing: m.actor.doing, where: 'home', until: Math.floor(now / DAY) * DAY + job.to, back: '' } : null;
  }
  /** Runs with the sim's own clock, so a launch hurries when the day does. */
  frame(c: Ctx): void { const t = c.now(), dt = Math.min(1.5, Math.max(0, t - this.clock)); this.clock = t; for (let left = dt; left > 1e-4; left -= 0.1) this.boat.step(Math.min(0.1, left));
    // Moved here and not by their own script, so nobody trails a step behind their seat.
    const m = this.boat.aboard ? c.minds.get(this.boat.aboard) : undefined;
    if (m && m.actor.house === null && this.boat.phase !== 'moored' && this.boat.phase !== 'gone') { const p = this.boat.seat(); Object.assign(m.actor, { x: p.x, y: p.y, z: p.z, heading: p.heading, speed: 0 }); }
  }
}
