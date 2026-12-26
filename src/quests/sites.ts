/** Buildings the street mends together. They tie up as houses that nobody lives in, so every building tool works on them. */
import { makeRoom, addRoom } from '@/build/rooms';
import type { Exterior, House, Id } from '@/core/types';
import { look } from '@/data/palette';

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
