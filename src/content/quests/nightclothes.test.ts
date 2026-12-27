import { describe, expect, it } from 'vitest';
import '@/content';
import { newGame } from '@/app/newGame';
import { quests } from '@/quests/contracts';
import { noteWardrobes, outfitOf } from '@/quests/goals';
import { play } from '../../../tests/support/play';

describe('pyjamas and favours', () => {
  it('never count on people at home, who put them on by themselves', () => {
    const s = newGame(), { mara, ellis } = s.residents; mara.wearing = ellis.wearing = 'sleep';
    expect(outfitOf(s, 'mara')).toBe(mara.outfits.everyday); expect(outfitOf(s, 'ellis')).toBe(ellis.outfits.everyday);
    ellis.wearing = 'party'; ellis.outfits.party = {}; expect(outfitOf(s, 'ellis')).toBe(ellis.outfits.party);
    const { oda } = s.residents; oda.wearing = 'sleep'; oda.outfits.sleep = {}; expect(outfitOf(s, 'oda')).toBe(oda.outfits.sleep);
  });
  it('are not the same on everybody', () => { const { mara, ellis } = newGame().residents; expect(mara.outfits.sleep!.top!.look.c[0]).not.toBe(ellis.outfits.sleep!.top!.look.c[0]); });
  it('do not let a full house finish Wren’s party by luck', async () => {
    const p = await play(), wear = (id: string, def: string, c: string) => p.edit((s) => { s.residents[id].outfits.everyday!.top = { def, look: { c: [c, c, c], print: null, shape: {} } }; });
    const met = () => quests.get('wren-party').steps.find((x) => x.id === 'colour')!.goal!(p.game).done, note = noteWardrobes('wren-party', (s) => Object.values(s.residents).filter((r) => r.home === 'home'));
    for (const id of ['mara', 'ellis']) p.edit((s) => { s.residents[id].wearing = 'everyday'; delete s.residents[id].outfits.everyday!.dress; });
    p.edit((s) => { s.quests['wren-party'] = { ...s.quests['wren-party'], status: 'active', step: 'colour', vars: {} } as never; }); wear('mara', 'top-tee', 'lilac'); wear('ellis', 'top-tee', 'lilac');
    if (note.do === 'run') note.fn(p.game); expect(met()).toBe(false);
    p.edit((s) => { const r = structuredClone(JSON.parse(JSON.stringify(s.residents.ellis))); r.id = 'new'; s.residents.new = r; }); expect(met()).toBe(false);
    wear('ellis', 'top-shirt', 'lilac'); expect(met()).toBe(true);
  });
});
