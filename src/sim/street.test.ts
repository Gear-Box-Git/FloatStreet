import { describe, expect, it, vi } from 'vitest';
import { harbour, watch } from '../../tests/support/harbour';
import { play } from '../../tests/support/play';
import { newGame } from '@/app/newGame';

const LEGACY = { 'lemon.end': 'deck', 'museum.end': 'shelf', 'party.end': 'colour', 'crumbs.end': 'floor', 'scarf.end': 'hat' };
const count = (l: number[]) => ({ mean: l.reduce((a, b) => a + b, 0) / l.length, most: Math.max(...l) });

describe('a street with a life of its own', () => {
  it('goes well for two weeks with everybody living here', async () => {
    const errors = vi.spyOn(console, 'error'), p = await play(harbour()); p.game.store.dispatch('clock.speed', { speed: 3 });
    const r = await watch(p, 14);
    if (process.env.SHOW) {
      console.log(JSON.stringify([...r.callers]), r.calls.length, count(r.jetty), r.topics.size);
      for (const [k, v] of r.doing) console.log(k, [...v].join(' | '));
      for (const x of Object.values(p.s.residents)) console.log(x.id, JSON.stringify(x.needs), Object.entries(x.bonds).map(([o, b]) => `${o}:${Math.round(b.like)}/${Math.round(b.love)}${b.feud ? '!' : ''}`).join(' '));
      console.log(p.s.facts);
    }
    expect(r.faults).toEqual([]); expect(errors.mock.calls).toEqual([]); errors.mockRestore();
    const perDay = Array.from({ length: 13 }, (_, i) => r.callers.get(6 + i)?.length ?? 0), c = count(perDay);
    expect(c.mean).toBeGreaterThan(0.7); expect(c.mean).toBeLessThan(2.4); expect(c.most).toBeLessThanOrEqual(4);
    // Neighbours call on each other too, and the jetty is alive but never a queue.
    expect(r.calls.filter((k) => k.house !== 'home').length).toBeGreaterThan(8);
    expect(Math.max(...r.jetty)).toBeLessThanOrEqual(7); expect(count(r.jetty).mean).toBeGreaterThan(0.5);
    const did = (id: string) => [...r.doing.get(id)!].join('\n');
    expect(did('noor')).toContain('bread round'); expect(did('finn')).toMatch(/[Ff]ishing/); expect(did('theo')).toContain('Doing the watering'); expect(did('wren')).toContain('Rehearsing'); expect(did('pip')).toContain('Running everywhere');
    expect([...r.doing.values()].some((d) => [...d].some((x) => x.startsWith('Nattering with')))).toBe(true);
  }, 120000);
  it('still works when the neighbours have no houses yet', async () => {
    const s = newGame(); Object.assign(s.facts, LEGACY);
    const p = await play(s); p.game.store.dispatch('clock.speed', { speed: 3 });
    const r = await watch(p, 6);
    expect(r.faults.filter((f) => !/oda is (not asleep|missing)/.test(f))).toEqual([]);
  }, 60000);
});
