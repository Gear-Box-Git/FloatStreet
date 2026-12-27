import type { Actor, Game } from '@/core/game';
import type { FlagId, House, Id, Occasion } from '@/core/types';
import { changes } from './changing';
import { hash, rng } from '@/core/util';
import { approach, chat, useItem, wave, worldOf } from './acts';
import { bedtime, chores, decide } from './brain';
import { DAY } from './clock';
import type { NavPoint, NavProfile, SimService } from './contracts';
import { readFlag } from './flags';
import { jettyEnd, quayEnd } from './gangway';
import { REACTIONS, REFUSALS, STRANDED } from './lines';
import { angleTo, houseOf, isWheels, navFor, newMind, resident, type Ctx, type Mind, type Script } from './mind';
import { freeSpot, PACE, shift, standUp, travel, turnTowards, walkTo } from './moves';
import { navOf } from './nav';
import { drift, driftAway, recover } from './needs';
import { effectsOf } from './quirks';
import { habits } from './habits';
import { Street } from './street';
import { shortName } from './words';

/** The harbour's clock waits while the player is busy making something. People carry on pottering. */
const STOPS_CLOCK = new Set(['build', 'decorate', 'dress', 'talk', 'create', 'title', 'lantern']);
/** With everyone at home asleep, fast forward really means it. */
const NIGHT_RATE = [0, 1, 6, 12];
const SLICE = 0.1;

export class Sim implements SimService, Ctx {
  readonly minds = new Map<Id, Mind>();
  readonly slots = new Map<string, Id>();
  readonly rand: () => number;
  private time: number; private part = 0; private since = { spot: 0, look: 0, reaction: 99 };
  private flags = new Map<Id, { flag: FlagId; why: string }>();
  private away = new Map<Id, { until: number; doing: string; back?: NavPoint }>();
  private street: Street;
  private reaction: { house: Id; text: string; in: number } | null = null;
  private off: (() => void)[] = [];

  constructor(readonly game: Game) {
    const s = game.store.state;
    this.rand = rng(s.seed ^ hash('sim'));
    this.time = s.clock.day * DAY + s.clock.minute;
    this.street = new Street(this);
    this.wakeAll();
    this.off.push(
      game.store.subscribe((_, ch) => { if (ch.type === 'replace') this.wakeAll(); }),
      game.bus.on('game.loaded', ({ fresh }) => { if (!fresh) this.game.store.dispatch('sim.write', { apply: (d) => { for (const r of Object.values(d.residents)) recover(r); } }); this.wakeAll(); }),
      game.bus.on('command', ({ type, args }) => this.notice(type, args)),
    );
  }
  dispose(): void { this.off.forEach((f) => f()); }

  /* ---------- Clock ---------- */
  now(): number { return this.time; }
  minute(): number { return this.game.store.state.clock.minute; }
  private everyoneSleeps(): boolean {
    const s = this.game.store.state, mine = Object.values(s.residents).filter((r) => r.home === s.player.house);
    return mine.length > 0 && mine.every((r) => this.minds.get(r.id)?.asleep);
  }
  update(real: number): void {
    const s = this.game.store.state, stopped = STOPS_CLOCK.has(this.game.mode.id), speed = s.clock.speed;
    // Somebody who has just moved out must not get another thought: half a chat with nobody makes no sense.
    for (const id of [...this.minds.keys()]) if (!s.residents[id]) this.leave(id);
    const rate = stopped ? (speed ? 1 : 0) : this.game.mode.id === 'live' && speed > 1 && this.everyoneSleeps() ? NIGHT_RATE[speed] : speed;
    for (let left = real * rate; left > 1e-6; left -= SLICE) {
      const dt = Math.min(SLICE, left);
      this.time += dt;
      for (const m of [...this.minds.values()]) if (!m.actor.held) this.step(m, dt);
      if (!stopped && (this.part += dt) >= 1) { this.part -= 1; this.tickMinute(); }
    }
    // Scenes and conversations play at an even pace whatever the clock is doing.
    for (const m of [...this.minds.values()]) if (m.actor.held) this.step(m, Math.min(SLICE, real));
    this.look(real);
  }
  private tickMinute(): void {
    const { store, bus } = this.game, before = store.state.clock;
    store.dispatch('sim.write', {
      apply: (s) => {
        s.clock.minute++;
        if (s.clock.minute >= DAY) { s.clock.minute = 0; s.clock.day++; }
        for (const r of Object.values(s.residents)) { const m = this.minds.get(r.id); if (m) drift(r, m); else driftAway(r); }
      },
    });
    const { day, minute } = store.state.clock;
    if (minute % 60 === 0) bus.emit('hour.passed', { day, hour: minute / 60 });
    if (day !== before.day) bus.emit('day.started', { day });
    this.street.tick();
    this.comeBack();
    for (const h of habits.all()) h.minute?.(this);
  }

