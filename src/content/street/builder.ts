import type { Exterior, House, Id, Look, PlacedItem, Side } from '@/core/types';
import { addRoom, makeRoom } from '@/build/rooms';
import { WALL_H } from '@/build/contracts';
import { cloneLook, items, openings } from '@/data/defs';
import { look } from '@/data/palette';

/**
 * Short words for writing a whole furnished house down as a list. Coordinates are a room's own
 * metres: x right from its left wall, z forward from its back wall. Nothing here runs until somebody
 * asks for a house, so it does not matter which content file is loaded first.
 */
type L = Look | undefined;
export interface Extra { look?: Look; y?: number; wall?: Side; on?: string; key?: string }
export type Thing = [def: string, x: number, z: number, rot?: number, extra?: Extra];
export type Hole = [side: Side, def: string, t: number, l?: Look];
export interface Fit { level?: 0 | 1; wall: Look; wallStyle?: string; floor?: Look; floorStyle?: string; holes: Hole[]; things: Thing[] }
/** Facing right, facing left, facing the back. No turn faces the front. */
export const RIGHT = Math.PI / 2, LEFT = -Math.PI / 2, BACK = Math.PI;
const FACE: Record<Side, number> = { n: 0, w: RIGHT, e: LEFT, s: BACK };

/** Something hung on a wall, `t` along it with its foot at `y`. */
export const hang = (room: { w: number; d: number }, def: string, wall: Side, t: number, y: number, l?: Look): Thing =>
  [def, wall === 'w' ? 0 : wall === 'e' ? room.w : t, wall === 'n' ? 0 : wall === 's' ? room.d : t, FACE[wall], { y, wall, look: l }];

export class Builder {
  readonly house: House;
  constructor(id: Id, name: string, berth: Id, raft: House['raft'], outside: Partial<Exterior>) {
    this.house = {
      id, name, raft, rooms: {}, items: {}, access: {}, berth, owner: 'neighbour',
      exterior: {
        roof: 'roof-gable', roofLook: look('ink', 'white', 'brick'), porch: 'porch-none', porchLook: look('ink', 'white', 'white'), siding: 'siding-board', sidingLook: look('white', 'white', 'white'),
        deck: 'deck-plank', deckLook: look('oak', 'white', 'oak'), hullLook: look('navy', 'white', 'soot'), railing: 'rail-cable', railingLook: look('white', 'oak', 'pebble'), flagLook: look('sun', 'red', 'white'), ...outside,
      },
    };
  }
  /** A room with its own finishes, windows and furniture, instead of what it comes with from the shop. */
  room(key: string, def: string, x: number, z: number, fit: Fit): this {
    const id = `${this.house.id}.${key}`, { room } = makeRoom(def, { x, z, level: fit.level ?? 0 }, false, id);
    room.wall = fit.wall; room.wallStyle = fit.wallStyle ?? 'paint'; room.floor = fit.floor ?? look('oak'); room.floorStyle = fit.floorStyle ?? 'plank';
    room.openings = Object.fromEntries(fit.holes.map(([side, d, t, l], i) => [`${id}.o${i}`, { side, def: d, t, look: l ?? cloneLook(openings.get(d).look) }]));
    addRoom(this.house, { room, items: [] });
    this.place(id, { kind: 'room', id }, fit.things);
    return this;
  }
  deck(things: Thing[]): this { this.place(`${this.house.id}.deck`, { kind: 'deck' }, things); return this; }
  roof(things: Thing[]): this { this.place(`${this.house.id}.roof`, { kind: 'roof' }, things); return this; }
  private place(prefix: string, at: PlacedItem['at'], things: Thing[]): void {
    const named = new Map<string, PlacedItem>();
    things.forEach(([def, x, z, rot = 0, extra = {}], i) => {
      const base = extra.on ? named.get(extra.on) : undefined, d = items.get(def), l = mixed(cloneLook(d.look), extra.look);
      const high = d.mount === 'ceiling' ? WALL_H - (d.sizeFor?.(l.shape) ?? d.size).h : 0;
      const it: PlacedItem = { id: `${prefix}.${extra.key ?? `i${i}`}`, def, look: l, at, x, z, y: extra.y ?? (base ? base.y + (items.get(base.def).top ?? 0) : Math.max(0, high)), rot, ...(base ? { on: base.id } : {}), ...(extra.wall ? { wall: extra.wall } : {}) };
      this.house.items[it.id] = it;
      if (extra.key) named.set(extra.key, it);
    });
  }
}
const mixed = (base: Look, l: L): Look => (l ? { c: [...l.c], print: l.print, shape: { ...base.shape, ...l.shape } } : base);
/** Shorthand for an item's look. */
export const dye = (l: Look, extra: Omit<Extra, 'look'> = {}): Extra => ({ look: l, ...extra });
