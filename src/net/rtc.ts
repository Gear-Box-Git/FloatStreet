import { CodeError, pack, readSdp, spots, unpack, writeSdp, type Ticket } from './code';
import type { Link } from './link';

/**
 * Free public address lookups, used only for a friend on another network. They see that a device
 * asked, and nothing about the game. No relay: that would need a paid server.
 */
const LOOKUP: RTCIceServer[] = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
const GATHER_MS = { near: 1500, far: 5000 };
/** A busy tablet can take longer than that to find even its own address, and a code without one is no use. */
const GATHER_MOST = 10_000;
/** The host has both codes, so it should not take long. A guest waits for a person to carry the reply back. */
const HOST_MS = 45_000, GUEST_MS = 15 * 60_000;
/**
 * A browser stops trying an address after about 13 seconds of silence, which is far too soon for
 * somebody pasting a code into a message. Offering the addresses again as a newer round (the same
 * round is ignored) keeps it trying, which also keeps the way open through the guest's own router.
 */
const RETRY_MS = 4_000;
const NO_ROUTE = 'The two devices could not reach each other. Being on the same Wi-Fi usually fixes it.';

export const canConnect = (): boolean => typeof RTCPeerConnection !== 'undefined';

class RtcLink implements Link {
  onFrame: ((f: string) => void) | null = null;
  onClose: (() => void) | null = null;
  private done = false;
  constructor(private pc: RTCPeerConnection, private ch: RTCDataChannel) {
    ch.onmessage = (e) => { if (typeof e.data === 'string') this.onFrame?.(e.data); };
    ch.onclose = () => this.close();
    // `disconnected` often mends itself within seconds; `failed` never does.
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' || pc.connectionState === 'closed') this.close(); };
  }
  get open(): boolean { return !this.done && this.ch.readyState === 'open'; }
  get backlog(): number { return this.ch.bufferedAmount; }
  send(f: string): void { try { this.ch.send(f); } catch { this.close(); } }
  close(): void {
    if (this.done) return;
    this.done = true;
    // Let a goodbye that is still queued get out first.
    const end = () => { this.ch.close(); this.pc.close(); };
    if (this.ch.readyState === 'open' && this.ch.bufferedAmount) setTimeout(end, 300); else end();
    this.onClose?.();
  }
}

function begin(far: boolean): { pc: RTCPeerConnection; ch: RTCDataChannel; link: Promise<Link>; reach(t: Ticket, ms: number): Promise<void>; cancel(): void } {
  const pc = new RTCPeerConnection({ iceServers: far ? LOOKUP : [] });
  // Both sides declare the same channel, so neither waits to be told about it.
  const ch = pc.createDataChannel('jetty', { negotiated: true, id: 1, ordered: true });
  let fail: (e: Error) => void = () => {}, timer: ReturnType<typeof setTimeout> | undefined, again: ReturnType<typeof setInterval> | undefined;
  const stop = () => { clearTimeout(timer); clearInterval(again); };
  const link = new Promise<Link>((resolve, reject) => {
    fail = (e) => { stop(); pc.close(); reject(e); };
    ch.onopen = () => { stop(); resolve(new RtcLink(pc, ch)); };
  });
  link.catch(() => {});
  return {
    pc, ch, link,
    async reach(t, ms) {
      await pc.setRemoteDescription({ type: t.kind, sdp: writeSdp({ ...t, at: [] }) });
      let round = 0;
      const offer = () => { for (const candidate of spots(t, round++)) pc.addIceCandidate({ candidate, sdpMid: '0', usernameFragment: t.ufrag }).catch(() => {}); };
      offer();
      timer = setTimeout(() => fail(new CodeError(NO_ROUTE)), ms);
      again = setInterval(offer, RETRY_MS);
    },
    cancel() { if (ch.readyState !== 'open') fail(new CodeError('Cancelled.')); },
  };
}
function gathered(pc: RTCPeerConnection, ms: number): Promise<void> {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((resolve) => {
    let late = false;
    const some = () => /^a=candidate:\S+ 1 udp/im.test(pc.localDescription?.sdp ?? ''), look = () => { if (pc.iceGatheringState === 'complete' || (late && some())) done(); };
    const soon = setTimeout(() => { late = true; look(); }, ms), last = setTimeout(() => done(), GATHER_MOST);
    const done = () => { clearTimeout(soon); clearTimeout(last); resolve(); };
    pc.onicegatheringstatechange = look; pc.addEventListener('icecandidate', () => queueMicrotask(look));
  });
}

const reachable = (t: Ticket): Ticket => { if (!t.at.length) throw new CodeError('This device is not on a network. Turn on Wi-Fi and try again.'); return t; };

export interface Invitation { code: string; accept(reply: string): Promise<Link>; cancel(): void }
export async function makeInvitation(far: boolean): Promise<Invitation> {
  const c = begin(far), pair = Math.floor(Math.random() * 65536);
  try {
    await c.pc.setLocalDescription(await c.pc.createOffer());
    await gathered(c.pc, far ? GATHER_MS.far : GATHER_MS.near);
    const code = pack(reachable(readSdp(c.pc.localDescription!.sdp, 'offer', pair)));
    let used = false;
    return {
      code, cancel: c.cancel,
      async accept(reply) {
        const t = unpack(reply);
        if (t.kind !== 'answer') throw new CodeError('That is an invitation. Paste the reply your friend sent back.');
        if (t.pair !== pair) throw new CodeError('That reply belongs to a different invitation.');
        if (!used) { used = true; await c.reach(t, HOST_MS); }
        return c.link;
      },
    };
  } catch (e) { c.cancel(); throw e; }
}
export async function answerInvitation(code: string, far: boolean): Promise<{ reply: string; link: Promise<Link>; cancel(): void }> {
  const t = unpack(code);
  if (t.kind !== 'offer') throw new CodeError('That is a reply. Paste it on the device that made the invitation.');
  const c = begin(far);
  try {
    await c.reach(t, GUEST_MS);
    // The host opens the encrypted line, since it is the last to be ready. A guest who started would
    // call into silence, less and less often, and after a few minutes would hardly be calling at all.
    const { sdp } = await c.pc.createAnswer();
    await c.pc.setLocalDescription({ type: 'answer', sdp: sdp!.replace('a=setup:active', 'a=setup:passive') });
    await gathered(c.pc, far ? GATHER_MS.far : GATHER_MS.near);
    return { reply: pack(reachable(readSdp(c.pc.localDescription!.sdp, 'answer', t.pair))), link: c.link, cancel: c.cancel };
  } catch (e) { c.cancel(); throw e; }
}
