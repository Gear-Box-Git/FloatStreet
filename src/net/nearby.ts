import type { Game } from '@/core/game';
import { CodeError, pack, unpack } from './code';
import type { Near, NearbyService } from './contracts';
import type { Friends } from './friends';
import type { Jetty } from './jetty';
import type { Link } from './link';
import type { Radio } from './radio';
import { answerInvitation, makeInvitation } from './rtc';

/** Callers waiting for us or for the host at any one time. Each costs a connection, and a jetty has three berths to give. */
const AT_ONCE = 4;
/** After a no, the same device is not heard again for this long. */
const COOL_MS = 60_000;
/** Both devices write a code, and the slowest take several seconds over it. */
const CALL_MS = 30_000;
export const REFUSED = 'Android has to let Float Street find nearby devices first. You can allow it in the app’s settings, under permissions.';

const isIp = (s: string) => /^\d{1,3}(\.\d{1,3}){3}$/.test(s) || s.includes(':');
/**
 * Browsers hide a device's own address behind a made-up name that only some networks can look up.
 * We know the real one, so write that in its place.
 */
export function atAddress(code: string, ip: string | null): string {
  if (!ip || !isIp(ip)) return code;
  const t = unpack(code), seen = new Set<string>();
  const at = t.at.map((a) => (a.kind === 'host' && !isIp(a.ip) ? { ...a, ip } : a)).filter((a) => { const k = `${a.ip}|${a.port}`; return !seen.has(k) && !!seen.add(k); });
  return pack({ ...t, at });
}

interface Caller { key: string | null; cancel(): void }

/**
 * Jetties on the same Wi-Fi, found without codes. The app only passes one code each way; after that
 * it is the same encrypted line as any other friend's, and the host still has to say yes.
 */
export class Nearby implements NearbyService {
  private found = new Map<string, Near>();
  private looking = false; private wanted = false; private shown = false;
  /** Who is calling, by address, and the key of their knock once they have one. */
  private callers = new Map<string, Caller>();
  private cooling = new Map<string, number>();
  private off: (() => void)[] = [];
  blocked = false;
  /** Android gave up looking. */
  stuck = false;
  constructor(private game: Game, private friends: Friends, readonly radio: Radio | null, private changed: () => void) {
    if (!radio) return;
    // The page may have started again while the app went on showing a jetty that is no longer there.
    this.quietly(radio.close()); this.quietly(radio.stopLooking());
    this.off.push(
      radio.on('found', (n) => { if (!this.looking) return; this.found.set(n.id, { id: n.id, name: n.name.slice(0, 40) }); this.changed(); }),
      radio.on('gone', (n) => { if (this.found.delete(n.id)) this.changed(); }),
      radio.on('failed', ({ what }) => { if (what === 'open') this.hidden(); else this.lost(); }),
      radio.on('call', (c) => void this.called(c)),
    );
  }
  dispose(): void { this.look(false); this.welcome(false); this.off.forEach((f) => f()); }
  private hidden(): void { this.shown = this.wanted = false; this.quietly(this.radio!.close()); this.changed(); }
  private lost(): void { if (!this.looking) return; this.looking = false; this.stuck = true; this.found.clear(); this.quietly(this.radio!.stopLooking()); this.changed(); }
  private quietly(p: Promise<unknown>): void { p.catch(() => {}); }
  get supported(): boolean { return !!this.radio; }
  list(): Near[] { return [...this.found.values()].sort((a, b) => a.name.localeCompare(b.name)); }

  /** Without a yes, nothing on the same Wi-Fi can be reached, codes included. */
  async allowed(ask: boolean): Promise<boolean> {
    if (!this.radio) return true;
    const ok = await this.radio.allow(ask).catch(() => false);
    if (this.blocked === ok) { this.blocked = !ok; this.changed(); }
    return ok;
  }
  async ask(): Promise<boolean> { const ok = await this.allowed(true); if (ok) this.resume(); return ok; }
  /** The player may have been to Android's settings and changed their mind. */
  woke(): void { if (this.blocked) void this.allowed(false).then((ok) => { if (ok) this.resume(); }); }
  private resume(): void { void this.sync(); if (this.looking) this.search(false); }

