import type { SoundId } from './contracts';
import type { Sample } from './synth/dsp';
import { EFFECTS } from './synth/effects';
import type { Order } from './synth/make';

export type BusId = 'music' | 'sound' | 'voice' | 'ambience';
interface Bus { dry: GainNode; wet: GainNode }
export interface Volumes { music: number; sound: number; voices: number }
export interface SoundOptions { volume?: number; pitch?: number; pan?: number; bus?: BusId; /** Extra room, for far-off things. */ room?: number; at?: number }

/** How loud each family sits in the mix with its slider at the top. */
const MIX: Record<BusId, number> = { music: 2.5, sound: 1.05, voice: 1.35, ambience: 0.42 };
/** Notes can be made again in a moment, so only this many bytes are kept. */
const NOTE_BYTES = 26e6;
const MAX_SOUNDS = 20;

/** The desk: four families of sound, one shared room, and a limiter so nothing ever cracks. */
export class Mixer {
  readonly out: GainNode;
  private buses = {} as Record<BusId, Bus>;
  private duckGain: GainNode;
  private muffler: BiquadFilterNode;
  private room: ConvolverNode;
  private buffers = new Map<string, { buffer: Promise<AudioBuffer>; ready?: AudioBuffer; note: boolean }>();
  private active = 0;
  private ducks = new Set<{ until: number; depth: number }>();
  private lastPlayed = new Map<SoundId, number>();
  private lastTake = new Map<SoundId, number>();
  /** Semitones from C of the music now playing, so chimes agree with it. */
  key = 0;

