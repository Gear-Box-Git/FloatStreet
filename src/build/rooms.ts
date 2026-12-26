import type { House, Id, PlacedItem, Room, Turn } from '@/core/types';
import { newId } from '@/core/util';
import { cloneLook, items, openings, rooms } from '@/data/defs';

/** Make a room and, if furnished, everything that comes in it. The caller puts both into the house. */
export function makeRoom(defId: string, at: { x: number; z: number; rot?: Turn; level?: 0 | 1; raised?: boolean }, furnished = true, id: Id = newId('room')): { room: Room; items: PlacedItem[] } {
  const def = rooms.get(defId);
  const room: Room = {
    id, def: defId, x: at.x, z: at.z, rot: at.rot ?? 0, level: at.level ?? 0, raised: at.raised ?? false,
    wall: cloneLook(def.wall), floor: cloneLook(def.floor), wallStyle: def.wallStyle, floorStyle: def.floorStyle,
    openings: Object.fromEntries(def.openings.map((o, i) => [`${id}.o${i}`, { side: o.side, def: o.def, t: o.t, look: cloneLook(openings.get(o.def).look) }])),
  };
  const ids = def.furniture.map((_, i) => `${id}.i${i}`);
  const placed = furnished ? def.furniture.flatMap((f, i): PlacedItem[] => {
    const item = items.find(f.def);
    if (!item) return [];
    const base = cloneLook(item.look), under = f.on !== undefined ? def.furniture[f.on] : undefined;
    return [{
      id: ids[i], def: f.def, at: { kind: 'room', id }, x: f.x, z: f.z, y: under ? (under.y ?? 0) + (items.find(under.def)?.top ?? 0) : f.y ?? 0, rot: f.rot ?? 0,
      look: { c: f.look?.c ? [...f.look.c] : base.c, print: f.look?.print ?? base.print, shape: { ...base.shape, ...f.look?.shape } },
      ...(f.on !== undefined ? { on: ids[f.on] } : {}), ...(f.wall ? { wall: f.wall } : {}),
    }];
  }) : [];
  return { room, items: placed };
}

export function addRoom(house: House, made: { room: Room; items: PlacedItem[] }): void {
  house.rooms[made.room.id] = made.room;
  for (const it of made.items) house.items[it.id] = it;
}
