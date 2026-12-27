/**
 * Five cats, and what each would rather be doing. Runs with or without anything on screen.
 * The save only holds who trusts whom and where they were; everything else is made up as they go.
 */
import { isWet, weatherAt } from '@/sim/weather';
import type { Draw } from '@/content/cats/cats';
import type { Game } from '@/core/game';
import type { Cat, House, Id } from '@/core/types';
import { hash, rng } from '@/core/util';
import { isForeign } from '@/net/doc';
import type { NavPoint } from '@/sim/contracts';
import { jettyEnd, toWorld } from '@/sim/gangway';
import { angleTo, type Ctx, type Mind, type Script } from '@/sim/mind';
import { navOf } from '@/sim/nav';
import { JETTY_Y } from '@/world/berths';
import type { CatService } from '../contracts';
import { chosenOne, FISH, household } from './contracts';
import { ashore, CAT_PACE, dry, Puss, straight, type CatWorld } from './puss';
import { fit, placesIn, placesOut, restful, type Place } from './places';
import { feedCat, strokeCat } from './people';
import type { CatAnim } from './pose';

const SLICE = 0.1;
/** How pleasant each sort of spot is to begin with. */
const CHARM: Record<Draw, number> = { sun: 10, soft: 9, bed: 7, warm: 7, box: 8, edge: 6, plant: 6, bench: 5, jetty: 4, rail: 3, top: 1, wall: -1 };
/** How awake cats are through the day: up at dawn and dusk, and very little in between. */
export function lively(minute: number, way: string): number {
  const h = minute / 60, bump = (at: number, w: number) => Math.exp(-(((h - at) / w) ** 2)), base = 0.16 + 0.75 * bump(7.4, 2) + 0.8 * bump(18.6, 2.6) + 0.25 * bump(12.5, 1.5);
  return Math.min(1, base * ({ lazy: 0.55, grand: 0.8, bold: 1.15, nosy: 1.15, daft: 1.1, shy: 0.95 }[way] ?? 1) * (h < 5 || h > 22.5 ? 0.5 : 1));
}

interface Wish { score: number; key: string; go: () => Script | null }

export class Herd implements CatService, CatWorld {
  readonly all = new Map<Id, Puss>();
  readonly rand: () => number;
  private last: number | null = null; private loose = new Set<Id>(); private since = { spots: 0, tidy: 0 }; private stale = true; private off: (() => void)[] = [];
  /** The day each cat last met each person, and how often they have stroked it since morning. */
  private met = new Map<string, number>(); private strokes = new Map<string, { day: number; n: number }>(); private quiet = 0; private time = 0;
  /** The view plays these. Nothing here knows about loudspeakers. */
  onSound: ((p: Puss, id: 'meow' | 'purr', volume: number) => void) | null = null;

  constructor(readonly game: Game) {
    this.rand = rng(game.store.state.seed ^ hash('cats'));
    this.off.push(
      game.store.subscribe((_, ch) => { if (ch.type === 'replace') this.stale = true; }),
      game.bus.on('game.loaded', () => { this.stale = true; }),
      game.bus.on('save.before', () => this.saveSpots()),
      game.bus.on('tow.start', ({ house }) => this.castOff(house)),
      game.bus.on('tow.end', ({ house }) => { this.loose.delete(house); }),
    );
    this.gather();
  }
  dispose(): void { this.off.forEach((f) => f()); for (const p of this.all.values()) p.interrupt(); this.all.clear(); }

  /* ---------- What cats can see ---------- */
  get people(): Ctx | null { return (this.game.services.find('sim') as unknown as Ctx | undefined) ?? null; }
  house(id: Id | null): House | undefined { return id ? this.game.store.state.houses[id] : undefined; }
  adrift(house: Id): boolean { return this.loose.has(house) || (this.game.services.find('moorings')?.loose(house) ?? false); }
  minute(): number { return this.game.store.state.clock.minute; }
  now(): number { return this.time; }
  person(id: Id): string { return this.game.store.state.residents[id]?.name ?? 'somebody'; }
  name(id: Id): string { return this.cat(id)?.name ?? 'the cat'; }
  cat(id: Id): Cat | undefined { return this.game.store.state.cats?.[id]; }
  /** One meow a while, whoever it is. A harbour full of meowing is a different game. */
  sound(p: Puss, id: 'meow' | 'purr', volume = 1): void { if (this.time - this.quiet < 25) return; this.quiet = this.time; this.onSound?.(p, id, volume); }

