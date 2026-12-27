/** Bugs found by reading and by the soak, each kept as the shortest way to show it. */
import { describe, expect, it } from 'vitest';
import { play } from './support/play';
import { createGame } from '@/app/createGame';
import { newGame } from '@/app/newGame';
import { buildSystem } from '@/build';
import { findItemSpot } from '@/build/aim';
import { itemProblem } from '@/build/rules';
import { Store } from '@/core/store';
import type { Id } from '@/core/types';
import { items } from '@/data/defs';
import { questsSystem } from '@/quests';
import { simSystem } from '@/sim';
import { navOf } from '@/sim/nav';

describe('people', () => {
  it('fetches someone who was sitting down when their room was cut off', async () => {
    const p = await play();
    p.house('home', (h) => { for (const r of Object.values(h.rooms)) r.raised = true; h.access = { st: { id: 'st', kind: 'steps', look: h.exterior.deckLook, x: 0, z: 0, dir: 's', width: 1.2 } }; });
    const { raisedDoors } = await import('@/build/wayUp'), door = raisedDoors(p.s.houses.home)[0];
    p.house('home', (h) => { Object.assign(h.access.st, { x: door.x, z: door.z, dir: door.wall.side }); });
    const chair = Object.values(p.s.houses.home.items).find((i) => i.def === 'armchair')!.id, ellis = p.game.actors.get('ellis')!;
    await p.run(2); // The floor just rose under him; let him find his feet.
    void p.sim.use('ellis', chair, 'sit');
    await p.run(60, () => ellis.using?.item === chair); expect(ellis.using?.item).toBe(chair); expect(ellis.y).toBeGreaterThan(0.4);
    p.house('home', (h) => { h.access = {}; });
    await p.run(5); expect(ellis.using?.item).toBe(chair);
    const nav = navOf(p.s.houses.home), free = () => ellis.house === 'home' && nav.areaOf(nav.nearest(ellis, false, 1)!, false) === nav.areaOf(nav.landing(false)!, false);
    await p.run(400, free); expect(free()).toBe(true);
  });
});

describe('walls', () => {
  it('does not leave a picture hanging across a new doorway', () => {
    const s = newGame(), h = s.houses.home; h.raft.maxRooms = 6; s.shells = 9999; h.items = {}; h.rooms = { 'home.living': { ...h.rooms['home.living'], openings: {} } };
    const store = new Store(s), blocked = () => Object.values(store.state.houses.home.items).filter((i) => itemProblem(store.state.houses.home, i));
    // Pictures all along the back wall, wherever the way through turns out to be.
    for (let n = 0; n < 14; n++) { const d = items.get('picture-abstract'), at = findItemSpot(store.state.houses.home, { id: `p${n}`, def: d.id, look: d.look, at: { kind: 'deck' }, x: 0, y: 0, z: 0, rot: 0 }, 'home.living', 0); if (at) store.dispatch('item.add', { house: 'home', item: at }); }
    const had = Object.keys(store.state.houses.home.items).length; expect(had).toBeGreaterThan(2); expect(blocked()).toEqual([]);
    expect(store.dispatch('room.add', { house: 'home', def: 'bedroom', furnished: false, x: 1, z: 1, rot: 0, level: 0, raised: false }).ok).toBe(true);
    expect(blocked()).toEqual([]);
    expect(Object.keys(store.state.houses.home.items).length + Object.keys(store.state.storage).length).toBe(had);
  });
});

describe('opening another save', () => {
  it('leaves people where that save says they are', async () => {
    const game = await createGame(newGame(1), [simSystem, buildSystem, questsSystem]), other = newGame(2);
    // Same rooms, by name, in another place.
    for (const r of Object.values(other.houses.home.rooms)) r.x += 1;
    other.residents.ellis.spot = { house: 'home', x: 4.5, z: 7.6, y: 0, heading: 0 };
    game.store.replace(other);
    expect(game.actors.get('ellis')!.x).toBeCloseTo(4.5, 1);
    game.dispose();
  });
  it('starts the day’s comings and goings afresh', async () => {
    const calls = async (first: boolean) => {
      const p = await play(), seen: Id[] = [];
      const day = () => { const s = newGame(); s.clock.minute = 545; s.quests = {}; return s; };
      if (!first) { p.game.store.replace(day()); await p.run(60); }
      p.game.store.replace(day());
      await p.run(60, () => { for (const id of p.game.actors.keys()) if (!seen.includes(id)) seen.push(id); return false; });
      return seen.includes('finn');
    };
    expect(await calls(true)).toBe(true); expect(await calls(false)).toBe(true);
  });
  it('stops listening once a game is put away', async () => {
    const game = await createGame(newGame(), [simSystem, buildSystem, questsSystem]);
    game.dispose();
    const left = (game.store as unknown as { listeners: Set<unknown> }).listeners.size + [...(game.bus as unknown as { handlers: Map<string, Set<unknown>> }).handlers.values()].reduce((n, q) => n + q.size, 0);
    expect(left).toBe(0);
  });
});