  /* ---------- Who is about ---------- */
  /** Match the people on the map to the save, for a new game or a loaded one. */
  private wakeAll(): void {
    for (const id of [...this.minds.keys()]) this.leave(id);
    this.away.clear(); this.lastCall.clear(); this.slots.clear(); this.street.reset();
    this.time = Math.max(this.time, this.game.store.state.clock.day * DAY + this.minute());
    for (const id of Object.keys(this.game.store.state.residents)) this.arrive(id);
    this.readFlags();
  }
  private arrive(id: Id): void {
    const r = resident(this, id);
    if (!r || this.minds.has(id) || this.away.has(id)) return;
    const visiting = this.game.store.state.facts[`visit.${id}`];
    // Neighbours from further along are only here while they are visiting.
    if (!houseOf(this, r.home) && !(typeof visiting === 'string' && r.spot.house === visiting)) return;
    const h = houseOf(this, r.spot.house) ?? houseOf(this, r.home);
    if (!h) return;
    const m = this.add(id, { house: h.id, x: r.spot.x, y: r.spot.y, z: r.spot.z, heading: r.spot.heading });
    const nav = navOf(h), wheels = isWheels(r), p = nav.nearest(r.spot, wheels, 3) ?? nav.landing(wheels) ?? nav.gangway;
    Object.assign(m.actor, { x: p.x, y: p.y, z: p.z });
    const { day, minute } = this.game.store.state.clock;
    for (const [name, from] of chores(this, m)) if (minute > from + 40) m.done[name] = day;
    if (typeof visiting === 'string') m.visit = { house: visiting, until: day * DAY + 1260, act: 'visit' };
  }
  private add(id: Id, at: { house: Id | null; x: number; y: number; z: number; heading: number }): Mind {
    const actor: Actor = { id, house: at.house, x: at.x, y: at.y, z: at.z, heading: at.heading, anim: 'idle', using: null, doing: 'Taking a moment', speed: 0, held: null };
    const m = newMind(resident(this, id)!, actor);
    m.pause = 0.5 + this.rand() * 3;
    this.minds.set(id, m); this.game.actors.set(id, actor);
    return m;
  }
  appear(id: Id, at: NavPoint): Mind | null {
    if (!resident(this, id)) return null;
    this.away.delete(id);
    return this.minds.get(id) ?? this.add(id, { house: null, x: at.x, y: at.y, z: at.z, heading: 0 });
  }
  sendAway(id: Id, until: number, doing: string, back: NavPoint = quayEnd(id)): void {
    if (!resident(this, id)) return;
    this.away.set(id, { until, doing, back });
    this.leave(id);
  }
  absent(id: Id): { doing: string; until: number } | null { const a = this.away.get(id); return a ? { doing: a.doing, until: a.until } : null; }
  release(id: Id): void { this.away.delete(id); }
  private leave(id: Id): void {
    const m = this.minds.get(id);
    if (!m) return;
    this.interrupt(m);
    this.minds.delete(id); this.game.actors.delete(id);
  }
  /** Those who slept elsewhere come home in the morning. */
  private comeBack(): void {
    const { day, minute } = this.game.store.state.clock, now = day * DAY + minute;
    for (const [id, a] of this.away) if (now >= a.until) this.fetch(id);
  }
  private fetch(id: Id): Mind | null {
    const r = resident(this, id), h = r && houseOf(this, r.home), finn = houseOf(this, resident(this, 'finn')?.home ?? null);
    if (!r) return null;
    const back = this.away.get(id)?.back;
    if (back) return this.appear(id, back);
    const m = this.appear(id, finn ? jettyEnd(finn) : h ? { ...jettyEnd(h), z: jettyEnd(h).z - 8 } : { x: 1.3, y: 0.62, z: -40 });
    return m;
  }

