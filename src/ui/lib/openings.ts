import type { House, Id, OpeningChoice, Room, Side } from '@/core/types';
import { deriveLayout, houseToRoom, roomToHouse, turnSide } from '@/build/layout';
import { openings, rooms } from '@/data/defs';

const SIDES: Side[] = ['n', 'e', 's', 'w'];
const along = (room: Room, side: Side): number => { const d = rooms.get(room.def); return side === 'n' || side === 's' ? d.w : d.d; };
const point = (room: Room, side: Side, t: number): [number, number] => { const d = rooms.get(room.def); return side === 'n' ? [t, 0] : side === 's' ? [t, d.d] : side === 'w' ? [0, t] : [d.w, t]; };

/** An opening as the save would hold it, including doorways the layout made for itself. */
export function openingAt(house: House, roomId: Id, id: Id): (OpeningChoice & { side: Side }) | null {
  const room = house.rooms[roomId];
  if (!room) return null;
  if (room.openings[id]) return room.openings[id];
  for (const w of deriveLayout(house).walls) {
    const o = w.openings.find((q) => q.id === id);
    if (!o || w.room !== roomId) continue;
    const across = w.side === 'n' || w.side === 's', p = houseToRoom(room, w.x0 + (across ? o.t : 0), w.z0 + (across ? 0 : o.t));
    const side = SIDES.find((s) => turnSide(s, room.rot) === w.side)!;
    return { def: o.def, look: o.look, side, t: side === 'n' || side === 's' ? p.x : p.z };
  }
  return null;
}

/** Clear stretches of outside wall wide enough for this window or door, best first. */
export function openingSpots(house: House, roomId: Id, defId: string): { side: Side; t: number }[] {
  const found: { side: Side; t: number }[] = [];
  const room = house.rooms[roomId], def = openings.get(defId);
  if (!room) return found;
  const walls = deriveLayout(house).walls.filter((w) => w.room === roomId && !w.other && w.kind === 'wall');
  // The front gets doors first and windows last, because the near wall is the one that is cut away.
  const order: Side[] = def.kind === 'door' ? ['s', 'e', 'w', 'n'] : ['n', 'w', 'e', 's'];
  const sides = [...SIDES].sort((a, b) => order.indexOf(turnSide(a, room.rot)) - order.indexOf(turnSide(b, room.rot)));
  for (const side of sides) {
    const length = along(room, side), middle = length / 2;
    const spots = Array.from({ length: Math.floor(length / 0.25) }, (_, i) => (i + 1) * 0.25).sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle));
    for (const t of spots) {
      const p = roomToHouse(room, ...point(room, side, t)), facing = turnSide(side, room.rot);
      const free = walls.some((w) => {
        const at = p.x - w.x0 + (p.z - w.z0);
        return w.side === facing && at - def.w / 2 >= 0.15 && at + def.w / 2 <= w.length - 0.15 && !w.openings.some((o) => Math.abs(o.t - at) < (o.w + def.w) / 2 + 0.1);
      });
      if (free) found.push({ side, t });
    }
  }
  return found;
}
