import { describe, expect, it } from 'vitest';
import '@/content';
import { clothing, hairs } from '@/data/defs';
import { look } from '@/data/palette';
import { dye, LAYERS, newCut, shelf } from './wardrobe';

describe('hair colours', () => {
  it('takes the tips along when they were just hair', () => {
    expect(dye(look('hairdark', 'hairdark', 'red'), look('hairblond', 'hairdark', 'red')).c).toEqual(['hairblond', 'hairblond', 'red']);
  });
  it('leaves dyed tips, and tips being dyed now, alone', () => {
    expect(dye(look('hairdark', 'plum'), look('hairblond', 'plum')).c.slice(0, 2)).toEqual(['hairblond', 'plum']);
    expect(dye(look('hairdark'), look('hairdark', 'plum')).c.slice(0, 2)).toEqual(['hairdark', 'plum']);
  });
  it('brings new beads or a tie with a new cut, but keeps the hair', () => {
    const braids = hairs.get('hair-box-braids'), c = newCut(braids, look('hairred')).c;
    expect(c).toEqual(['hairred', 'hairred', braids.look.c[2]]); expect(c[2]).not.toBe('hairred');
    expect(newCut(hairs.get('hair-crop'), look('hairred')).c).toEqual(look('hairred').c);
  });
});
describe('shelves', () => {
  it('hold every piece once, with what suits the occasion first', () => {
    const layers = Object.values(LAYERS).flat();
    expect(layers.flatMap((l) => shelf(l, 'everyday').map((c) => c.id)).sort()).toEqual(clothing.all().map((c) => c.id).sort());
    for (const o of ['swim', 'sleep', 'party', 'cold'] as const) for (const l of layers) {
      const fits = shelf(l, o).map((c) => !!c.tags?.includes(o)); expect(fits).toEqual([...fits].sort((a, b) => Number(b) - Number(a)));
    }
    expect(shelf('shoes', 'everyday')[0].id).toBe('shoes-trainers');
  });
});