  /* ---------- One person, one moment ---------- */
  start(m: Mind, script: Script, kind: Mind['kind'] = 'auto'): void { this.interrupt(m); m.script = script; m.kind = kind; }
  interrupt(m: Mind): void {
    const { script, aside, settle } = m;
    m.script = null; m.aside = null; m.settle = null; m.kind = 'auto';
    if (m.v > 0.1) m.coast = { v: m.v, at: this.time };
    if (m.perch && m.actor.using) m.rest = { using: m.actor.using, anim: m.actor.anim };
    aside?.return(false); script?.return(false);
    Object.assign(m, { gain: {}, light: true, asleep: false, gait: 'walk', v: 0, moving: false, pause: 0 });
    m.actor.speed = 0; m.actor.anim = 'idle'; m.actor.using = null;
    settle?.(false);
  }
  private step(m: Mind, dt: number): void {
    this.mind(m, dt);
    if (m.aside) { if (m.aside.next(dt).done) m.aside = null; return; }
    if (m.script) {
      const script = m.script;
      let end: IteratorResult<void, boolean>;
      try {
        // A new script spends its first turn making up its mind. Somebody already walking cannot wait for that.
        const walking = !!m.coast; end = script.next(dt); if (walking && !end.done && m.script === script) end = script.next(dt);
      } catch (err) { console.error(`${m.id} lost their train of thought`, err); end = { done: true, value: false }; }
      if (!end.done || m.script !== script) return;
      const settle = m.settle, ordered = m.kind === 'order';
      m.script = null; m.settle = null; m.kind = 'auto'; m.light = true; m.actor.speed = 0; m.actor.anim = 'idle';
      m.pause = ordered ? 12 : 1 + this.rand() * 3;
      if (ordered) m.recent.set('order', this.time);
      if (!m.actor.held) m.actor.doing = ordered && end.value ? 'Waiting to be told what’s next' : 'Taking a moment';
      settle?.(!!end.value);
      if (m.gone) this.vanish(m);
      return;
    }
    if (m.actor.held) return;
    m.pause -= dt;
    if (m.pause > 0) return;
    m.script = decide(this, m);
    if (!m.script) m.pause = 4;
  }
  private vanish(m: Mind): void {
    const r = resident(this, m.id), { day, minute } = this.game.store.state.clock;
    if (r && houseOf(this, r.home)) {
      const [from, up] = bedtime(this, m), late = minute >= from && from > up;
      this.away.set(m.id, { until: (late ? day + 1 : day) * DAY + up + 20, doing: 'Staying with a neighbour' });
    }
    this.leave(m.id);
  }

  /** Keep people on solid ground when the house changes under them. */
  private mind(m: Mind, dt: number): void {
    const nav = navFor(this, m), a = m.actor;
    if (!nav) { m.nav = null; return; }
    if (nav === m.nav && !m.stuck) return;
    m.nav = nav;
    if (m.perch) {
      // Look again once they get up: the way out may have gone while they sat.
      if (a.using && nav.boxes.has(a.using.item)) { m.stuck = 0; m.nav = null; return; }
      if (m.script && !m.stuck) { m.stuck = 0.01; return; }
    }
    const level = nav.levelOf(a.y), floor = nav.heightAt(a.x, a.z, level), sunk = nav.clearance(a, m.wheels) < -0.12, off = Math.abs(floor - a.y) > 0.12 && !(nav.wayAt(a.x, a.z)?.way.kind === 'hoist');
    if (!off && m.v === 0) a.y = floor;
    const land = nav.landing(m.wheels), area = land ? nav.areaOf(land, m.wheels) : 0;
    const near = nav.nearest({ x: a.x, y: floor, z: a.z }, m.wheels, 0.9), cut = !!near && !!area && nav.areaOf(near, m.wheels) !== area;
    if (!sunk && !off && !cut) { m.stuck = 0; return; }
    m.stuck += dt;
    // Being shut in may only last until the player's next tap, so give them a moment.
    const busy = this.game.mode.id === 'build' || this.game.mode.id === 'decorate';
    if (!sunk && !off && m.stuck < (busy ? 8 : 3)) return;
    if (a.held && !sunk && !off) return;
    m.stuck = 0;
    const ordered = m.kind === 'order' && m.script ? m.settle : null;
    if (ordered) m.settle = null;
    this.interrupt(m); m.perch = null;
    const to = nav.nearest({ x: a.x, y: floor, z: a.z }, m.wheels, 3, area) ?? land ?? nav.gangway, hop = Math.hypot(to.x - a.x, to.z - a.z);
    if (cut) this.says(m.id, STRANDED[Math.floor(this.rand() * STRANDED.length)], 'surprised');
    ordered?.(false);
    if (hop < 2 && Math.abs(to.y - a.y) < 0.8) m.script = shift(m, to, a.heading, 0.35 + hop * 0.3);
    else Object.assign(a, { x: to.x, y: to.y, z: to.z });
  }

