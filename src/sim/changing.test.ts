import { describe, expect, it } from 'vitest';
import { play } from '../../tests/support/play';
import { newGame } from '@/app/newGame';
import { startOutfit } from '@/ui/lib/wardrobe';
import { calledFor } from './changing';

describe('changing clothes', () => {
  it('knows what the hour calls for', () => {
    expect(calledFor({ day: 0, minute: 600, speed: 1 }, false)).toBe('work'); expect(calledFor({ day: 0, minute: 1100, speed: 1 }, false)).toBe('everyday');
    expect(calledFor({ day: 5, minute: 1100, speed: 1 }, false)).toBe('party'); expect(calledFor({ day: 6, minute: 600, speed: 1 }, false)).toBe('everyday'); expect(calledFor({ day: 5, minute: 1300, speed: 1 }, true)).toBe('sleep');
  });
  it('puts pyjamas on for bed and takes them off again, and leaves people with none as they are', async () => {
    const s = newGame(); s.residents.mara.outfits.sleep = startOutfit(s.residents.mara, 'sleep'); delete s.residents.ellis.outfits.sleep; s.clock = { day: 0, minute: 1260, speed: 3 };
    for (const id of ['mara', 'ellis']) s.residents[id].needs.rest = 15;
    const p = await play(s); expect(p.s.residents.mara.wearing).toBe('everyday');
    await p.run(200, () => p.s.residents.mara.wearing === 'sleep'); expect(p.s.residents.mara.wearing).toBe('sleep');
    await p.run(400, () => p.s.residents.mara.wearing !== 'sleep'); expect(p.s.residents.mara.wearing).toBe('everyday'); expect(p.s.residents.ellis.wearing).toBe('everyday');
  });
  it('keeps what the player picked until the time calls for something else', async () => {
    const s = newGame(), r = s.residents.mara; r.outfits.swim = startOutfit(r, 'swim'); r.outfits.work = structuredClone(r.outfits.everyday!); s.clock = { day: 1, minute: 500, speed: 1 };
    const p = await play(s); await p.run(2); p.edit((d) => { d.residents.mara.wearing = 'swim'; });
    await p.run(20); expect(p.s.residents.mara.wearing).toBe('swim');
    p.edit((d) => { d.clock.minute = 541; }); await p.run(3); expect(p.s.residents.mara.wearing).toBe('work');
  });
  it('keeps a head covering on for swimming and bed', () => {
    const r = newGame().residents.mara; r.outfits.everyday!.hat = { def: 'hat-hijab', look: { c: ['cream', 'cream', 'cream'], print: null, shape: {} } };
    for (const o of ['swim', 'sleep', 'cold'] as const) expect(startOutfit(r, o).hat?.def).toBe('hat-hijab');
  });
});