  /** Match the cats about to the save, for a new game or a loaded one. */
  private gather(): void {
    this.stale = false; this.loose.clear();
    this.game.store.dispatch('cats.arrive', {});
    for (const p of this.all.values()) p.interrupt();
    this.all.clear();
    for (const c of Object.values(this.game.store.state.cats)) {
      const p = new Puss(this, c.id, c), h = this.house(p.house); this.all.set(c.id, p); p.pause = this.rand() * 4;
      if (p.house && !h) Object.assign(p, { house: null, ...ashore({ x: 2.2, z: -8 }) });
      if (!h) { if (!dry(p.x, p.z, 0.1) || p.y < JETTY_Y - 0.01) Object.assign(p, ashore(p)); else if (p.y > JETTY_Y + 0.05) { const b = placesOut(p, 720, this.rand, 2).filter((q) => q.draw === 'bench' && Math.abs(q.at.x - p.x) < 0.3)[0]; if (b) { p.place = b; p.heading = b.face; } else p.y = JETTY_Y; } continue; }
      const nav = navOf(h);
      if (Math.abs(nav.heightAt(p.x, p.z, nav.levelOf(p.y)) - p.y) < 0.05) continue;
      // It was up on something: put it back there, if it is still there.
      const same = placesIn(h, nav, this.minute(), this.rand).find((q) => q.from && Math.hypot(q.at.x - p.x, q.at.z - p.z) < 0.3 && Math.abs(q.at.y - p.y) < 0.12);
      if (same) { p.place = same; p.heading = same.face; Object.assign(p, same.at); }
    }
  }
  private castOff(house: Id): void {
    this.loose.add(house);
    const h = this.house(house); if (!h) return;
    const end = jettyEnd(h);
    for (const p of this.all.values()) {
      if (p.house) { if (p.house !== house && p.goal?.house === house && !p.busy) { p.start(null); } continue; }
      // Nobody gets left standing on a gangway that is about to leave.
      if (!dry(p.x, p.z, 0.05) && Math.hypot(p.x - end.x, p.z - end.z) < 4) { p.start(null); p.crossing = false; Object.assign(p, ashore(end)); } else if (p.goal?.house === house) p.start(null);
    }
  }

  /* ---------- Time ---------- */
  update(real: number): void {
    if (this.stale) this.gather();
    const c = this.people, t = c ? c.now() : (this.last ?? 0) + real * this.game.store.state.clock.speed;
    // A loaded game or a long sleep can jump the clock. Cats do not need to live through all of it.
    let left = this.last === null ? 0 : Math.min(3, Math.max(0, t - this.last)); this.last = t;
    this.since.spots += real; this.since.tidy += real;
    if (this.since.spots >= 10) { this.since.spots = 0; this.saveSpots(); }
    if (this.since.tidy >= 2) { this.since.tidy = 0; this.tidy(); }
    for (; left > 1e-6; left -= SLICE) { const dt = Math.min(SLICE, left); this.time += dt; for (const p of this.all.values()) p.step(dt, this.decide); }
  }
  private tidy(): void {
    const tow = this.game.services.find('moorings');
    if (this.loose.size && tow && !tow.towing()) this.loose.clear();
  }
  private saveSpots(): void {
    const n = (v: number) => Math.round(v * 100) / 100, spots = [...this.all.values()].flatMap((p) => {
      const at = p.anim === 'jump' ? p.place?.from ?? p.at : p.at, safe = p.crossing || (!p.house && !dry(at.x, at.z, 0)) ? ashore(at) : at, was = this.cat(p.id)?.spot, spot = { house: p.house, x: n(safe.x), y: n(safe.y), z: n(safe.z) };
      return was && (was.house !== spot.house || was.x !== spot.x || was.z !== spot.z || was.y !== spot.y) ? [[p.id, spot] as const] : [];
    });
    if (spots.length) this.game.store.dispatch('sim.write', { apply: (s) => { for (const [id, spot] of spots) if (s.cats?.[id]) s.cats[id].spot = spot; } });
  }

  private wet = false;
  /** Once a game minute: who has met whom, and the good it does to have a cat about. */
  minutePassed(): void {
    const c = this.people, s = this.game.store.state, day = s.clock.day;
    const wet = isWet(s);
    if (wet && !this.wet) for (const p of this.all.values()) {
      const h = this.house(p.house), nav = h ? navOf(h) : null;
      if (p.busy || p.waits || p.crossing || p.anim === 'jump' || (nav && nav.roomAt(p.x, p.z, nav.levelOf(p.y)))) continue;
      p.interrupt(); p.asleep = false; p.anim = p.place ? 'sit' : 'stand'; p.doing = 'Taking the rain personally'; p.pause = this.rand() * 2;
    }
    this.wet = wet;
    if (!c) return;
    const good = new Map<Id, number>();
    for (const p of this.all.values()) {
      p.keen = Math.min(1, p.keen + 0.0009); p.fuss = Math.max(0, p.fuss - 1 / 110);
      const cat = this.cat(p.id); if (!cat) continue;
      for (const m of c.minds.values()) {
        if (m.actor.house !== p.house || isForeign(m.id)) continue;
        const d = Math.hypot(m.actor.x - p.x, m.actor.z - p.z); if (d > 2.6) continue;
        const k = `${p.id}:${m.id}`;
        // Only seeing each other gets a cat as far as nodding terms. The rest takes kindness.
        if (!m.asleep && !p.asleep && (cat.trust[m.id] ?? 0) < 50 && this.met.get(k) !== day) { this.met.set(k, day); this.trust(p, m.id, cat.way === 'shy' ? 0.5 : cat.way === 'bold' ? 1.4 : 1, false); }
        if (d < 1.4 && p.speed < 0.05 && (cat.trust[m.id] ?? 0) >= 15) good.set(m.id, 0.1 + (cat.chose === m.id ? 0.06 : 0));
      }
    }
    if (good.size) this.game.store.dispatch('sim.write', { apply: (d) => { for (const [id, by] of good) { const r = d.residents[id]; if (r) r.needs.company = Math.min(100, r.needs.company + by); } } });
    // Somebody is out there saying "pss pss".
    for (const m of c.minds.values()) if (m.actor.doing === 'Calling for the cat' && m.v === 0 && this.time - (m.recent.get('pss') ?? -999) > 60) {
      m.recent.set('pss', this.time);
      const near = [...this.all.values()].filter((p) => !p.busy && !p.asleep).sort((a, b) => this.gap(a, m) - this.gap(b, m))[0]; if (near && this.gap(near, m) < 26) this.called(near, m.id);
    }
  }
  private gap(p: Puss, m: Mind): number { const a = p.world(), h = this.house(m.actor.house), b = h ? toWorld(h, m.actor) : m.actor; return Math.hypot(a.x - b.x, a.z - b.z); }