  /* ---------- Looking about ---------- */
  private look(real: number): void {
    this.since.spot += real; this.since.look += real; this.since.reaction += real;
    if (this.since.spot >= 10) { this.since.spot = 0; this.saveSpots(); }
    if (this.reaction && (this.reaction.in -= real) <= 0) this.speakUp();
    if (this.since.look < 1) return;
    this.since.look = 0;
    const s = this.game.store.state;
    for (const id of Object.keys(s.residents)) if (!this.minds.has(id) && !this.away.has(id)) this.arrive(id);
    for (const [id, m] of this.minds) { const r = s.residents[id]; if (!r) this.leave(id); else { m.wheels = isWheels(r); m.fx = effectsOf(r.quirks); } }
    this.readFlags();
    if (this.game.mode.id === 'live') this.change();
    if (s.clock.speed && this.game.mode.id === 'live') this.waves();
  }
  private lastCall = new Map<Id, Occasion>();
  private change(): void {
    const due = changes(this.game.store.state, this.minds.values(), this.lastCall); if (!due.length) return;
    this.game.store.dispatch('sim.write', { apply: (s) => { for (const { id, to } of due) s.residents[id].wearing = to; } });
  }
  /** Wave to people going by, each to each, now and then. */
  private waves(): void {
    for (const m of this.minds.values()) {
      if (!m.actor.house || m.aside || m.chat || m.asleep || m.actor.held || !m.light || m.moving || m.perch || m.kind === 'order' || (m.actor.using && m.actor.anim !== 'idle')) continue;
      const at = worldOf(this, m);
      for (const o of this.minds.values()) {
        if (o === m || o.actor.house === m.actor.house || o.asleep || this.now() - (m.greeted.get(o.id) ?? -999) < 240) continue;
        const them = worldOf(this, o);
        if (Math.hypot(at.x - them.x, at.z - them.z) > 13) continue;
        m.aside = wave(this, m, o, this.rand() < 0.5);
        break;
      }
    }
  }
  says(id: Id, text: string, mood?: string): void { this.game.bus.emit('resident.says', { resident: id, text, ...(mood ? { mood } : {}) }); }
  /** Someone nearby has an opinion about what the player just did, though not every time. */
  private notice(type: string, args: unknown): void {
    const lines = REACTIONS[type], a = args as { house?: Id; resident?: Id; item?: Id | { def: string } };
    if (!lines || this.since.reaction < 25) return;
    const s = this.game.store.state, house = a.house ?? s.residents[a.resident ?? '']?.home, item = typeof a.item === 'string' ? s.houses[house ?? '']?.items[a.item]?.def : a.item?.def;
    if (!house) return;
    const text = lines[Math.floor(this.rand() * lines.length)];
    this.reaction = { house, text: text.replace('{thing}', item ? shortName(item) : 'thing'), in: 1.6 };
  }
  private speakUp(): void {
    const r = this.reaction!;
    this.reaction = null;
    const who = [...this.minds.values()].filter((m) => m.actor.house === r.house && !m.asleep && !m.chat && !m.actor.held);
    if (!who.length || this.game.mode.id === 'dress') return;
    this.since.reaction = 0;
    this.says(who[Math.floor(this.rand() * who.length)].id, r.text, 'happy');
  }
  saveSpots(): void {
    this.game.store.dispatch('sim.write', {
      apply: (s) => {
        for (const m of this.minds.values()) {
          const r = s.residents[m.id], a = m.actor;
          if (!r || !a.house) continue;
          const p = m.perch ?? a, n = (v: number) => Math.round(v * 100) / 100;
          Object.assign(r.spot, { house: a.house, x: n(p.x), z: n(p.z), y: n(p.y), heading: n(a.heading) });
        }
      },
    });
  }
  private readFlags(): void {
    const s = this.game.store.state;
    for (const id of Object.keys(s.houses)) {
      const next = readFlag(s, id), old = this.flags.get(id);
      this.flags.set(id, next);
      if (old && old.flag !== next.flag) this.game.bus.emit('flag.changed', { house: id, from: old.flag, to: next.flag });
    }
  }

