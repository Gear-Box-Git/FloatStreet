import type { Game } from '@/core/game';
import type { Id } from '@/core/types';
import { hash, newId, rng } from '@/core/util';
import * as check from './check';
import { weekOf } from './commands';
import type { JettyState, Lantern, LanternService, Night } from './contracts';
import type { Friends } from './friends';
import type { Msg } from './jetty';

export const GOAL = 40, EACH = 6;
const SATURDAY = 5, DUSK = 18 * 60;
/** A neighbour finishes a lantern about this often, in seconds. */
const PACE = 5;
const SOLO = 'me';

/** How many the neighbours have made by now. Every device works this out alone and gets the same answer. */
export const neighboursMade = (night: Night, seconds: number): number => Math.min(night.neighbours, Math.floor(night.neighbours * 0.6 + seconds / PACE));

/**
 * Where a lantern has drifted to, `seconds` after it went on the water. `along` runs -1..1 beside
 * the jetty and `out` is metres from its edge. Same answer everywhere, so nothing has to be sent.
 */
export function drift(l: Lantern, seconds: number): { along: number; out: number; bob: number; turn: number } {
  const r = rng(hash(l.id)), a = r(), b = r(), c = r(), t = Math.max(0, seconds);
  const out = 1 + (1 - Math.exp(-t / 45)) * (6 + b * 16) + Math.sin(t * 0.07 + a * 6) * 0.4;
  return { along: Math.max(-1, Math.min(1, l.lane * 2 - 1 + Math.sin(t * 0.03 + c * 6) * 0.05)), out, bob: Math.sin(t * 1.1 + a * 6) * 0.03, turn: a * 6.28 + t * (0.05 + c * 0.08) };
}

export class LanternNight implements LanternService {
  private now: Night | null = null;
  private began = 0;
  private cheered = false;
  private listeners = new Set<() => void>();
  constructor(private game: Game, private friends: Friends, private clock: () => number = () => performance.now()) {
    friends.extra = {
      message: (m) => this.heard(m),
      greeting: () => (this.now ? { night: this.now, night_t: this.elapsed() } : {}),
      welcomed: (x) => this.welcomed(x),
      state: (s) => this.moored(s),
      // Another save was opened. That evening was not theirs.
      replaced: () => { this.now = null; this.changed(); },
    };
  }
  onChange(fn: () => void): () => void { this.listeners.add(fn); return () => void this.listeners.delete(fn); }
  private changed(): void { for (const f of [...this.listeners]) f(); }
  private get me(): Id { const j = this.friends.jetty; return j && (j.state === 'moored' || j.state === 'lost') ? j.me : SOLO; }
  /** Do we keep the count? True alone, and for the host. */
  private get keeper(): boolean { const j = this.friends.jetty; return !j || j.isHost; }
  private post(m: Msg, to?: Id): void { this.friends.jetty?.post(m, to); }

  due(): boolean { const { clock, facts } = this.game.store.state; return clock.day % 7 === SATURDAY && clock.minute >= DUSK && !(facts['lantern.day'] !== undefined && weekOf(Number(facts['lantern.day'])) === weekOf(clock.day)); }
  night(): Night | null { return this.now; }
  elapsed(): number { return this.now ? (this.clock() - this.began) / 1000 : 0; }
  tally(): { made: number; goal: number } { return this.now ? { made: neighboursMade(this.now, this.elapsed()) + Object.keys(this.now.lanterns).length, goal: this.now.goal } : { made: 0, goal: GOAL }; }
  mine(): Lantern[] { return this.now ? Object.values(this.now.lanterns).filter((l) => l.by === this.me) : []; }

  open(): { ok: true } | { ok: false; reason: string } {
    if (this.now) return { ok: true };
    if (!this.due()) return { ok: false, reason: 'Lantern Night is on Saturday evening.' };
    const j = this.friends.jetty;
    if (j && j.state !== 'moored') return { ok: false, reason: 'Wait until you are moored.' };
    if (this.keeper) this.start(); else this.post({ t: 'lantern.open' }, j!.hostId!);
    return { ok: true };
  }
  private start(): void {
    const players = this.friends.jetty?.members.size ?? 1;
    this.begin({ id: newId('night'), goal: GOAL, neighbours: GOAL - 2 * players, lanterns: {} }, 0);
    this.post({ t: 'lantern.night', night: this.now, at: 0 });
  }
  private begin(night: Night, seconds: number): void {
    const fresh = this.now?.id !== night.id;
    if (fresh) this.credit();
    this.now = night; this.began = this.clock() - seconds * 1000;
    if (fresh) { this.cheered = false; this.game.bus.emit('lantern.opened', { night: night.id }); }
    this.changed();
  }

