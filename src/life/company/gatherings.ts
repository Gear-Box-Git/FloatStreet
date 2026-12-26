/**
 * Tea, supper, parties, stories and music at the player's house, from the asking to the washing up.
 *
 * The plan lives in the save. Everything people do for it comes from one question asked whenever they are
 * free: "what now?" (`must`, below). So a gathering carries on by itself after a reload, a nap, a tow, a
 * wall being moved, or somebody being sent to look at a plant half way through.
 */
import type { GameState, Id, Resident } from '@/core/types';
import { items } from '@/data/defs';
import { hash } from '@/core/util';
import { isForeign } from '@/net/doc';
import { bond, chat, exchange, greetingFor, pickTopic, potter, tableSeats, taken, useItem, usesHere } from '@/sim/acts';
import { bedtime, goHome } from '@/sim/brain';
import { dayName, tideName, within } from '@/sim/clock';
import { rowBetween, rowsOf } from '@/sim/feelings';
import { jettyEnd, quayEnd } from '@/sim/gangway';
import { angleTo, houseOf, navFor, resident, turnGap, type Ctx, type Mind, type Script } from '@/sim/mind';
import { face, freeSpot, standUp, turnTowards, wait, walkTo } from '@/sim/moves';
import { onFoot } from '@/sim/places';
import { goRound, meet, worksDuring } from '@/sim/street';
import type { Occasion } from '../contracts';
import type { Note, Plan } from './contracts';
import { ARRIVE, ARRIVE_ANY, CAKES, CALL, DISHES, FAREWELL, FAREWELL_ANY, HUMMING, NAMES, NO, ODD, pickOwn, STORIES, TABLE, WELCOME } from './words';
import { venueOf, type Venue } from './venue';

const KEY = 'gather.', NOTE = 'gather.note';
/** Minutes each kind lasts, and when it may start, in minutes of the day. */
export const LASTS: Record<Occasion, number> = { tea: 80, supper: 130, party: 160, story: 95, music: 110 };
export const STARTS: Record<Occasion, number[]> = { tea: [570, 660, 810, 960], supper: [1020, 1150, 1265], party: [840, 1000, 1150, 1265], story: [840, 1000, 1150, 1265], music: [840, 1000, 1150, 1265] };
/** The household starts getting ready this long before. */
const READY = 75;
const WALK = 1.35;
const EATS = new Set<Occasion>(['tea', 'supper', 'party']);
/** When the cooking starts, in minutes from the hour people were asked for. */
const DUE = (kind: Occasion): number => (kind === 'supper' ? -66 : -40);

type Phase = 'before' | 'arrive' | 'table' | 'main' | 'after' | 'over';
/** What need not be saved, because it can be worked out again. */
interface Live { sent: Set<Id>; tries: Map<Id, number>; left: Set<Id>; checked: boolean; cooking: Id | null; ready: Set<string>; talked: number; teller: Id | null; tale: number; told: Set<string>; laugh: number; talkers: Map<string, number>; warm: number }
const fresh = (): Live => ({ sent: new Set(), tries: new Map(), left: new Set(), checked: false, cooking: null, ready: new Set(), talked: 0, teller: null, tale: 0, told: new Set(), laugh: 0, talkers: new Map(), warm: 0 });