  /* ---------- Trust ---------- */
  trustIn(cat: Id, who: Id): number { return this.cat(cat)?.trust[who] ?? 0; }
  trust(p: Puss, who: Id, by: number, kind: boolean, shells?: number): boolean { return this.game.store.dispatch('cat.trust', { cat: p.id, resident: who, by, kind, ...(shells ? { shells } : {}) }).ok; }
  /** Not every hand is welcome. */
  wary(p: Puss, who: Id): boolean { const t = this.trustIn(p.id, who), shy = this.cat(p.id)?.way === 'shy'; return p.fuss > 3.2 || (t < 10 && this.rand() < (shy ? 0.6 : 0.12)); }
  private takes(who: Id): number { return this.game.store.state.residents[who]?.quirks.includes('cat-person') ? 1.4 : 1; }
  stroked(p: Puss, who: Id, own: boolean): void {
    const k = `${p.id}:${who}`, day = this.game.store.state.clock.day, was = this.strokes.get(k), n = was?.day === day ? was.n : 0;
    this.strokes.set(k, { day, n: n + 1 }); p.fuss += 1; p.note('fuss');
    const way = { shy: 0.75, grand: 0.85, daft: 1.15 }[this.cat(p.id)?.way ?? ''] ?? 1;
    // The first is worth the most. People who drift over by themselves are pleasant, but it is being sought out that counts.
    this.trust(p, who, 3.4 * way * this.takes(who) * 0.6 ** n * (own ? 0.25 : 1), !own);
    this.game.bus.emit('cat.pet', { cat: p.id, resident: who });
  }
  hungry(p: Puss): boolean { return p.keen > 0.35; }
  fishWorth(p: Puss): number { return 7 * p.keen; }
  fed(p: Puss): void { p.keen = Math.max(0, p.keen - 0.65); p.note('fish'); }
  letGo(p: Puss, who: Id): void {
    if (p.waits?.who !== who) return;
    p.interrupt(); p.anim = p.place ? 'sit' : 'stand'; p.look = null; p.pause = 1.5 + this.rand() * 4;
    if (p.fuss > 2.6) { p.doing = 'Had enough fuss for now'; p.start(this.wander(p)); } else p.doing = 'Thinking it over';
  }
  /** Somebody is calling. Whether it comes is between it and them. */
  called(p: Puss, who: Id): void {
    const c = this.people, m = c?.minds.get(who), chose = this.cat(p.id)?.chose === who; if (!m || p.busy || p.crossing) return;
    if (this.rand() > (chose ? 0.95 : 0.12 + this.trustIn(p.id, who) / 90)) { if (!p.asleep && p.anim === 'sit') p.doing = 'Pretending not to hear'; return; }
    p.start(this.joins(p, m, `Coming, since ${this.person(who)} asked`));
  }

