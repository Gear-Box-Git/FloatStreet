import { describe, expect, it } from 'vitest';
import { createGame } from '@/app/createGame';
import { newGame } from '@/app/newGame';
import { audioSystem, soundOf } from '.';
import { Bank } from './bank';
import type { SoundId, Track } from './contracts';
import { trackFor } from './director';
import { bedLevels } from './harbour';
import { HELD, PARTS } from './score/parts';
import { perform } from './score/perform';
import { PIECES, piecesFor } from './score/pieces';
import { readChords, readTune, voice } from './score/theory';
import { makeBed } from './synth/ambience';
import { hz, loudest, peak, type Sample } from './synth/dsp';
import { EFFECTS } from './synth/effects';
import { INSTRUMENTS, nearestNote, NOTE_SR, type InstrumentId } from './synth/instruments';
import { make } from './synth/make';
import { makeSpeech, planSpeech, VOICES } from './synth/speech';

const TRACKS: Track[] = ['day', 'evening', 'night', 'build', 'dress', 'quest', 'lantern', 'title'];
const clean = (s: Sample, name: string): void => {
  for (const c of s.ch) expect(c.every(Number.isFinite), `${name} has only real numbers`).toBe(true);
  expect(peak(s.ch), `${name} does not clip`).toBeLessThanOrEqual(1);
  expect(loudest(s.ch, s.sr), `${name} can be heard`).toBeGreaterThan(0.01);
};
/** Pitch of a steady stretch, by finding the shift at which the sound best matches itself. */
function pitchOf(s: Sample, near: number, from = 0.3): number {
  const x = s.ch[0], a = Math.round(from * s.sr), n = Math.min(6000, Math.floor((x.length - a) / 2)), lag0 = s.sr / near, score = (lag: number): number => { let v = 0, e = 0; for (let i = 0; i < n; i++) { v += x[a + i] * x[a + i + lag]; e += x[a + i + lag] ** 2; } return v / Math.sqrt(e || 1); };
  // Use several periods at once, for accuracy finer than one sample.
  const periods = Math.max(1, Math.floor(900 / lag0)), wide = Math.min(lag0 * periods * 0.04, lag0 * 0.45), lo = Math.floor(lag0 * periods - wide), hi = Math.ceil(lag0 * periods + wide); let best = lo, top = -Infinity;
  for (let l = lo; l <= hi; l++) { const v = score(l); if (v > top) { top = v; best = l; } }
  const p = score(best - 1), q = score(best + 1), shift = (p - q) / (2 * (p - 2 * top + q) || 1);
  return s.sr / ((best + shift) / periods);
}

describe('score', () => {
  it('has something for every track, and choice where people spend their time', () => {
    for (const t of TRACKS) expect(piecesFor(t).length, t).toBeGreaterThan(0);
    expect(piecesFor('day').length).toBeGreaterThanOrEqual(4);
    for (const t of ['evening', 'night', 'build', 'dress', 'quest', 'lantern'] as const) expect(piecesFor(t).length, t).toBeGreaterThanOrEqual(2);
  });
  it.each(PIECES.map((p) => [p.id, p] as const))('%s: bars add up, tune and chords agree', (_id, p) => {
    for (const [name, s] of Object.entries(p.sections)) {
      const chords = readChords(s.chords, p.beats), tune = readTune(s.tune, p.beats), bars = s.chords.split('|').length;
      expect(s.tune.split('|').length, `${name} bars`).toBe(bars);
      for (const n of tune) {
        const c = chords.findLast((x) => x.at <= n.at + 1e-6)!, up = ((n.midi - c.root) % 12 + 12) % 12, inChord = c.tones.some((t) => t % 12 === up);
        // Held notes on a beat must sit well: in the chord, or a ninth or sixth over it.
        const beat = p.beats === 6 ? n.at % 3 === 0 : n.at % 1 === 0, long = n.dur >= (p.beats === 6 ? 3 : 2) || (beat && n.at === c.at && n.dur >= 1.5);
        if (long) expect(inChord || up === 2 || up === 9 || (up === 7 && !c.tones.includes(6)), `${name} bar ${Math.floor(n.at / p.beats) + 1}: held note ${n.midi} over ${c.name}`).toBe(true);
        // Nothing lingers a semitone above a chord note.
        if (n.dur >= (p.beats === 6 ? 2 : 1) && !inChord) expect(c.tones.some((t) => (up - t % 12 + 12) % 12 === 1), `${name} bar ${Math.floor(n.at / p.beats) + 1}: ${n.midi} rubs against ${c.name}`).toBe(false);
      }
      for (let i = 1; i < tune.length; i++) expect(Math.abs(tune[i].midi - tune[i - 1].midi), `${name} leap at beat ${tune[i].at}`).toBeLessThanOrEqual(12);
    }
    for (const pass of p.form) {
      expect(p.sections[pass.s]).toBeDefined();
      for (const part of pass.parts) { const id = part.replace('?', ''); if (id in HELD) continue; expect(PARTS[id as keyof typeof PARTS]?.beats, id).toBe(p.beats); }
    }
  });
  it.each(PIECES.map((p) => [p.id, p] as const))('%s: performs in range, every time, and differently', (_id, p) => {
    const shapes = new Set<string>();
    for (let seed = 1; seed <= 8; seed++) {
      const show = perform(p, seed);
      expect(show.length).toBeGreaterThan(45); expect(show.notes.at(-1)!.t).toBeLessThan(show.length);
      for (const n of show.notes) {
        const i = INSTRUMENTS[n.inst]; expect(n.dur).toBeGreaterThan(0); expect(n.vel).toBeLessThanOrEqual(1);
        expect(n.midi, `${n.inst} low`).toBeGreaterThanOrEqual(i.lo - 5); expect(n.midi, `${n.inst} high at ${n.t}`).toBeLessThanOrEqual(i.hi + 5);
      }
      // A tablet has to play this while drawing a harbour.
      for (let t = 0; t < show.length; t += 0.5) expect(show.notes.filter((n) => n.t <= t && n.t + n.dur > t).length).toBeLessThan(40);
      shapes.add([...new Set(show.notes.filter((n) => n.lead).map((n) => n.inst))].join());
    }
    expect(perform(p, 3)).toEqual(perform(p, 3));
    if (p.form.filter((f) => Object.keys(f.lead ?? {}).length > 1).length > 1) expect(shapes.size).toBeGreaterThan(1);
  });
  it('keeps chord changes smooth', () => {
    for (const p of PIECES) for (const s of Object.values(p.sections)) { let last: number[] | undefined; for (const c of readChords(s.chords, p.beats)) { const v = voice(c, 62, last); if (last) expect(Math.max(...v.map((x, i) => Math.abs(x - last![i])))).toBeLessThanOrEqual(7); last = v; } }
  });
});

