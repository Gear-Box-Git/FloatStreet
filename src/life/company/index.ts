import type { Game } from '@/core/game';
import type { Id } from '@/core/types';
import { newId } from '@/core/util';
import { isForeign } from '@/net/doc';
import { PEOPLE } from '@/content/people/starters';
import { bedtime } from '@/sim/brain';
import { dayName, tideName, within } from '@/sim/clock';
import { bondWords, rowBetween, rowsOf } from '@/sim/feelings';
import { quayEnd } from '@/sim/gangway';
import { habits } from '@/sim/habits';
import { angleTo, houseOf, type Ctx, type Mind, type Script } from '@/sim/mind';
import { face, wait } from '@/sim/moves';
import { goRound, meet } from '@/sim/street';
import { greetingFor } from '@/sim/acts';
import type { LifePart } from '..';
import type { Gathering, Occasion } from '../contracts';
import './commands';
import type { Company, Note, Plan } from './contracts';
import { venueOf } from './venue';
import { among, COUNT, Gatherings, LASTS, noteIn, STARTS } from './gatherings';
import { LATER, LATER_OWN, NAMES, NO, pickOwn, YES, YES_ANY } from './words';

class Host implements Company {
  readonly events: Gatherings;
  private listeners = new Set<() => void>();
  constructor(readonly c: Ctx, private game: Game) { this.events = new Gatherings(c, () => this.changed()); }
  changed(): void { for (const f of [...this.listeners]) f(); }
  onChange(fn: () => void): () => void { this.listeners.add(fn); return () => void this.listeners.delete(fn); }
  private get s() { return this.game.store.state; }
  private name(id: Id): string { return this.s.residents[id]?.name ?? PEOPLE[id]?.name ?? 'Someone'; }

  /* ---------- Where people are ---------- */
  whereabouts(id: Id): { text: string; here: boolean } {
    const s = this.s, r = s.residents[id], away = this.c.absent(id), a = this.game.actors.get(id), mine = s.houses[s.player.house];
    if (away) return { text: `Away for now. ${stop(away.doing)}`, here: false };
    if (!a) return { text: r && s.houses[r.home] ? 'Pottering about at home.' : 'Somewhere along the quay, on business of their own.', here: false };
    const doing = stop(a.doing || 'Taking a moment'), at = a.house ? s.houses[a.house] : undefined;
    if (!at) return { text: `Out on the jetty. ${doing}`, here: false };
    if (at.id === s.player.house) return { text: `${r?.home === at.id ? 'At home' : `Aboard ${mine.name}`}. ${doing}`, here: true };
    return { text: `${r?.home === at.id ? 'At home' : `Round at ${at.name}`}. ${doing}`, here: false };
  }

  /* ---------- One person, now ---------- */
  private no(why: keyof typeof NO, id: Id, name?: string) { return { ok: false, says: this.events.sayNo({ why, ...(name ? { name } : {}) }, id) }; }
  invite(id: Id): { ok: boolean; says: string } {
    const c = this.c, s = this.s, home = s.player.house, t = s.clock.minute;
    if (isForeign(id)) return this.no('moored', id);
    if (s.residents[id]?.home === home) return { ok: false, says: 'I live here. I’m touched, though.' };
    if (!s.residents[id] && !meet(c, id)) return this.no('away', id);
    const r = s.residents[id] ?? this.s.residents[id], away = c.absent(id), m = c.minds.get(id);
    if (away) return /work|shift|ferry|bak/i.test(away.doing) ? this.no('work', id) : this.no('away', id);
    if (m?.asleep) return this.no('asleep', id);
    if (m?.actor.house === home) return { ok: false, says: 'I’m already here. I’m behind you.' };
    for (const f of this.events.family(home)) if (rowBetween(this.s, id, f.id)) return this.no('huff', id, f.name);
    if (t < 420 || t > 1275) return this.no('night', id);
    if (m) { const [bed, up] = bedtime(c, m); if (within(t, bed, up) || within(t + 45, bed, up)) return this.no('early', id); }
    if (m && (m.kind === 'order' || m.actor.held || m.visit?.act === 'gathering')) return this.no('busy', id);
    if (m?.actor.house && m.actor.house !== r.home && s.houses[m.actor.house]) return this.no('out', id, s.houses[m.actor.house].name);
    if (m && c.now() - (m.recent.get('invited') ?? -1e6) < 120) return this.no(m.visit?.act === 'invited' ? 'busy' : 'just', id);
    const who = m ?? c.appear(id, quayEnd(id));
    if (!who) return this.no('away', id);
    const own = pickOwn(YES, id, YES_ANY), says = own[Math.floor(c.rand() * own.length)];
    who.recent.set('invited', c.now());
    // If something is going on, they are part of it.
    const on = this.plans().find((g) => g.state === 'on' && !g.coming.includes(id));
    if (on) this.game.store.dispatch('gathering.set', { plan: { ...on, guests: [...new Set([...on.guests, id])], coming: [...on.coming, id] } });
    who.visit = { house: home, until: s.clock.day * 1440 + t + 180, act: 'invited' };
    c.start(who, this.comeRound(who, home, says));
    return { ok: true, says };
  }
  private *comeRound(m: Mind, home: Id, says: string): Script {
    const c = this.c;
    m.actor.doing = `On the way to ${houseOf(c, home)?.name ?? 'yours'}`;
    c.says(m.id, says, 'happy');
    yield* wait(1.5);
    if (!(yield* goRound(c, m, home))) { m.visit = null; return false; }
    const now = this.s.clock;
    m.visit = { house: home, until: now.day * 1440 + now.minute + 95, act: 'invited' };
    const host = [...c.minds.values()].filter((o) => o.actor.house === home && o !== m && !o.asleep).sort((a, b) => dist(a, m) - dist(b, m))[0];
    if (host) yield* face(m, angleTo(m.actor, host.actor));
    m.actor.anim = 'wave'; m.actor.doing = 'Saying hello'; c.says(m.id, greetingFor(c, m.id), 'happy');
    yield* wait(2.2);
    m.actor.anim = 'idle';
    return true;
  }