  /* ---------- What next ---------- */
  private wander(p: Puss): Script | null { const l = this.spots(p, 0.4).filter((q) => Math.hypot(q.at.x - p.x, q.at.z - p.z) > 2 || q.house !== p.house); return l.length ? this.stay(p, l[0], 12 + this.rand() * 20, false) : null; }
  /** How much it likes a house: old haunts, the people there, and home most of all. */
  fond(p: Puss, house: Id): number {
    const s = this.game.store.state, cat = this.cat(p.id); if (!cat || !s.houses[house] || isForeign(house)) return -99;
    let n = (p.def?.haunts[house] ?? 0) + (cat.way === 'nosy' || cat.way === 'bold' ? 1.5 : 0);
    for (const [id, t] of Object.entries(cat.trust)) if (s.residents[id]?.home === house) n += t / 24;
    return n + (cat.chose && s.residents[cat.chose]?.home === house ? 7 : 0);
  }
  private free(p: Puss, q: Place): boolean {
    for (const o of this.all.values()) if (o !== p) { if (o.house === q.house && Math.hypot(o.x - q.at.x, o.z - q.at.z) < 0.6) return false; if (o.goal && o.goal.house === q.house && Math.hypot(o.goal.x - q.at.x, o.goal.z - q.at.z) < 0.6) return false; }
    for (const m of this.people?.minds.values() ?? []) if (m.actor.house === q.house) {
      const near = m.asleep ? 0.3 : 0.5;
      if (Math.hypot(m.actor.x - q.at.x, m.actor.z - q.at.z) < near || (m.claim && !q.from && Math.hypot(m.claim.x - q.at.x, m.claim.z - q.at.z) < 0.5) || (m.perch && !q.from && Math.hypot(m.perch.x - q.at.x, m.perch.z - q.at.z) < 0.5)) return false;
    }
    return true;
  }
  /** Places it might like just now, best first. `wake` is how lively it feels, 0..1. */
  private spots(p: Puss, wake: number, house = p.house): Place[] {
    const h = this.house(house), t = this.minute(), here = p.world(), d = p.def, morning = t < 660, night = t < 360 || t > 1260;
    const list = h ? placesIn(h, navOf(h), t, this.rand) : placesOut(here, t, this.rand);
    // Cats and rain have never got on, and there is no sun to lie in under a cloud.
    const sky = weatherAt(this.game.store.state), nav = h ? navOf(h) : null, dryAt = (q: Place) => (sky.cloud < 0.5 || q.draw !== 'sun') && (sky.rain < 0.12 || !!nav?.roomAt(q.at.x, q.at.z, nav.levelOf(q.at.y)));
    return list.filter((q) => dryAt(q) && this.free(p, q)).map((q) => {
      const far = house === p.house ? Math.hypot(q.at.x - p.x, q.at.z - p.z) : 0;
      let n = CHARM[q.draw] + (d?.likes[q.draw] ?? 0) + (q.sleepy ? (1 - wake) * 10 : wake * 6) + this.rand() * 7 - far * (house ? 0.3 : 0.18) - (p.since(`draw:${q.draw}`) < 200 ? 5 : 0) - (p.since(`at:${q.item ?? q.draw}`) < 300 ? 4 : 0);
      if (q.draw === 'sun' && morning) n += 4;
      if (q.draw === 'edge' && t > 1000 && t < 1200) n += 3;
      if (night) n += q.draw === 'bed' ? 5 : q.draw === 'edge' || q.draw === 'jetty' ? -4 : 0;
      // The next cushion along from somebody it likes.
      for (const m of this.people?.minds.values() ?? []) if (m.actor.house === q.house && m.perch) { const r = Math.hypot(m.actor.x - q.at.x, m.actor.z - q.at.z); if (r < 1.3) n += this.trustIn(p.id, m.id) / 9; }
      return { q, n };
    }).sort((a, b) => b.n - a.n).slice(0, 8).map((x) => x.q);
  }

