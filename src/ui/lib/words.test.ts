import { describe, expect, it } from 'vitest';
import { newGame } from '@/app/newGame';
import { moodFlag, needWords, possessive, tide } from './words';

describe('words', () => {
  it('names the day and the tide', () => {
    expect(tide({ day: 5, minute: 17 * 60 }).text).toBe('Saturday, late tide');
    expect(tide({ day: 0, minute: 0 })).toEqual({ text: 'Monday, deep night', icon: 'moon' });
    expect(tide({ day: 6, minute: 1439 }).text).toBe('Sunday, lamplight');
  });
  it('turns needs and bonds into a flag', () => {
    const r = structuredClone(newGame().residents.mara);
    expect(moodFlag(r)).toBe('sun');
    r.bonds.ellis.love = 60; expect(moodFlag(r)).toBe('heart');
    r.needs.rest = 10; expect(moodFlag(r)).toBe('waves'); expect(needWords('rest', 10).word).toBe('Dead on their feet');
    r.bonds.ellis.feud = true; expect(moodFlag(r)).toBe('lightning');
  });
  it('writes possessives', () => { expect(possessive('Oda')).toBe('Oda’s'); expect(possessive('Ellis')).toBe('Ellis’'); });
});
