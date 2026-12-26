import type { Id } from '@/core/types';
import * as check from './check';
import { JETTY_SIZE, type JettyState } from './contracts';
import { Wire, type Link } from './link';

export const PROTOCOL = 1;
/** Silence before a friend shows as away, before their line counts as cut, and before their berth is given up. */
export const AWAY = 7_000, CUT = 60_000, KEEP = 180_000;
const PING = 2_000;

export interface Msg { t: string; from?: Id; to?: Id; [k: string]: unknown }
export interface Member { id: Id; name: string; seat: number; away: boolean }
interface Berth extends Member { wire: Wire | null; pass: string; gone: number }
interface Pending { wire: Wire; hello: { uid: Id; name: string; pass: string } | null; invited: boolean; since: number; asked: boolean; seated(): void; turnedAway(e: Error): void }

/** Only these may pass from one guest to another. Everything about who is moored comes from the host. */
const PASSES = new Set(['doc', 'ops', 'need', 'pose', 'flag', 'say', 'door', 'home', 'help.ask', 'help.no', 'help.may', 'help.do', 'help.undo', 'help.redo', 'help.ack', 'recipe']);

export interface JettyEvents {
  state(state: JettyState, why?: string): void;
  arrived(m: Member): void;
  /** Same friend, new line: whatever they missed must be said again. */
  returned(m: Member): void;
  left(m: Member): void;
  changed(): void;
  knock(id: Id, name: string): void;
  message(m: Msg & { from: Id }): void;
  /** Host only: anything to tell a newcomer in the welcome. */
  greeting(): Record<string, unknown>;
  welcomed(extra: Record<string, unknown>): void;
}
export interface JettyOptions { uid: Id; name: string; catalogue: number; pass: string; now(): number; random(): string; on: JettyEvents }

/**
 * Who is moored, and passing messages between them. A star: every guest has one line, to the host,
 * and the host hands on what is meant for others and stamps who said it. Knows nothing of houses.
 */
export class Jetty {
  state: JettyState = 'alone';
  me: Id;
  /** The host's id. */
  hostId: Id | null = null;
  readonly members = new Map<Id, Member>();
  private berths = new Map<Id, Berth>();       // host
  private pending = new Map<string, Pending>(); // host
  private line: Wire | null = null;            // guest
  private pass: string;
  private pinged = 0; private lostAt = 0; private joinedAt = 0;
  private settle: { ok(): void; no(e: Error): void } | null = null;

  constructor(private o: JettyOptions) { this.me = o.uid; this.pass = o.pass; }
  get isHost(): boolean { return this.hostId === this.me && this.state === 'moored'; }
  get seat(): number { return this.members.get(this.me)?.seat ?? 0; }
  /** What lets us back to the same berth after our game was closed. */
  get returnPass(): string { return this.pass; }
  private go(state: JettyState, why?: string): void { if (state !== this.state) { this.state = state; this.o.on.state(state, why); } }

  /* ---------- Host ---------- */
  host(): void {
    if (this.state !== 'alone') throw new Error('You are already moored with friends.');
    this.me = this.hostId = this.o.uid;
    this.members.set(this.me, { id: this.me, name: this.o.name, seat: 0, away: false });
    this.go('moored');
  }
  /** Berths nobody has, counting those kept for a friend who dropped out. */
  get free(): number { return JETTY_SIZE - this.members.size; }

  /** Could anybody still tie up? A full jetty can, while one of its own is trying to get back. */
  get open(): boolean { return this.free > 0 || [...this.berths.values()].some((b) => b.away); }