  private decide = (p: Puss): Script | null => {
    const c = this.people, s = this.game.store.state, cat = this.cat(p.id), t = this.minute(), day = s.clock.day; if (!cat) return null;
    const stuck = this.shutIn(p); if (stuck) return stuck;
    const wake = lively(t, cat.way), wishes: Wish[] = [], add = (key: string, score: number, go: Wish['go']) => wishes.push({ key, score: score + this.rand() * 6, go });
    p.look = null;
    // The big one.
    const chosen = chosenOne(s, cat), them = chosen ? c?.minds.get(chosen) : undefined;
    if (them && this.game.mode.id === 'live' && !them.asleep && !them.actor.held && them.kind === 'auto' && t > 400 && t < 1300 && this.may(p, them.actor.house)) return this.chooses(p, them);
    const mine = cat.chose ? c?.minds.get(cat.chose) : undefined, home = cat.chose ? s.residents[cat.chose]?.home ?? null : null;
    if (home && this.house(home) && this.may(p, home)) {
      if (t > 1285 || t < 330) add('bed', 34, () => this.toBed(p, home, cat.chose!));
      // Somebody is on their way back along the jetty.
      if (mine && !mine.actor.house && p.since('greet') > 240 && this.gap(p, mine) < 40) add('greet', 30, () => this.greets(p, mine, home));
    }
    for (const at of p.def?.rounds ?? []) if (t >= at && t < at + 60 && p.recent.get(`round:${at}`) !== day) add('round', 45, () => { p.recent.set(`round:${at}`, day); return this.rounds(p); });
    // A place to be.
    for (const q of this.spots(p, wake).slice(0, 4)) add('stay', 10 + (q.house ? 1 : 0) + (q.sleepy && (t < 330 || t > 1275) ? 5 : 0), () => this.stay(p, q, this.span(p, wake, q.sleepy), this.rand() > wake * 0.7));
    // Other people's houses.
    for (const h of Object.keys(s.houses)) if (h !== p.house && this.may(p, h) && this.fond(p, h) > 0.4) { const e = jettyEnd(s.houses[h]), w = p.world(), far = Math.hypot(e.x - w.x, e.z - w.z); if (far < 60) add(`house:${h}`, (t < 330 || t > 1275 ? -6 : 3) + wake * 10 + Math.min(9, this.fond(p, h)) - far * 0.1 - (p.since(`house:${h}`) < 260 ? 7 : 0), () => this.visit(p, h, wake)); }
    if (p.house && this.may(p, p.house) && wake > 0.3) add('out', wake * 9 + (p.def?.likes.jetty ?? 0) - 1, () => this.outside(p, wake));
    // People worth being near.
    for (const m of c?.minds.values() ?? []) {
      const a = m.actor, trust = this.trustIn(p.id, m.id), own = cat.chose === m.id, near = a.house === p.house; if (isForeign(m.id) || p.since(`by:${m.id}`) < 110 || a.held) continue;
      if (!near && !(a.house && this.may(p, a.house) && this.fond(p, a.house) > 2 && this.gap(p, m) < 30)) continue;
      if ((a.anim === 'fish' || a.anim === 'cook') && m.v === 0) add(`by:${m.id}`, (near ? 14 : 8) + trust / 14 + (cat.way === 'nosy' ? 5 : 0) + wake * 3, () => this.joins(p, m, a.anim === 'fish' ? pick(this.rand, [`Helping ${this.person(m.id)} fish`, 'Supervising the fishing']) : pick(this.rand, ['Supervising supper', `Helping ${this.person(m.id)} cook, by sitting there`])));
      else if (near && (m.perch || a.anim.startsWith('sit') || a.anim === 'read') && a.anim !== 'wash' && !m.asleep) add(`by:${m.id}`, 4 + trust / 8 + (own ? 7 : 0), () => this.joins(p, m, `Keeping ${this.person(m.id)} company`));
      else if (near && own && wake > 0.4 && !m.asleep && m.v === 0) add(`by:${m.id}`, 9, () => this.joins(p, m, `Seeing what ${this.person(m.id)} is up to`));
    }
    // Being a cat.
    if (p.since('play') > 200 && !p.place?.from) add('play', wake * 8 + (cat.way === 'daft' ? 5 : cat.way === 'grand' ? -4 : 0), () => this.plays(p));
    if (p.since('dash') > 500 && wake > 0.6 && p.house) add('dash', (cat.way === 'daft' ? 11 : cat.way === 'bold' ? 7 : 2), () => this.dashes(p));
    for (const w of wishes.sort((a, b) => b.score - a.score).slice(0, 7)) { const go = w.go(); if (go) { p.note(w.key); return go; } }
    return null;
  };
  /** Can it get there, or stay there, without swimming? */
  private may(p: Puss, house: Id | null): boolean {
    if (p.house === house) return true;
    if ((p.house && this.adrift(p.house)) || (house && this.adrift(house)) || (house && isForeign(house))) return false;
    return [p.house, house].every((h) => !h || (!!this.house(h) && !!navOf(this.house(h)!).landing(false)));
  }
  private span(p: Puss, wake: number, sleepy: boolean): number { const lazy = this.cat(p.id)?.way === 'lazy' ? 1.4 : 1; const t = this.minute(), night = t < 330 || t > 1275; return sleepy && night ? 150 + this.rand() * 170 : sleepy && wake < 0.7 ? (60 + this.rand() * 100) * lazy : 14 + this.rand() * 26 * (1.4 - wake); }
  /** A wall has gone up between it and the way out. Cats always know another way. */
  private shutIn(p: Puss): Script | null {
    const h = this.house(p.house); if (!h) return null;
    const nav = navOf(h), land = nav.landing(false), at = nav.nearest(p.place?.from ?? p.at, false, 1.2), area = land ? nav.areaOf(land) : 0;
    if (!area || (at && nav.areaOf(at) === area)) return null;
    if (this.game.mode.id === 'build' || this.game.mode.id === 'decorate') return null; // it may only last until the next tap
    const to = nav.nearest(p.at, false, 4, area) ?? land!;
    p.place = null; p.doing = 'Out through some gap or other';
    if (Math.hypot(to.x - p.x, to.z - p.z) < 2.2 && Math.abs(to.y - p.y) < 1) return p.leap(to);
    Object.assign(p, { x: to.x, y: to.y, z: to.z }); return null;
  }

  /* ---------- Things cats do ---------- */
  private says(p: Puss, k: Draw | 'groom' | 'patrol' | 'stare' | 'play', d: string): string { const l = p.def?.says[k]; return l && this.rand() < 0.6 ? pick(this.rand, l) : d; }
  /** Go somewhere and be there: sit, wash, tuck in, sleep, stretch. */
  private *stay(p: Puss, q: Place, minutes: number, nap: boolean): Script {
    p.doing = q.house === p.house ? pick(this.rand, ['Off somewhere', 'On its way, slowly', 'Having a wander']) : 'Out for a stroll'; p.tailUp = this.rand() < 0.3;
    p.recent.set(`draw:${q.draw}`, this.time); p.recent.set(`at:${q.item ?? q.draw}`, this.time);
    if (!(yield* p.goTo(q, this.rand() < 0.15 ? CAT_PACE.trot : CAT_PACE.amble))) return false;
    p.tailUp = false; p.side = this.rand() < 0.5 ? 1 : -1; p.doing = this.says(p, q.draw === 'wall' ? 'stare' : q.draw, q.sits);
    const end = this.time + minutes, awake: CatAnim = q.draw === 'edge' ? 'watch' : q.draw === 'wall' ? 'stare' : q.draw === 'jetty' && this.rand() < 0.5 ? 'watch' : 'sit', left = () => end - this.time;
    if (q.draw === 'wall') { p.anim = 'stare'; yield* p.wait(Math.min(minutes, 12 + this.rand() * 14)); return true; }
    p.anim = awake; yield* p.wait(4 + this.rand() * 6);
    if (this.rand() < 0.5 && q.draw !== 'rail') yield* this.washes(p, awake);
    if (!nap || q.draw === 'rail') {
      while (left() > 0) { p.anim = q.draw !== 'rail' && this.rand() < 0.4 ? 'loaf' : awake; yield* p.wait(Math.min(left() + 1, 10 + this.rand() * 14)); if (left() > 14 && q.draw !== 'rail' && this.rand() < 0.2) yield* this.washes(p, awake); }
      return true;
    }
    p.anim = 'loaf'; yield* p.wait(8 + this.rand() * 14);
    if (q.sleepy) {
      const flat = (q.draw === 'sun' && this.rand() < 0.45) || (q.draw === 'warm' && this.rand() < 0.3);
      if (flat && p.nav && !q.from) yield* p.face(fit(p.nav, p.at, p.heading, p.side));
      p.anim = flat ? 'sprawl' : 'curl'; p.asleep = true; p.doing = this.says(p, q.draw, q.naps);
      yield* p.wait(Math.max(12, left()));
    } else { p.doing = q.naps; yield* p.wait(Math.max(5, left())); }
    yield* this.wakes(p);
    return true;
  }
  private *wakes(p: Puss): Script { p.asleep = false; p.anim = 'sit'; yield* p.wait(1.6 + this.rand() * 2); p.doing = 'Having a good stretch'; p.anim = 'stretch'; yield* p.wait(4.4); p.anim = 'stand'; return true; }
  private *washes(p: Puss, after: CatAnim): Script { const was = p.doing; p.doing = this.says(p, 'groom', pick(this.rand, ['Washing one paw', 'Having a wash', 'Seeing to an ear'])); p.anim = 'groom'; yield* p.wait(8 + this.rand() * 9); p.anim = after; p.doing = was; return true; }

