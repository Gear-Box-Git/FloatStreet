import { hash } from '@/core/util';

/**
 * Invitation and reply codes. A WebRTC description is about 600 letters, nearly all of it the same
 * every time. This keeps only what differs, so a code is short enough to paste into a message.
 */
export interface Address { ip: string; port: number; kind: 'host' | 'srflx' }
export interface Ticket {
  kind: 'offer' | 'answer';
  /** Ties a reply to its invitation. */
  pair: number;
  ufrag: string; pwd: string;
  /** SHA-256 of the device's certificate. Whoever holds the code can check they reached the right device. */
  print: Uint8Array;
  at: Address[];
}
const VERSION = 1, HEAD = 'FS-';
export class CodeError extends Error {}

const v4 = (ip: string) => /^\d{1,3}(\.\d{1,3}){3}$/.test(ip) && ip.split('.').every((n) => +n < 256);

export function readSdp(sdp: string, kind: Ticket['kind'], pair: number): Ticket {
  const field = (name: string) => new RegExp(`^a=${name}:(.+?)\\r?$`, 'm').exec(sdp)?.[1] ?? '';
  const print = field('fingerprint');
  if (!/^sha-256 /i.test(print)) throw new CodeError('This device cannot make a code.');
  const at: Address[] = [];
  for (const m of sdp.matchAll(/^a=candidate:\S+ 1 udp \d+ (\S+) (\d+) typ (host|srflx)/gim)) at.push({ ip: m[1].toLowerCase(), port: +m[2], kind: m[3] as Address['kind'] });
  // Local addresses first, then the internet one. A handful covers every tablet; more only makes a longer code.
  const seen = new Set<string>(), usable = at.filter((a) => a.ip !== '127.0.0.1' && a.ip !== '::1' && !a.ip.startsWith('fe80') && !seen.has(`${a.ip}|${a.port}`) && seen.add(`${a.ip}|${a.port}`));
  const pick = [...usable.filter((a) => a.kind === 'host').slice(0, 4), ...usable.filter((a) => a.kind === 'srflx').slice(0, 2)];
  return { kind, pair, ufrag: field('ice-ufrag'), pwd: field('ice-pwd'), print: Uint8Array.from(print.slice(8).split(':'), (h) => parseInt(h, 16)), at: pick };
}

/** The addresses as WebRTC writes them. */
export const spots = (t: Ticket, round = 0): string[] => t.at.map((a, i) => `candidate:${i + 1} 1 udp ${a.kind === 'host' ? 2122260223 - i * 256 : 1686052607 - i * 256} ${a.ip} ${a.port} typ ${a.kind}${a.kind === 'srflx' ? ' raddr 0.0.0.0 rport 9' : ''} generation ${round}`);

export function writeSdp(t: Ticket): string {
  const hex = [...t.print].map((b) => b.toString(16).padStart(2, '0').toUpperCase()).join(':');
  return [
    'v=0', `o=- ${1000 + t.pair} 2 IN IP4 127.0.0.1`, 's=-', 't=0 0', 'a=group:BUNDLE 0', 'a=msid-semantic: WMS',
    'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0', ...spots(t).map((c) => `a=${c}`),
    `a=ice-ufrag:${t.ufrag}`, `a=ice-pwd:${t.pwd}`, `a=fingerprint:sha-256 ${hex}`, `a=setup:${t.kind === 'offer' ? 'actpass' : 'passive'}`,
    'a=mid:0', 'a=sctp-port:5000', 'a=max-message-size:262144', '',
  ].join('\r\n');
}

export function pack(t: Ticket): string {
  const out: number[] = [VERSION << 1 | (t.kind === 'answer' ? 1 : 0), t.pair >> 8 & 255, t.pair & 255, ...t.print];
  const text = (s: string) => { const b = new TextEncoder().encode(s); out.push(b.length, ...b); };
  text(t.ufrag); text(t.pwd);
  for (const a of t.at) {
    const four = v4(a.ip);
    out.push((four ? 0 : 1) | (a.kind === 'srflx' ? 2 : 0));
    if (four) out.push(...a.ip.split('.').map(Number)); else text(a.ip);
    out.push(a.port >> 8, a.port & 255);
  }
  const sum = hash(String.fromCharCode(...out));
  out.push(sum >> 8 & 255, sum & 255);
  return HEAD + btoa(String.fromCharCode(...out)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const BAD = 'That code is not complete. Copy the whole of it and try again.';
/** Finds the code in whatever was pasted, such as a whole message with a greeting round it. */
export function unpack(text: string): Ticket {
  const found = /FS-[\w-]+/.exec(text)?.[0];
  if (!found) throw new CodeError('That does not look like a mooring code.');
  // Some mail apps fold long lines, so add the next piece, and the next, until the code is whole.
  const pieces = text.slice(text.indexOf(found)).split(/\s+/).slice(0, 20);
  for (let n = 1; n <= pieces.length; n++) {
    const bytes = open(/^FS-[\w-]+/.exec(pieces.slice(0, n).join(''))?.[0] ?? '');
    if (bytes) return read(bytes);
  }
  throw new CodeError(BAD);
}
/** Letters to bytes, or null if any went missing on the way. */
function open(code: string): Uint8Array | null {
  let b: Uint8Array;
  try { b = Uint8Array.from(atob(code.slice(HEAD.length).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)); } catch { return null; }
  if (b.length < 60 || b.length > 900) return null;
  const sum = hash(String.fromCharCode(...b.slice(0, -2)));
  return (sum >> 8 & 255) === b.at(-2) && (sum & 255) === b.at(-1) ? b : null;
}
function read(bytes: Uint8Array): Ticket {
  const body = bytes.slice(0, -2);
  if (body[0] >> 1 !== VERSION) throw new CodeError('That code comes from a different version of Float Street. Update both games and try again.');
  let i = 3 + 32;
  const text1 = (): string => { const n = body[i++], s = new TextDecoder().decode(body.slice(i, i + n)); i += n; return s; };
  const ufrag = text1(), pwd = text1(), at: Address[] = [];
  while (i < body.length) {
    const f = body[i++], ip = f & 1 ? text1() : [...body.slice(i, i += 4)].join('.'), port = body[i++] << 8 | body[i++];
    // These go into a line-based format, so nothing but an address may pass.
    if (!/^[\w.:-]{2,64}$/.test(ip) || !port) throw new CodeError(BAD);
    at.push({ ip, port, kind: f & 2 ? 'srflx' : 'host' });
  }
  if (!/^[\w+/-]{4,256}$/.test(ufrag) || !/^[\w+/-]{22,256}$/.test(pwd)) throw new CodeError(BAD);
  return { kind: body[0] & 1 ? 'answer' : 'offer', pair: body[1] << 8 | body[2], print: body.slice(3, 35), ufrag, pwd, at };
}