  /** A new line to the host. `invited` guests walk straight in; others knock. `seated` settles when we know if they stay. */
  receive(link: Link, invited: boolean): { key: string; seated: Promise<void> } {
    const key = this.o.random();
    let seated = () => {}, turnedAway: (e: Error) => void = () => {};
    const settled = new Promise<void>((ok, no) => { seated = ok; turnedAway = no; });
    settled.catch(() => {});
    const p: Pending = { wire: null as never, hello: null, invited, since: this.o.now(), asked: false, seated, turnedAway };
    p.wire = new Wire(link, this.o.now, (m) => { if (this.pending.get(key) === p) this.hello(key, p, m); }, () => { p.turnedAway(new Error('Your friend’s game closed the line. Ask them to try again.')); if (this.pending.delete(key) && p.asked) this.o.on.changed(); });
    this.pending.set(key, p);
    return { key, seated: settled };
  }
  private refuse(p: Pending, why: string): void { p.turnedAway(new Error(why)); p.wire.send({ t: 'no', why }); p.wire.link.close(); }
  private hello(key: string, p: Pending, raw: unknown): void {
    const m = raw as Msg;
    if (m?.t !== 'hello' || p.hello) return;
    if (m.v !== PROTOCOL || m.catalogue !== this.o.catalogue) { this.pending.delete(key); return this.refuse(p, 'One of you has a newer Float Street. Update both games and try again.'); }
    if (typeof m.uid !== 'string' || !/^[a-z0-9]{4,24}$/.test(m.uid) || !check.text(m.name, 40) || !check.text(m.pass, 80)) { this.pending.delete(key); return this.refuse(p, 'Something went wrong. Try again.'); }
    p.hello = { uid: m.uid, name: m.name, pass: m.pass };
    const back = this.returning(p.hello);
    if (back) { this.pending.delete(key); return this.seatAgain(back, p); }
    if (this.free <= 0) { this.pending.delete(key); return this.refuse(p, 'That jetty is full. Four houses is the most it holds.'); }
    if (p.invited) { this.pending.delete(key); return this.seatNew(p); }
    p.asked = true;
    p.wire.send({ t: 'wait' });
    this.o.on.knock(key, m.name);
  }
  isPending(key: string): boolean { return this.pending.has(key); }
  knocks(): { id: string; name: string }[] { return [...this.pending].filter(([, p]) => p.asked).map(([id, p]) => ({ id, name: p.hello!.name })); }
  answer(key: string, yes: boolean): void {
    const p = this.pending.get(key);
    if (!p?.hello) return;
    this.pending.delete(key);
    if (!yes) this.refuse(p, 'They are not taking visitors just now.');
    else if (this.free <= 0) this.refuse(p, 'That jetty is full. Four houses is the most it holds.');
    else this.seatNew(p);
    this.o.on.changed();
  }
  private returning(h: { uid: Id; pass: string }): Berth | null { return h.pass ? [...this.berths.values()].find((b) => b.pass === h.pass) ?? null : null; }
  private seatNew(p: Pending): void {
    const h = p.hello!;
    // They have been quiet only because we kept them waiting.
    p.wire.last = this.o.now();
    // The same save open on two devices is two friends here, so the second gets a name of its own.
    let id = h.uid;
    for (let n = 2; this.members.has(id); n++) id = `${h.uid}x${n}`;
    const taken = new Set([...this.members.values()].map((m) => m.seat)), seat = [0, 1, 2, 3].find((n) => !taken.has(n))!;
    const b: Berth = { id, name: h.name, seat, away: false, wire: p.wire, pass: this.o.random(), gone: 0 };
    this.berths.set(id, b); this.members.set(id, b);
    this.listen(b, p.wire);
    this.welcome(b);
    p.seated();
    this.tell({ t: 'joined', who: plain(b) }, id);
    this.o.on.arrived(b); this.o.on.changed();
  }
  private seatAgain(b: Berth, p: Pending): void {
    const old = b.wire;
    b.wire = p.wire; b.away = false; b.gone = 0; b.name = p.hello!.name;
    old?.link.close();
    this.listen(b, p.wire);
    this.welcome(b);
    p.seated();
    this.tell({ t: 'back', who: plain(b) }, b.id);
    this.o.on.returned(b); this.o.on.changed();
  }
  private welcome(b: Berth): void {
    b.wire!.send({ t: 'welcome', you: b.id, host: this.me, pass: b.pass, members: [...this.members.values()].map(plain), ...this.o.on.greeting() });
  }
  private listen(b: Berth, wire: Wire): void {
    rewire(wire, (raw) => {
      if (b.wire !== wire) return;
      const m = raw as Msg;
      if (!m || typeof m !== 'object' || typeof m.t !== 'string') return;
      if (b.away) this.mark(b, false);
      if (m.t === 'ping') return wire.send({ t: 'pong', at: m.at });
      if (m.t === 'bye') return this.vacate(b);
      const passes = PASSES.has(m.t);
      if (!passes && !m.t.startsWith('lantern.')) return;
      m.from = b.id;
      if (passes && m.to !== this.me) {
        if (m.to) { const to = this.berths.get(m.to); if (to && to !== b) this.push(to, m); return; }
        this.tell(m, b.id);
      }
      this.o.on.message(m as Msg & { from: Id });
    }, () => { if (b.wire === wire && this.berths.get(b.id) === b) { b.wire = null; b.gone = this.o.now(); this.mark(b, true); } });
  }
  private mark(b: Berth, away: boolean): void {
    if (b.away === away) return;
    b.away = away;
    this.tell({ t: 'away', who: b.id, away }, b.id);
    this.o.on.changed();
  }
  /** Poses are the only thing worth dropping when a line is slow: newer ones are on their way. */
  private push(b: Berth, m: Msg): void { if (b.wire && !(m.t === 'pose' && b.wire.link.backlog > 60_000)) b.wire.send(m); }
  /** To every guest but one. */
  private tell(m: Msg, except?: Id): void { for (const b of this.berths.values()) if (b.id !== except) this.push(b, m); }
  private vacate(b: Berth, why?: string): void {
    if (this.berths.get(b.id) !== b) return;
    this.berths.delete(b.id); this.members.delete(b.id);
    const w = b.wire;
    b.wire = null;
    if (why) w?.send({ t: 'no', why });
    w?.link.close();
    this.tell({ t: 'left', who: b.id });
    this.o.on.left(b); this.o.on.changed();
  }
  untie(id: Id): void { const b = this.berths.get(id); if (b) this.vacate(b, 'The host untied your house.'); }