  private *visit(p: Puss, h: Id, wake: number): Script {
    p.doing = `Off to see who is in at ${this.house(h)?.name ?? 'next door'}`; p.tailUp = this.rand() < 0.5;
    if (!(yield* p.travel(h, undefined, this.pace()))) return false;
    for (const q of this.spots(p, wake).slice(0, 3)) if (yield* this.stay(p, q, this.span(p, wake, q.sleepy), this.rand() > wake)) return true;
    return false;
  }
  private pace(): number { return this.rand() < 0.35 ? 1.05 : 0.7; }
  private outside(p: Puss, wake: number): Script | null { const l = this.spots(p, wake, null); return l.length ? this.stay(p, l[0], this.span(p, wake, false), false) : null; }
  /** Once round the jetties, looking at every knot. */
  private *rounds(p: Puss): Script {
    const w = p.world(), stops = [{ x: 2.25, z: 13 }, { x: 0.35, z: -6 }, { x: 2.25, z: -26 }, { x: 1.4, z: -51.6 }, { x: -20, z: -51.6 }].filter((q) => Math.hypot(q.x - w.x, q.z - w.z) < 80);
    for (const q of stops) {
      p.doing = this.says(p, 'patrol', 'Doing the rounds'); p.tailUp = true;
      if (!(yield* p.travel(null, { ...q, y: JETTY_Y }, 1.05))) return false;
      p.tailUp = false; p.doing = this.says(p, 'patrol', 'Inspecting the knots'); p.anim = this.rand() < 0.5 ? 'stand' : 'watch'; yield* p.wait(4 + this.rand() * 5);
    }
    return true;
  }
  private *plays(p: Puss): Script {
    p.doing = this.says(p, 'play', pick(this.rand, ['Batting at nothing in particular', 'Hunting a leaf', 'Teaching a bit of string a lesson'])); p.side = this.rand() < 0.5 ? 1 : -1;
    const clear = this.house(p.house) ? navOf(this.house(p.house)!).clearance(p.at) > 0.15 : true;
    for (let i = 0; i < 2; i++) { p.anim = 'hunt'; yield* p.wait(2.4 + this.rand() * 2); if (!clear || this.rand() < 0.5) { p.anim = 'bat'; yield* p.wait(3.3 + this.rand() * 3); } else { const f = p.at, d = 0.55, to = { x: f.x + Math.sin(p.heading) * d, y: f.y, z: f.z + Math.cos(p.heading) * d }; if (straight(p.nav, f, to)) yield* p.leap(to); p.anim = 'bat'; yield* p.wait(2.6); } }
    p.doing = 'Acting as if nothing happened'; p.anim = 'sit'; yield* p.wait(5 + this.rand() * 6);
    return true;
  }
  /** Urgent business at the other end of the deck, and then at this one. */
  private *dashes(p: Puss): Script {
    const h = this.house(p.house); if (!h) return false;
    for (let i = 0; i < 2 + Math.floor(this.rand() * 2); i++) {
      const nav = navOf(h), land = nav.landing(false), to = nav.nearest({ x: 0.6 + this.rand() * (h.raft.w - 1.2), y: 0, z: h.raft.d - 0.6 - this.rand() * 2.5 }, false, 1.5, land ? nav.areaOf(land) : 0); if (!to) return false;
      p.doing = 'Urgent business at the other end of the deck'; if (!(yield* p.walk(to, CAT_PACE.dash))) return false;
      p.anim = 'stand'; yield* p.wait(0.8 + this.rand());
    }
    p.doing = 'Forgotten why'; p.anim = 'sit'; yield* p.wait(6 + this.rand() * 5); yield* this.washes(p, 'sit');
    return true;
  }

