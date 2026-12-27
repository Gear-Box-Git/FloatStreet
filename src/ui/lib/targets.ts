import type { Selection } from '@/build/contracts';
import type { CommandMap, CommandType } from '@/core/store';
import type { Access, Exterior, GameState, House, Look } from '@/core/types';
import { accessStyles, floorStyles, items, openings, porches, railings, rooms, roofs, sidings, wallStyles, type Customisable, type StyleDef } from '@/data/defs';
import type { Registry } from '@/core/registry';
import { EMBLEMS, emblemOf, withEmblem } from '@/data/emblems';
import { openingAt } from './openings';

/** A command ready to send. */
export type Order = { [K in CommandType]: { type: K; args: CommandMap[K] } }[CommandType];
/**
 * One selected thing, whatever it is, in the terms the Customiser understands. This is what lets a
 * sofa, a wall, a roof and a ramp all be painted by the same panel.
 */
export interface Target {
  key: string; title: string; def: Customisable; look: Look; owned: boolean;
  /** Which thumbnail family draws it, and the other styles it could be. */
  kind: string; styles: Customisable[];
  paint(look: Look): Order;
  restyle?(id: string): Order;
}

const plain = (id: string, name: string, parts: [string, string, string], look: Look): Customisable => ({ id, name, parts, look, price: 0 });
type Part = 'roof' | 'porch' | 'siding' | 'deck' | 'hull' | 'railing' | 'flag';
export const EXTERIOR: Record<Part, { name: string; parts: [string, string, string]; registry?: Registry<StyleDef> }> = {
  roof: { name: 'Roof', parts: ['Roof', 'Trim', 'Chimney'], registry: roofs },
  porch: { name: 'Porch', parts: ['Roof', 'Posts', 'Trim'], registry: porches },
  siding: { name: 'Siding', parts: ['Boards', 'Accent', 'Trim'], registry: sidings },
  deck: { name: 'Deck', parts: ['Planks', 'Lip', 'Edge'] },
  hull: { name: 'Hull', parts: ['Hull', 'Lip', 'Fenders'] },
  railing: { name: 'Railing', parts: ['Posts', 'Handrail', 'Wires'], registry: railings },
  flag: { name: 'Flag', parts: ['Cloth', 'Emblem', 'Pole'] },
};
export const partOf = (key: keyof Exterior): Part => key.replace(/Look$/, '') as Part;

export function exteriorTarget(house: House, part: Part): Target {
  if (part === 'flag') return flagTarget(house);
  const e = EXTERIOR[part], look = house.exterior[`${part}Look`], style = part === 'hull' ? part : house.exterior[part];
  const found = e.registry?.find(style) ?? (part === 'deck' ? floorStyles.find(style) : undefined);
  return {
    key: `${house.id}:${part}`, title: found?.name ?? e.name, def: found ?? plain(style, e.name, e.parts, look), look, owned: true, kind: part,
    styles: e.registry?.all() ?? [],
    paint: (l) => ({ type: 'exterior.set', args: { house: house.id, patch: { [`${part}Look`]: l } } }),
    // The colours the player chose stay on when the style changes.
    restyle: e.registry && ((id) => ({ type: 'exterior.set', args: { house: house.id, patch: { [part]: id } } })),
  };
}

/** The house's own pennant. Its styles are the emblems, and any print can go behind them. */
function flagTarget(house: House): Target {
  const look = house.exterior.flagLook, set = (flagLook: Look): Order => ({ type: 'exterior.set', args: { house: house.id, patch: { flagLook } } });
  const styles = EMBLEMS.map((e): Customisable => ({ ...plain(e.id, e.name, EXTERIOR.flag.parts, look), printable: true })), on = emblemOf(house);
  // A finish from somewhere else says nothing about the emblem, so keep whichever is flying.
  return { key: `${house.id}:flag`, title: `${on.name} pennant`, def: styles.find((d) => d.id === on.id)!, look, owned: true, kind: 'flag', styles, paint: (l) => set(withEmblem(l, on.id)), restyle: (id) => set(withEmblem(look, id)) };
}

const ACCESS_PARTS: Record<Access['kind'], [string, string, string]> = { steps: ['Treads', 'Sides', 'Rail'], ramp: ['Boards', 'Rails', 'Edge'], hoist: ['Platform', 'Frame', 'Motor'] };
export function accessTarget(house: House, id: string): Target | null {
  const a = house.access[id];
  if (!a) return null;
  const def = accessStyles.find(a.kind) ?? accessStyles.all().find((d) => d.id.includes(a.kind)) ?? plain(a.kind, { steps: 'Steps', ramp: 'Ramp', hoist: 'Hoist' }[a.kind], ACCESS_PARTS[a.kind], a.look);
  return { key: `${house.id}:${id}`, title: def.name, def, look: a.look, owned: true, kind: 'access', styles: [], paint: (l) => ({ type: 'access.set', args: { house: house.id, access: { ...a, look: l } } }) };
}

export function targetOf(s: Readonly<GameState>, sel: Selection | null): Target | null {
  const house = sel && s.houses[sel.house];
  if (!house) return null;
  switch (sel.kind) {
    case 'item': {
      const it = house.items[sel.id], def = it && items.find(it.def);
      if (!def) return null;
      return { key: it.id, title: def.name, def, look: it.look, owned: true, kind: 'item', styles: [], paint: (look) => ({ type: 'item.look', args: { house: house.id, item: it.id, look } }) };
    }
    case 'wall': case 'floor': {
      const room = house.rooms[sel.id], part = sel.kind;
      if (!room) return null;
      const reg = part === 'wall' ? wallStyles : floorStyles, style = part === 'wall' ? room.wallStyle : room.floorStyle, look = room[part];
      const def = reg.find(style) ?? plain(style, part === 'wall' ? 'Walls' : 'Floor', ['Main', 'Second', 'Trim'], look);
      return {
        key: `${room.id}:${part}`, title: `${rooms.get(room.def).name} ${part === 'wall' ? 'walls' : 'floor'}`, def, look, owned: true, kind: part, styles: reg.all(),
        paint: (l) => ({ type: 'room.style', args: { house: house.id, room: room.id, part, look: l } }),
        restyle: (id) => ({ type: 'room.style', args: { house: house.id, room: room.id, part, style: id } }),
      };
    }
    case 'opening': {
      const o = openingAt(house, sel.room, sel.id), def = o && openings.find(o.def);
      if (!o || !def) return null;
      const set = (patch: { look?: Look; def?: string }): Order => ({ type: 'opening.set', args: { house: house.id, room: sel.room, id: sel.id, opening: { ...o, ...patch } } });
      return {
        key: `${sel.room}:${sel.id}`, title: def.name, def, look: o.look, owned: true, kind: def.kind, styles: openings.all().filter((d) => d.kind === def.kind),
        paint: (look) => set({ look }), restyle: (id) => set({ def: id }),
      };
    }
    case 'access': return accessTarget(house, sel.id);
    case 'exterior': return exteriorTarget(house, partOf(sel.part));
    case 'room': return null;
  }
}
