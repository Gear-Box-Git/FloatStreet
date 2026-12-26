import { loops, type Mixer } from './mixer';
import type { Note, Performance } from './score/perform';
import { INSTRUMENTS, nearestNote, type Instrument, type InstrumentId } from './synth/instruments';

/** Plays one performance: hands each note to the speakers shortly before it is due. */
export class Deck {
  private dry: GainNode; private wet: GainNode;
  private channels = new Map<InstrumentId, GainNode>();
  private samples = new Map<string, AudioBuffer>();
  private level: number;
  private next = 0;
  private origin = 0;
  private stopped = false;

  private constructor(private mixer: Mixer, readonly show: Performance) {
    this.level = show.piece.level ?? 1; this.dry = new GainNode(mixer.ctx, { gain: this.level }); this.wet = new GainNode(mixer.ctx, { gain: this.level });
    this.dry.connect(mixer.bus('music').dry); this.wet.connect(mixer.bus('music').wet);
  }
  /** Has every note made first, so nothing drops out later. */
  static async load(mixer: Mixer, show: Performance): Promise<Deck> {
    const deck = new Deck(mixer, show), wanted = new Map<string, [InstrumentId, number]>();
    for (const n of show.notes) { const midi = nearestNote(n.inst, n.midi); wanted.set(`${n.inst}${midi}`, [n.inst, midi]); }
    await Promise.all([...wanted].map(async ([key, [inst, midi]]) => { deck.samples.set(key, await mixer.buffer({ kind: 'note', inst, midi })); }));
    mixer.tidy();
    return deck;
  }
  start(at: number, from = 0): void {
    this.origin = at - from; this.next = this.show.notes.findIndex((n) => n.t >= from - 0.02); if (this.next < 0) this.next = this.show.notes.length; 
    if (from > 0) for (const g of [this.dry.gain, this.wet.gain]) { g.setValueAtTime(0.0001, at); g.linearRampToValueAtTime(this.level, at + 1.2); }
  }
  get position(): number { return this.mixer.ctx.currentTime - this.origin; }
  get done(): boolean { return this.stopped || this.position > this.show.length + 2.5; }
  /** Schedule everything due in the next `ahead` seconds. */
  pump(ahead: number): void {
    if (this.stopped) return;
    const until = this.position + ahead, late = this.position - 0.05;
    for (const { notes } = this.show; this.next < notes.length && notes[this.next].t <= until; this.next++) if (notes[this.next].t >= late) this.sound(notes[this.next]);
  }
  /** Fade away and let go. Returns the start of the section it was in, to come back to. */
  stop(fade: number): number {
    const t = this.mixer.ctx.currentTime, at = this.position; this.stopped = true;
    for (const g of [this.dry.gain, this.wet.gain]) { g.cancelScheduledValues(t); g.setTargetAtTime(0, t, fade / 4); }
    setTimeout(() => { this.dry.disconnect(); this.wet.disconnect(); }, (fade + 0.5) * 1500);
    return this.show.marks.findLast((m) => m <= at) ?? 0;
  }

  private channel(id: InstrumentId): GainNode {
    let c = this.channels.get(id);
    if (!c) {
      const { ctx } = this.mixer, i: Instrument = INSTRUMENTS[id];
      c = new GainNode(ctx, { gain: i.gain }); const pan = new StereoPannerNode(ctx, { pan: i.pan }), send = new GainNode(ctx, { gain: i.room });
      c.connect(pan).connect(this.dry); pan.connect(send).connect(this.wet); this.channels.set(id, c);
    }
    return c;
  }
  private sound(n: Note): void {
    const { ctx } = this.mixer, i: Instrument = INSTRUMENTS[n.inst], made = nearestNote(n.inst, n.midi), buffer = this.samples.get(`${n.inst}${made}`); if (!buffer) return;
    const rate = 2 ** ((n.midi - made) / 12), t = Math.max(ctx.currentTime, this.origin + n.t), end = t + n.dur, level = n.vel ** 1.4;
    const src = new AudioBufferSourceNode(ctx, { buffer, playbackRate: rate }), g = new GainNode(ctx, { gain: level }), loop = i.held ? loops.get(buffer) : undefined;
    if (loop) { src.loop = true; [src.loopStart, src.loopEnd] = loop; g.gain.setValueAtTime(level, t); }
    src.connect(g).connect(this.channel(n.inst));
    // Let go: reeds stop with the breath, strings are damped a little after.
    if (loop || end < t + buffer.duration / rate) { g.gain.setValueAtTime(level, end); g.gain.setTargetAtTime(0, end, i.release / 3); src.start(t); src.stop(end + i.release * 2); }
    else src.start(t);
    src.onended = () => g.disconnect();
  }
}