  /* ---------- Guest ---------- */
  /** Settles when the host has given us a berth. Also used to come back after a cut line. */
  join(link: Link): Promise<void> {
    if (this.state !== 'alone' && this.state !== 'lost') return Promise.reject(new Error('You are already moored with friends.'));
    const again = this.state === 'lost';
    this.go('joining');
    this.joinedAt = this.o.now();
    const wire = new Wire(link, this.o.now, (m) => { if (this.line === wire) this.heard(m as Msg); }, () => { if (this.line === wire) this.cut(); });
    this.line = wire;
    wire.send({ t: 'hello', v: PROTOCOL, catalogue: this.o.catalogue, uid: this.o.uid, name: this.o.name, pass: this.pass });
    this.again = again;
    return new Promise((ok, no) => { this.settle = { ok, no }; });
  }
  private again = false;
  /** Changed our mind before being let in. If this was a way back to a jetty, we are still looking for it. */
  abort(): void {
    if (this.state !== 'joining' && this.state !== 'waiting') return;
    if (this.again) this.line?.link.close(); else { this.line?.send({ t: 'bye' }); this.end(); }
  }
  private heard(m: Msg): void {
    if (!m || typeof m !== 'object' || typeof m.t !== 'string') return;
    const from = m.from;
    if (m.t === 'pong') return;
    if (m.t === 'ping') return this.line!.send({ t: 'pong', at: m.at });
    if (m.t === 'no') return this.end(check.text(m.why, 200) ? m.why : 'The jetty is closed.');
    if (this.state !== 'moored') {
      if (m.t === 'wait') return this.go('waiting');
      if (m.t !== 'welcome' || !Array.isArray(m.members) || !check.id(m.you) || !check.id(m.host) || !check.text(m.pass, 80)) return;
      const list = m.members.filter(member).slice(0, JETTY_SIZE);
      if (!list.some((q) => q.id === m.you) || !list.some((q) => q.id === m.host)) return;
      const before = this.again && this.me === m.you && this.hostId === m.host ? new Map(this.members) : null;
      if (this.again && !before) for (const q of this.members.values()) if (q.id !== this.me) this.o.on.left(q);
      this.me = m.you; this.hostId = m.host; this.pass = m.pass;
      this.members.clear();
      for (const q of list) this.members.set(q.id, q);
      this.go('moored');
      this.settle?.ok(); this.settle = null;
      this.o.on.welcomed(m);
      if (before) for (const q of before.values()) if (!this.members.has(q.id)) this.o.on.left(q);
      for (const q of list) if (q.id !== this.me) { if (before?.has(q.id)) this.o.on.returned(q); else this.o.on.arrived(q); }
      return this.o.on.changed();
    }
    const who = member(m.who) ? m.who : null, known = typeof m.who === 'string' ? this.members.get(m.who) : undefined;
    if (!from && m.t === 'joined' && who && who.id !== this.me && !this.members.has(who.id) && this.members.size < JETTY_SIZE) { this.members.set(who.id, who); this.o.on.arrived(who); return this.o.on.changed(); }
    if (!from && m.t === 'back' && who && this.members.has(who.id) && who.id !== this.me) { this.members.set(who.id, who); this.o.on.returned(who); return this.o.on.changed(); }
    if (!from && m.t === 'left' && known && known.id !== this.me) { this.members.delete(known.id); this.o.on.left(known); return this.o.on.changed(); }
    if (!from && m.t === 'away' && known) { known.away = m.away === true; return this.o.on.changed(); }
    if (from && from !== this.me && this.members.has(from)) this.o.on.message(m as Msg & { from: Id });
  }
  private cut(): void {
    this.line = null;
    if (this.state === 'moored' || (this.again && this.hostId)) {
      this.settle?.no(new Error('The line slipped. Try again.')); this.settle = null;
      this.lostAt = this.o.now();
      for (const m of this.members.values()) if (m.id !== this.me) m.away = true;
      this.go('lost'); this.o.on.changed();
    } else this.end('The line slipped before you were moored. Try again.');
  }

