import type { InstrumentId } from '../synth/instruments';
import type { Track } from '../contracts';
import type { PartId } from './parts';

/** A tune is played by one of `lead`, moved by `up` octaves. A part ending in `?` plays about two times in three. */
export interface Pass { s: string; lead?: Partial<Record<InstrumentId, number>>; parts: (PartId | `${PartId}?`)[]; loud?: number; /** Only the first bars. */ bars?: number }
export interface Piece {
  id: string; title: string; track: Track;
  /** Home note, so chimes can be tuned to match. For a minor piece, its relative major. */
  key: string;
  beats: 3 | 4 | 6; /** Beats a minute (in six, the small beats). */ bpm: number;
  /** Where the second half of a beat falls: 0.5 is even, 0.62 lilts. */ swing?: number;
  /** Evens out sparse pieces against full ones. */ level?: number;
  sections: Record<string, { chords: string; tune: string }>;
  form: Pass[];
  /** Quiet seconds afterwards, when the harbour has the stage. */
  rest: [number, number];
}

/** The street's own tune. It opens the game, and comes back for Lantern Night. */
const HOME_A = { chords: 'D | D/F# | Gmaj7 | A7sus | Bm7 | F#m7 | Gmaj7 | A7',
  tune: 'A4:2 D5:1 E5:2 D5:1 | F#5:3 A4 | B4:2 D5:1 F#5:2 E5:1 | E5:3 D5:1 E5 G5 | F#5:2 D5:1 B4:2 D5:1 | C#5:3 A4 | B4:1 C#5 D5 G5:2 F#5:1 | E5:6' };
const HOME_A2 = { chords: 'D | D/F# | Gmaj7 | A7sus | Bm7 | Gmaj7 | Em7 A7 | D',
  tune: 'A4:2 D5:1 E5:2 D5:1 | F#5:3 A5 | B5:2 A5:1 F#5:2 D5:1 | E5:3 D5:1 E5 G5 | F#5:2 D5:1 B4:3 | D5:2 C#5:1 B4:2 A4:1 | G4:1 B4 D5 C#5:2 E5:1 | D5:6' };
const HOME_B = { chords: 'G | A/G | F#m7 | Bm7 | Em7 | A7 | Dmaj7 | A7sus A7',
  tune: 'B5:3 A5:2 G5:1 | A5:3 E5 | A5:3 F#5:2 E5:1 | F#5:3 D5 | G5:3 F#5:2 E5:1 | E5:2 C#5:1 A4:2 C#5:1 | D5:3 F#5 | D5:3 C#5:2 B4:1' };

