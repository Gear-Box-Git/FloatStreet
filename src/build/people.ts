import type { House } from '@/core/types';
import { houseToRoom, roomFloorY, roomRect, roomToHouse } from './layout';

export interface Standing { x: number; y: number; z: number; heading: number }
const holds = (r: ReturnType<typeof roomRect>, p: Standing) => p.x >= r.x && p.x <= r.x + r.w && p.z >= r.z && p.z <= r.z + r.d;

/** After rooms change, keep someone standing where they were: in their room if it moved, on whatever floor is under them if not. */
export function moveAlong(before: House, after: House, p: Standing): void {
  const was = Object.values(before.rooms).find((r) => Math.abs(p.y - roomFloorY(r)) < 0.3 && holds(roomRect(r), p)), now = was && after.rooms[was.id];
  if (was && now) {
    if (was === now) return;
    const l = houseToRoom(was, p.x, p.z), q = roomToHouse(now, l.x, l.z);
    p.x = q.x; p.z = q.z; p.y = roomFloorY(now); p.heading += ((now.rot - was.rot) * Math.PI) / 2;
    return;
  }
  const floor = Object.values(after.rooms).find((r) => r.level === 0 && holds(roomRect(r), p));
  // Someone on the steps of a door that has gone is simply standing on the deck.
  if (was || p.y < 0.3) p.y = floor ? roomFloorY(floor) : 0;
}