describe('playing together', () => {
  it('gives the bass a true fifth, except under a flat-five chord', () => {
    for (const p of PIECES) for (let seed = 1; seed <= 12; seed++) {
      const show = perform(p, seed), at: { t: number; pcs: number[] }[] = []; let base = 0; const beat = 60 / p.bpm;
      for (const f of p.form) { const all = readChords(p.sections[f.s].chords, p.beats), bars = f.bars ?? p.sections[f.s].chords.split('|').length; for (const c of all) if (c.at < bars * p.beats) at.push({ t: (base + c.at) * beat, pcs: [...c.tones.map((t) => (c.root + t) % 12), (c.root + (c.tones.includes(6) ? 6 : 7)) % 12, c.bass] }); base += bars * p.beats; }
      for (const n of show.notes) if (n.inst === 'bass' && n.t < show.length - p.beats * beat - 0.05) expect(at.findLast((c) => c.t <= n.t + 0.03)!.pcs, `${p.id} bass ${n.midi} at ${n.t.toFixed(1)}`).toContain(n.midi % 12);
    }
  });
  it('comes to rest at home', () => {
    for (const p of PIECES) { const last = readChords(p.sections[p.form.at(-1)!.s].chords, p.beats).at(-1)!; expect(['7', '7sus'].some((q) => last.name.endsWith(q)) && !last.name.includes('maj'), `${p.id} ends on ${last.name}`).toBe(false); }
  });
  it('keeps held chords free of rubbing neighbours', () => {
    for (const p of PIECES) for (const s of Object.values(p.sections)) { let last: number[] | undefined; for (const c of readChords(s.chords, p.beats)) { last = voice(c, 62, last, true); expect(last.length, c.name).toBe(4); expect(last[1] - last[0]).toBeGreaterThan(1); expect(last[2] - last[1]).toBeGreaterThan(1); } }
  });
});

describe('bank', () => {
  it('makes what people are waiting for first', async () => {
    const done: string[] = [], bank = new Bank(() => { throw new Error('no workers here'); });
    const jobs = [bank.get({ kind: 'effect', id: 'cup', take: 0 }), bank.get({ kind: 'note', inst: 'block', midi: 60 }), bank.get({ kind: 'speech', line: planSpeech('voice-warm', 0.5, 'Ahoy') }), bank.get({ kind: 'effect', id: 'tap', take: 0 }, true)];
    ['cup', 'note', 'speech', 'tap'].forEach((n, i) => void jobs[i].then(() => done.push(n))); await Promise.all(jobs);
    expect(done).toEqual(['speech', 'tap', 'note', 'cup']);
  });
});