export const PIECES: Piece[] = [
  { id: 'home', title: 'Every House Floats', track: 'title', key: 'D', beats: 6, bpm: 168, rest: [6, 9],
    sections: { A: HOME_A, A2: HOME_A2, B: HOME_B },
    form: [
      { s: 'A', bars: 4, parts: ['row-6', 'hum'], loud: 0.8 },
      { s: 'A', lead: { guitar: 0, piano: 0 }, parts: ['row-6', 'bass-6'], loud: 0.85 },
      { s: 'A2', lead: { whistle: 1, clarinet: 0 }, parts: ['row-6', 'bass-6', 'pad'] },
      { s: 'B', lead: { concertina: 0 }, parts: ['row-6', 'bass-6', 'pad', 'shake-6?'] },
      { s: 'A2', lead: { whistle: 1, piano: 0 }, parts: ['row-6', 'bass-6', 'pad', 'chords-6', 'shake-6'] },
    ] },

  { id: 'slack-water', title: 'Slack Water', track: 'day', key: 'G', beats: 4, bpm: 92, swing: 0.54, rest: [14, 28],
    sections: {
      A: { chords: 'G | Cadd9 | G/B | D7sus | Em7 | Cmaj7 | Am7 D7 | G',
        tune: 'B4:1 D5 E5:.5 D5:1.5 | G4:1 E5:2 D5:1 | B4:1 D5 G5:.5 F#5 E5:1 | D5:3 r:1 | G5:1.5 F#5:.5 E5:1 B4 | B4:1 C5:.5 D5 E5:2 | C5:1 A4 F#4 A4 | G4:3 r:1' },
      B: { chords: 'Cmaj7 | Bm7 | Am7 | G | Cmaj7 | Bm7 Em7 | A7 | D7sus D7',
        tune: 'E5:1.5 G5:.5 B5:2 | A5:1 F#5:.5 D5 F#5:2 | E5:1.5 C5:.5 A4:1 C5 | B4:1 D5:3 | E5:1.5 G5:.5 B5:1.5 G5:.5 | B5:1 A5 G5 E5 | C#5:1 E5 G5:.5 E5 C#5:1 | D5:2 C5:1 A4' },
    },
    form: [
      { s: 'A', bars: 4, parts: ['pick-4'], loud: 0.85 },
      { s: 'A', lead: { guitar: 0, piano: 0 }, parts: ['pick-4', 'bass-4'] },
      { s: 'A', lead: { whistle: 1, clarinet: 0 }, parts: ['pick-4', 'bass-4', 'kit-4', 'line?'] },
      { s: 'B', lead: { concertina: 0, whistle: 0 }, parts: ['pick-4', 'bass-4', 'kit-4', 'pad'] },
      { s: 'A', lead: { piano: 1, glock: 1 }, parts: ['pick-4', 'bass-4', 'kit-4', 'strum-4?'] },
      { s: 'B', lead: { clarinet: 0 }, parts: ['pick-4', 'bass-4', 'kit-4', 'pad', 'strum-4'] },
      { s: 'A', lead: { guitar: 0 }, parts: ['pick-4', 'bass-long', 'pad'], loud: 0.85 },
    ] },
  { id: 'kettle-on', title: 'Kettle On', track: 'day', key: 'C', beats: 4, bpm: 108, swing: 0.63, rest: [14, 28],
    sections: {
      A: { chords: 'C6 | A7 | Dm7 | G7 | C6 | A7 | Dm7 G7 | C6',
        tune: 'r:.5 E5 G5:1 A5:.5 G5:1 E5:.5 | C#5:1 E5 r:.5 G5 E5:1 | F5:1 A5:.5 F5:1 D5:.5 r:1 | B4:1 D5 F5:.5 D5:1.5 | r:.5 E5 G5:1 A5:.5 C6:1 A5:.5 | G5:1 E5:.5 C#5 r:1 A4 | D5:.5 E5 F5 A5 G5 F5 D5 B4 | C5:2 r' },
      B: { chords: 'Fmaj7 | Fm6 | Em7 | A7 | Dm7 | D7 | G7sus | G7',
        tune: 'A5:1.5 C6:.5 A5:1 F5 | Ab5:1.5 C6:.5 Ab5:1 F5 | G5:1.5 B5:.5 G5:1 E5 | C#5:2 E5:1 G5 | F5:1.5 E5:.5 D5:1 A4 | F#5:1.5 E5:.5 D5:1 A4 | C5:1 D5 F5 D5 | B4:1 D5:.5 F5 D5:1 r' },
    },
    form: [
      { s: 'A', bars: 4, parts: ['strum-4', 'bass-4'], loud: 0.85 },
      { s: 'A', lead: { clarinet: 0 }, parts: ['strum-4', 'bass-4', 'swing-4'] },
      { s: 'A', lead: { marimba: 0, piano: 0 }, parts: ['comp-4', 'bass-walk', 'swing-4', 'kick-4?'] },
      { s: 'B', lead: { concertina: 0 }, parts: ['strum-4', 'bass-4', 'swing-4', 'pad?'] },
      { s: 'A', lead: { whistle: 0, glock: 1 }, parts: ['strum-4', 'comp-4', 'bass-walk', 'swing-4', 'kick-4'] },
      { s: 'B', lead: { clarinet: 0 }, parts: ['comp-4', 'bass-walk', 'swing-4'] },
      { s: 'A', lead: { clarinet: 0, piano: 0 }, parts: ['strum-4', 'bass-4', 'swing-4'], loud: 0.9 },
    ] },
  { id: 'bunting', title: 'Bunting', track: 'day', key: 'F', beats: 3, bpm: 132, swing: 0.54, rest: [14, 28],
    sections: {
      A: { chords: 'F | C/E | Dm7 | Am7 | Bbmaj7 | F/A | Gm7 | C7', tune: 'C5:1 F5 A5 | G5:2 E5:1 | F5:1 E5:.5 D5 A4:1 | C5:3 | D5:1 F5 Bb5 | A5:2 F5:1 | Bb5:1 A5:.5 G5 D5:1 | E5:3' },
      A2: { chords: 'F | C/E | Dm7 | Am7 | Bbmaj7 | F/A | Gm7 C7 | F', tune: 'C5:1 F5 A5 | G5:1 C6 G5 | F5:1 E5:.5 D5 A4:1 | C5:3 | D5:1 F5 Bb5 | A5:1.5 G5:.5 F5:1 | D5:1 G5:.5 E5:1 G5:.5 | F5:3' },
      B: { chords: 'Dm7 | Am7 | Bbmaj7 | F | Gm7 | Dm7 | G7 | C7sus C7', tune: 'F5:2 A5:1 | E5:2 C5:1 | D5:1 F5 A5 | C6:2 A5:1 | Bb5:2 G5:1 | A5:1 F5 D5 | B4:1 D5 G5 | F5:1.5 E5' },
    },
    form: [
      { s: 'A', bars: 4, parts: ['waltz-3', 'bass-3'], loud: 0.85 },
      { s: 'A', lead: { concertina: 0 }, parts: ['waltz-3', 'bass-3'] },
      { s: 'A2', lead: { concertina: 0, whistle: 1 }, parts: ['waltz-3', 'bass-3', 'kit-3', 'pick-3'] },
      { s: 'B', lead: { clarinet: 0, piano: 0 }, parts: ['pick-3', 'bass-3', 'kit-3', 'pad'] },
      { s: 'A2', lead: { whistle: 1, glock: 1 }, parts: ['waltz-3', 'bass-3', 'kit-3', 'pick-3', 'shake-3?'] },
      { s: 'B', lead: { guitar: 0 }, parts: ['bass-3', 'pick-3', 'pad'], loud: 0.85 },
      { s: 'A2', lead: { concertina: 0 }, parts: ['waltz-3', 'bass-3', 'kit-3', 'pick-3', 'line?'] },
    ] },
  { id: 'long-jetty', title: 'The Long Jetty', track: 'day', key: 'A', beats: 4, bpm: 84, level: 1.1, rest: [16, 30],
    sections: {
      A: { chords: 'A | A/C# | Dmaj7 | E7sus | F#m7 | Dmaj7 | Bm7 E7 | A',
        tune: 'E4:1 A4 B4:1.5 A4:.5 | C#5:3 E4:1 | F#4:1 A4 C#5:1.5 A4:.5 | B4:2 r:1 A4:.5 B4 | C#5:1.5 A4:.5 F#4:1 A4 | F#5:1 E5 C#5 A4 | B4:1 D5 B4 G#4 | A4:3 r:1' },
      B: { chords: 'D | E/D | C#m7 | F#m7 | Bm7 | E7 | Amaj7 | E7sus E7',
        tune: 'F#5:2 A5:1 F#5 | E5:2 B4:1 E5 | G#5:1.5 E5:.5 C#5:2 | A4:1 C#5 E5:2 | D5:1.5 F#5:.5 D5:1 B4 | G#4:1 B4 D5:2 | C#5:1 E5 G#5:1.5 E5:.5 | D5:2 B4:1 G#4' },
    },
    form: [
      { s: 'A', bars: 4, parts: ['pick-slow', 'hum'], loud: 0.85 },
      { s: 'A', lead: { guitar: 0, clarinet: 0 }, parts: ['pick-slow', 'bass-long'] },
      { s: 'A', lead: { whistle: 1, piano: 1 }, parts: ['pick-4', 'bass-4', 'shake-4?', 'line'] },
      { s: 'B', lead: { concertina: 0, clarinet: 0 }, parts: ['pick-4', 'bass-4', 'pad', 'shake-4?'] },
      { s: 'A', lead: { piano: 1, kalimba: 1 }, parts: ['pick-slow', 'bass-long', 'pad', 'thumbs-4?'] },
    ] },

  { id: 'lamplight', title: 'Lamplight', track: 'evening', key: 'Bb', beats: 4, bpm: 74, swing: 0.6, level: 1.15, rest: [16, 30],
    sections: {
      A: { chords: 'Bbmaj7 | Gm7 | Cm7 | F7sus F7 | Dm7 | G7 | Cm7 F7 | Bb6',
        tune: 'D5:1.5 F5:.5 A5:2 | G5:1 F5:.5 D5 Bb4:2 | C5:1 Eb5 G5:1.5 Eb5:.5 | Bb4:1 Eb5 C5 A4 | D5:1 F5:.5 A5 C6:1 A5 | B4:1 D5 F5:1.5 D5:.5 | Eb5:1 G5:.5 Eb5 A4:1 C5 | Bb4:3 r:1' },
      B: { chords: 'Ebmaj7 | Ebm6 | Dm7 | G7 | Cm7 | F7 | Bbmaj7 | Cm7 F7',
        tune: 'G5:2 Bb5:1 G5 | Gb5:2 Eb5:1 C5 | F5:2 A5:1 F5 | D5:1 F5 B4:2 | Eb5:1.5 D5:.5 C5:1 G4 | A4:1 C5 Eb5:2 | D5:1.5 F5:.5 D5:1 Bb4 | G4:1 C5 Eb5 A4' },
    },
    form: [
      { s: 'A', bars: 4, parts: ['chords-4', 'bass-long'], loud: 0.8 },
      { s: 'A', lead: { piano: 0, clarinet: 0 }, parts: ['pick-slow', 'bass-long'] },
      { s: 'A', lead: { clarinet: 0, vibes: 0 }, parts: ['comp-4', 'bass-4', 'swing-4'] },
      { s: 'B', lead: { vibes: 0, guitar: 0 }, parts: ['comp-4', 'bass-4', 'swing-4', 'pad'] },
      { s: 'A', lead: { clarinet: 0, piano: 0 }, parts: ['pick-slow', 'bass-4', 'swing-4', 'pad'] },
    ] },
  { id: 'supper-at-ours', title: 'Supper at Ours', track: 'evening', key: 'Eb', beats: 3, bpm: 94, swing: 0.56, rest: [16, 30],
    sections: {
      A: { chords: 'Ebmaj7 | Cm7 | Fm7 | Bb7 | Gm7 | Cm7 | Fm7 Bb7 | Eb6', tune: 'G4:1 Bb4 Eb5 | Eb5:2 D5:.5 C5 | Ab4:1 C5 F5 | D5:3 | Bb4:1 D5 G5 | G5:2 Eb5:1 | C5:1 Eb5:.5 D5:1 Ab4:.5 | G4:3' },
      B: { chords: 'Abmaj7 | Gm7 | Fm7 | Ebmaj7 | Abmaj7 | Gm7 C7 | Fm7 | Bb7', tune: 'C5:2 Eb5:1 | D5:2 Bb4:1 | C5:1 Ab4 C5 | Bb4:3 | C5:1 Eb5 G5 | F5:1.5 E5 | Eb5:1 C5 Ab4 | D5:2 Ab4:1' },
    },
    form: [
      { s: 'A', bars: 4, parts: ['chords-3'], loud: 0.8 },
      { s: 'A', lead: { guitar: 0, piano: 1 }, parts: ['chords-3', 'bass-3'] },
      { s: 'A', lead: { clarinet: 0, concertina: 0 }, parts: ['pick-3', 'bass-3', 'kit-3'] },
      { s: 'B', lead: { piano: 0, vibes: 0 }, parts: ['pick-3', 'bass-3', 'kit-3?', 'pad'] },
      { s: 'A', lead: { concertina: 0, whistle: 1 }, parts: ['pick-3', 'bass-3', 'kit-3', 'pad', 'chords-3'] },
      { s: 'B', lead: { clarinet: 0 }, parts: ['chords-3', 'bass-3', 'pad'] },
      { s: 'A', lead: { guitar: 0 }, parts: ['chords-3', 'bass-3', 'hum'], loud: 0.8 },
    ] },

  { id: 'deep-harbour', title: 'Deep Harbour', track: 'night', key: 'F', beats: 4, bpm: 58, level: 1.45, rest: [20, 38],
    sections: {
      A: { chords: 'Dm9 | Bbmaj7 | Fmaj7 | C6 | Dm9 | Bbmaj7 | Gm9 | A7sus A7', tune: 'A4:2 E5 | D5:3 r:1 | C5:2 A4:1 E4 | G4:3 r:1 | A4:2 F5 | D5:2 A4 | Bb4:2 D5:1 A4 | D5:2 C#5' },
      End: { chords: 'Dm9 | Bbmaj7 | Fmaj7 | C6 | Dm9 | Bbmaj7 | Gm9 A7 | Dm9', tune: 'A4:2 E5 | D5:3 r:1 | C5:2 A4:1 E4 | G4:3 r:1 | A4:2 F5 | D5:2 A4 | Bb4:2 C#5 | A4:4' },
      B: { chords: 'Fmaj7 | Em7b5 A7 | Dm9 | G7sus | Bbmaj7 | Fmaj7/A | Gm9 | C7sus', tune: 'C5:2 E5 | G5:2 E5 | F5:3 E5:1 | D5:2 C5 | A4:2 D5 | C5:3 A4:1 | Bb4:2 A4:1 D5 | C5:4' },
    },
    form: [
      { s: 'A', bars: 4, parts: ['hum', 'still-4'], loud: 0.8 },
      { s: 'A', lead: { vibes: 0, piano: 1 }, parts: ['still-4', 'hum'] },
      { s: 'B', lead: { clarinet: 0, vibes: 0 }, parts: ['still-4', 'hum', 'bass-long'] },
      { s: 'End', lead: { piano: 1, kalimba: 1 }, parts: ['still-4', 'pad', 'bass-long?'], loud: 0.85 },
    ] },
  { id: 'moored', title: 'Moored', track: 'night', key: 'D', beats: 3, bpm: 72, level: 1.2, rest: [20, 38],
    sections: {
      A: { chords: 'Gmaj7 | A/G | Gmaj7 | A/G | Em9 | F#m7 | Gmaj7 | D/F#', tune: 'B4:2 D5:1 | C#5:3 | F#5:2 D5:1 | E5:3 | G5:2 F#5:1 | E5:2 C#5:1 | D5:2 B4:1 | A4:3' },
      B: { chords: 'Bm7 | F#m7 | Gmaj7 | D | Em7 | Bm7 | Gmaj7 | A7sus', tune: 'D5:3 | C#5:2 A4:1 | B4:1 D5 F#5 | A5:3 | G5:2 E5:1 | D5:2 F#5:1 | D5:2 B4:1 | E5:3' },
    },
    form: [
      { s: 'A', bars: 4, parts: ['still-3'], loud: 0.8 },
      { s: 'A', lead: { kalimba: 0, vibes: 0 }, parts: ['still-3', 'hum'] },
      { s: 'B', lead: { guitar: 0, piano: 0 }, parts: ['pick-3', 'hum', 'bass-3?'] },
      { s: 'A', lead: { whistle: 0, vibes: 0 }, parts: ['still-3', 'pad'] },
      { s: 'B', lead: { vibes: 0, kalimba: 0 }, parts: ['pick-3', 'pad', 'bass-3'] },
      { s: 'A', lead: { piano: 1 }, parts: ['still-3', 'hum'], loud: 0.75 },
    ] },

  { id: 'measure-twice', title: 'Measure Twice', track: 'build', key: 'C', beats: 4, bpm: 116, rest: [6, 12],
    sections: {
      A: { chords: 'C | F/C | C | G7 | Am7 | Dm7 | F G7 | C',
        tune: 'G4:.5 C5 E5 C5 G5:1 E5 | A5:.5 G5 F5 C5 A4:2 | G4:.5 C5 E5 C5 G5:1 C6 | B5:.5 A5 G5 F5 D5:2 | C5:.5 E5 A5 E5 G5:1 E5 | F5:.5 E5 D5 A4 D5:2 | A4:.5 C5 F5:1 D5:.5 F5 B4:1 | C5:1 r:.5 G4 C5:1 r' },
      B: { chords: 'Am | Em | F | C | Am | Em | D7 | G7sus G7',
        tune: 'E5:1 C5:.5 E5 A5:1 r | G5:1 E5:.5 G5 B5:1 r | A5:.5 G5 F5 E5 F5:1 C5 | E5:1 G5 r:2 | C6:1 A5:.5 C6 E5:1 r | B5:1 G5:.5 B5 E5:1 r | F#5:.5 E5 D5 F#5 A5:1 C6 | F5:1 C5 B4 D5' },
    },
    form: [
      { s: 'A', bars: 4, parts: ['mallet-4', 'taps-4'], loud: 0.85 },
      { s: 'A', lead: { marimba: 0 }, parts: ['mallet-4', 'bass-bounce', 'taps-4'] },
      { s: 'A', lead: { clarinet: 0, whistle: 0 }, parts: ['mallet-4', 'bass-bounce', 'shake-4', 'taps-4'] },
      { s: 'B', lead: { marimba: 0, piano: 0 }, parts: ['strum-4', 'bass-bounce', 'shake-4', 'kick-4'] },
      { s: 'A', lead: { glock: 1, concertina: 0 }, parts: ['mallet-4', 'strum-4', 'bass-bounce', 'shake-4', 'kick-4'] },
      { s: 'B', lead: { clarinet: 0 }, parts: ['thumbs-4', 'bass-bounce', 'block-4', 'pad'] },
      { s: 'A', lead: { marimba: 0 }, parts: ['mallet-4', 'strum-4', 'bass-bounce', 'taps-4', 'kick-4?'] },
    ] },
  { id: 'crane-song', title: 'The Crane Song', track: 'build', key: 'D', beats: 4, bpm: 104, swing: 0.55, rest: [6, 12],
    sections: {
      A: { chords: 'D | C | G | D | D | C | G A7 | D',
        tune: 'D5:.5 E5 F#5 A5 F#5:1 D5 | E5:1 G5:.5 E5 C5:2 | B4:.5 D5 G5:1 B5:.5 A5 G5:1 | F#5:1 A5:.5 F#5 D5:2 | D5:.5 E5 F#5 A5 B5:1 A5 | G5:1 E5:.5 G5 C5:2 | B4:.5 D5 G5 B5 A5 G5 E5 C#5 | D5:2 r' },
      B: { chords: 'Bm7 | G | D | A | Bm7 | G | Em7 | A7',
        tune: 'B5:1.5 A5:.5 F#5:1 D5 | B4:1 D5 G5:2 | A5:1.5 F#5:.5 D5:1 F#5 | E5:2 r | D5:1 F#5 B5:1.5 A5:.5 | G5:1 D5 B4:2 | E5:1 G5 B5:.5 A5 G5:1 | E5:1 C#5 A4 r' },
    },
    form: [
      { s: 'A', bars: 4, parts: ['pick-4', 'hand-4'], loud: 0.85 },
      { s: 'A', lead: { whistle: 0, concertina: 0 }, parts: ['pick-4', 'bass-4', 'hand-4'] },
      { s: 'A', lead: { concertina: 0, clarinet: 0 }, parts: ['pick-4', 'strum-4', 'bass-4', 'hand-4', 'slap-4'] },
      { s: 'B', lead: { clarinet: 0, piano: 0 }, parts: ['pick-4', 'bass-4', 'hand-4', 'pad'] },
      { s: 'A', lead: { whistle: 0 }, parts: ['pick-4', 'strum-4', 'bass-4', 'hand-4', 'slap-4', 'line?'] },
      { s: 'B', lead: { marimba: 0 }, parts: ['pick-4', 'bass-long', 'shake-4'] },
      { s: 'A', lead: { guitar: 0, concertina: 0 }, parts: ['pick-4', 'bass-4', 'hand-4', 'slap-4?'] },
    ] },

  { id: 'three-colours', title: 'Three Colours', track: 'dress', key: 'F', beats: 4, bpm: 122, rest: [6, 12],
    sections: {
      A: { chords: 'Fmaj7 | G7 | Gm7 | C7 | Am7 | D7 | Gm7 C7 | F6',
        tune: 'A5:1.5 G5:.5 E5:1 C5 | r:.5 D5 F5:1 B4:1.5 D5:.5 | Bb4:1.5 D5:.5 F5:2 | E5:1 G5 Bb5:1.5 G5:.5 | A5:1.5 G5:.5 E5:1 C5 | r:.5 F#5 A5:1 C6:1.5 A5:.5 | Bb5:.5 A5 G5 D5 E5:1 G5 | F5:3 r:1' },
      B: { chords: 'Bbmaj7 | Bbm6 | Am7 | Dm7 | Gm7 | C7 | Fmaj7 | Gm7 C7',
        tune: 'D5:1 F5 A5:2 | Db5:1 F5 G5:2 | E5:1 G5 C6:2 | A5:1 F5 D5:2 | Bb4:1 D5 F5:1.5 D5:.5 | E5:1 C5 Bb4 G4 | A4:1 C5 E5:2 | D5:1 Bb4 E5 G5' },
    },
    form: [
      { s: 'A', bars: 4, parts: ['bossa-4', 'shake-4'], loud: 0.85 },
      { s: 'A', lead: { clarinet: 0, vibes: 0 }, parts: ['bossa-4', 'bass-bossa', 'shake-4'] },
      { s: 'A', lead: { piano: 0, whistle: 0 }, parts: ['bossa-4', 'bass-bossa', 'shake-4', 'kick-bossa'] },
      { s: 'B', lead: { vibes: 0, clarinet: 0 }, parts: ['bossa-4', 'bass-bossa', 'shake-4', 'kick-bossa', 'pad'] },
      { s: 'A', lead: { clarinet: 0, glock: 0 }, parts: ['bossa-4', 'bass-bossa', 'shake-4', 'kick-bossa', 'taps-4'] },
      { s: 'B', lead: { guitar: 0 }, parts: ['comp-4', 'bass-bossa', 'shake-4'] },
      { s: 'A', lead: { vibes: 0, piano: 0 }, parts: ['bossa-4', 'bass-bossa', 'shake-4', 'kick-bossa?', 'line?'] },
    ] },
  { id: 'tall-mirror', title: 'Tall Mirror', track: 'dress', key: 'G', beats: 3, bpm: 138, swing: 0.6, rest: [6, 12],
    sections: {
      A: { chords: 'Am7 | D7 | Gmaj7 | Cmaj7 | F#m7b5 | B7 | Em7 | E7', tune: 'C5:1 E5 G5 | F#5:2 D5:1 | B4:1 D5 F#5 | E5:3 | A4:1 C5 E5 | D#5:2 B4:1 | G5:2 E5:1 | D5:1.5 G#4' },
      B: { chords: 'Am7 | D7 | Bm7 | E7 | Am7 | D7 | G6 | G6', tune: 'G5:1.5 E5:.5 C5:1 | A4:1 C5 F#5 | F#5:1.5 D5:.5 B4:1 | G#4:1 B4 E5 | E5:1 C5 A4 | F#4:1 A4 C5 | B4:3 | r:3' },
    },
    form: [
      { s: 'A', bars: 4, parts: ['comp-3', 'bass-3'], loud: 0.85 },
      { s: 'A', lead: { vibes: 0, piano: 0 }, parts: ['comp-3', 'bass-3', 'kit-3'] },
      { s: 'B', lead: { vibes: 0, clarinet: 0 }, parts: ['comp-3', 'bass-3', 'kit-3'] },
      { s: 'A', lead: { clarinet: 0, concertina: 0 }, parts: ['pick-3', 'bass-3', 'kit-3', 'pad'] },
      { s: 'B', lead: { whistle: 1, glock: 1 }, parts: ['waltz-3', 'bass-3', 'kit-3', 'pad?'] },
      { s: 'A', lead: { guitar: 0, vibes: 0 }, parts: ['comp-3', 'bass-3', 'kit-3', 'line?'] },
      { s: 'B', lead: { clarinet: 0, piano: 0 }, parts: ['comp-3', 'bass-3', 'kit-3'] },
    ] },

  { id: 'word-on-the-jetty', title: 'A Word on the Jetty', track: 'quest', key: 'G', beats: 4, bpm: 80, level: 1.5, rest: [5, 9],
    sections: {
      A: { chords: 'G | Em7 | Cadd9 | D7sus | G/B | C | Am7 D7 | G', tune: 'D5:2 B4:1 D5 | E5:3 r:1 | D5:1 C5 G4:2 | A4:3 r:1 | B4:1 D5 G5:2 | E5:2 C5 | C5:1 E5 D5 F#4 | G4:4' },
      B: { chords: 'Em7 | Bm7 | Cmaj7 | G | Am7 | Em7 | Cmaj7 | D7', tune: 'G5:2 E5:1 B4 | D5:3 r:1 | E5:1 D5 B4:2 | D5:3 r:1 | C5:1 E5 A5:2 | G5:2 E5 | E5:1 D5 B4 G4 | A4:3 r:1' },
    },
    form: [
      { s: 'A', bars: 4, parts: ['pick-slow'], loud: 0.8 },
      { s: 'A', lead: { piano: 0, kalimba: 0 }, parts: ['pick-slow', 'hum'], loud: 0.85 },
      { s: 'B', lead: { clarinet: 0, guitar: 0 }, parts: ['pick-slow', 'bass-long', 'pad'], loud: 0.85 },
      { s: 'A', lead: { guitar: 0, piano: 1 }, parts: ['pick-slow', 'bass-long', 'hum'], loud: 0.85 },
    ] },
  { id: 'what-would-you-do', title: 'What Would You Do?', track: 'quest', key: 'D', beats: 3, bpm: 98, level: 1.2, rest: [5, 9],
    sections: {
      A: { chords: 'D | Bm7 | G | A7sus | F#m7 | Bm7 | Em7 A7 | D', tune: 'F#5:1 E5 D5 | B4:3 | D5:1 B4 G4 | A4:3 | A4:1 C#5 E5 | D5:3 | G5:1.5 E5:1 C#5:.5 | D5:3' },
      B: { chords: 'G | D/F# | Em7 | D | G | D/F# | Em7 | A7', tune: 'B4:1 D5 G5 | F#5:2 D5:1 | E5:1 G5 B5 | A5:3 | G5:1 D5 B4 | A4:2 D5:1 | E5:2 G5:1 | E5:3' },
    },
    form: [
      { s: 'A', bars: 4, parts: ['pick-3'], loud: 0.8 },
      { s: 'A', lead: { kalimba: 0, piano: 0 }, parts: ['pick-3', 'hum'], loud: 0.85 },
      { s: 'B', lead: { piano: 0, clarinet: 0 }, parts: ['pick-3', 'bass-3', 'pad'], loud: 0.85 },
      { s: 'A', lead: { guitar: 0, clarinet: 0 }, parts: ['pick-3', 'bass-3', 'chords-3'], loud: 0.85 },
      { s: 'B', lead: { vibes: 0, kalimba: 0 }, parts: ['pick-3', 'bass-3', 'hum'], loud: 0.85 },
      { s: 'A', lead: { piano: 0 }, parts: ['pick-3', 'hum'], loud: 0.8 },
    ] },

  { id: 'lantern-night', title: 'Lantern Night', track: 'lantern', key: 'D', beats: 6, bpm: 212, rest: [5, 9],
    sections: { A: HOME_A, A2: HOME_A2, B: HOME_B,
      C: { chords: 'D | G | D | A | D | G | A7 | D',
        tune: 'F#5:1 A5 F#5 D5 E5 F#5 | G5:1 B5 G5 D5:2 G5:1 | F#5:1 A5 F#5 D5 E5 F#5 | E5:3 A4:2 A4:1 | F#5:1 A5 F#5 D5 E5 F#5 | G5:1 F#5 G5 B5:2 A5:1 | G5:1 F#5 E5 C#5 D5 E5 | D5:5 r:1' } },
    form: [
      { s: 'C', bars: 4, parts: ['hand-6', 'strum-6'], loud: 0.85 },
      { s: 'A', lead: { concertina: 0 }, parts: ['strum-6', 'bass-6', 'hand-6'] },
      { s: 'A2', lead: { whistle: 1, concertina: 0 }, parts: ['strum-6', 'row-6', 'bass-6', 'hand-6', 'shake-6'] },
      { s: 'C', lead: { whistle: 0 }, parts: ['squeeze-6', 'strum-6', 'bass-6', 'hand-6', 'slap-6', 'tamb-6'] },
      { s: 'B', lead: { clarinet: 0 }, parts: ['row-6', 'bass-6', 'shake-6', 'pad'] },
      { s: 'C', lead: { concertina: 0 }, parts: ['strum-6', 'row-6', 'bass-6', 'hand-6', 'slap-6', 'tamb-6'] },
      { s: 'B', lead: { concertina: 0 }, parts: ['strum-6', 'bass-6', 'hand-6', 'shake-6', 'pad'] },
      { s: 'A2', lead: { whistle: 1 }, parts: ['strum-6', 'row-6', 'bass-6', 'hand-6', 'slap-6', 'tamb-6', 'pad'] },
    ] },
  { id: 'paper-and-wire', title: 'Paper and Wire', track: 'lantern', key: 'G', beats: 4, bpm: 76, level: 1.15, rest: [5, 9],
    sections: {
      A: { chords: 'G | D/F# | Em7 | C | G/B | Am7 | C D7 | G', tune: 'G4:1 B4 D5:2 | D5:1.5 C5:.5 A4:2 | B4:1 D5 G5:2 | E5:3 r:1 | D5:1 B4 G5:1.5 D5:.5 | E5:1.5 C5:.5 A4:2 | E5:1 C5 A4 F#4 | G4:3 r:1' },
      B: { chords: 'C | G/B | Am7 | G | C | G/B | A7 | D7sus D7', tune: 'E5:1 G5 C6:2 | B5:1.5 A5:.5 G5:2 | E5:1 C5 E5:2 | D5:3 r:1 | E5:1 G5 C6:1.5 B5:.5 | B5:1 G5 D5:2 | C#5:1 E5 A5:1.5 G5:.5 | G5:2 F#5' },
    },
    form: [
      { s: 'A', bars: 4, parts: ['thumbs-4', 'hum'], loud: 0.8 },
      { s: 'A', lead: { guitar: 0, piano: 0 }, parts: ['thumbs-4', 'bass-long', 'hum'] },
      { s: 'A', lead: { concertina: 0 }, parts: ['pick-4', 'bass-long', 'thumbs-4?', 'line'] },
      { s: 'B', lead: { whistle: 0, clarinet: 0 }, parts: ['pick-4', 'bass-4', 'pad', 'shake-4'] },
      { s: 'A', lead: { concertina: 0, whistle: 1 }, parts: ['pick-4', 'bass-4', 'pad', 'thumbs-4', 'shake-4?'] },
      { s: 'B', lead: { piano: 0 }, parts: ['pick-4', 'bass-long', 'pad'] },
      { s: 'A', lead: { glock: 1, guitar: 0 }, parts: ['thumbs-4', 'hum', 'bass-long'], loud: 0.85 },
    ] },
];
export const piecesFor = (track: Track): Piece[] => PIECES.filter((p) => p.track === track);
