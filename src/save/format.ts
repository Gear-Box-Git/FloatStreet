/**
 * The save as text. The first line is a small header, the second is the save document. The same
 * text goes in the browser's store and in a .floatstreet file. Keep this file free of the rest of
 * the game: the rescue screen uses it when nothing else will load.
 */
import type { GameState } from '@/core/types';

export interface Header {
  game: 'Float Street'; format: 1;
  /** Version of the save document, so an older app can refuse politely. */
  version: number;
  /** Rises with every write on this device. Clocks can be put back, this cannot. */
  seq: number;
  slot: string; name: string; day: number; savedAt: number;
  length: number; sum: string;
}

/** `message` is written for the player. */
export class SaveError extends Error {
  constructor(readonly kind: 'not-a-save' | 'damaged' | 'newer' | 'storage', message: string) { super(message); this.name = 'SaveError'; }
}
export const FILE_EXTENSION = '.floatstreet';
/** Far above any real save. Stops a wrong file from filling the device. */
export const MAX_FILE = 32 * 1024 * 1024;

const table = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
/** CRC-32 of the UTF-8 bytes. It is here to spot damage, not tampering. */
export function checksum(text: string): string {
  let c = 0xffffffff;
  for (const b of new TextEncoder().encode(text)) c = table[(c ^ b) & 0xff] ^ (c >>> 8);
  return ((c ^ 0xffffffff) >>> 0).toString(16).padStart(8, '0');
}

export function encode(state: Readonly<GameState>, info: { seq: number; slot: string; savedAt: number }): { header: Header; text: string } {
  const body = JSON.stringify(state);
  const header: Header = {
    game: 'Float Street', format: 1, version: state.version, ...info,
    name: state.houses[state.player.house]?.name ?? 'My house', day: state.clock.day, length: body.length, sum: checksum(body),
  };
  return { header, text: `${JSON.stringify(header)}\n${body}` };
}

export function readHeader(text: string): Header {
  const end = text.indexOf('\n');
  try {
    const h = JSON.parse(text.slice(0, end < 0 ? 0 : end)) as Header;
    if (h?.game === 'Float Street' && typeof h.version === 'number') return { ...h, seq: Number(h.seq) || 0, name: String(h.name), slot: String(h.slot) };
  } catch { /* falls through */ }
  throw new SaveError('not-a-save', 'That isn’t a Float Street save.');
}

/** Whether every byte is as written. */
export function isIntact(text: string): boolean {
  try {
    const h = readHeader(text), body = text.slice(text.indexOf('\n') + 1).trimEnd();
    return body.length === h.length && checksum(body) === h.sum;
  } catch { return false; }
}

/** Text to raw document. `lenient` skips the checksum, for when a damaged save is all there is. */
export function decode(text: string, lenient = false): { header: Header; raw: unknown } {
  const header = readHeader(text);
  if (!lenient && !isIntact(text)) throw new SaveError('damaged', 'That save is damaged and can’t be opened.');
  try { return { header, raw: JSON.parse(text.slice(text.indexOf('\n') + 1)) }; }
  catch { throw new SaveError('damaged', 'That save is damaged and can’t be opened.'); }
}

/** The save counts days from 0. Players count from 1. */
export const dayNumber = (h: Pick<Header, 'day'>): number => h.day + 1;
/** A file name that every system accepts: "Float Street - The Kittiwake - day 6.floatstreet". */
export const fileName = (h: Pick<Header, 'name' | 'day'>): string =>
  `Float Street - ${h.name.replace(/[^\p{L}\p{N} '’-]/gu, '').trim().slice(0, 40) || 'My house'} - day ${dayNumber(h)}${FILE_EXTENSION}`;