  constructor(readonly ctx: BaseAudioContext, private source: { get(o: Order, urgent?: boolean): Promise<Sample> }) {
    const limiter = new DynamicsCompressorNode(ctx, { threshold: -9, knee: 9, ratio: 8, attack: 0.004, release: 0.18 });
    this.out = new GainNode(ctx, { gain: 0.8 }); limiter.connect(this.out).connect(ctx.destination);
    this.room = new ConvolverNode(ctx, { disableNormalization: true });
    const back = new GainNode(ctx, { gain: 0.9 }); this.room.connect(back).connect(limiter);
    this.duckGain = new GainNode(ctx); this.duckGain.connect(limiter);
    this.muffler = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 15000, Q: 0.4 }); this.muffler.connect(limiter);
    for (const id of Object.keys(MIX) as BusId[]) {
      const dry = new GainNode(ctx, { gain: 0 }), wet = new GainNode(ctx, { gain: 0 });
      dry.connect(id === 'music' ? this.duckGain : id === 'ambience' ? this.muffler : limiter); wet.connect(this.room);
      this.buses[id] = { dry, wet };
    }
  }
  /** The room has to be made before echoes can be heard. */
  async prepare(): Promise<void> { this.room.buffer = await this.buffer({ kind: 'room', sr: this.ctx.sampleRate }); }
  bus(id: BusId): Bus { return this.buses[id]; }

  setVolumes(v: Volumes, now = false): void {
    const each: Record<BusId, number> = { music: v.music, sound: v.sound, voice: v.voices, ambience: v.sound };
    for (const id of Object.keys(MIX) as BusId[]) for (const g of [this.buses[id].dry.gain, this.buses[id].wet.gain]) {
      const to = MIX[id] * Math.min(1, Math.max(0, Number.isFinite(each[id]) ? each[id] : 0.7)) ** 1.5;
      if (now) g.setValueAtTime(to, this.ctx.currentTime); else g.setTargetAtTime(to, this.ctx.currentTime, 0.06);
    }
  }
  /** Dip the music under a voice or a fanfare. The deepest dip wins until it ends. Call the result to end it early. */
  duck(seconds: number, depth = 0.5): () => void {
    const d = { until: this.ctx.currentTime + seconds, depth }; this.ducks.add(d); this.settleDucks();
    return () => { if (this.ducks.delete(d)) this.settleDucks(); };
  }
  private settleDucks(): void {
    const g = this.duckGain.gain, t = this.ctx.currentTime; hold(g, t);
    for (const d of this.ducks) if (d.until <= t) this.ducks.delete(d);
    let from = t, last = Infinity;
    // Step through the ends in order, dipping only as far as what is still sounding.
    for (const end of [...[...this.ducks].map((d) => d.until).sort((a, b) => a - b), Infinity]) {
      const depth = Math.min(1, ...[...this.ducks].filter((d) => d.until > from).map((d) => d.depth));
      if (depth !== last) g.setTargetAtTime(depth, from, depth < last && from === t && depth < 1 ? 0.09 : 0.45);
      last = depth; from = end;
    }
  }
  /** 0 = out on the water, 1 = shut inside. */
  setIndoors(k: number): void { this.muffler.frequency.setTargetAtTime(15000 * (700 / 15000) ** k, this.ctx.currentTime, 0.5); }

  buffer(order: Order, urgent = false): Promise<AudioBuffer> {
    const key = JSON.stringify(order), found = this.buffers.get(key);
    if (found) { this.buffers.delete(key); this.buffers.set(key, found); return found.buffer; }
    const entry: { buffer: Promise<AudioBuffer>; ready?: AudioBuffer; note: boolean } = { note: order.kind === 'note', buffer: this.source.get(order, urgent).then((s) => (entry.ready = toBuffer(this.ctx, s))) };
    entry.buffer.catch(() => this.buffers.delete(key));
    if (order.kind !== 'speech') this.buffers.set(key, entry);
    return entry.buffer;
  }
  /** Forget the notes that have gone longest without being asked for. */
  tidy(): void {
    let bytes = 0; const notes = [...this.buffers].filter(([, e]) => e.note && e.ready).reverse();
    for (const [key, e] of notes) { bytes += e.ready!.length * e.ready!.numberOfChannels * 4; if (bytes > NOTE_BYTES) this.buffers.delete(key); }
  }

  /** Plays a sound effect. Quietly does nothing if the same one has only just played, or too much is going on. */
  play(id: SoundId, o: SoundOptions = {}): void {
    const e = EFFECTS[id]; if (!e) return;
    const t = o.at ?? this.ctx.currentTime, last = this.lastPlayed.get(id) ?? -99;
    if ((o.volume ?? 1) < 0.01 || Math.abs(t - last) < (e.gap ?? 0.04) || (this.active >= MAX_SOUNDS && o.at === undefined)) return;
    this.lastPlayed.set(id, t);
    let take = Math.floor(Math.random() * e.takes);
    if (take === this.lastTake.get(id)) take = (take + 1) % e.takes;
    this.lastTake.set(id, take);
    const asked = this.ctx.currentTime, key = this.key > 6 ? this.key - 12 : this.key;
    void this.buffer({ kind: 'effect', id, take }, true).then((buffer) => {
      if (o.at === undefined && this.ctx.currentTime - asked > 0.25) return;            // too late to make sense
      const semis = (e.tuned ? key : 0) + (e.drift ?? 0) * (Math.random() - 0.5);
      this.start(buffer, { bus: o.bus ?? 'sound', volume: o.volume ?? 1, rate: (o.pitch ?? 1) * 2 ** (semis / 12), pan: o.pan ?? 0, room: o.room ?? e.room, at: o.at });
    }).catch(() => undefined);
  }
  start(buffer: AudioBuffer, o: { bus: BusId; volume: number; rate?: number; pan?: number; room?: number; at?: number; loop?: boolean }): { gain: GainNode; stop(fade: number): void } {
    const { ctx } = this, src = new AudioBufferSourceNode(ctx, { buffer, playbackRate: o.rate ?? 1 }), gain = new GainNode(ctx, { gain: o.volume }), pan = new StereoPannerNode(ctx, { pan: Math.min(1, Math.max(-1, o.pan ?? 0)) }), send = new GainNode(ctx, { gain: o.room ?? 0 });
    const loop = loops.get(buffer); if (o.loop && loop) { src.loop = true; [src.loopStart, src.loopEnd] = loop; }
    src.connect(gain).connect(pan).connect(this.buses[o.bus].dry); pan.connect(send).connect(this.buses[o.bus].wet);
    this.active++; src.onended = () => { this.active--; pan.disconnect(); send.disconnect(); };
    src.start(o.at ?? 0);
    return { gain, stop: (fade) => { const t = ctx.currentTime; hold(gain.gain, t); gain.gain.setTargetAtTime(0, t, Math.max(0.005, fade / 4)); src.stop(t + fade * 1.5); } };
  }
}
/** Forget what was planned but stay at the present level. Dropping a half-finished ramp would click. */
export function hold(g: AudioParam, t: number): void {
  if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(t); else { const v = g.value; g.cancelScheduledValues(t); g.setValueAtTime(v, t); }
}
/** Loop points travel beside the buffer. */
export const loops = new WeakMap<AudioBuffer, [number, number]>();
function toBuffer(ctx: BaseAudioContext, s: Sample): AudioBuffer {
  const b = ctx.createBuffer(s.ch.length, s.ch[0].length, s.sr);
  s.ch.forEach((c, i) => b.copyToChannel(c as Float32Array<ArrayBuffer>, i));
  if (s.loop) loops.set(b, s.loop);
  return b;
}