  make(l: { style: string; look: Lantern['look']; maker?: string }): { ok: true; id: Id } | { ok: false; reason: string } {
    if (!this.now) return { ok: false, reason: 'Lantern Night has not begun.' };
    if (this.mine().length >= EACH) return { ok: false, reason: 'That is all the paper you have. Float the ones you made.' };
    const lantern: Lantern = { id: newId('lantern'), by: this.me, maker: (l.maker ?? this.game.store.state.player.name).slice(0, 60), style: l.style, look: l.look, floated: null, lane: Math.random() };
    if (!check.lantern(lantern)) return { ok: false, reason: 'That lantern did not hold together.' };
    this.keep(lantern);
    if (this.keeper) this.post({ t: 'lantern.made', lantern }); else this.post({ t: 'lantern.make', lantern }, this.friends.jetty!.hostId!);
    return { ok: true, id: lantern.id };
  }
  float(id: Id): boolean {
    const l = this.now?.lanterns[id];
    if (!l || l.by !== this.me || l.floated !== null) return false;
    this.launch(id, this.elapsed());
    if (this.keeper) this.post({ t: 'lantern.afloat', id, at: this.now!.lanterns[id].floated }); else this.post({ t: 'lantern.float', id }, this.friends.jetty!.hostId!);
    return true;
  }
  private keep(l: Lantern): void { this.now = { ...this.now!, lanterns: { ...this.now!.lanterns, [l.id]: l } }; this.changed(); this.cheer(); }
  private launch(id: Id, at: number): void {
    const l = this.now?.lanterns[id];
    if (!l) return;
    const first = l.floated === null;
    this.now = { ...this.now!, lanterns: { ...this.now!.lanterns, [id]: { ...l, floated: at } } };
    if (first) this.game.bus.emit('lantern.floated', { lantern: id, by: l.by, mine: l.by === this.me });
    this.changed();
  }
  private cheer(): void { const { made, goal } = this.tally(); if (this.now && !this.cheered && made >= goal) { this.cheered = true; this.game.bus.emit('lantern.goal', { made }); this.changed(); } }

  close(): void {
    if (!this.now) return;
    if (this.keeper) this.post({ t: 'lantern.over' });
    this.finish();
  }
  private credit(): void { const made = this.mine().map((l) => l.id); if (this.now && made.length) this.game.store.dispatch('net.lanterns', { night: this.now.id, day: this.game.store.state.clock.day, made }); }
  /** This week's night is done for this save, if we took part. */
  private finish(): void {
    this.credit();
    this.now = null;
    this.changed();
  }

  private heard(m: Msg & { from: Id }): void {
    const j = this.friends.jetty!;
    if (j.isHost) {
      const n = this.now, l = m.lantern;
      if (m.t === 'lantern.open') { if (n) this.post({ t: 'lantern.night', night: n, at: this.elapsed() }, m.from); else this.start(); }
      if (!n) return;
      if (m.t === 'lantern.make' && check.lantern(l) && l.by === m.from && !Object.hasOwn(n.lanterns, l.id) && Object.values(n.lanterns).filter((q) => q.by === m.from).length < EACH) { this.keep(l); this.post({ t: 'lantern.made', lantern: l }); }
      if (m.t === 'lantern.float' && check.id(m.id) && Object.hasOwn(n.lanterns, m.id) && n.lanterns[m.id].by === m.from && n.lanterns[m.id].floated === null) { this.launch(m.id, this.elapsed()); this.post({ t: 'lantern.afloat', id: m.id, at: this.now!.lanterns[m.id].floated }); }
      return;
    }
    if (m.from !== j.hostId) return;
    if (m.t === 'lantern.night' && check.night(m.night) && Number.isFinite(m.at)) return this.begin(m.night, m.at as number);
    if (!this.now) return;
    if (m.t === 'lantern.made' && check.lantern(m.lantern)) this.keep({ ...m.lantern, floated: m.lantern.floated ?? this.now.lanterns[m.lantern.id]?.floated ?? null });
    if (m.t === 'lantern.afloat' && check.id(m.id) && Number.isFinite(m.at)) this.launch(m.id, m.at as number);
    if (m.t === 'lantern.over') this.finish();
  }
  /** Joined, or came back, while the lanterns were already out. Ours come along. */
  private welcomed(x: Record<string, unknown>): void {
    if (!check.night(x.night) || !Number.isFinite(x.night_t)) { if (this.now) this.finish(); return; }
    const had = this.now, me = this.me, mine = had ? Object.values(had.lanterns).filter((l) => l.by === me) : [];
    this.begin(x.night, x.night_t as number);
    if (had && had.id !== x.night.id) return;
    const host = this.friends.jetty!.hostId!;
    for (const l of mine) {
      const there = this.now!.lanterns[l.id];
      if (!there) { this.keep(l); this.post({ t: 'lantern.make', lantern: { ...l, floated: null } }, host); }
      if (l.floated !== null && !there?.floated) { this.launch(l.id, l.floated); this.post({ t: 'lantern.float', id: l.id }, host); }
    }
  }
  /**
   * Alone, our lanterns are signed `me`; moored, with our name on the jetty. If the jetty breaks up,
   * the lanterns stay on the water and the evening carries on alone.
   */
  private moored(state: JettyState): void {
    if (state === 'moored') { this.sign(SOLO, this.me); this.signed = this.me; }
    if (state === 'alone') { this.sign(this.signed, SOLO); this.signed = SOLO; }
  }
  private signed: Id = SOLO;
  private sign(from: Id, to: Id): void {
    if (!this.now || from === to) return;
    this.now = { ...this.now, lanterns: Object.fromEntries(Object.entries(this.now.lanterns).map(([k, l]) => [k, l.by === from ? { ...l, by: to } : l])) };
    this.changed();
  }
  update(): void { this.cheer(); }
}
