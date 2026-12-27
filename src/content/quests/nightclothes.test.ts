import { describe, expect, it } from 'vitest';
import '@/content';
import { newGame } from '@/app/newGame';
import { outfitOf } from '@/quests/goals';

describe('pyjamas and favours', () => {
  it('never count on people at home, who put them on by themselves', () => {
    const s = newGame(), { mara, ellis } = s.residents; mara.wearing = ellis.wearing = 'sleep';
    expect(outfitOf(s, 'mara')).toBe(mara.outfits.everyday); expect(outfitOf(s, 'ellis')).toBe(ellis.outfits.everyday);
    ellis.wearing = 'party'; ellis.outfits.party = {}; expect(outfitOf(s, 'ellis')).toBe(ellis.outfits.party);
    const { oda } = s.residents; oda.wearing = 'sleep'; oda.outfits.sleep = {}; expect(outfitOf(s, 'oda')).toBe(oda.outfits.sleep);
  });
  it('are not the same on everybody', () => { const { mara, ellis } = newGame().residents; expect(mara.outfits.sleep!.top!.look.c[0]).not.toBe(ellis.outfits.sleep!.top!.look.c[0]); });
});
