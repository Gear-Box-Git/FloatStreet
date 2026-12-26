import type { Game } from '@/core/game';
import { CodeError, pack, unpack } from './code';
import type { Near, NearbyService } from './contracts';
import type { Friends } from './friends';
import type { Radio } from './radio';
import { answerInvitation, makeInvitation } from './rtc';

/** Devices we answer at once. Each costs a connection, and a jetty has three berths to give. */
const AT_ONCE = 4;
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

/**
 * Jetties on the same Wi-Fi, found without codes. The app only passes one code each way; after that
 * it is the same encrypted line as any other friend's, and the host still has to say yes.
 */
export class Nearby implements NearbyService {
  private found = new Map<string, Near>();
  private looking = false; private wanted = false; private shown = false; private busy = 0;
  private off: (() => void)[] = [];
  blocked = false;
  constructor(private game: Game, private friends: Friends, readonly radio: Radio | null, private changed: () => void) {
    if (!radio) return;
    this.off.push(
      radio.on('found', (n) => { this.found.set(n.id, { id: n.id, name: n.name.slice(0, 40) }); this.changed(); }),
      radio.on('gone', (n) => { if (this.found.delete(n.id)) this.changed(); }),
      radio.on('call', (c) => void this.called(c)),
    );
  }
  dispose(): void { this.look(false); this.welcome(false); this.off.forEach((f) => f()); }
  get supported(): boolean { return !!this.radio; }
  list(): Near[] { return [...this.found.values()].sort((a, b) => a.name.localeCompare(b.name)); }

  /** Android asks the player once. Without a yes, nothing on the same Wi-Fi can be reached, codes included. */
  async allowed(): Promise<boolean> {
    if (!this.radio) return true;
    const ok = await this.radio.allow().catch(() => false);
    if (this.blocked === ok) { this.blocked = !ok; this.changed(); }
    return ok;
  }
  look(on: boolean): void {
    if (!this.radio || on === this.looking) return;
    this.looking = on; this.found.clear(); this.changed();
    if (!on) return void this.radio.stopLooking().catch(() => {});
    void this.allowed().then((ok) => (ok && this.looking ? this.radio!.look() : undefined)).catch((e) => { console.warn('Could not look for jetties nearby', e); this.looking = false; });
  }
  /** May be said before the jetty is there, while the first invitation is still being written. */
  welcome(on: boolean): void { this.wanted = on; void this.sync(); }
  get welcoming(): boolean { return this.wanted; }
  /** Called whenever anything about the jetty changes: a full or closed one should not be on anybody's list. */
  async sync(): Promise<void> {
    const j = this.friends.jetty;
    const show = !!this.radio && this.wanted && !!j?.isHost && j.free > 0;
    if (show === this.shown) return;
    this.shown = show;
    try {
      if (!show) return await this.radio!.close();
      if (await this.allowed()) { if (this.shown) await this.radio!.open(this.game.store.state.player.name.trim().slice(0, 40) || 'A friend'); }
      else { this.shown = this.wanted = false; this.changed(); }
    } catch (e) { console.warn('Could not show this jetty to devices nearby', e); this.shown = this.wanted = false; this.changed(); }
  }
  private async called(c: { call: string; code: string; from: string }): Promise<void> {
    const j = this.friends.jetty;
    if (!this.shown || !j?.isHost || j.free <= 0 || this.busy >= AT_ONCE) return void this.radio!.answer(c.call, '').catch(() => {});
    this.busy++;
    try {
      const a = await answerInvitation(atAddress(c.code, c.from), false), here = await this.radio!.here().catch(() => null);
      const tooLong = setTimeout(a.cancel, 30_000);
      await this.radio!.answer(c.call, atAddress(a.reply, here));
      const link = await a.link.finally(() => clearTimeout(tooLong));
      if (this.friends.jetty === j) this.friends.receive(link, false); else link.close();
    } catch (e) { console.warn('Someone nearby could not be reached', e); } finally { this.busy--; }
  }
  async moor(id: string): Promise<void> {
    if (!this.radio || !this.found.has(id)) throw new Error('That jetty has gone.');
    if (!(await this.allowed())) throw new Error(REFUSED);
    const inv = await makeInvitation(false);
    try {
      const { reply, from } = await this.radio.call(id, atAddress(inv.code, await this.radio.here().catch(() => null)));
      if (!reply) throw new CodeError('That jetty is full, or has just closed.');
      return await this.friends.dial(await inv.accept(atAddress(reply, from)));
    } catch (e) { inv.cancel(); throw e; }
  }
}
