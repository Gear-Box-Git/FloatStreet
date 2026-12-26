import { hash, rng } from '@/core/util';
import type { SoundId } from '../contracts';
import { makeBed, makeRoom, type BedId } from './ambience';
import type { Sample } from './dsp';
import { makeEffect } from './effects';
import { instrument, NOTE_SR, type InstrumentId } from './instruments';
import { makeSpeech, type Utterance } from './speech';

/** Everything the game can ask to have made. Pure: the same order always gives the same sound. */
export type Order =
  | { kind: 'note'; inst: InstrumentId; midi: number }
  | { kind: 'effect'; id: SoundId; take: number }
  | { kind: 'bed'; id: BedId }
  | { kind: 'room'; /** Must match the speakers. */ sr: number }
  | { kind: 'speech'; line: Utterance };

export function make(o: Order): Sample {
  if (o.kind === 'speech') return makeSpeech(o.line);
  const rand = rng(hash(JSON.stringify(o)));
  if (o.kind === 'note') return instrument(o.inst).make(o.midi, NOTE_SR, rand);
  if (o.kind === 'effect') return makeEffect(o.id, o.take, rand);
  return o.kind === 'bed' ? makeBed(o.id, rand) : makeRoom(rand, o.sr);
}
