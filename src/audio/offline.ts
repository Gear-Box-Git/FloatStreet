import type { SoundId } from './contracts';
import { Deck } from './deck';
import { bedLevels } from './harbour';
import { Mixer } from './mixer';
import { perform } from './score/perform';
import { PIECES } from './score/pieces';
import { pitchClass } from './score/theory';
import type { BedId } from './synth/ambience';
import { make } from './synth/make';
import { planSpeech } from './synth/speech';

/** Writes what the game would play to a file, through the same desk. Used by listen.mjs, never by the game. */
export interface Script {
  seconds?: number; piece?: string; seed?: number; musicAt?: number;
  /** Just the tune, or everything but the tune. */ only?: 'lead' | 'rest';
  /** Time of day in minutes, for the harbour behind it. */ harbour?: number;
  sounds?: { at: number; id: SoundId; volume?: number; pan?: number }[];
  lines?: { at: number; voice: string; pitch?: number; text: string; mood?: string }[];
}
export async function render(s: Script): Promise<string> {
  const piece = s.piece ? PIECES.find((p) => p.id === s.piece) : undefined, show = piece && perform(piece, s.seed ?? 1);
  if (show && s.only) show.notes = show.notes.filter((n) => !!n.lead === (s.only === 'lead'));
  if (s.piece && !piece) throw new Error(`No piece called ${s.piece}`);
  const seconds = s.seconds ?? (show ? show.length + 3.5 + (s.musicAt ?? 0) : 10), ctx = new OfflineAudioContext(2, Math.ceil(seconds * 44100), 44100), mixer = new Mixer(ctx, { get: async (o) => make(o) });
  mixer.setVolumes({ music: 0.6, sound: 0.8, voices: 0.8 }, true); await mixer.prepare();
  if (show && piece) { mixer.key = pitchClass(piece.key); const deck = await Deck.load(mixer, show); deck.start(s.musicAt ?? 0); deck.pump(2.5);
    // Hand notes over as the game does, a little at a time.
    for (let t = 1; t < seconds - 0.1; t++) void ctx.suspend(t).then(() => { deck.pump(2.5); return ctx.resume(); }); }
  if (s.harbour !== undefined) for (const [id, v] of Object.entries(bedLevels(s.harbour)) as [BedId, number][]) if (v) mixer.start(await mixer.buffer({ kind: 'bed', id }), { bus: 'ambience', volume: v, loop: true });
  for (const e of s.sounds ?? []) mixer.play(e.id, { at: e.at, volume: e.volume, pan: e.pan });
  for (const l of s.lines ?? []) mixer.start(await mixer.buffer({ kind: 'speech', line: planSpeech(l.voice, l.pitch ?? 0.5, l.text, l.mood) }), { bus: 'voice', volume: 1, room: 0.07, at: l.at });
  await new Promise((r) => setTimeout(r, 0));
  return wav(await ctx.startRendering());
}
function wav(b: AudioBuffer): string {
  const n = b.length, out = new DataView(new ArrayBuffer(44 + n * 4)), text = (o: number, t: string): void => [...t].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
  text(0, 'RIFF'); out.setUint32(4, 36 + n * 4, true); text(8, 'WAVEfmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 2, true); out.setUint32(24, b.sampleRate, true); out.setUint32(28, b.sampleRate * 4, true); out.setUint16(32, 4, true); out.setUint16(34, 16, true); text(36, 'data'); out.setUint32(40, n * 4, true);
  const l = b.getChannelData(0), r = b.getChannelData(1);
  for (let i = 0; i < n; i++) { out.setInt16(44 + i * 4, Math.max(-1, Math.min(1, l[i])) * 32767, true); out.setInt16(46 + i * 4, Math.max(-1, Math.min(1, r[i])) * 32767, true); }
  const bytes = new Uint8Array(out.buffer); let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