  /* ---------- Something planned ---------- */
  plans(): Plan[] { return this.events.plans(); }
  gatherings(): Gathering[] { return this.plans(); }
  answer(id: Id, kind: Occasion, when: { day: number; from: number }): { ok: boolean; says: string } {
    const x = this.events.excuse(id, when.day, when.from, when.from + LASTS[kind]);
    if (x) return { ok: false, says: this.events.sayNo(x, id) };
    const l = LATER[kind];
    // The same person says the same thing until something about the plan changes.
    return { ok: true, says: LATER_OWN[id]?.[kind] ?? l[(id.length * 7 + id.charCodeAt(0) + when.day) % l.length] };
  }
  host(kind: Occasion, guests: Id[], when: { day: number; from: number }): { ok: boolean; says: string } {
    const s = this.s, now = s.clock.day * 1440 + s.clock.minute, at = when.day * 1440 + when.from, who = [...new Set(guests)].filter((id) => !isForeign(id) && (s.residents[id] ?? PEOPLE[id]) && s.residents[id]?.home !== s.player.house);
    if (!NAMES[kind] || !Number.isFinite(at)) return { ok: false, says: 'That isn’t something this house knows how to do.' };
    if (!who.length) return { ok: false, says: 'Ask somebody first. It’s only a sit-down otherwise.' };
    if (at < now + 20) return { ok: false, says: 'That’s been and gone. The next tide is free.' };
    if (when.from < 540 || when.from > 1290) return { ok: false, says: 'Nobody answers the door at that hour. They pretend to be cushions.' };
    if (this.plans().some((g) => g.day === when.day && g.state !== 'over')) return { ok: false, says: `There’s already something on ${dayName(when.day)}. The cups need a day to recover.` };
    for (const id of who) meet(this.c, id);
    const no: Record<Id, string> = {}, coming: Id[] = [];
    for (const id of who) { const a = this.answer(id, kind, when); if (a.ok) coming.push(id); else no[id] = a.says; }
    if (!coming.length) return { ok: false, says: who.length === 1 ? `${this.name(who[0])} can’t: “${no[who[0]]}”` : `None of them can make it then. ${this.name(who[0])} says, “${no[who[0]]}”` };
    const plan: Plan = { id: newId('g'), kind, house: s.player.house, guests: who, coming, day: when.day, from: when.from, to: when.from + LASTS[kind], state: 'planned', came: [], no, tales: [] };
    const r = this.game.store.dispatch('gathering.set', { plan });
    if (!r.ok) return { ok: false, says: r.reason };
    this.changed();
    const day = when.day === s.clock.day ? 'today' : when.day === s.clock.day + 1 ? 'tomorrow' : `on ${dayName(when.day)}`;
    return { ok: true, says: `${NAMES[kind].name}, ${day} at ${tideName(when.from)}. ${among(coming.map((id) => this.name(id)))} ${coming.length > 1 ? 'are' : 'is'} coming.` };
  }
  hint(kind: Occasion, guests: Id[]): string {
    const s = this.s, h = s.houses[s.player.house], all = [...this.events.family(h.id).map((r) => r.id), ...guests], wheels = all.filter((id) => s.residents[id]?.aids.some((a) => a.def.includes('wheelchair'))), v = venueOf(h, wheels.length > 0), n = all.length, words = COUNT[n] ?? String(n), stand = Math.max(0, n - wheels.length);
    const barred = wheels.find((id) => guests.includes(id)), closed = barred && !v.nav.landing(true);
    if (closed) return `${this.name(barred)} would need a way up from the jetty that takes wheels.`;
    if (kind === 'supper' || kind === 'tea') {
      if (v.shut && barred) return `${this.name(barred)} couldn’t get to the table, so it would be out on deck. That’s no hardship.`;
      const seats = kind === 'tea' ? v.chairs + v.soft : v.chairs;
      if (!seats) return kind === 'supper' ? 'There’s no table with chairs yet. They’d eat standing up, like gulls.' : 'There’s nowhere to sit yet. They’d stand about like penguins, quite happily.';
      return seats >= stand ? `That makes ${words}, and there’s a seat for everybody.` : `That makes ${words}, and there ${seats === 1 ? 'is one seat' : `are ${COUNT[seats] ?? seats} seats`}. People will manage. People love managing.`;
    }
    if (v.floor.spots.length < 4) return 'It’s a tight fit just now. Moving a table would help, or everyone breathing in.';
    return `That makes ${words}. There’s most room ${v.floor.room ? `in the ${v.floor.name}` : 'out on deck'}, so it’ll be there.`;
  }
  cancel(id: Id): void {
    const c = this.c, g = this.plans().find((p) => p.id === id);
    if (!g) return;
    this.game.store.dispatch('gathering.drop', { id });
    // Anyone already on the way comes anyway. They have their coat on.
    for (const p of g.coming) { const m = c.minds.get(p); if (m?.visit?.act === 'gathering') m.visit = { ...m.visit, act: 'leaving', until: this.s.clock.day * 1440 + this.s.clock.minute + 25 }; }
    this.changed();
  }
  note(): Note | null { return noteIn(this.s); }
  read(): void { const n = this.note(); if (n && !n.seen) { this.game.store.dispatch('gathering.note', { note: { ...n, seen: true } }); this.changed(); } }

