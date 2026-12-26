/** Reads the written music: notes, chords and bars. */
const LETTER: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const accidental = (s: string): number => (s === '#' ? 1 : s === 'b' ? -1 : 0);
export function noteNumber(name: string): number {
  const m = /^([A-G])([#b]?)(\d)$/.exec(name);
  if (!m) throw new Error(`Not a note: ${name}`);
  return LETTER[m[1]] + accidental(m[2]) + 12 * (Number(m[3]) + 1);
}
export function pitchClass(name: string): number {
  const m = /^([A-G])([#b]?)$/.exec(name);
  if (!m) throw new Error(`Not a pitch: ${name}`);
  return (LETTER[m[1]] + accidental(m[2]) + 12) % 12;
}

export interface TuneNote { at: number; dur: number; midi: number }
/**
 * `D5:1 E5 F#5:.5 | r:2 ~:1`. A length carries on until it changes, `r` rests, `~` holds the last note.
 * Every bar must add up.
 */
export function readTune(text: string, beats: number): TuneNote[] {
  const out: TuneNote[] = []; let dur = 1;
  text.split('|').forEach((bar, b) => {
    let at = 0;
    for (const token of bar.trim().split(/\s+/)) {
      const [name, len] = token.split(':'); if (len) dur = Number(len);
      if (name === '~') { const last = out.at(-1); if (last) last.dur += dur; }
      else if (name !== 'r') out.push({ at: b * beats + at, dur, midi: noteNumber(name) });
      at += dur;
    }
    if (Math.abs(at - beats) > 1e-6) throw new Error(`Bar ${b + 1} has ${at} beats, not ${beats}: ${bar.trim()}`);
  });
  return out;
}

export interface Chord { name: string; at: number; dur: number; root: number; bass: number; /** Semitones above the root. */ tones: number[] }
const QUALITY: Record<string, number[]> = {
  '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9],
  9: [0, 4, 10, 14], maj9: [0, 4, 11, 14], m9: [0, 3, 10, 14], add9: [0, 4, 7, 14], sus4: [0, 5, 7], '7sus': [0, 5, 7, 10], m7b5: [0, 3, 6, 10],
};
export function readChords(text: string, beats: number): Chord[] {
  return text.split('|').flatMap((bar, b) => {
    const names = bar.trim().split(/\s+/), dur = beats / names.length;
    return names.map((name, i) => {
      const m = /^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(name), tones = m && QUALITY[m[2]];
      if (!m || !tones) throw new Error(`Not a chord: ${name}`);
      const root = pitchClass(m[1]);
      return { name, at: b * beats + i * dur, dur, root, bass: m[3] ? pitchClass(m[3]) : root, tones };
    });
  });
}

/** Four notes of the chord near `centre`, moving as little as possible from the last chord. Low to high. `still` is for held chords, where neighbours a semitone apart turn sour. */
export function voice(chord: Chord, centre: number, last?: number[], still = false): number[] {
  const pcs = [...new Set(chord.tones.map((t) => (chord.root + t) % 12))].sort((a, b) => a - b);
  let best: number[] = [], cost = Infinity;
  for (let start = 0; start < pcs.length; start++) for (const octave of [-1, 0, 1]) {
    const v: number[] = []; let n = pcs[start] + 12 * (Math.floor(centre / 12) + octave);
    for (let i = 0; v.length < 4; i++) {
      const pc = pcs[(start + i) % pcs.length];
      while (n % 12 !== pc) n++;
      v.push(n); n++;
    }
    const mean = (v[0] + v[3]) / 2;
    const c = Math.abs(mean - centre) * 0.8 + (last ? v.reduce((s, x, i) => s + Math.abs(x - last[i]), 0) * 0.5 : 0);
    if (still && (v[1] - v[0] === 1 || v[2] - v[1] === 1)) continue;
    if (c < cost) { cost = c; best = v; }
  }
  return best;
}
/** The named pitch at or just above `floor`. */
export const above = (pc: number, floor: number): number => floor + ((pc - floor) % 12 + 12) % 12;