  /** Floor near somebody, out of the way of their feet. */
  private beside(p: Puss, m: Mind): NavPoint | null {
    const a = m.actor, h = this.house(a.house); let best: NavPoint | null = null, score = Infinity;
    const nav = h ? navOf(h) : null, land = nav?.landing(false), area = nav && land ? nav.areaOf(land) : 0, floor = nav ? nav.heightAt(a.x, a.z, nav.levelOf(a.y)) : JETTY_Y, wide = m.wheels ? 0.2 : 0;
    for (let i = 0; i < 16; i++) for (const r of [0.62, 0.8, 1]) {
      const off = (i / 16) * Math.PI * 2, x = a.x + Math.sin(a.heading + off) * (r + wide), z = a.z + Math.cos(a.heading + off) * (r + wide), side = Math.abs(Math.sin(off)), front = Math.cos(off) > 0;
      if (front && side < 0.75) continue; // that is where their feet go
      let q: NavPoint | null = { x, y: floor, z };
      if (nav) { q = nav.nearest(q, false, 0.25, area); if (!q || Math.hypot(q.x - a.x, q.z - a.z) < 0.5 + wide || !restful(nav, q, 9) || (m.perch && Math.hypot(q.x - m.perch.x, q.z - m.perch.z) < 0.5)) continue; } else if (!dry(x, z)) continue;
      if (!this.free(p, { at: q, house: a.house } as Place)) continue;
      const n = Math.abs(side - 1) * 1.5 + r + (nav ? Math.max(0, nav.clearance(q) - 0.4) * 0.5 : 0) + Math.hypot(q.x - p.x, q.z - p.z) * 0.05 + this.rand() * 0.3; if (n < score) { score = n; best = q; }
    }
    return best;
  }
  /** Over to somebody, to sit by them for as long as it suits. */
  private *joins(p: Puss, m: Mind, doing: string): Script {
    const start = m.actor.anim, trust = this.trustIn(p.id, m.id); p.note(`by:${m.id}`); p.doing = `Off to see ${this.person(m.id)}`; p.tailUp = trust > 20;
    for (let tries = 0; tries < 3; tries++) {
      if (m.actor.house !== p.house && !(yield* p.travel(m.actor.house, m.actor.house ? undefined : { ...m.actor }, 0.9))) return false;
      // The next seat along, if there is one and they are that sort of friends.
      const seat = m.perch && trust > 24 && p.house ? this.spots(p, 0.3).find((q) => q.item && q.from && (q.draw === 'soft' || q.draw === 'bed') && Math.hypot(q.at.x - m.actor.x, q.at.z - m.actor.z) < 1.05) : undefined, floor = seat ? null : this.beside(p, m);
      if (!seat && !floor) return false;
      const q: Place = seat ?? { draw: 'plant', house: p.house, at: floor!, face: start === 'fish' ? m.actor.heading : angleTo(floor!, m.actor), sleepy: false, sits: doing, naps: doing };
      if (p.house) { if (!(yield* p.goTo(q, 0.8))) continue; } else { yield* p.down(); if (!(yield* p.over(q.at, 0.8))) return false; p.place = q; yield* p.face(q.face); }
      if (m.actor.house !== p.house || Math.hypot(m.actor.x - p.x, m.actor.z - p.z) > 1.9) continue;
      if (trust > 30 && !seat && !m.perch && this.rand() < 0.5) { p.anim = 'rub'; p.doing = `Leaning on ${this.person(m.id)}`; yield* p.wait(3.4); }
      if (trust > 20 && this.rand() < 0.25) this.sound(p, 'meow', 0.6);
      p.doing = doing; p.tailUp = false; p.anim = start === 'fish' ? 'watch' : 'sit'; const long = 24 + this.rand() * 34 + trust / 3; let t = 0, alone = 0;
      while (t < long && alone < 4) { const dt = yield; t += dt; if (t > 14 && p.anim === 'sit') { p.anim = this.rand() < 0.5 ? 'loaf' : 'groom'; } else if (p.anim === 'groom' && t > 26) p.anim = 'loaf'; if (seat && t > 34 && p.anim === 'loaf') { p.anim = 'curl'; p.doing = `Asleep beside ${this.person(m.id)}`; } alone = m.actor.house !== p.house || Math.hypot(m.actor.x - p.x, m.actor.z - p.z) > 2 ? alone + dt : 0; }
      return true;
    }
    return false;
  }
  private toBed(p: Puss, home: Id, who: Id): Script | null {
    const h = this.house(home); if (!h) return null;
    const m = this.people?.minds.get(who), beds = placesIn(h, navOf(h), this.minute(), this.rand).filter((q) => q.draw === 'bed' && this.free(p, q)), theirs = m?.actor.house === home && m.actor.using ? beds.filter((q) => q.item === m.actor.using!.item) : [], q = pick(this.rand, theirs.length ? theirs : beds) ?? this.spots(p, 0, home)[0];
    if (!q) return null;
    const t = this.minute(), left = (t > 1200 ? 1440 - t : -t) + 340 + this.rand() * 50, person = this.person(who), herd = this, beside = () => { const a = m?.actor; return a?.house === home && a.using?.item === q.item && q.item ? `Asleep on ${person}’s bed` : 'Asleep, at home'; };
    return (function* (): Script { p.doing = 'Home for the night'; if (!(yield* p.goTo(q, 0.7))) return false; p.doing = 'Settling down at home'; p.anim = 'sit'; yield* p.wait(3); yield* herd.washes(p, 'loaf'); yield* p.wait(6); p.anim = 'curl'; p.asleep = true; yield* p.wait(Math.max(20, left), () => { p.doing = beside(); }); return yield* herd.wakes(p); })();
  }
  /** Down to the end of the gangway, tail up, to walk them home. */
  private *greets(p: Puss, m: Mind, home: Id): Script {
    const h = this.house(home); if (!h) return false;
    const e = jettyEnd(h), who = this.person(m.id); p.doing = `Gone to meet ${who}`; p.tailUp = true;
    const spot = [-1.6, 1.6, -2.2, 2.2].map((d) => ({ x: e.x + (Math.abs(e.x - 1.3) < 3 ? (e.x > 1.3 ? -0.4 : 0.4) : 0), y: JETTY_Y, z: e.z + d })).find((q) => dry(q.x, q.z)) ?? ashore(e);
    if (!(yield* p.travel(null, spot, 1.05))) return false;
    p.anim = 'sit'; p.doing = `Waiting on the jetty for ${who}`;
    for (let t = 0; t < 70 && !m.actor.house && Math.hypot(m.actor.x - p.x, m.actor.z - p.z) > 2.4;) { t += yield; if (!m.actor.house) p.look = { x: m.actor.x, y: m.actor.y + 1.3, z: m.actor.z }; }
    p.anim = 'greet'; p.doing = `Saying hello to ${who}`; this.sound(p, 'meow'); yield* p.wait(2.6);
    p.look = null; if (m.actor.house === home || !m.actor.house) { p.doing = `Walking ${who} home`; for (let t = 0; t < 30 && !m.actor.house;) t += yield; if (m.actor.house === home) return yield* p.travel(home, undefined, 1.05); }
    return true;
  }
  /** It has been thinking about this for days. */
  private *chooses(p: Puss, m: Mind): Script {
    const who = this.person(m.id), s = () => this.game.store.state; p.doing = `Looking for ${who}`; p.tailUp = true;
    if (m.actor.house !== p.house && !(yield* p.travel(m.actor.house, m.actor.house ? undefined : { ...m.actor }, 1.05))) return false;
    const floor = this.beside(p, m); if (!floor) return false;
    if (p.house ? !(yield* p.walk(floor, 0.9)) : !(yield* p.over(floor, 0.9))) return false;
    if (m.actor.house !== p.house || Math.hypot(m.actor.x - p.x, m.actor.z - p.z) > 1.9) return false;
    yield* p.face(angleTo(p, m.actor)); p.look = { x: m.actor.x, y: m.actor.y + 1.3, z: m.actor.z }; p.anim = 'sit'; yield* p.wait(1.6);
    p.anim = 'rub'; p.look = null; p.doing = `Making up its mind about ${who}`; yield* p.wait(3);
    if (chosenOne(s(), this.cat(p.id)!) !== m.id || !this.game.store.dispatch('cat.choose', { cat: p.id, resident: m.id }).ok) return false;
    this.game.bus.emit('cat.chose', { cat: p.id, resident: m.id }); this.quiet = -99; this.sound(p, 'meow');
    p.doing = `Has chosen ${who}`; const c = this.people;
    if (c && m.kind === 'auto' && !m.actor.held && !m.asleep && m.actor.house === p.house) c.start(m, strokeCat(c, this, m, p, { chosen: true }));
    p.anim = 'greet'; yield* p.wait(8);
    return true;
  }

