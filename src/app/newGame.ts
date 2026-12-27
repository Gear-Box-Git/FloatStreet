import type { Exterior, GameState, House, Id, PlacedItem } from '@/core/types';
import { addRoom, makeRoom } from '@/build/rooms';
import { cloneLook, items } from '@/data/defs';
import { emblemValue } from '@/data/emblems';
import { look } from '@/data/palette';
import { PEOPLE } from '@/content/people/starters';
import { PLINTH } from '@/build/contracts';
import { settle } from '@/life/homes/settle';
import { SAVE_VERSION } from '@/save/migrate';
import { startOutfit } from '@/ui/lib/wardrobe';
import '@/content';

export { SAVE_VERSION };

export const exterior = (e: Partial<Exterior> = {}): Exterior => ({
  roof: 'roof-gable', roofLook: look('ink', 'white', 'brick'), porch: 'porch-lean', porchLook: look('ink', 'white', 'white'),
  siding: 'siding-board', sidingLook: look('white', 'white', 'white'), deck: 'deck-plank', deckLook: look('oak', 'white', 'oak'),
  hullLook: look('navy', 'white', 'soot'), railing: 'rail-cable', railingLook: look('white', 'oak', 'pebble'), flagLook: look('coral', 'white', 'white', null, { emblem: emblemValue('gull') }), ...e,
});
const deckItem = (house: House, def: string, x: number, z: number, rot = 0, l = items.find(def)?.look): void => {
  if (!items.has(def) || !l) return;
  const it: PlacedItem = { id: `${house.id}.d${Object.keys(house.items).length}`, def, look: cloneLook(l), at: { kind: 'deck' }, x, z, y: 0, rot };
  house.items[it.id] = it;
};

/** Mara and Ellis's starter raft: four rooms, one of them a bathroom, with a deck at the front and space for one more at the back. */
function starterHouse(): House {
  const h: House = { id: 'home', name: 'The Kittiwake', raft: { w: 13, d: 12, maxRooms: 5 }, rooms: {}, items: {}, access: {}, exterior: exterior(), berth: 'b1', owner: 'player' };
  addRoom(h, makeRoom('bedroom', { x: 1, z: 1 }, true, 'home.bed'));
  addRoom(h, makeRoom('bathroom', { x: 5, z: 1 }, true, 'home.bath'));
  addRoom(h, makeRoom('living', { x: 1, z: 5 }, true, 'home.living'));
  addRoom(h, makeRoom('kitchen', { x: 6, z: 5 }, true, 'home.kitchen'));
  deckItem(h, 'planter-box', 3.4, 9.5); deckItem(h, 'planter-box', 9.6, 9.5); deckItem(h, 'plant-bigleaf', 0.6, 11.3, 0, look('#2f9a5e', '#2b8048', 'brick')); deckItem(h, 'plant-spiky', 12.2, 8.4);
  deckItem(h, 'rug-check', 2.6, 10.8); deckItem(h, 'coffee-table', 2.6, 10.9);
  return h;
}

/** Oda's house stands on a plinth: three steps, one of them always one too many. */
function odaHouse(): House {
  const h: House = {
    id: 'oda-house', name: 'Oda’s place', raft: { w: 10, d: 11, maxRooms: 6 }, rooms: {}, items: {}, berth: 'b2', owner: 'neighbour',
    access: { 'oda.steps': { id: 'oda.steps', kind: 'steps', look: look('oak', 'oak', 'oak'), x: 5.8, z: 7, dir: 's', width: 1.6 } },
    exterior: exterior({ sidingLook: look('salmon', 'white', 'white'), porch: 'porch-none', roofLook: look('navy', 'white', 'brick'), flagLook: look('lilac', 'violet', 'white', null, { emblem: emblemValue('owl') }) }),
  };
  addRoom(h, makeRoom('bedroom', { x: 1, z: 3, raised: true }, true, 'oda.bed'));
  addRoom(h, makeRoom('kitchen', { x: 5, z: 3, raised: true }, true, 'oda.kitchen'));
  h.rooms['oda.kitchen'].openings['oda.kitchen.o1'].look = look('harbour', 'white', 'sun');
  deckItem(h, 'planter-box', 8.6, 7.6); deckItem(h, 'plant-bigleaf', 0.7, 7.6);
  return h;
}

export function newGame(seed = 20260101, name = 'Player'): GameState {
  const s: GameState = {
    version: SAVE_VERSION, seed, clock: { day: 5, minute: 9 * 60, speed: 1 }, shells: 1240, houses: {}, residents: {},
    player: { house: 'home', active: 'mara', name }, storage: {}, unlocks: {}, recipes: {}, quests: {}, facts: {}, prints: {},
    settings: { music: 0.6, sound: 0.8, voices: 0.8, quality: 'auto', ageing: false, leftHanded: false, bigText: false, reduceMotion: false, snap: true },
    cats: {}, crafts: {},
  };
  for (const h of [starterHouse(), odaHouse()]) s.houses[h.id] = h;
  const live = (id: string, home: Id, x: number, z: number, y = 0, heading = 0) => {
    const r = structuredClone(PEOPLE[id]); r.home = home; r.spot = { house: home, x, z, y, heading }; if (home === 'home') r.outfits.sleep = startOutfit(r, 'sleep'); s.residents[id] = r;
  };
  live('mara', 'home', 6.8, 10.2); live('ellis', 'home', 3.5, 7.6);
  live('oda', 'oda-house', 7.2, 8.8, 0, -0.6);
  s.residents.mara.bonds.ellis = { like: 60, love: 0, met: true }; s.residents.ellis.bonds.mara = { like: 60, love: 0, met: true };
  s.residents.oda.needs = { rest: 38, company: 30, purpose: 52 };
  settle(s);
  return s;
}
export const ODA_FLOOR = PLINTH;