  /* ---------- What other areas ask for ---------- */
  path(house: House, from: NavPoint, to: NavPoint, p: NavProfile): NavPoint[] | null { return navOf(house).path(from, to, p.wheels); }
  canReach(house: House, room: Id, p: NavProfile): { ok: boolean; why?: string } { return navOf(house).canReach(room, p.wheels); }
  private order(id: Id, make: (m: Mind) => Script): Promise<boolean> {
    const m = this.minds.get(id) ?? this.fetch(id);
    if (!m) return Promise.resolve(false);
    this.interrupt(m);
    const gripe = m.fx.flatMap((f) => f.onOrder ?? []);
    if (gripe.length && !m.actor.held && this.rand() < 0.35) this.says(id, gripe[Math.floor(this.rand() * gripe.length)]);
    return new Promise((resolve) => { m.settle = resolve; m.kind = 'order'; m.script = make(m); });
  }
  goTo(id: Id, house: Id | null, p: NavPoint): Promise<boolean> {
    const c = this;
    return this.order(id, function* (m): Script {
      m.actor.doing = 'On the way';
      if (house === null) return yield* travel(c, m, null, p, PACE.brisk);
      if (m.actor.house !== house && !(yield* travel(c, m, house, undefined, PACE.brisk))) return false;
      const spot = freeSpot(c, m, p, 1.5);
      if (spot && (yield* walkTo(c, m, spot, PACE.brisk))) return true;
      if (!m.actor.held) c.says(m.id, REFUSALS[Math.floor(c.rand() * REFUSALS.length)]);
      return false;
    });
  }
  use(id: Id, item: Id, useId: string, where?: Id): Promise<boolean> {
    const c = this;
    return this.order(id, function* (m): Script {
      const all = c.game.store.state.houses, house = where ? all[where] : [all[m.actor.house ?? ''], ...Object.values(all)].find((h) => h?.items[item]);
      if (!house || (m.actor.house !== house.id && !(yield* travel(c, m, house.id, undefined, PACE.brisk)))) return false;
      if (yield* useItem(c, m, item, useId)) return true;
      if (!m.actor.held) c.says(m.id, REFUSALS[Math.floor(c.rand() * REFUSALS.length)]);
      return false;
    });
  }
  talk(id: Id, other: Id, topic?: string): Promise<boolean> {
    const c = this;
    return this.order(id, function* (m): Script {
      const o = c.minds.get(other) ?? c.fetch(other);
      if (!o || (o.actor.house && o.actor.house !== m.actor.house && !(yield* travel(c, m, o.actor.house, undefined, PACE.brisk)))) return false;
      if (o.asleep) c.interrupt(o);
      // Give them a moment to finish what they were saying to somebody else.
      for (let t = 0; o.chat && t < 25;) t += yield;
      return yield* chat(c, m, other, topic, true);
    });
  }
  meet(id: Id, other: Id): Promise<boolean> {
    const c = this;
    return this.order(id, function* (m): Script {
      const o = c.minds.get(other) ?? c.fetch(other);
      if (!o || o === m) return false;
      if (o.chat) c.interrupt(o);
      m.actor.doing = `Off to see ${resident(c, other)!.name}`;
      // They may be going out just as we come in, so look twice before giving up.
      for (let go = 0; go < 4 && (!go || o.actor.house !== m.actor.house); go++) {
        if (!o.actor.house) { const h = resident(c, other)!.home || c.game.store.state.player.house; if (houseOf(c, h)) c.start(o, travel(c, o, h, undefined, PACE.brisk), 'order'); for (let t = 0; !o.actor.house && t < 90;) t += yield; }
        if (o.actor.house && o.actor.house !== m.actor.house && !(yield* travel(c, m, o.actor.house, undefined, PACE.brisk))) return false;
      }
      const stay = function* (): Script { yield* standUp(c, o); for (let t = 0; t < 60;) { t += yield; turnTowards(o, angleTo(o.actor, m.actor), 0.05, 4); } return true; };
      if (o.asleep || !o.perch) c.start(o, stay());
      const near = yield* approach(c, m, o, PACE.brisk);
      if (o.perch) return near;
      for (let t = 0; near && t < 0.8;) { const dt = yield; t += dt; turnTowards(m, angleTo(m.actor, o.actor), dt); turnTowards(o, angleTo(o.actor, m.actor), dt); }
      return near;
    });
  }
  hold(id: Id, reason: string | null): void {
    const m = this.minds.get(id) ?? (reason ? this.fetch(id) : null);
    if (!m) return;
    if (reason && !m.actor.held) { const p = m.perch; this.interrupt(m); if (p) m.script = standUp(this, m); }
    m.actor.held = reason;
    if (!reason) { if (!m.script) { m.actor.anim = 'idle'; m.actor.doing = 'Taking a moment'; } m.pause = 5; }
  }
  place(id: Id, house: Id | null, p: NavPoint, heading?: number): void {
    const m = this.minds.get(id) ?? this.fetch(id);
    if (!m) return;
    this.interrupt(m); m.perch = null; m.claim = null; m.nav = null;
    Object.assign(m.actor, { house, x: p.x, y: p.y, z: p.z, ...(heading === undefined ? {} : { heading }) });
  }
  flagOf(house: Id): FlagId { return this.flags.get(house)?.flag ?? readFlag(this.game.store.state, house).flag; }
  flagReason(house: Id): string { return this.flags.get(house)?.why ?? readFlag(this.game.store.state, house).why; }
}