  /* ---------- The service ---------- */
  cats(): ReturnType<CatService['cats']> { return [...this.all.values()].map((p) => ({ id: p.id, house: p.house, x: p.x, y: p.y, z: p.z, heading: p.heading, anim: p.anim, doing: p.doing })); }
  private ask(who: Id, cat: Id, make: (c: Ctx, m: Mind, p: Puss) => Script): Promise<boolean> {
    const c = this.people, m = c?.minds.get(who), p = this.all.get(cat); if (!c || !m || !p || isForeign(who) || m.actor.held) return Promise.resolve(false);
    if (p.waits && p.waits.who !== who) { this.game.bus.emit('toast', { text: `${this.name(cat)} is busy with ${this.person(p.waits.who)}.` }); return Promise.resolve(false); }
    return new Promise((done) => { c.start(m, make(c, m, p), 'order'); m.settle = done; });
  }
  pet(who: Id, cat: Id): Promise<boolean> { return this.ask(who, cat, (c, m, p) => strokeCat(c, this, m, p)); }
  feed(who: Id, cat: Id): Promise<boolean> {
    if (this.game.store.state.shells < FISH) { this.game.bus.emit('toast', { text: 'You need a few more shells.' }); return Promise.resolve(false); }
    return this.ask(who, cat, (c, m, p) => feedCat(c, this, m, p));
  }
  /** The view fills this in. Without one there is nothing to draw with. */
  portraits: ((cat: Cat) => Promise<string>) | null = null;
  portrait(cat: Cat): Promise<string> { return this.portraits ? this.portraits(cat) : Promise.reject(new Error('No one here to draw it')); }
  livesHere(cat: Cat): boolean { return household(this.game.store.state, cat); }
}
const pick = <T,>(rand: () => number, l: readonly T[]): T => l[Math.floor(rand() * l.length)];