  /* ---------- Feelings ---------- */
  bondWords(a: Id, b: Id): string { return bondWords(this.s, a, b); }
  row(id: Id): { with: Id; why: string } | null { const r = rowsOf(this.s, id)[0]; return r ? { with: r.a === id ? r.b : r.a, why: r.why } : null; }
  async mend(from: Id, to: Id): Promise<boolean> {
    const s = this.s, sim = this.game.services.get('sim'), own = !!rowBetween(s, from, to), row = own ? null : this.row(to);
    if (isForeign(from) || isForeign(to) || (!own && !row)) return false;
    if (!(await sim.meet(from, to))) return false;
    if (own) return sim.talk(from, to, 'sorry');
    // A word from a friend takes the edge off. The two of them do the rest, before the day is out.
    if (!(await sim.talk(from, to, `peace:${row!.with}`))) return false;
    this.game.store.dispatch('sim.write', { apply: (d) => { for (const [k, v] of Object.entries(d.facts)) if (k.startsWith('row.') && k.slice(4).split('+').includes(to) && typeof v === 'string') { const f = v.split('|'); if (!f[2]) { f[1] = String(Number(f[1]) - 1440); d.facts[k] = f.join('|'); } } } });
    return true;
  }
}
const dist = (a: Mind, b: Mind): number => Math.hypot(a.actor.x - b.actor.x, a.actor.z - b.actor.z);
const stop = (t: string): string => (/[.!?…]$/.test(t) ? t : `${t}.`);

let host: Host | null = null, off: (() => void)[] = [];
habits.add({
  id: 'gathering', order: 20,
  must: (c, m) => (host?.c === c ? host.events.must(m) : null),
  minute: (c) => { if (host?.c === c) host.events.minute(); },
});

export { among, COUNT, LASTS, NAMES, STARTS };
export const part: LifePart = {
  id: 'company', order: 40,
  init(game) {
    const sim = game.services.find('sim');
    if (!sim) return;
    // The sim is also what every script walks about in; see sim/habits.
    host = new Host(sim as unknown as Ctx, game);
    game.services.provide('company', host);
    const settle = () => { game.store.dispatch('company.settle', {}); };
    settle();
    off.push(
      game.store.subscribe((_, ch) => { if (ch.type === 'replace') { host?.events.forget(); queueMicrotask(settle); host?.changed(); } }),
      game.bus.on('day.started', settle),
      // The news travels.
      game.bus.on('bond.turned', ({ a, b, to }) => {
        const s = game.store.state, names = [a, b].map((id) => s.residents[id]?.name ?? 'Someone'), mine = [a, b].some((id) => s.residents[id]?.home === s.player.house);
        if (to === 'sweet') game.bus.emit('toast', { text: `${names[0]} and ${names[1]} were seen holding hands. Nobody is to mention it.`, icon: 'heart' });
        else if (to === 'row' && mine) game.bus.emit('toast', { text: `${names[0]} and ${names[1]} are not speaking.`, icon: 'chat' });
        else if (to === 'mended') game.bus.emit('toast', { text: `${names[0]} and ${names[1]} have made it up.`, icon: 'heart' });
        host?.changed();
      }),
    );
  },
  dispose() { off.forEach((f) => f()); off = []; host = null; },
};
