/** Buildings the street mends together. They tie up as houses that nobody lives in, so every building tool works on them. */
import { makeRoom, addRoom } from '@/build/rooms';
import type { Exterior, GameState, House, Id } from '@/core/types';
import { look } from '@/data/palette';
import { navOf } from '@/sim/nav';
import type { Effect } from './contracts';

/** Years of weather, and nobody to argue with it. */
const WORN: Exterior = {
  roof: 'roof-gable', roofLook: look('slate', 'pebble', 'brick'), porch: 'porch-none', porchLook: look('slate', 'pebble', 'pebble'),
  siding: 'siding-board', sidingLook: look('pebble', 'chalk', 'chalk'), deck: 'deck-plank', deckLook: look('slate', 'pebble', 'slate'),
  hullLook: look('soot', 'pebble', 'soot'), railing: 'rail-none', railingLook: look('pebble', 'slate', 'pebble'), flagLook: look('pebble', 'slate', 'white'),
};
export interface SitePlan {
  id: Id; name: string; berth: Id; raft: House['raft']; exterior?: Partial<Exterior>;
  /** Bare unless `furnished`. Ids are `<site>.<id>`. */
  rooms: { id: string; def: string; x: number; z: number; raised?: boolean; furnished?: boolean }[];
}
export function derelict(plan: SitePlan): House {
  const h: House = { id: plan.id, name: plan.name, raft: { ...plan.raft }, rooms: {}, items: {}, access: {}, exterior: structuredClone({ ...WORN, ...plan.exterior }), berth: plan.berth, owner: 'neighbour' };
  for (const r of plan.rooms) {
    const made = makeRoom(r.def, { x: r.x, z: r.z, raised: r.raised }, !!r.furnished, `${plan.id}.${r.id}`);
    made.room.wall = look('pebble'); made.room.wallStyle = 'board';
    made.room.floor = look('slate'); made.room.floorStyle = 'plank';
    addRoom(h, made);
  }
  return h;
}
export const siteOf = (id: Id) => (s: Readonly<GameState>): House => s.houses[id];
/** Everybody walks over to the site, and the quest moves on. `notes` are taken once the building is there, so they can look at it. */
export const toSite = (site: Id, who: Id[], step: string, ...notes: Effect[]): Effect[] => [{ do: 'site', site }, { do: 'gather', who, house: site }, ...notes, { do: 'step', step }];
/**
 * Cut to the site, with everybody on its deck. Building takes seconds and the walk along the jetty does not, so without
 * this people praise the new roof while still standing on your deck. Anybody already over there is left alone, unless they are standing in somebody.
 */
export const cutTo = (site: Id, who: Id[]): Effect => ({
  do: 'run', fn: (game) => {
    const s = game.store.state, h = s.houses[site], sim = game.services.find('sim');
    if (!h || !sim) return;
    const nav = navOf(h), cast = new Set([...who, s.player.active]), stood = [...game.actors].filter(([id, a]) => a.house === site && !cast.has(id)).map(([, a]) => ({ x: a.x, z: a.z }));
    for (const id of cast) {
      const here = game.actors.get(id);
      if (!s.residents[id]) continue;
      if (here?.house === site && stood.every((o) => Math.hypot(o.x - here.x, o.z - here.z) > 0.8)) { stood.push({ x: here.x, z: here.z }); continue; }
      const wheels = s.residents[id].aids.some((a) => a.def.includes('wheelchair')), land = nav.landing(wheels);
      const spot = land && nav.nearest({ x: h.raft.w - 2.6, z: h.raft.d - 1.3, y: 0 }, wheels, 6, nav.areaOf(land, wheels), (x, z) => !nav.roomAt(x, z) && !nav.wayAt(x, z) && Math.hypot(x - land.x, z - land.z) > 1 && stood.every((o) => Math.hypot(o.x - x, o.z - z) > 1));
      if (spot) { sim.place(id, site, spot, Math.PI); stood.push(spot); }
    }
    // Written down now, so closing the game here does not send everybody home before the last word.
    sim.saveSpots();
    if (who.length) game.bus.emit('quest.show', { house: site });
  },
});
