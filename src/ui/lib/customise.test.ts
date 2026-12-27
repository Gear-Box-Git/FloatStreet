import { describe, expect, it } from 'vitest';
import { newGame } from '@/app/newGame';
import { rng } from '@/core/util';
import { clothing, items, openings } from '@/data/defs';
import { hexOf, look } from '@/data/palette';
import { applyRecipe, hexToHsl, hslToHex, recipeName, surprise, variants, withColour } from './customise';
import { openingAt, openingSpots } from './openings';
import { targetOf } from './targets';
import { wearSteps } from './wardrobe';
import { deriveLayout } from '@/build/layout';

const sofa = items.get('sofa-three');
describe('looks', () => {
  it('never edits the look it was given', () => {
    const l = look('mist', 'sun', 'bark'); withColour(l, 0, 'coral'); expect(l.c[0]).toBe('mist');
  });
  it('surprises within reason', () => {
    const r = rng(4);
    for (let i = 0; i < 50; i++) {
      const l = surprise(sofa, sofa.look, ['dots'], r);
      expect(l.c.join()).not.toBe(sofa.look.c.join());
      for (const v of Object.values(l.shape)) { expect(v).toBeGreaterThanOrEqual(0.2); expect(v).toBeLessThanOrEqual(0.8); }
      expect(surprise({ ...sofa, printable: false }, sofa.look, ['dots'], r).print).toBeNull();
    }
    expect(variants(sofa.look, 2)).toHaveLength(2);
  });
  it('names recipes and keeps shapes when applying them', () => {
    expect(recipeName(look('mist', 'marigold'), [])).toBe('Mist and marigold');
    expect(recipeName(look('mist', 'marigold'), ['Mist and marigold'])).toBe('Mist and marigold 2');
    expect(recipeName(look('#80999f', 'marigold'), [])).toBe('Mist and marigold');
    const out = applyRecipe({ ...sofa, printable: false }, look('red', 'red', 'red', null, { width: 1 }), { id: 'r', name: '', maker: '', createdDay: 0, look: look('sun', 'ink', 'ink', 'dots', { width: 0 }) });
    expect(out).toEqual(look('sun', 'ink', 'ink', null, { width: 1 }));
  });
  it('converts colours both ways', () => { for (const c of ['coral', 'ink', 'white', 'lagoon']) expect(hslToHex(...hexToHsl(hexOf(c)))).toBe(hexOf(c)); });
});

describe('targets', () => {
  it('paints anything with one shape of command', () => {
    const s = newGame(), l = look('red');
    expect(targetOf(s, { kind: 'wall', house: 'home', id: 'home.living' })!.paint(l)).toMatchObject({ type: 'room.style', args: { part: 'wall', look: l } });
    expect(targetOf(s, { kind: 'exterior', house: 'home', part: 'hullLook' })!.paint(l)).toMatchObject({ type: 'exterior.set', args: { patch: { hullLook: l } } });
    expect(targetOf(s, { kind: 'access', house: 'oda-house', id: 'oda.steps' })!.paint(l)).toMatchObject({ type: 'access.set', args: { access: { kind: 'steps', look: l } } });
    expect(targetOf(s, { kind: 'item', house: 'home', id: 'gone' })).toBeNull();
  });
});

describe('openings', () => {
  it('finds outside wall that is clear, and keeps clear of what is there', () => {
    for (const rot of [0, 1, 2, 3] as const) {
      const h = structuredClone(newGame().houses.home); h.rooms = { a: { ...h.rooms['home.bed'], id: 'a', openings: {}, rot } };
      const have = () => deriveLayout(h).walls.flatMap((w) => w.openings).filter((o) => !o.auto).length;
      for (let i = 0; i < 4; i++) {
        const spot = openingSpots(h, 'a', 'win-small')[0];
        h.rooms.a.openings[`o${i}`] = { ...spot, def: 'win-small', look: openings.get('win-small').look };
        expect(have()).toBe(i + 1);
      }
    }
  });
  it('reads doors the layout made as if the player had placed them', () => {
    const h = newGame().houses['oda-house'], auto = deriveLayout(h).walls.flatMap((w) => w.openings.map((o) => ({ o, w }))).find(({ o, w }) => o.auto && w.other)!;
    expect(openingAt(h, auto.w.room, auto.o.id)).toMatchObject({ side: auto.w.side, def: 'arch' });
  });
});

describe('wardrobe', () => {
  const add = (id: string, layer: 'top' | 'legs' | 'dress', hides?: ('top' | 'legs')[]) => { if (!clothing.has(id)) clothing.add({ id, layer, hides, name: id, parts: ['a', 'b', 'c'], look: look('red'), price: 0 }); };
  add('t-top', 'top'); add('t-legs', 'legs'); add('t-dress', 'dress', ['top', 'legs']);
  const w = (def: string) => ({ def, look: look('red') });
  it('swaps a dress for separates and back without anyone going bare', () => {
    expect(wearSteps({ top: w('t-top'), legs: w('t-legs') }, 't-dress').map((s) => [s.layer, !!s.piece])).toEqual([['top', false], ['legs', false], ['dress', true]]);
    const back = wearSteps({ dress: w('t-dress') }, 't-top');
    expect(back.map((s) => [s.layer, !!s.piece])).toEqual([['dress', false], ['legs', true], ['top', true]]);
  });
});
