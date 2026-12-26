import { rng } from '@/core/util';
import { INSTRUMENTS, type InstrumentId } from '../synth/instruments';
import { HELD, PARTS, type Part, type PartId } from './parts';
import type { Pass, Piece } from './pieces';
import { above, readChords, readTune, voice, type Chord } from './theory';

export interface Note { /** Seconds from the start. */ t: number; dur: number; inst: InstrumentId; midi: number; vel: number; lead?: boolean }
export interface Performance { piece: Piece; notes: Note[]; /** Seconds until the last bar ends. */ length: number; /** Seconds at which each section starts, for picking up where it left off. */ marks: number[] }

/** Two different players for two passes in a row, where there is a choice. */
function pickLead(pass: Pass, last: InstrumentId | null, rand: () => number): [InstrumentId, number] | null {
  const all = Object.entries(pass.lead ?? {}) as [InstrumentId, number][];
  const fresh = all.filter(([i]) => i !== last), from = fresh.length ? fresh : all;
  return from.length ? from[Math.floor(rand() * from.length)] : null;
}

/** Turns a written piece into notes. The seed chooses players, optional parts and the small unevenness of human hands. */
export function perform(piece: Piece, seed: number): Performance {
  const rand = rng(seed), beat = 60 / piece.bpm, { beats } = piece, swing = piece.swing ?? 0.5;
  /** Beats to seconds, with the lilt. */
  const when = (b: number): number => {
    const whole = Math.floor(b + 1e-6), part = b - whole;
    return (whole + (beats === 6 ? part : part < 0.5 ? part * 2 * swing : swing + (part - 0.5) * 2 * (1 - swing))) * beat;
  };
  const notes: Note[] = [], marks: number[] = [];
  const add = (b: number, len: number, inst: InstrumentId, midi: number, vel: number, extra = 0, lead?: boolean): void => {
    const loose = (rand() - 0.5) * (lead ? 0.014 : 0.01);
    notes.push({ t: Math.max(0, when(b) + loose + extra), dur: Math.max(0.05, when(b + len) - when(b)), inst, midi, vel: Math.min(1, Math.max(0.05, vel * (0.93 + rand() * 0.14))), ...(lead ? { lead } : {}) });
  };
  let base = 0, lastLead: InstrumentId | null = null;
  const last = new Map<string, number[]>();

  piece.form.forEach((pass, n) => {
    marks.push(when(base));
    const section = piece.sections[pass.s], bars = pass.bars ?? section.chords.split('|').length, loud = pass.loud ?? 1, end = bars * beats;
    const chords = readChords(section.chords, beats).filter((c) => c.at < end), final = n === piece.form.length - 1;
    const chordAt = (b: number): Chord => chords.findLast((c) => c.at <= b + 1e-6)!;

    for (const written of pass.parts) {
      const maybe = written.endsWith('?'), id = (maybe ? written.slice(0, -1) : written) as PartId;
      if (maybe && rand() > 0.66) continue;
      if (id in HELD) { held(id as keyof typeof HELD, chords, loud); continue; }
      const part: Part = PARTS[id as keyof typeof PARTS];
      for (let bar = 0; bar < bars; bar++) {
        if (final && bar === bars - 1) { settle(part, chords.at(-1)!, bar * beats, loud, id); continue; }
        const steps = part.bars[(bar + (rand() < 0.2 ? 1 : 0)) % part.bars.length].split(' ');
        steps.forEach((s, i) => { if (s !== '.') play(id, part, s, bar * beats + i * part.step, loud, chords); });
      }
    }
    const lead = pickLead(pass, lastLead, rand);
    if (lead) {
      const [inst, up] = lead; lastLead = inst;
      const sing = Math.min(0.95, 0.74 + 0.036 * pass.parts.length);       // the busier the band, the more the tune leans in
      const tune = readTune(section.tune, beats).filter((t) => t.at < end), top = Math.max(...tune.map((t) => t.midi));
      for (const t of tune) {
        const inBar = t.at % beats, strong = inBar === 0 ? 1.08 : inBar === (beats === 6 ? 3 : 2) ? 1.02 : 0.94;
        const shape = 1 + 0.12 * (t.midi - top + 6) / 12;               // lean into the high notes
        const len = INSTRUMENTS[inst].held ? t.dur * 0.94 : t.dur * 1.05;
        add(base + t.at, final && t.at + t.dur >= end ? t.dur * 1.5 : len, inst, t.midi + 12 * up, sing * loud * strong * shape, 0, true);
        // Now and then a quick note from below, the way a fiddler or whistler would.
        if (t.dur >= 1 && inBar === 0 && rand() < 0.14 && (inst === 'whistle' || inst === 'concertina' || inst === 'clarinet')) {
          const grace = notes.at(-1)!; notes.push({ ...grace, t: Math.max(0, grace.t - 0.07), dur: 0.06, midi: grace.midi - (pcInChord(chordAt(t.at), grace.midi - 2) || rand() < 0.5 ? 2 : 1), vel: grace.vel * 0.6 });
        }
      }
    }
    base += end;
  });

  function play(id: string, part: Part, s: string, b: number, loud: number, chords: Chord[]): void {
    const chord = chords.findLast((c) => c.at <= b + 1e-6)!, room = chord.at + chord.dur - b, inBar = b % beats, accent = inBar === 0 ? 1.08 : 1;
    const at = base + b, v = part.vel * loud * accent, drum = part.centre === undefined && part.floor === undefined;
    if (drum) { add(at, part.step, part.inst, 60, v * (s === 'o' ? 0.55 : s === 'X' ? 1.25 : 1)); return; }
    const long = part.short ? Math.min(room, part.step * 2) * part.short : Math.min(room, part.inst === 'bass' ? 2 : 3);
    if ('RFOL'.includes(s)) {
      const root = above(chord.bass, part.floor ?? 31);
      const fifth = (chord.root + (chord.tones.includes(6) ? 6 : 7)) % 12;
      // A chord that changes mid-bar still needs its own root first.
      const isNew = Math.abs(b - chord.at) < 1e-6;
      const midi = s === 'R' || isNew ? root : s === 'O' ? root + 12 : above(fifth, root - (s === 'L' ? 12 : 0));
      add(at, long, part.inst, midi, v * (s === 'R' || isNew ? 1.06 : 0.92)); return;
    }
    if (part.inst === 'bass') { const root = above(chord.bass, part.floor ?? 31); add(at, long, 'bass', above((chord.root + chord.tones[Number(s) - 1]) % 12, root), v * 0.92); return; }
    const vo = voicing(id, chord, part.centre ?? 60);
    if (s === 'x' || s === 'y') { const ns = s === 'x' ? vo : vo.slice(1), rev = inBar % 1 !== 0; (rev ? [...ns].reverse() : ns).forEach((m, i) => add(at, long, part.inst, m, v * (s === 'y' ? 0.82 : 1), i * (part.strum ?? 0))); }
    else add(at, long, part.inst, vo[Number(s) - 1], v * 0.94);
  }
  function voicing(id: string, chord: Chord, centre: number, still = false): number[] { const v = voice(chord, centre, last.get(id), still); last.set(id, v); return v; }
  /** The last bar: land together and let it ring. */
  function settle(part: Part, chord: Chord, b: number, loud: number, id: string): void {
    if (part.centre === undefined && part.floor === undefined) { if (part.inst === 'kick' || part.inst === 'hand') add(base + b, 1, part.inst, 60, part.vel * loud * 0.8); return; }
    if (part.floor !== undefined) add(base + b, beats * 1.4, part.inst, above(chord.bass, part.floor), part.vel * loud);
    if (part.centre !== undefined) voicing(id, chord, part.centre).forEach((m, i) => add(base + b, beats * 1.4, part.inst, m, part.vel * loud * 0.8, 0.02 + i * 0.045));
  }
  function held(id: keyof typeof HELD, chords: Chord[], loud: number): void {
    const h = HELD[id];
    for (const c of chords) {
      if (id === 'line' || id === 'line-high') {
        // One voice moving by the smallest step between the notes that colour each chord.
        const colour = c.tones.slice(1).map((t) => (c.root + t) % 12), from = last.get(id)?.[0] ?? h.centre;
        const near = colour.map((pc) => { const m = above(pc, from - 6); return m; }).filter((m) => Math.abs(m - h.centre) < 9).sort((a, b2) => Math.abs(a - from) - Math.abs(b2 - from));
        const m = near[0] ?? above(colour[0], h.centre - 6); last.set(id, [m]); add(base + c.at, c.dur * 0.97, h.inst, m, h.vel * loud);
      } else for (const m of voicing(id, c, h.centre, true).slice(0, 3)) add(base + c.at, c.dur, h.inst, m, h.vel * loud * 0.7);
    }
  }
  notes.sort((a, b) => a.t - b.t);
  return { piece, notes, length: when(base), marks };
}
const pcInChord = (c: Chord, midi: number): boolean => c.tones.some((t) => (c.root + t) % 12 === midi % 12);