  look(on: boolean): void {
    if (!this.radio) return;
    if (!on) this.stuck = false;
    if (on === this.looking) return;
    this.looking = on; this.stuck = false; this.found.clear(); this.changed();
    if (on) this.search(true); else this.quietly(this.radio.stopLooking());
  }
  private search(ask: boolean): void {
    void this.allowed(ask).then((ok) => (ok && this.looking ? this.radio!.look() : undefined)).catch((e) => { console.warn('Could not look for jetties nearby', e); this.lost(); });
  }
  /** May be said before the jetty is there, while the first invitation is still being written. */
  welcome(on: boolean): void { this.wanted = on; void this.sync(); }
  get welcoming(): boolean { return this.wanted && !this.blocked && !!this.friends.jetty?.isHost; }
  /** Called whenever anything about the jetty changes: a full or closed one should not be on anybody's list. */
  async sync(): Promise<void> {
    const j = this.friends.jetty, show = !!this.radio && this.wanted && !!j?.isHost && j.open;
    if (show === this.shown) return;
    this.shown = show;
    try {
      if (!show) return await this.radio!.close();
      if (!(await this.allowed(false))) this.shown = false;
      else if (this.shown) await this.radio!.open(this.game.store.state.player.name.trim().slice(0, 40) || 'A friend');
    } catch (e) { console.warn('Could not show this jetty to devices nearby', e); this.hidden(); }
  }

  /** The host said no to this knock. */
  refused(key: string): void { for (const [from, c] of this.callers) if (c.key === key) this.cooling.set(from, Date.now() + COOL_MS); }
  private mayCall(j: Jetty, from: string): boolean {
    for (const [who, c] of this.callers) if (c.key !== null && !j.isPending(c.key)) this.callers.delete(who);
    for (const [who, until] of this.cooling) if (until < Date.now()) this.cooling.delete(who);
    // Calling again before the line is up means they gave up on the first call. The new one takes its place.
    const before = this.callers.get(from);
    if (before?.key === null) { this.callers.delete(from); before.cancel(); }
    return !this.callers.has(from) && !this.cooling.has(from) && this.callers.size < AT_ONCE;
  }
  private async called(c: { call: string; code: string; from: string }): Promise<void> {
    const j = this.friends.jetty, no = () => this.quietly(this.radio!.answer(c.call, ''));
    if (!this.shown || !j?.isHost || !j.open || !this.mayCall(j, c.from)) return no();
    let answered = false, over = false, hangUp = () => {};
    const me: Caller = { key: null, cancel: () => { over = true; hangUp(); } }, forget = () => { if (this.callers.get(c.from) === me) this.callers.delete(c.from); };
    this.callers.set(c.from, me);
    try {
      const a = await answerInvitation(atAddress(c.code, c.from), false), here = await this.radio!.here().catch(() => null);
      hangUp = a.cancel;
      if (over) throw new Error('They called again.');
      await this.radio!.answer(c.call, atAddress(a.reply, here)); answered = true;
      const tooLong = setTimeout(a.cancel, CALL_MS), link = await a.link.finally(() => clearTimeout(tooLong));
      if (this.friends.jetty !== j || over) { link.close(); return forget(); }
      const knock = this.friends.receive(link, false);
      if (knock) me.key = knock.key; else forget();
    } catch (e) {
      console.warn('Someone nearby could not be reached', e);
      hangUp(); if (!answered) no();
      forget();
    }
  }

  moor(id: string): { moored: Promise<void>; cancel(): void } {
    let over = false, stop: (e: Error) => void = () => {}, undo: (() => void)[] = [];
    const stopped = new Promise<never>((_, no) => { stop = no; });
    stopped.catch(() => {});
    const cancel = () => { if (over) return; over = true; stop(new Error('Cancelled.')); for (const f of undo) f(); };
    const go = async (): Promise<void> => {
      if (!this.radio || !this.found.has(id)) throw new Error('That jetty has gone.');
      if (!(await this.allowed(true))) throw new Error(REFUSED);
      const inv = await makeInvitation(false);
      undo.push(inv.cancel);
      if (over) { inv.cancel(); return; }
      const mine = atAddress(inv.code, await this.radio.here().catch(() => null));
      if (over) return;
      // Some versions of Android never answer about a device that has just gone.
      const late = setTimeout(() => stop(new Error('That jetty did not answer. Try again.')), CALL_MS);
      const { reply, from } = await Promise.race([this.radio.call(id, mine), stopped]).finally(() => clearTimeout(late));
      if (!reply) throw new CodeError('They cannot take visitors just now. Try again in a minute.');
      const link: Link = await inv.accept(atAddress(reply, from));
      if (over) return link.close();
      const done = this.friends.dial(link), j = this.friends.jetty;
      undo = [() => j?.abort()];
      await done;
    };
    const moored = Promise.race([go().catch((e) => { undo.forEach((f) => f()); throw e; }), stopped]).finally(() => { over = true; });
    moored.catch(() => {});
    return { moored, cancel };
  }
}