describe('instruments', () => {
  it.each((Object.keys(INSTRUMENTS) as InstrumentId[]).filter((i) => INSTRUMENTS[i].lo !== INSTRUMENTS[i].hi))('%s is in tune and clean', (id) => {
    const i = INSTRUMENTS[id];
    for (const m of new Set([i.lo, nearestNote(id, (i.lo + i.hi) / 2), i.hi])) {
      const s = make({ kind: 'note', inst: id, midi: m }); clean(s, `${id} ${m}`);
      const cents = 1200 * Math.log2(pitchOf(s, hz(m), i.held ? 1.2 : 0.12) / hz(m)); expect(Math.abs(cents), `${id} ${m} is ${cents.toFixed(1)} cents out`).toBeLessThan(9);
      if (i.held) {
        const [a, b] = s.loop!, x = s.ch[0], j = Math.round(b * NOTE_SR), k = Math.round(a * NOTE_SR); let step = 0; for (let q = k; q < k + 4000; q++) step = Math.max(step, Math.abs(x[q + 1] - x[q]));
        expect(Math.abs(x[j - 1] - x[k - 1]), `${id} ${m} loop seam`).toBeLessThan(step * 1.5 + 0.01);
      } else expect(Math.abs(s.ch[0].at(-1)!)).toBeLessThan(0.002);
    }
  });
});

describe('effects', () => {
  it.each(Object.keys(EFFECTS) as SoundId[])('%s is clean', (id) => {
    for (let take = 0; take < EFFECTS[id].takes; take++) { const s = make({ kind: 'effect', id, take }); clean(s, id); expect(Math.abs(s.ch[0].at(-1)!)).toBeLessThan(0.01); }
  });
  it('beds repeat without a seam', () => {
    for (const id of ['water', 'wind', 'crickets', 'night-water'] as const) { const s = makeBed(id, Math.random); clean(s, id); const [a, b] = s.loop!; for (const c of s.ch) expect(Math.abs(c[Math.round(b * s.sr) - 1] - c[Math.round(a * s.sr)])).toBeLessThan(0.3); }
  });
});

describe('speech', () => {
  const line = 'Three steps to my own front door, so I’ve been sleeping at Finn’s. What would you do?';
  it('has six voices that differ and sit where they should', () => {
    expect(Object.keys(VOICES).length).toBe(6);
    for (const id of Object.keys(VOICES)) { const s = makeSpeech(planSpeech(id, 0.5, line)); clean(s, id); }
    const mean = (v: string): number => { const p = planSpeech(v, 0.5, line).syllables; return p.reduce((a, s) => a + s.p0, 0) / p.length; };
    expect(mean('voice-deep')).toBeLessThan(mean('voice-gravel')); expect(mean('voice-gravel')).toBeLessThan(mean('voice-warm')); expect(mean('voice-warm')).toBeLessThan(mean('voice-small'));
  });
  it('says the same word the same way, asks questions upwards and stays short', () => {
    expect(planSpeech('voice-warm', 0.5, 'Oda').syllables.map((s) => s.v)).toEqual(planSpeech('voice-deep', 0.5, 'Oda').syllables.map((s) => s.v));
    const q = planSpeech('voice-warm', 0.5, 'Kettle on?').syllables.at(-1)!, a = planSpeech('voice-warm', 0.5, 'Kettle on.').syllables.at(-1)!;
    expect(q.p1).toBeGreaterThan(q.p0); expect(a.p1).toBeLessThan(a.p0);
    expect(planSpeech('voice-gravel', 0.5, line.repeat(5), 'tired').seconds).toBeLessThan(7); expect(planSpeech('voice-warm', 0.5, line, 'sad').seconds).toBeGreaterThan(planSpeech('voice-warm', 0.5, line, 'happy').seconds);
    expect(planSpeech('no-such-voice', 0.5, '…').seconds).toBe(0);
  });
});

describe('in the game', () => {
  it('picks music for the moment', () => {
    expect(trackFor('live', 9 * 60)).toBe('day'); expect(trackFor('harbour', 19 * 60)).toBe('evening'); expect(trackFor('live', 60)).toBe('night');
    expect(trackFor('build', 60)).toBe('build'); expect(trackFor('dress', 600)).toBe('dress'); expect(trackFor('talk', 600)).toBe('quest'); expect(trackFor('lantern', 1200)).toBe('lantern');
    expect(bedLevels(720).crickets).toBe(0); expect(bedLevels(60).crickets).toBeGreaterThan(0); expect(bedLevels(0)).toEqual(bedLevels(1439.99));
  });
  it('knows which changes make a noise', () => {
    expect(soundOf('exterior.set', { patch: { roofLook: {} } })).toBe('paint'); expect(soundOf('exterior.set', { patch: { roof: 'x' } })).toBe('hammer'); expect(soundOf('item.move', {})).toBeNull();
  });
  it('runs silently with no speakers', async () => {
    const game = await createGame(newGame(), [audioSystem]), audio = game.services.get('audio');
    audio.unlock(); audio.play('tap'); audio.music('lantern'); audio.music(null);
    expect(audio.speak('voice-warm', 0.5, 'Ahoy! Got the kettle on?')).toBeGreaterThan(0.6);
    game.bus.emit('ui.tap', { kind: 'button' }); game.setMode('dress'); game.tick(0.1); game.dispose();
  });
});
