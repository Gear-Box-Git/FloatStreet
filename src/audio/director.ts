import type { ModeId } from '@/core/game';
import type { Track } from './contracts';
import { Deck } from './deck';
import type { Mixer } from './mixer';
import { perform, type Performance } from './score/perform';
import { piecesFor, type Piece } from './score/pieces';
import { pitchClass } from './score/theory';

/** What suits the moment. Evening starts at dusk and night when the lamps go out. */
export function trackFor(mode: ModeId, minute: number): Track {
  if (mode === 'title') return 'title';
  if (mode === 'build' || mode === 'decorate') return 'build';
  if (mode === 'dress' || mode === 'create') return 'dress';
  if (mode === 'talk') return 'quest';
  if (mode === 'lantern') return 'lantern';
  return minute >= 330 && minute < 1050 ? 'day' : minute >= 1050 && minute < 1320 ? 'evening' : 'night';
}
const OUTDOORS: Track[] = ['day', 'evening', 'night'];
const LOOKAHEAD = 1.6;

/** Chooses what to play next, and lets the harbour have the quiet in between. */
export class Director {
  private want: Track | null = null;
  private track: Track | null = null;
  private deck: Deck | null = null;
  private loading = 0;
  private restUntil = 0;
  private queue = new Map<Track, Piece[]>();
  private left = new Map<Track, { show: Performance; from: number; at: number }>();
  private timer: ReturnType<typeof setInterval>;
  private wantedAt = 0;
  private retryAt = 0;
  private failures = 0;

  constructor(private mixer: Mixer, private seed = Date.now() >>> 0) { this.timer = setInterval(() => this.step(), 200); }
  /** Safe to call as often as you like. */
  request(track: Track): void { if (track !== this.want) { this.want = track; this.wantedAt = this.mixer.ctx.currentTime; } }
  get playing(): string | null { return this.deck?.show.piece.id ?? null; }
  dispose(): void { clearInterval(this.timer); this.deck?.stop(0.1); this.deck = null; }

  private step(): void {
    const now = this.mixer.ctx.currentTime;
    if (this.mixer.ctx.state !== 'running' || !this.want || now < this.retryAt) return;
    this.deck?.pump(LOOKAHEAD);
    if (this.want !== this.track) {
      // From afternoon to evening, wait for the tune to finish. For a change of scene, half a second is enough to be sure.
      const sameWorld = this.track !== null && OUTDOORS.includes(this.want) && OUTDOORS.includes(this.track);
      if (sameWorld ? this.deck && !this.deck.done && this.deck.position >= 0 : this.track !== null && now - this.wantedAt < 0.5) return;
      const old = this.track, quiet = !this.deck; this.loading++;
      if (this.deck && !this.deck.done && (this.deck.position >= 0 || !sameWorld)) { const from = this.deck.stop(1.5); if (old) this.left.set(old, { show: this.deck.show, from, at: now }); }
      else this.deck?.stop(0.05);
      this.deck = null; this.track = this.want;
      this.restUntil = sameWorld ? Math.max(this.restUntil, now + 4) : old === null || quiet ? now + 0.2 : now + 0.9;
      this.load(this.track); return;
    }
    if (this.deck?.done) {
      const [lo, hi] = this.deck.show.piece.rest; this.deck.stop(0.2); this.deck = null;
      this.restUntil = now + lo + this.random() * (hi - lo); this.load(this.track);
    }
  }
  private load(track: Track): void {
    const token = ++this.loading, back = this.left.get(track);
    const resume = back && this.mixer.ctx.currentTime - back.at < 240 ? back : null, show = resume?.show ?? perform(this.pick(track), this.random() * 2 ** 32 >>> 0);
    Deck.load(this.mixer, show).then((deck) => {
      if (token !== this.loading) { deck.stop(0.01); return; }
      this.left.delete(track); this.failures = 0; this.deck = deck; this.mixer.key = pitchClass(show.piece.key);
      deck.start(Math.max(this.restUntil, this.mixer.ctx.currentTime + 0.15), resume?.from ?? 0); deck.pump(LOOKAHEAD);
    }).catch((e) => { if (token === this.loading) { this.retryAt = this.mixer.ctx.currentTime + 5 * 5 ** Math.min(2, this.failures++); if (this.failures === 1) console.warn('music could not be made', e); this.track = null; } });
  }
  /** Every piece on a track is heard once before any comes round again. */
  private pick(track: Track): Piece {
    let q = this.queue.get(track);
    if (!q?.length) { const all = piecesFor(track), last = this.lastPicked.get(track); q = all.map((p) => [this.random(), p] as const).sort((a, b) => a[0] - b[0]).map(([, p]) => p); if (q.length > 1 && q[0].id === last) q.push(q.shift()!); this.queue.set(track, q); }
    const p = q.shift()!; this.lastPicked.set(track, p.id); return p;
  }
  private lastPicked = new Map<Track, string>();
  private random(): number { this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0; return this.seed / 2 ** 32; }
}
