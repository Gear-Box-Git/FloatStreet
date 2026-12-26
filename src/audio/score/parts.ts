import type { InstrumentId } from '../synth/instruments';

/**
 * Accompaniment. Each part is one instrument and a bar written as steps:
 *   R root, F fifth above it, O root an octave up, L the fifth below   (bass notes)
 *   1-4 chord notes from low to high, x the whole chord, y its top three notes
 *   . nothing       = hold for the whole chord
 * Drums use any mark; a capital or X is louder.
 */
export interface Part { inst: InstrumentId; beats: 3 | 4 | 6; /** Beats per step. */ step: number; bars: string[]; /** Where chords sit. */ centre?: number; /** Lowest bass note. */ floor?: number; vel: number; /** Seconds between the notes of a chord. */ strum?: number; short?: number }

export const PARTS = {
  // Four in a bar
  'bass-4': { inst: 'bass', beats: 4, step: 1, bars: ['R . F .', 'R . F O'], floor: 31, vel: 0.72 },
  'bass-long': { inst: 'bass', beats: 4, step: 2, bars: ['R .', 'R F'], floor: 31, vel: 0.62 },
  'bass-bounce': { inst: 'bass', beats: 4, step: 0.5, bars: ['R . . R F . . .', 'R . . R F . O .'], floor: 31, vel: 0.72 },
  'bass-walk': { inst: 'bass', beats: 4, step: 1, bars: ['R 2 F 3', 'R 3 F O'], floor: 31, vel: 0.66 },
  'bass-bossa': { inst: 'bass', beats: 4, step: 0.5, bars: ['R . . F F . . R'], floor: 31, vel: 0.68 },
  'pick-4': { inst: 'guitar', beats: 4, step: 0.5, bars: ['R 2 3 4 F 3 4 2', 'R 3 2 4 F 2 3 4'], centre: 60, floor: 43, vel: 0.5 },
  'pick-slow': { inst: 'guitar', beats: 4, step: 0.5, bars: ['R . 2 3 . 4 . 3', 'R . 3 2 . 4 . .'], centre: 60, floor: 43, vel: 0.46 },
  'bossa-4': { inst: 'guitar', beats: 4, step: 0.5, bars: ['x . . x . . x .', '. . x . . x . .'], centre: 61, vel: 0.42, strum: 0.006, short: 0.6 },
  'strum-4': { inst: 'uke', beats: 4, step: 0.5, bars: ['. . x . . y x y', '. . x y . y x .'], centre: 69, vel: 0.42, strum: 0.013, short: 0.45 },
  'comp-4': { inst: 'piano', beats: 4, step: 0.5, bars: ['. . x . . . y .', '. x . . . . x .', '. . . x . . y .'], centre: 62, vel: 0.36, strum: 0.008, short: 0.7 },
  'chords-4': { inst: 'piano', beats: 4, step: 1, bars: ['x . y .', 'x . . 4'], centre: 62, vel: 0.36, strum: 0.02 },
  'still-4': { inst: 'piano', beats: 4, step: 1, bars: ['R 2 3 4', 'R 3 4 .'], centre: 60, floor: 41, vel: 0.36 },
  'mallet-4': { inst: 'marimba', beats: 4, step: 0.5, bars: ['1 3 2 3 1 3 2 4', '1 2 3 2 1 3 4 3'], centre: 64, vel: 0.36 },
  'thumbs-4': { inst: 'kalimba', beats: 4, step: 0.5, bars: ['1 . 3 . 2 4 . 3', '. 2 . 4 . 3 1 .'], centre: 74, vel: 0.34 },
  'kit-4': { inst: 'brush', beats: 4, step: 0.5, bars: ['. . x . . . x .', '. . x . . . x o'], vel: 0.55 },
  'swing-4': { inst: 'brush', beats: 4, step: 0.5, bars: ['x . X o x . X o'], vel: 0.42 },
  'kick-4': { inst: 'kick', beats: 4, step: 1, bars: ['x . x .'], vel: 0.55 },
  'kick-bossa': { inst: 'kick', beats: 4, step: 0.5, bars: ['x . . o x . . o'], vel: 0.42 },
  'shake-4': { inst: 'shaker', beats: 4, step: 0.5, bars: ['x o X o x o X o'], vel: 0.5 },
  'block-4': { inst: 'block', beats: 4, step: 0.5, bars: ['x . . x . . x .', '. . x . x . . .'], vel: 0.45 },
  'taps-4': { inst: 'block', beats: 4, step: 0.5, bars: ['. . . . . . x x', '. . x . . . x .'], vel: 0.42 },
  'hand-4': { inst: 'hand', beats: 4, step: 0.5, bars: ['X . . x . x . .', 'X . . x . x . o'], vel: 0.5 },
  'slap-4': { inst: 'slap', beats: 4, step: 0.5, bars: ['. . x . . . x .', '. . x . . o X .'], vel: 0.45 },
  // Three
  'bass-3': { inst: 'bass', beats: 3, step: 1, bars: ['R . .', 'R . F'], floor: 31, vel: 0.68 },
  'pick-3': { inst: 'guitar', beats: 3, step: 0.5, bars: ['R 2 3 4 3 2', 'R 3 4 3 2 3'], centre: 60, floor: 43, vel: 0.48 },
  'waltz-3': { inst: 'uke', beats: 3, step: 1, bars: ['. x y', '. x x'], centre: 69, vel: 0.36, strum: 0.012, short: 0.5 },
  'comp-3': { inst: 'piano', beats: 3, step: 0.5, bars: ['. . x . . .', '. . . x . .', '. . x . y .'], centre: 62, vel: 0.34, strum: 0.008, short: 0.8 },
  'chords-3': { inst: 'piano', beats: 3, step: 1, bars: ['x . .', 'x . 4'], centre: 62, vel: 0.36, strum: 0.02 },
  'still-3': { inst: 'piano', beats: 3, step: 1, bars: ['R 2 4', 'R 3 .'], centre: 60, floor: 41, vel: 0.34 },
  'kit-3': { inst: 'brush', beats: 3, step: 0.5, bars: ['. . x . x .', '. . x o x .'], vel: 0.46 },
  'shake-3': { inst: 'shaker', beats: 3, step: 0.5, bars: ['x o x o X o'], vel: 0.4 },
  'squeeze-3': { inst: 'concertina', beats: 3, step: 1, bars: ['. y y'], centre: 64, vel: 0.3, short: 0.4 },
  // Six, rowed in two
  'bass-6': { inst: 'bass', beats: 6, step: 1, bars: ['R . . F . .', 'R . . F . R'], floor: 31, vel: 0.7 },
  'row-6': { inst: 'guitar', beats: 6, step: 1, bars: ['R 2 3 4 3 2', 'R 3 4 3 2 3'], centre: 60, floor: 43, vel: 0.5 },
  'chords-6': { inst: 'piano', beats: 6, step: 1, bars: ['x . . y . .', 'x . . . . 4'], centre: 62, vel: 0.34, strum: 0.018 },
  'squeeze-6': { inst: 'concertina', beats: 6, step: 1, bars: ['. y y . y y'], centre: 64, vel: 0.3, short: 0.45 },
  'strum-6': { inst: 'uke', beats: 6, step: 1, bars: ['x . y x . y', 'x . y x y y'], centre: 69, vel: 0.4, strum: 0.012, short: 0.6 },
  'shake-6': { inst: 'shaker', beats: 6, step: 1, bars: ['X o o X o o'], vel: 0.46 },
  'hand-6': { inst: 'hand', beats: 6, step: 1, bars: ['X . o x . .', 'X . o x . o'], vel: 0.52 },
  'slap-6': { inst: 'slap', beats: 6, step: 1, bars: ['. . . x . .'], vel: 0.4 },
  'tamb-6': { inst: 'tambourine', beats: 6, step: 1, bars: ['. . . x . o'], vel: 0.5 },
} satisfies Record<string, Part>;
/** Held chords and slow inner lines work in any metre. */
export const HELD = { pad: { inst: 'strings', centre: 62, vel: 0.42 }, hum: { inst: 'hum', centre: 60, vel: 0.42 }, line: { inst: 'clarinet', centre: 62, vel: 0.36 }, 'line-high': { inst: 'strings', centre: 74, vel: 0.36 } } satisfies Record<string, { inst: InstrumentId; centre: number; vel: number }>;
export type PartId = keyof typeof PARTS | keyof typeof HELD;
