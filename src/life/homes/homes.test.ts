import '@/content';
import { describe, expect, it } from 'vitest';
import { createGame } from '@/app/createGame';
import { newGame } from '@/app/newGame';
import { PEOPLE } from '@/content/people/starters';
import { LEMON } from '@/content/street/theo';
import type { GameState } from '@/core/types';
import { BERTHS } from '@/world/berths';
import { part } from '.';
import { isSettled, settle } from './settle';

const OURS = ['finn-house', 'noor-house', 'wren-house', 'theo-house'];
/** A save from before the neighbours had anywhere to live. */
const before = (): GameState => {
  const s = newGame();
  for (const h of OURS) delete s.houses[h];
  for (const id of ['finn', 'noor', 'wren', 'theo', 'pip']) delete s.residents[id];
  s.residents.oda.bonds = {};
  return s;
};
const start = (s: GameState) => createGame(JSON.parse(JSON.stringify(s)) as GameState, [part]);

describe('settling in', () => {
  it('starts a new game with all eight neighbours at home, and the two berths beside the player free', () => {
    const s = newGame();
    expect(Object.keys(s.residents).sort()).toEqual(Object.keys(PEOPLE).filter((id) => id !== 'juno').sort()); // Juno comes later, on the ferry
    expect(Object.fromEntries(OURS.map((h) => [h, s.houses[h].berth]))).toEqual({ 'finn-house': 'b8', 'noor-house': 'b6', 'wren-house': 'b7', 'theo-house': 'b5' });
    expect(Object.values(s.houses).map((h) => h.berth)).not.toContain('b3'); expect(Object.values(s.houses).map((h) => h.berth)).not.toContain('b4');
    expect(s.residents.pip.home).toBe('theo-house'); expect(s.residents.theo.home).toBe('theo-house');
    expect(s.residents.finn.bonds.oda.like).toBeGreaterThan(40); expect(s.residents.oda.bonds.finn.met).toBe(true);
    expect(isSettled(s)).toBe(true);
  });
  it('fills in an old save as it starts, and leaves a settled one completely alone', async () => {
    const g = await start(before()), s = g.store.state;
    expect(Object.keys(s.houses).sort()).toEqual(Object.keys(newGame().houses).sort()); expect(Object.keys(s.residents)).toHaveLength(8);
    const again = await start(s), wrote: string[] = []; again.store.subscribe((_, c) => wrote.push(c.type)); await part.init!(again);
    expect(wrote).toEqual([]); expect(again.store.state).toEqual(s);
  });
  it('fills in an old save that is opened while the game is running', async () => {
    const g = await start(newGame()); g.store.replace(before());
    expect(Object.keys(g.store.state.houses)).toEqual(expect.arrayContaining(OURS)); expect(isSettled(g.store.state)).toBe(true);
  });
  it('gives a visitor who was already about a home, and keeps how they feel', () => {
    const s = before(); s.residents.finn = { ...structuredClone(PEOPLE.finn), bonds: { mara: { like: 71, love: 0, met: true }, oda: { like: -5, love: 0, met: true, feud: true } }, spot: { house: 'home', x: 5, z: 10, y: 0, heading: 1 } }; s.residents.finn.needs.rest = 12;
    s.facts['visit.finn'] = 'home'; settle(s);
    expect(s.residents.finn).toMatchObject({ home: 'finn-house', needs: { rest: 12 }, bonds: { mara: { like: 71 }, oda: { like: -5, feud: true } }, spot: { house: 'home', x: 5 } });
  });
  it('leaves someone who moved in with the player where they are', () => {
    const s = before(); s.residents.wren = { ...structuredClone(PEOPLE.wren), home: 'home', spot: { house: 'home', x: 5, z: 10, y: 0, heading: 1 } }; settle(s);
    expect(s.residents.wren.home).toBe('home'); expect(s.houses['wren-house']).toBeDefined(); expect(isSettled(s)).toBe(true);
  });
  it('ties up somewhere else when the berth is taken, never at a building site, a closed mooring or a berth that is only lent out', () => {
    const s = before(); s.houses.home.berth = 'b6'; s.facts['net.berth'] = 'b7'; settle(s);
    const at = OURS.map((h) => s.houses[h].berth), all = Object.values(s.houses).map((h) => h.berth);
    expect(new Set(all).size).toBe(all.length); expect(at).not.toContain('b7');
    for (const b of at) { expect(BERTHS[b].site).toBeUndefined(); expect(BERTHS[b].locked).toBeUndefined(); expect(b).not.toMatch(/^f/); }
  });
  it('does not touch a house that is there, or a friend’s things', () => {
    const s = before(); settle(s); s.houses['finn-house'].name = 'Mine'; s.houses['finn-house'].items = {}; s.residents['ann~finn'] = { ...structuredClone(PEOPLE.finn), id: 'ann~finn' };
    delete s.residents.pip; const friend = structuredClone(s.residents['ann~finn']); settle(s);
    expect(s.houses['finn-house']).toMatchObject({ name: 'Mine', items: {} }); expect(s.residents['ann~finn']).toEqual(friend); expect(s.residents.pip.home).toBe('theo-house');
  });
  it('leaves Theo with a cutting once he has given the lemon tree away', async () => {
    const g = await start(newGame()), tree = () => g.store.state.houses['theo-house'].items[LEMON].look.shape;
    const was = { ...tree() }; g.store.dispatch('sim.write', { apply: (s) => { s.quests['theo-lemon'] = { status: 'active', step: 'hello', answer: null, vars: {}, startedDay: 5 }; } });
    expect(tree()).toEqual(was);
    g.store.dispatch('sim.write', { apply: (s) => { s.quests['theo-lemon'].answer = 'window'; } });
    expect(tree()).toMatchObject({ height: 0, crown: 0 });
  });
});