  /* ---------- Both ---------- */
  /** To one friend, or to all of them. */
  post(m: Msg, to?: Id): void {
    if (this.state !== 'moored') return;
    if (this.isHost) {
      m.from = this.me;
      if (!to) this.tell(m); else { const b = this.berths.get(to); if (b) this.push(b, m); }
    } else if (this.line && !(m.t === 'pose' && this.line.link.backlog > 60_000)) this.line.send(to ? { ...m, to } : m);
  }
  tick(): void {
    const now = this.o.now(), ping = now - this.pinged >= PING;
    if (ping) this.pinged = now;
    for (const [key, p] of this.pending) if (now - p.since > (p.asked ? 120_000 : 15_000)) { this.pending.delete(key); this.refuse(p, 'Nobody answered.'); this.o.on.changed(); }
    for (const b of [...this.berths.values()]) {
      if (!b.wire) { if (now - b.gone > KEEP) this.vacate(b); continue; }
      if (ping) b.wire.send({ t: 'ping', at: now });
      const quiet = now - b.wire.last;
      if (quiet > CUT) b.wire.link.close(); else if (quiet > AWAY) this.mark(b, true);
    }
    if (this.line) {
      if (ping && this.state === 'moored') this.line.send({ t: 'ping', at: now });
      const quiet = now - this.line.last, host = this.members.get(this.hostId ?? '');
      if (this.state === 'joining' && now - this.joinedAt > 15_000) this.line.link.close();
      else if (this.state === 'moored') {
        if (quiet > CUT) this.line.link.close();
        else if (host && host.away !== quiet > AWAY) { host.away = quiet > AWAY; this.o.on.changed(); }
      }
    }
    if (this.state === 'lost' && now - this.lostAt > KEEP) this.end('Your friends’ jetty has drifted out of reach.');
  }
  /**
   * After the game slept in the background, everyone looks silent although nobody left. Give them
   * all a fresh start before judging.
   */
  woke(): void { const now = this.o.now(); if (this.line) this.line.last = now; for (const b of this.berths.values()) if (b.wire) b.wire.last = now; }

  leave(): void {
    if (this.isHost) for (const b of this.berths.values()) b.wire?.send({ t: 'no', why: `${this.o.name || 'The host'} has cast off, so the jetty is closed.` });
    else this.line?.send({ t: 'bye' });
    this.pass = '';
    this.end();
  }
  private end(why?: string): void {
    if (this.state === 'alone') return;
    const lines = [this.line, ...[...this.berths.values()].map((b) => b.wire), ...[...this.pending.values()].map((p) => p.wire)];
    this.line = null; this.berths.clear(); this.pending.clear(); this.members.clear(); this.hostId = null; this.me = this.o.uid; this.again = false;
    for (const w of lines) w?.link.close();
    const s = this.settle;
    this.settle = null;
    this.go('alone', why);
    s?.no(new Error(why ?? 'You untied.'));
    this.o.on.changed();
  }
}
const plain = (m: Member): Member => ({ id: m.id, name: m.name, seat: m.seat, away: m.away });
const member = (v: unknown): v is Member => { const m = v as Member; return typeof m === 'object' && m !== null && check.id(m.id) && !m.id.includes('~') && check.text(m.name, 40) && [0, 1, 2, 3].includes(m.seat) && typeof m.away === 'boolean'; };
/** Give a line that is already talking to somebody new. */
function rewire(w: Wire, receive: (m: unknown) => void, closed: () => void): void { w.receive = receive; w.link.onClose = closed; }