const parsed = new Map<string, unknown>();
/** The save holds text; reading it is done once for each text. */
function read<T>(v: unknown): T | null {
  if (typeof v !== 'string') return null;
  if (!parsed.has(v)) { if (parsed.size > 40) parsed.clear(); try { parsed.set(v, JSON.parse(v)); } catch { parsed.set(v, null); } }
  return parsed.get(v) as T | null;
}
export function plansIn(s: Readonly<GameState>): Plan[] {
  const out: Plan[] = [];
  for (const [k, v] of Object.entries(s.facts)) if (k.startsWith(KEY) && k !== NOTE) { const p = read<Plan>(v); if (p && s.houses[p.house] && NAMES[p.kind] && Array.isArray(p.coming) && Array.isArray(p.came)) out.push(p); }
  return out.sort((a, b) => a.day - b.day || a.from - b.from);
}
export const noteIn = (s: Readonly<GameState>): Note | null => read<Note>(s.facts[NOTE]);
export const among = (names: string[]): string => (names.length < 2 ? names[0] ?? 'nobody' : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

const musical = (r: Resident): boolean => r.quirks.includes('whistler') || /music|sing|piano|fiddle|guitar|accordion/i.test(`${r.hobby ?? ''} ${r.job ?? ''}`);
const cooks = (r: Resident): number => (/cook|bak|chef/i.test(`${r.hobby ?? ''} ${r.job ?? ''}`) ? 3 : 0) + (r.quirks.includes('cake-maker') ? 2 : 0) + (r.quirks.includes('host') ? 1 : 0) - (r.body.age === 'child' ? 9 : 0);
const tells = (r: Resident): number => (r.quirks.includes('storyteller') ? 5 : 0) + (r.quirks.includes('fish-tales') ? 4 : 0) + (r.quirks.includes('show-off') ? 3 : 0) + (r.quirks.includes('bookish') ? 2 : 0) + (STORIES.some((s) => s.who === r.id) ? 1 : 0) - (r.body.age === 'child' ? 3 : 0);

export class Gatherings {
  private live = new Map<Id, Live>();
  constructor(private c: Ctx, private changed: () => void) {}
  private get s(): Readonly<GameState> { return this.c.game.store.state; }
  plans(): Plan[] { return plansIn(this.s); }
  private of(g: Plan): Live { let l = this.live.get(g.id); if (!l) this.live.set(g.id, (l = fresh())); return l; }
  /** Change the plan in the save. Always starts from what is there now, since several people may be writing in one minute. */
  private keep(id: Id, change: (p: Plan) => void): Plan | null {
    const now = this.plans().find((p) => p.id === id);
    if (!now) return null;
    const next = structuredClone(now);
    change(next);
    this.c.game.store.dispatch('gathering.set', { plan: next });
    this.changed();
    return next;
  }
  forget(): void { this.live.clear(); }

  /* ---------- Asking ---------- */
  family(house: Id): Resident[] { return Object.values(this.s.residents).filter((r) => r.home === house && !isForeign(r.id)); }
  /** Why someone could not come at that hour, as a key into NO, or null. */
  excuse(id: Id, day: number, from: number, to: number): { why: keyof typeof NO; name?: string } | null {
    const s = this.s, r = s.residents[id], c = this.c;
    if (isForeign(id)) return { why: 'moored' };
    if (!r) return null;
    for (const f of this.family(s.player.house)) if (rowBetween(s, id, f.id)) return { why: 'huff', name: f.name };
    const m = c.minds.get(id), [bed, up] = m ? bedtime(c, m) : [1350, 420];
    if (from > 1200 && r.body.age === 'child') return { why: 'bedtime' };
    if (within(from, bed, up + 25)) return from < 720 ? { why: 'lie' } : { why: 'early' };
    if (bed > 720 && from > bed - 45) return { why: 'early' };
    if (worksDuring(s, id, day, from - 20, Math.min(to, from + 70))) return { why: 'shift' };
    return null;
  }

  /* ---------- Where everyone has got to ---------- */
  private at(g: Plan): number { const k = this.s.clock; return (k.day - g.day) * 1440 + k.minute - g.from; }
  private isHere(g: Plan, id: Id): boolean { return this.c.minds.get(id)?.actor.house === g.house; }
  /** Everybody taking part: those who live here and those who have arrived. */
  private guests(g: Plan): Mind[] { return g.coming.map((id) => this.c.minds.get(id)).filter((m): m is Mind => !!m && m.actor.house === g.house && g.came.includes(m.id) && !this.of(g).left.has(m.id)); }
  private hosts(g: Plan): Mind[] { return this.family(g.house).map((r) => this.c.minds.get(r.id)).filter((m): m is Mind => !!m && m.actor.house === g.house); }
  present(g: Plan): Mind[] { return [...this.hosts(g), ...this.guests(g)]; }
  /** On their way and not yet here. */
  awaited(g: Plan): Id[] { return g.coming.filter((id) => !g.came.includes(id)); }
  venue(g: Plan): Venue | null { const h = this.s.houses[g.house]; return h ? venueOf(h, [...g.coming, ...this.family(g.house).map((r) => r.id)].some((id) => this.c.minds.get(id)?.wheels)) : null; }
  phase(g: Plan): Phase {
    const e = this.at(g), waiting = this.awaited(g).length > 0;
    if (g.state === 'over' || e >= g.to - g.from) return 'over';
    if (e < 0) return 'before';
    const [start, stop] = { tea: [8, 58], supper: [16, 78], party: [6, 145], story: [10, 80], music: [10, 95] }[g.kind];
    // Nobody starts without a friend who is nearly at the door, or before the pot is off the cooker.
    if (e < start || (e < start + 22 && (waiting || (g.kind === 'supper' && this.of(g).cooking && !g.dish)))) return 'arrive';
    if (e >= stop) return 'after';
    return g.kind === 'tea' || g.kind === 'supper' ? 'table' : 'main';
  }

  /** How far on it is by now, for someone half way through doing something. */
  private now(g: Plan): Phase { const p = this.plans().find((x) => x.id === g.id); return p ? this.phase(p) : 'over'; }

  /* ---------- Once a game minute ---------- */
  minute(): void {
    const c = this.c;
    for (let g of this.plans()) {
      const l = this.of(g), e = this.at(g), long = g.to - g.from;
      // A day that went by without anybody noticing. Nobody is cross.
      if (g.state !== 'over' && e > long + 60) { c.game.store.dispatch('gathering.drop', { id: g.id }); this.live.delete(g.id); this.changed(); continue; }
      if (g.state === 'over') { if (e > long + 90 || (e > long + 4 && !this.guests(g).length)) { c.game.store.dispatch('gathering.drop', { id: g.id }); this.live.delete(g.id); this.changed(); } continue; }
      if (g.house !== this.s.player.house) { c.game.store.dispatch('gathering.drop', { id: g.id }); this.changed(); continue; }
      if (e >= -100 && !l.checked) { l.checked = true; g = this.askAgain(g); }
      // Nobody spoils their appetite.
      if (g.kind === 'supper' && e > -110) for (const id of [...g.coming, ...this.family(g.house).map((r) => r.id)]) { const m = c.minds.get(id); if (m) m.done.supper = g.day; }
      this.send(g, l, e);
      // Somebody has to put the book down in the end.
      if (EATS.has(g.kind) && !g.dish && !l.cooking && e > DUE(g.kind) + 14 && e < 0) {
        const m = this.cookFor(g, (o) => !o.chat && !o.asleep);
        if (m) { l.cooking = m.id; const g2 = g; c.start(m, (function* (this: Gatherings): Script { yield* standUp(c, m); return yield* this.cook(m, g2, l); }).call(this)); }
      }
      // Nobody should be asleep or in the bath when the first guest knocks.
      if (e >= -5 && e < long) for (const m of this.hosts(g)) if (m.kind !== 'order' && !m.actor.held && l.cooking !== m.id && (m.asleep || (m.actor.using && e < 2 && !l.ready.has(`up:${m.id}`)))) { l.ready.add(`up:${m.id}`); c.start(m, standUp(c, m)); }
      if (g.state === 'planned' && e >= 0) {
        g = this.keep(g.id, (p) => { p.state = 'on'; }) ?? g;
        c.game.bus.emit('gathering.start', { id: g.id, kind: g.kind });
      }
      if (g.state === 'on' && this.phase(g) === 'table') {
        if (!l.ready.has('called')) this.call(g, l);
        this.tableTalk(g, l);
      }
      if (e >= long) this.finish(g);
    }
  }
  /** Things may have changed since they said yes. */
  private askAgain(g: Plan): Plan {
    const no: Record<Id, string> = {}, coming = g.guests.filter((id) => { const x = this.excuse(id, g.day, g.from, g.to); if (x) no[id] = this.sayNo(x, id); return !x; });
    if (coming.length === g.coming.length && coming.every((id) => g.coming.includes(id))) return g;
    return this.keep(g.id, (p) => { p.coming = coming; p.no = no; }) ?? g;
  }
  sayNo(x: { why: keyof typeof NO; name?: string }, id: Id): string { const l = NO[x.why]; return l[(hash(`${id} ${x.why} ${this.s.clock.day}`) >>> 3) % l.length].replaceAll('{name}', x.name ?? 'them'); }

  /** Guests set off in time for the walk, a little apart. */
  private send(g: Plan, l: Live, e: number): void {
    const c = this.c, h = houseOf(c, g.house)!, tow = c.game.services.find('moorings')?.towing();
    if (tow?.house === g.house || e > g.to - g.from - 25) return;
    for (const [i, id] of g.coming.entries()) {
      if (g.came.includes(id) || l.sent.has(id) || this.s.facts[`visit.${id}`]) continue;
      let m = c.minds.get(id);
      const from = m?.actor.house ? jettyEnd(houseOf(c, m.actor.house)!) : m ? m.actor : houseOf(c, resident(c, id)?.home ?? null) ? jettyEnd(houseOf(c, resident(c, id)!.home)!) : quayEnd(id);
      // Down their own stairs, along the jetty and up ours; wheels take the long way round.
      const own = m?.actor.house ? (m.wheels ? 17 : 9) : 0;
      const late = e - (i * 4 - 8 - own - onFoot(from, jettyEnd(h)) / WALK);
      // They finish what they were saying first, but not everything they were going to say.
      if (late < 0 || (m && (m.kind === 'order' || m.actor.held || (m.chat && late < 5)))) continue;
      if (!m) { if (c.absent(id) || !meet(c, id)) continue; m = c.appear(id, quayEnd(id)) ?? undefined; }
      if (!m) continue;
      l.sent.add(id);
      c.interrupt(m);
      const g2 = g, who = m;
      c.start(who, (function* (this: Gatherings): Script { return (yield* this.comeOver(who, g2)); }).call(this));
    }
  }
  private *comeOver(m: Mind, g: Plan): Script {
    m.visit = { house: g.house, until: g.day * 1440 + g.to + 40, act: 'gathering' };
    m.actor.doing = `On the way ${NAMES[g.kind].at}`;
    const l = this.of(g);
    l.tries.set(m.id, (l.tries.get(m.id) ?? 0) + 1);
    if (!navOfHouse(this.c, g.house)?.landing(m.wheels)) {
      // Something large is standing where the gangway lands.
      yield* wait(20);
      if (!navOfHouse(this.c, g.house)?.landing(m.wheels)) { this.turnBack(g, m, NO.way[0]); return true; }
    }
    return yield* goRound(this.c, m, g.house, WALK);
  }
  private turnBack(g: Plan, m: Mind, says: string): void {
    this.c.says(m.id, says); m.visit = null;
    this.keep(g.id, (p) => { p.coming = p.coming.filter((x) => x !== m.id); p.no[m.id] = says; });
  }

  /* ---------- What now? ---------- */
  must(m: Mind): Script | null {
    const c = this.c;
    for (const g of this.plans()) {
      const home = resident(c, m.id)?.home === g.house, l = this.of(g), e = this.at(g), here = m.actor.house === g.house;
      if (home) {
        if (g.state === 'over' || e < -READY || isForeign(m.id)) continue;
        if (!here) return e > -READY + 15 && m.kind === 'auto' ? goHome(c, m) : null;
        if (m.visit) m.visit = null;
        const job = e < 25 ? this.prepare(m, g, l, e) : null;
        if (job) return job;
        if (e < 0) continue;
        return this.takePart(m, g, l);
      }
      if (!g.coming.includes(m.id)) continue;
      if (g.state === 'over') { if (here && !l.left.has(m.id)) return this.farewell(m, g, l); continue; }
      if (!here) {
        if (!l.sent.has(m.id)) continue;
        if ((l.tries.get(m.id) ?? 0) >= 4) { this.turnBack(g, m, NO.way[0]); continue; }
        return this.comeOver(m, g);
      }
      l.sent.add(m.id);
      m.visit = { house: g.house, until: g.day * 1440 + g.to + 40, act: 'gathering' };
      const [bed, up] = bedtime(c, m);
      if ((within(c.minute(), bed, up) && (c.minute() - bed + 1440) % 1440 > 55) || resident(c, m.id)!.needs.rest < 10) return this.farewell(m, g, l);
      if (!g.came.includes(m.id)) return this.arrive(m, g);
      return this.takePart(m, g, l);
    }
    return null;
  }

  /** The best cook in the house who could start now. */
  private cookFor(g: Plan, free: (m: Mind) => boolean = () => true): Mind | undefined {
    const c = this.c;
    return this.hosts(g).filter((o) => !o.actor.held && o.kind !== 'order' && free(o)).sort((a, b) => cooks(resident(c, b.id)!) - cooks(resident(c, a.id)!) || (a.id < b.id ? -1 : 1))[0];
  }
  /** Before anyone comes: somebody cooks, somebody sees to the table, and somebody sweeps where it was already clean. */
  private prepare(m: Mind, g: Plan, l: Live, e: number): Script | null {
    const c = this.c, v = this.venue(g);
    if (EATS.has(g.kind) && !g.dish && (!l.cooking || !c.minds.has(l.cooking)) && e > DUE(g.kind) && (this.cookFor(g) === m || (e > DUE(g.kind) + 8 && resident(c, m.id)!.body.age !== 'child'))) { l.cooking = m.id; return this.cook(m, g, l); }
    if (e < -30 || e >= 0) return null;
    if (!l.ready.has('table') && (g.kind === 'supper' || g.kind === 'tea')) {
      const lay = usesHere(c, m, (u) => u.id === 'lay')[0];
      l.ready.add('table');
      if (lay && v?.table) return useItem(c, m, lay.it.id, lay.use.id, { minutes: 12, doing: 'Laying the table, twice' });
    }
    if (!l.ready.has('sweep')) { l.ready.add('sweep'); return potter(c, m, { doing: `Getting the ${v?.floor.name ?? 'deck'} ready`, anim: 'work-hands', minutes: 12, where: 'deck', gives: { purpose: 16 }, says: ['It was clean. Now it’s clean on purpose.', 'If anybody asks, it always looks like this.'] }); }
    return null;
  }
  private *cook(m: Mind, g: Plan, l: Live): Script {
    const c = this.c, r = resident(c, m.id)!, n = g.coming.length + this.family(g.house).length, one = <T,>(x: T[]) => x[Math.floor(c.rand() * x.length)];
    const own = DISHES.filter((d) => d.who === r.id || (d.quirk && r.quirks.includes(d.quirk))), dish = g.kind === 'supper' ? one((own.length && c.rand() < 0.7 ? one(own) : DISHES.at(-1)!).names) : one(CAKES);
    let done = false;
    try {
      for (const u of usesHere(c, m, (x) => x.anim === 'cook').sort((a, b) => Number(b.use.id === 'cook') - Number(a.use.id === 'cook'))) {
        if (yield* useItem(c, m, u.it.id, u.use.id, { busy: true, minutes: g.kind === 'supper' ? 34 : 18, doing: g.kind === 'supper' ? `Cooking for ${COUNT[n] ?? n}` : `Baking ${/^a |^toast/.test(dish) ? dish : `some ${dish}`}`, gives: { purpose: 22, company: 6 } })) { done = true; break; }
      }
      return done;
    } finally {
      l.cooking = null;
      // Interrupted half way or with no cooker at all, there is still bread, and nobody minds.
      if (done || this.at(g) > 12) this.keep(g.id, (p) => { p.dish ??= done ? dish : 'sandwiches'; if (done) p.cook ??= m.id; });
    }
  }

  private *arrive(m: Mind, g: Plan): Script {
    const c = this.c, nav = navFor(c, m), v = this.venue(g);
    this.keep(g.id, (p) => { if (!p.came.includes(m.id)) p.came.push(m.id); });
    m.gain = { company: 20 };
    c.says(m.id, c.rand() < 0.75 ? this.any(pickOwn(ARRIVE, m.id, ARRIVE_ANY)) : greetingFor(c, m.id), 'happy');
    // Clear of the gangway first, for whoever is behind.
    const to = v && this.heart(g, v), p = to && nav && freeSpot(c, m, { x: nav.gangway.x + (to.x - nav.gangway.x) * 0.55, z: nav.gangway.z + (to.z - nav.gangway.z) * 0.55, y: 0 }, 2.4, (x, z) => !nav.wayAt(x, z) && Math.hypot(x - nav.gangway.x, z - nav.gangway.z) > 1.3);
    if (p) yield* walkTo(c, m, p);
    const host = this.hosts(g).filter((o) => !o.chat && !o.asleep && !o.actor.held && o.kind === 'auto').sort((a, b) => far(a, m) - far(b, m))[0];
    if (host) {
      yield* face(m, angleTo(m.actor, host.actor));
      m.actor.anim = 'wave'; m.actor.doing = 'Saying hello';
      yield* wait(1.6);
      c.says(host.id, this.any(WELCOME), 'happy');
      if (!host.perch && !host.moving && Math.abs(turnGap(host.actor.heading, angleTo(host.actor, m.actor))) < 2) host.actor.anim = 'wave';
      yield* wait(2.4);
      if (host.actor.anim === 'wave') host.actor.anim = 'idle';
    }
    m.actor.anim = 'idle'; m.gain = {};
    return true;
  }
  private *farewell(m: Mind, g: Plan, l: Live): Script {
    const c = this.c, n = l.left.size;
    l.left.add(m.id);
    m.actor.doing = 'Saying goodbye to everyone twice';
    yield* standUp(c, m);
    // Leave one at a time, or the gangway turns into a second party.
    m.gain = { company: 14 }; m.actor.anim = 'idle';
    yield* wait(2 + n * 7);
    const host = this.hosts(g).filter((o) => !o.asleep).sort((a, b) => far(a, m) - far(b, m))[0];
    if (host) yield* face(m, angleTo(m.actor, host.actor));
    m.actor.anim = 'wave'; c.says(m.id, this.any(pickOwn(FAREWELL, m.id, FAREWELL_ANY)), 'happy');
    yield* wait(2.6);
    m.gain = {};
    const ok = yield* goHome(c, m);
    if (!ok) l.left.delete(m.id);
    return ok;
  }
  private any<T>(l: readonly T[]): T { return l[Math.floor(this.c.rand() * l.length)]; }

  private takePart(m: Mind, g: Plan, l: Live): Script | null {
    switch (this.phase(g)) {
      case 'arrive': return this.mingle(m, g, l);
      case 'table': return this.sitAndEat(m, g);
      case 'main': return g.kind === 'party' ? this.party(m, g, l) : g.kind === 'story' ? this.listen(m, g, l) : this.sing(m, g, l);
      case 'after': return m.id === this.hosts(g)[0]?.id && g.dish && !l.ready.has('washing') ? this.washUp(m, g, l) : g.kind === 'music' && this.c.rand() < 0.5 ? this.dance(m, g) : this.mingle(m, g, l);
      default: return null;
    }
  }
  private *washUp(m: Mind, g: Plan, l: Live): Script {
    l.ready.add('washing');
    const sink = usesHere(this.c, m, (u, it) => u.anim === 'wash' && items.find(it.def)?.category === 'kitchen')[0];
    if (sink) yield* useItem(this.c, m, sink.it.id, sink.use.id, { minutes: 11, doing: `Washing up after ${COUNT[this.present(g).length] ?? 'everyone'}`, gives: { purpose: 14, company: 8 } });
    return true;
  }

  /* ---------- Things people do there ---------- */
  /** Talk to somebody new, or stand about with something warm. */
  private *mingle(m: Mind, g: Plan, l: Live): Script {
    // A wave may have held them up since this was decided, and supper called meanwhile.
    if (this.now(g) === 'table') return true;
    const c = this.c, s = this.s, around = this.present(g).filter((o) => o !== m && !o.chat && !o.asleep && !o.actor.held && o.kind === 'auto' && o.light);
    // A quarrel between two guests does not often last past the second slice.
    const row = rowsOf(s, m.id)[0], foe = row && around.find((o) => o.id === row.a || o.id === row.b);
    if (foe && this.at(g) > 30) {
      if (yield* chat(c, m, foe.id)) this.tell(g, `made-up:${m.id}:${foe.id}`);
      return true;
    }
    const pick = around.filter((o) => !rowBetween(s, m.id, o.id)).map((o) => ({ o, w: c.rand() * 60 - (c.now() - (m.recent.get(`with:${o.id}`) ?? -999) < 40 ? 80 : 0) - far(o, m) * 2 + Math.max(0, s.residents[m.id].bonds[o.id]?.love ?? 0) / 2 })).sort((a, b) => b.w - a.w)[0];
    if (pick && pick.w > -30 && c.rand() < 0.7 && (yield* chat(c, m, pick.o.id))) return true;
    const v = this.venue(g), nav = navFor(c, m);
    if (!v || !nav) return false;
    const seat = c.rand() < 0.4 ? usesHere(c, m, (u, it) => u.anim === 'sit-relax' && items.find(it.def)?.category === 'seating' && this.reaches(m, it.at.kind === 'room' ? it.at.id : null))[0] : undefined;
    if (seat && !m.wheels) { yield* useItem(c, m, seat.it.id, seat.use.id, { until: ((end: number, was: Phase) => () => c.now() > end || this.now(g) !== was)(c.now() + 14, this.phase(g)), going: 'Off to sit down with a cup', doing: 'Sitting down with a full cup', gives: { rest: 12, company: 14 } }); return true; }
    const by = this.heart(g, v), p = freeSpot(c, m, { x: by.x + (c.rand() - 0.5) * 3.4, z: by.z + (c.rand() - 0.5) * 2.8, y: by.y }, 2, (x, z) => !nav.wayAt(x, z));
    if (p) yield* walkTo(c, m, p);
    const o = around[Math.floor(c.rand() * around.length)];
    yield* face(m, o ? angleTo(m.actor, o.actor) : angleTo(m.actor, v.floor));
    m.actor.anim = 'drink'; m.actor.doing = this.any(['Holding a warm mug with both hands', 'Admiring the biscuits', 'Between conversations', 'Listening to three things at once']); m.gain = { company: 16, rest: 5 };
    try { yield* wait(5 + c.rand() * 5); } finally { m.gain = {}; m.actor.anim = 'idle'; }
    return true;
  }
  /** Where people gather: round the table if there is food coming, and on the open floor otherwise. */
  private heart(g: Plan, v: Venue): { x: number; z: number; y: number } {
    if ((g.kind !== 'supper' && g.kind !== 'tea') || !v.table) return v.floor;
    return this.board(g, v) ?? v.floor;
  }
  /** The largest table in the room where they eat. */
  private board(g: Plan, v: Venue) {
    const h = v.table ? houseOf(this.c, g.house) : undefined;
    return h && Object.values(h.items).filter((i) => items.find(i.def)?.category === 'tables' && i.at.kind === 'room' && i.at.id === v.table).map((i) => v.nav.boxes.get(i.id)).filter((b) => b !== undefined).sort((a, b) => b.w * b.d - a.w * a.d)[0];
  }
  private reaches(m: Mind, room: Id | null): boolean {
    const nav = navFor(this.c, m), here = nav?.nearest(m.perch ?? m.actor, m.wheels, 1.2);
    return !!nav && !!here && (!room || nav.roomReachable(room, nav.areaOf(here, m.wheels), m.wheels));
  }
  private *sitAndEat(m: Mind, g: Plan): Script {
    const c = this.c, v = this.venue(g), tea = g.kind === 'tea', on = () => this.now(g) !== 'table';
    const food = g.dish ?? (tea ? 'cake' : 'supper'), doing = tea ? `Having tea and ${food}` : `Having ${food}`, gives = { rest: 16, company: 24 };
    if (!v) return false;
    if (v.table === null && v.shut && !g.out) this.keep(g.id, (p) => { p.out = true; });
    const chairs = tableSeats(c, m).filter(({ it }) => items.find(it.def)?.category === 'seating' && (it.at.kind === 'room' ? it.at.id : null) === v.table && this.reaches(m, v.table));
    const soft = tea || !chairs.length ? usesHere(c, m, (u, it) => u.anim === 'sit-relax' && items.find(it.def)?.category === 'seating' && this.reaches(m, it.at.kind === 'room' ? it.at.id : null) && (v.table !== null || !v.shut || (it.at.kind === 'room' ? it.at.id : null) === v.floor.room)) : [];
    // A wheelchair brings its own seat, so leave the chairs for those who need one.
    if (!m.wheels) for (const s of (tea ? [...chairs.slice(0, 2), ...soft, ...chairs.slice(2)] : [...chairs, ...soft]).slice(0, 10)) if (!taken(c, m, s.it.id, s.it.def, s.use) && (yield* useItem(c, m, s.it.id, s.use.id, { until: on, anim: tea ? 'drink' : 'eat', going: tea ? 'Finding a seat, cup first' : 'Finding a place at the table', doing, gives }))) return true;
    // No chair left: a place by the table, plate in hand.
    const table = this.board(g, v);
    const by = table ?? v.floor, turn = c.rand() * Math.PI * 2, p = freeSpot(c, m, { x: by.x + Math.sin(turn) * 1.2, z: by.z + Math.cos(turn) * 1.2, y: table ? table.y : v.floor.y }, 2.6, (x, z) => { const d = Math.hypot(x - by.x, z - by.z); return d > 0.8 && !v.nav.wayAt(x, z) && (!!table || !!v.floor.room || !v.nav.roomAt(x, z)); });
    m.actor.doing = v.shut ? 'Carrying a plate out to the deck' : 'Looking for a place to put a plate';
    if (p) yield* walkTo(c, m, p);
    yield* face(m, angleTo(m.actor, by));
    m.gain = { ...gives, rest: 8 }; m.light = false; m.actor.doing = m.wheels ? doing : tea ? doing : `${doing}, standing up`;
    try { while (!on()) { m.actor.anim = tea ? 'drink' : 'eat'; yield* wait(4, () => { if (!m.chat && m.actor.anim === 'idle') m.actor.anim = tea ? 'drink' : 'eat'; }); } } finally { m.gain = {}; m.light = true; m.actor.anim = 'idle'; }
    return true;
  }
  /** "It's ready." The only sentence that can end a conversation. */
  private call(g: Plan, l: Live): void {
    const c = this.c, by = (g.cook && this.hosts(g).find((m) => m.id === g.cook)) || this.hosts(g)[0];
    l.ready.add('called');
    if (!by) return;
    c.says(by.id, this.any(CALL[g.kind === 'tea' ? 'tea' : 'supper']), 'happy');
    for (const m of this.present(g)) if (m.chat && m.kind === 'auto' && !m.actor.held) c.interrupt(m);
  }
  /** Talk goes round the table without anybody getting up. */
  private tableTalk(g: Plan, l: Live): void {
    const c = this.c, t = c.now();
    if (t - l.talked < 9) return;
    const at = this.present(g).filter((m) => !m.aside && !m.chat && !m.actor.held && !m.moving && /Having/.test(m.actor.doing) && ['eat', 'drink'].includes(m.actor.anim));
    if (at.length < 2) return;
    l.talked = t + c.rand() * 5;
    const a = at[Math.floor(c.rand() * at.length)], b = at.filter((o) => o !== a && !rowBetween(this.s, a.id, o.id)).sort((x, y) => far(x, a) - far(y, a))[Math.floor(c.rand() * Math.min(3, at.length - 1))];
    if (!b || c.rand() < 0.3) { c.says(a.id, this.any(TABLE), 'happy'); return; }
    const talk = { a: a.id, b: b.id, speaker: null as Id | null, over: false }, still = () => true, was = [a.actor.anim, b.actor.anim];
    a.chat = b.chat = talk;
    const close = () => { talk.over = true; for (const [i, m] of [a, b].entries()) { if (m.chat === talk) m.chat = null; if (['talk', 'listen', 'talk-big', 'laugh'].includes(m.actor.anim)) m.actor.anim = was[i]; } };
    a.aside = (function* (): Script {
      try {
        const said = pickTopic(c, a, b);
        if (said.tiff) return true;
        for (const m of [a, b]) m.recent.set(`topic:${said.id}`, c.now());
        yield* exchange(c, a, b, said, talk, still);
        bond(c, a.id, b.id, 1.5);
        return true;
      } finally { close(); }
    })();
  }

  private party(m: Mind, g: Plan, l: Live): Script {
    const c = this.c, r = c.rand(), keen = m.fx.some((f) => f.likes?.dance) ? 0.2 : 0;
    if (r < 0.58 + keen || c.now() - (m.recent.get('danced') ?? -999) > 45) return this.dance(m, g);
    return this.mingle(m, g, l);
  }
  private *dance(m: Mind, g: Plan): Script {
    const c = this.c, v = this.venue(g), nav = navFor(c, m);
    if (!v?.floor.spots.length || !nav) return false;
    const f = v.floor, spots = [...f.spots].sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z)), n = Math.max(6, this.present(g).length + 3);
    m.actor.doing = 'Off to the dance floor';
    const p = freeSpot(c, m, spots[Math.floor(c.rand() * Math.min(n, spots.length))], 2, (x, z) => !nav.wayAt(x, z));
    if (!p || !(yield* walkTo(c, m, p))) return false;
    m.recent.set('danced', c.now());
    const love = this.present(g).find((o) => o !== m && far(o, m) < 3.4 && (this.s.residents[m.id].bonds[o.id]?.love ?? 0) >= 34);
    m.actor.doing = this.any(['Dancing', 'Dancing like nobody’s moored', 'Doing something with elbows', love ? `Dancing near ${resident(c, love.id)!.name}, by accident` : 'Dancing']); m.gain = { company: 26, purpose: 12, rest: -3 }; m.light = false;
    try {
      for (const end = c.now() + 11 + c.rand() * 9; c.now() < end && this.now(g) !== 'over';) {
        const o = love ?? this.present(g).filter((q) => q !== m && q.actor.anim === 'dance').sort((a, b) => far(a, m) - far(b, m))[0], to = o && c.rand() < 0.75 ? angleTo(m.actor, o.actor) : angleTo(m.actor, f) + (c.rand() - 0.5);
        m.actor.anim = c.rand() < 0.12 ? 'cheer' : 'dance';
        yield* wait(m.actor.anim === 'cheer' ? 1.8 : 4 + c.rand() * 3, (dt) => { turnTowards(m, to, dt, 2.2); });
      }
      return true;
    } finally { m.gain = {}; m.light = true; m.actor.anim = 'idle'; }
  }

  /** A half circle in front of whoever has the floor. */
  private *settleRound(m: Mind, g: Plan, lead: Mind): Script {
    const c = this.c, nav = navFor(c, m), v = this.venue(g);
    if (!nav || !v) return false;
    const others = this.present(g).filter((o) => o !== lead).map((o) => o.id).sort(), k = Math.max(0, others.indexOf(m.id)), across = others.length > 1 ? k / (others.length - 1) - 0.5 : 0, turn = lead.actor.heading + across * 2.5, reach = 1.9 + (k % 2) * 0.75;
    const p = freeSpot(c, m, { x: lead.actor.x + Math.sin(turn) * reach, z: lead.actor.z + Math.cos(turn) * reach, y: lead.actor.y }, 2.2, (x, z) => { const d = Math.hypot(x - lead.actor.x, z - lead.actor.z); return d > 1.3 && d < 4 && !nav.wayAt(x, z) && nav.openLine({ x, z, y: lead.actor.y }, lead.actor); });
    if (!p || !(yield* walkTo(c, m, p))) return false;
    yield* face(m, angleTo(m.actor, lead.actor));
    return true;
  }
  /** Take the floor: the clear spot at the back of it, facing everybody. */
  private *takeFloor(m: Mind, g: Plan): Script {
    const c = this.c, v = this.venue(g), nav = navFor(c, m);
    if (!v || !nav) return false;
    const p = freeSpot(c, m, { x: v.floor.x, z: v.floor.z - 1.1, y: v.floor.y }, 2.4, (x, z) => !nav.wayAt(x, z)) ?? freeSpot(c, m, v.floor);
    if (p) yield* walkTo(c, m, p);
    yield* face(m, angleTo(m.actor, { x: v.floor.x, z: v.floor.z + 1.5 }));
    return true;
  }
  private lead(g: Plan, l: Live, score: (r: Resident) => number): Mind | undefined {
    const now = l.teller ? this.c.minds.get(l.teller) : undefined;
    if (now && this.isHere(g, now.id) && !now.actor.held && now.kind === 'auto') return now;
    const next = this.present(g).filter((m) => !m.actor.held && m.kind === 'auto' && !m.asleep).map((m) => ({ m, w: score(resident(this.c, m.id)!) - (l.told.has(m.id) ? 8 : 0) })).sort((a, b) => b.w - a.w || (a.m.id < b.m.id ? -1 : 1))[0]?.m;
    l.teller = next?.id ?? null;
    return next;
  }
  private *listen(m: Mind, g: Plan, l: Live): Script {
    const c = this.c, lead = this.lead(g, l, tells);
    if (!lead) return false;
    if (lead === m) {
      const r = resident(c, m.id)!, all = STORIES.filter((s) => !l.told.has(s.name)), story = all.find((s) => s.who === m.id) ?? all.find((s) => s.quirk && r.quirks.includes(s.quirk)) ?? all.find((s) => !s.who && !s.quirk) ?? all[0] ?? STORIES[0];
      l.told.add(story.name); l.told.add(m.id);
      m.actor.doing = 'Clearing a throat';
      yield* this.takeFloor(m, g);
      m.light = false; m.gain = { company: 22, purpose: 24 };
      try {
        yield* wait(6);
        m.actor.doing = `Telling ${story.name}`;
        for (const [i, line] of story.lines.entries()) {
          m.actor.anim = i % 2 ? 'talk' : 'talk-big'; c.says(m.id, line, i === story.lines.length - 1 ? 'happy' : undefined);
          yield* wait(3.2 + line.length * 0.07);
          if (i > 1 && i % 2 === 1) { l.laugh = c.now(); yield* wait(1.6); }
        }
        l.laugh = c.now(); m.actor.anim = 'laugh'; this.tell(g, `story:${m.id}:${story.name}`);
        yield* wait(4);
      } finally { m.light = true; m.gain = {}; m.actor.anim = 'idle'; if (l.teller === m.id) l.teller = null; }
      return true;
    }
    if (!(yield* this.settleRound(m, g, lead))) return yield* this.mingle(m, g, l);
    m.actor.doing = `Listening to ${resident(c, lead.id)!.name}`; m.light = false; m.gain = { company: 22, rest: 6 };
    try {
      while (l.teller === lead.id && this.now(g) === 'main' && lead.actor.house === g.house && lead.kind === 'auto' && !lead.actor.held) { m.actor.anim = c.now() - l.laugh < 2.4 ? 'laugh' : 'listen'; yield* wait(0.5, (dt) => { turnTowards(m, angleTo(m.actor, lead.actor), dt, 3); }); }
      m.actor.anim = 'cheer'; yield* wait(2 + c.rand());
      return true;
    } finally { m.light = true; m.gain = {}; m.actor.anim = 'idle'; }
  }
  private *sing(m: Mind, g: Plan, l: Live): Script {
    const c = this.c, lead = this.lead(g, l, (r) => (musical(r) ? 6 : 0) + (r.quirks.includes('show-off') ? 4 : 0) + (r.quirks.includes('old-salt') ? 2 : 0) + (r.body.age === 'child' ? -1 : 0));
    if (!lead) return false;
    if (lead === m) {
      m.actor.doing = 'Humming to find the note';
      yield* this.takeFloor(m, g);
      m.light = false; m.gain = { company: 22, purpose: 24 };
      try {
        yield* wait(5);
        m.actor.doing = 'Singing the one everybody half knows';
        const from = Math.floor(c.rand() * HUMMING.length);
        for (let i = 0; i < 5; i++) { m.actor.anim = i % 2 ? 'pose' : 'talk-big'; c.says(m.id, HUMMING[(from + i) % HUMMING.length], 'happy'); yield* wait(5.5); }
        l.laugh = c.now(); l.told.add(m.id); this.tell(g, `song:${m.id}`);
        yield* wait(3);
      } finally { m.light = true; m.gain = {}; m.actor.anim = 'idle'; if (l.teller === m.id) l.teller = null; }
      return true;
    }
    if (l.told.size && c.rand() < 0.45) return yield* this.dance(m, g);
    if (!(yield* this.settleRound(m, g, lead))) return yield* this.mingle(m, g, l);
    m.actor.doing = `Listening to ${resident(c, lead.id)!.name} sing`; m.light = false; m.gain = { company: 22, rest: 6 };
    const sway = c.rand() < 0.5 ? 'dance' : 'listen';
    try {
      while (l.teller === lead.id && this.now(g) === 'main' && lead.actor.house === g.house && lead.kind === 'auto' && !lead.actor.held) { m.actor.anim = c.now() - l.laugh < 3 ? 'cheer' : sway; yield* wait(0.5, (dt) => { turnTowards(m, angleTo(m.actor, lead.actor), dt, 3); }); }
      m.actor.anim = 'cheer'; yield* wait(2 + c.rand());
      return true;
    } finally { m.light = true; m.gain = {}; m.actor.anim = 'idle'; }
  }
  private tell(g: Plan, tale: string): void { this.keep(g.id, (p) => { if (p.tales.length < 6 && !p.tales.includes(tale)) p.tales.push(tale); }); }

  /* ---------- Afterwards ---------- */
  private finish(g: Plan): void {
    const c = this.c, { went, note } = this.sumUp(g), people = [...this.family(g.house).map((r) => r.id), ...g.came];
    this.keep(g.id, (p) => { p.state = 'over'; });
    c.game.store.dispatch('gathering.note', { note });
    if (g.came.length) c.game.store.dispatch('gathering.warm', { people, like: 2 + went * 2.5 });
    c.game.store.dispatch('sim.write', { apply: (s) => { for (const id of people) { const r = s.residents[id]; if (r && !isForeign(id)) r.needs.company = Math.min(100, Math.round((r.needs.company + 8) * 10) / 10); } } });
    c.game.bus.emit('gathering.end', { id: g.id, kind: g.kind, went });
    this.changed();
  }
  /** A few warm sentences. What was missing is told as part of the charm, because it was. */
  sumUp(g: Plan): { went: number; note: Note } {
    const s = this.s, v = this.venue(g), name = (id: Id) => s.residents[id]?.name ?? 'someone', came = g.came.filter((id) => s.residents[id]), n = came.length + this.family(g.house).length, rnd = (salt: string, of: number) => (hash(`${g.id} ${salt}`) >>> 2) % of;
    const title = `${dayName(g.day)}, ${tideName(g.from)}`, wrap = (text: string, went: number) => ({ went, note: { id: g.id, kind: g.kind, day: g.day, title, text, seen: false } });
    if (!came.length || !v) return wrap(`Nobody could get away in the end, so it was ${NAMES[g.kind].of} for the household. There was a great deal of cake. It was, quietly, very nice.`, 0.4);
    const dark = g.to > 1190, seated = g.kind === 'supper' ? v.chairs : v.chairs + v.soft, needSeats = Math.max(1, n - [...came, ...this.family(g.house).map((r) => r.id)].filter((id) => c0(this.c, id)).length);
    const parts: { v: number; good: string; bad: string; weight: number; short?: boolean }[] = [];
    const eats = g.kind !== 'story' && g.kind !== 'music';
    if (g.kind !== 'party') parts.push({ v: Math.min(1, seated / needSeats), short: seated < needSeats, weight: 2, good: 'Everybody had somewhere to sit, and some people had two places.', bad: `There ${seated === 1 ? 'was one chair' : seated ? `were ${COUNT[seated] ?? seated} chairs` : 'were no chairs'} between ${COUNT[n] ?? n} of them, so sitting became a thing you took turns at, like whist.` });
    if (eats) parts.push({ v: g.cook ? 1 : 0.35, weight: 2, good: g.cook && g.dish ? `${name(g.cook)} made ${g.dish.replace(`${name(g.cook)}’s `, 'the ')}, and there was none left to argue about.` : '', bad: 'Nobody got as far as the cooker, so it was sandwiches, and the sandwiches were praised.' });
    if (g.kind === 'party' || g.kind === 'music') parts.push({ v: Math.min(1, v.floor.spots.length / (n * 1.6)), weight: 2, good: `There was room to dance on the ${v.floor.name}, so people did, including some who had said they wouldn’t.`, bad: `The ${v.floor.name} was a tight fit, so everybody danced the same dance, because they had to.` });
    if (dark) parts.push({ v: Math.min(1, v.lamps / 3), weight: 1.2, good: 'With the lamps lit, the whole house looked like somewhere you would row towards.', bad: 'It got dark and nobody wanted to be the one to say so. A lamp or two would not go amiss. Nor would the moon, which came.' });
    parts.push({ v: Math.min(1, v.trimmings / 9), weight: 1, good: 'Several people said how nice the place looked, and one of them moved a plant to prove it.', bad: 'The walls are a bit bare, which left everybody free to look at each other.' });
    if (g.out) parts.push({ v: 1, weight: 3, good: `Not everyone could get up the steps, so it all came out on deck, where it had wanted to be all along.`, bad: '' });
    const mood = came.reduce((t, id) => t + (s.residents[id].needs.company + s.residents[id].needs.rest) / 200, 0) / came.length, weight = parts.reduce((t, p) => t + p.weight, 0) + 1.5;
    const went = Math.max(0.3, Math.min(1, (parts.reduce((t, p) => t + p.v * p.weight, 0) + mood * 1.5) / weight));
    const names = came.map(name), open = { tea: `${among(names)} came for tea and stayed for the second pot.`, supper: `${among(names)} came to supper, and the talk went round faster than the salt.`, party: `${among(names)} came to the party, and so did some of the noise from the next jetty.`, story: `${among(names)} came to listen.`, music: `${among(names)} came for the music, and mostly they were it.` }[g.kind];
    const said: string[] = [open], good = parts.filter((p) => p.v >= 0.75 && !p.short && p.good).sort((a, b) => b.weight - a.weight), bad = parts.filter((p) => (p.v < 0.6 || p.short) && p.bad).sort((a, b) => a.v - b.v);
    const story = g.tales.find((t) => t.startsWith('story:'))?.split(':'), song = g.tales.find((t) => t.startsWith('song:'))?.split(':');
    if (story) said.push(`${name(story[1])} told ${story[2]}.`); if (song) said.push(`${name(song[1])} sang, and nobody hid.`);
    if (good[0]) said.push(good[0].good); if (bad[0]) said.push(bad[0].bad); else if (good[1] && said.length < 4) said.push(good[1].good);
    const peace = g.tales.find((t) => t.startsWith('made-up:'))?.split(':');
    if (peace) said.push(`${name(peace[1])} and ${name(peace[2])} made it up by the coats.`);
    const heard = came.filter((id) => id !== story?.[1]), a = heard[rnd('a', heard.length)] ?? came[0], rest = [...came, ...this.family(g.house).map((r) => r.id)].filter((id) => id !== a), b = rest[rnd('b', rest.length)] ?? a, odd = ODD[g.kind].filter((o) => !(g.tales.length && /goat/.test(o) && story?.[2]?.includes('goat')));
    said.push(odd[rnd('odd', odd.length)].replaceAll('{a}', name(a)).replaceAll('{b}', name(b)));
    return wrap(said.join(' '), went);
  }
}
const c0 = (c: Ctx, id: Id): boolean => !!c.minds.get(id)?.wheels;
const far = (a: Mind, b: Mind): number => Math.hypot(a.actor.x - b.actor.x, a.actor.z - b.actor.z);
const navOfHouse = (c: Ctx, id: Id) => { const h = houseOf(c, id); return h ? venueOf(h, false).nav : null; };
export const COUNT = ['nobody', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];

