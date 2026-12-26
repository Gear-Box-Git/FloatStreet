/**
 * Slots on top of a vault. Each slot has two copies, `a` and `b`, written in turn, so a write that
 * dies half way leaves the one before it whole. A third, `mark`, is a restore point from a while
 * ago, for the day a save is whole but the game cannot open it. Knows nothing about running games.
 */
import type { GameState } from '@/core/types';
import { decode, encode, isIntact, readHeader, type Header } from './format';
import { noNote, type Note, type Vault } from './vault';

export type Copy = 'a' | 'b' | 'mark';
export interface Found { header: Header; text: string; copy: Copy | 'note' }
const COPIES: Copy[] = ['a', 'b', 'mark'];
/** Real time between restore points. */
const MARK_EVERY = 20 * 60_000;

export class Slots {
  private seq = 0;
  private nextCopy = new Map<string, 'a' | 'b'>();
  private marked = new Map<string, { day: number; at: number }>();
  /** Writes run one at a time, so two saves can never fight over a copy. */
  private queue: Promise<unknown> = Promise.resolve();
  constructor(readonly vault: Vault, private note: Note = noNote, private now: () => number = Date.now) {}

  private inTurn<T>(job: () => Promise<T>): Promise<T> {
    const run = this.queue.then(job, job);
    this.queue = run.catch(() => undefined);
    return run;
  }

  /** Every readable copy, newest first. Damaged ones come last. */
  async copies(slot?: string): Promise<(Found & { intact: boolean })[]> {
    const out: (Found & { intact: boolean })[] = [];
    const look = (text: string | null, copy: Copy | 'note') => {
      if (!text) return;
      try { const header = readHeader(text); if (!slot || header.slot === slot) out.push({ header, text, copy, intact: isIntact(text) }); } catch { /* not ours, or beyond help */ }
    };
    for (const key of await this.vault.keys()) {
      const cut = key.lastIndexOf('/');
      if (!slot || key.slice(0, cut) === slot) look(await this.vault.read(key), key.slice(cut + 1) as Copy);
    }
    look(this.note.get(), 'note');
    for (const c of out) this.seq = Math.max(this.seq, c.header.seq);
    return out.sort((x, y) => Number(y.intact) - Number(x.intact) || y.header.seq - x.header.seq);
  }

  /** Best copy of each slot, newest first. */
  async list(): Promise<Header[]> {
    const best = new Map<string, Header>();
    for (const c of await this.copies()) if (!best.has(c.header.slot)) best.set(c.header.slot, c.header);
    return [...best.values()].sort((a, b) => b.seq - a.seq);
  }

  /**
   * Opens the newest copy that `open` accepts, trying older ones and then damaged ones.
   * `recovered` says a newer copy was no good. Rethrows the first refusal if every copy fails.
   */
  async read<T>(open: (raw: unknown, h: Header) => T, opts: { slot?: string; earlier?: boolean } = {}): Promise<{ value: T; header: Header; copy: Found['copy']; recovered: boolean } | null> {
    let copies = await this.copies(opts.slot);
    if (opts.earlier && copies.length) {
      // From before the trouble: the restore point of the newest slot, else whichever copy is oldest.
      const slot = copies[0].header.slot, same = copies.filter((c) => c.header.slot === slot && c.intact);
      copies = [...same.filter((c) => c.copy === 'mark'), ...same.filter((c) => c.copy !== 'mark').reverse()];
    }
    let refusal: unknown = null;
    for (const c of copies) {
      try { return { value: open(decode(c.text, !c.intact).raw, c.header), header: c.header, copy: c.copy, recovered: !c.intact || copies.some((o) => o.header.seq > c.header.seq) }; }
      catch (e) { refusal ??= e; }
    }
    if (refusal) throw refusal;
    return null;
  }

  private async turnOf(slot: string): Promise<'a' | 'b'> {
    const known = this.nextCopy.get(slot);
    if (known) return known;
    // Write over the damaged one, or else the older one.
    const all = await this.copies(slot), have = all.filter((c) => c.copy === 'a' || c.copy === 'b'), mark = all.find((c) => c.copy === 'mark');
    if (mark) this.marked.set(slot, { day: mark.header.day, at: mark.header.savedAt });
    return have[0]?.intact && have[0].copy === 'a' ? 'b' : 'a';
  }

  write(slot: string, state: Readonly<GameState>): Promise<Header> {
    return this.inTurn(async () => {
      const copy = await this.turnOf(slot), { header, text } = encode(state, { seq: ++this.seq, slot, savedAt: this.now() });
      await this.vault.write(`${slot}/${copy}`, text);
      this.nextCopy.set(slot, copy === 'a' ? 'b' : 'a');
      const note = this.note.get();
      try { if (note && readHeader(note).slot === slot && readHeader(note).seq < header.seq) this.note.clear(); } catch { this.note.clear(); }
      const m = this.marked.get(slot);
      if (!m || m.day !== header.day || Math.abs(header.savedAt - m.at) > MARK_EVERY) {
        await this.vault.write(`${slot}/mark`, text);
        this.marked.set(slot, { day: header.day, at: header.savedAt });
      }
      return header;
    });
  }

  /** For a page that is closing: written before this returns. A proper write should follow if there is time. */
  jot(slot: string, state: Readonly<GameState>): void { this.note.set(encode(state, { seq: ++this.seq, slot, savedAt: this.now() }).text); }

  remove(slot: string): Promise<void> {
    return this.inTurn(async () => {
      const note = this.note.get();
      try { if (note && readHeader(note).slot === slot) this.note.clear(); } catch { this.note.clear(); }
      this.nextCopy.delete(slot); this.marked.delete(slot);
      await this.vault.remove(COPIES.map((c) => `${slot}/${c}`));
    });
  }
}
