import { Group, type Mesh, type Object3D } from 'three';
import type { Kit } from '@/art/contracts';
import { WALL_H, WALL_T, DECK_H } from '@/build/contracts';
import { deriveLayout, roomFloorY, roomToHouse } from '@/build/layout';
import type { Game } from '@/core/game';
import type { House, Id } from '@/core/types';
import { items } from '@/data/defs';
import { look } from '@/data/palette';
import type { CutMode, HouseView } from '../contracts';

/** A plain house: coloured boxes from the layout, furniture as single objects. The house area's full version replaces this file. */
export function createHouseView(first: House, game: Game): HouseView {
  const art = game.services.get('art'), group = new Group(), shell = new Group(), things = new Group();
  let house = first, cut: CutMode = 'closed', drawn = '';
  const parts = new Map<Id, Object3D>(), hidden = new Set<Id>();
  group.add(shell, things);
  const tag = (o: Object3D, kind: string, id?: Id, room?: Id) => { o.userData.pick = { kind, id, room }; if (id) { parts.set(id, o); o.visible = !hidden.has(id); } return o; };
  const make = (draw: (k: Kit) => void) => { const k = art.kit(look('white')); draw(k); return art.toObject(k.finish().parts); };
  const empty = () => { shell.traverse((o) => { (o as Mesh).geometry?.dispose(); }); shell.clear(); things.clear(); };

  const draw = () => {
    const key = cut + JSON.stringify([house.raft, house.rooms, house.items, house.exterior]);
    if (key === drawn) return;
    drawn = key; empty(); parts.clear();
    const { w, d } = house.raft, e = house.exterior, open = cut === 'open', layout = deriveLayout(house);
    shell.add(tag(make((k) => k.box([w, 0.1, d], [w / 2, -0.05, d / 2], { surface: 'plank', colour: e.deckLook.c[0], round: 0 })), 'deck'));
    shell.add(tag(make((k) => {
      k.box([w - 0.06, 1, d - 0.06], [w / 2, -0.62, d / 2], { surface: 'paint', colour: e.hullLook.c[0], round: 0.05 });
      for (const s of [0, 1]) { k.box([w + 0.12, 0.13, 0.1], [w / 2, -0.03, s * d], { surface: 'paint', colour: 'white' }); k.box([0.1, 0.13, d + 0.12], [s * w, -0.03, d / 2], { surface: 'paint', colour: 'white' }); }
      for (let x = 1.4; x < w; x += 2.6) k.cylinder(0.13, 0.13, 0.55, [x, -0.28, d + 0.12], { surface: 'rubber', colour: 'ink', round: 0.05 });
    }), 'exterior'));
    for (const f of layout.floors) shell.add(tag(make((k) => k.box([f.w, 0.06 + f.y, f.d], [f.x + f.w / 2, (f.y - 0.06) / 2 + 0.03, f.z + f.d / 2], { surface: house.rooms[f.room].floorStyle === 'tile' ? 'tile' : 'plank', colour: house.rooms[f.room].floor.c[0], round: 0 })), 'floor', f.room, f.room));
    for (const s of layout.walls) {
      if (s.kind === 'open') continue;
      const h = !open ? WALL_H : s.other ? 1.1 : s.side === 'n' || s.side === 'w' ? WALL_H : 0.2, alongX = s.z0 === s.z1;
      shell.add(tag(make((k) => {
        const slab = (a: number, b: number, y0: number, y1: number) => { if (b - a > 0.01 && y1 - y0 > 0.01) k.box(alongX ? [b - a, y1 - y0, WALL_T] : [WALL_T, y1 - y0, b - a], [s.x0 + (alongX ? (a + b) / 2 : 0), s.y + (y0 + y1) / 2, s.z0 + (alongX ? 0 : (a + b) / 2)], { surface: 'paint', colour: open ? house.rooms[s.room].wall.c[0] : e.sidingLook.c[0], round: 0 }); };
        let from = 0;
        for (const o of [...s.openings].sort((a, b) => a.t - b.t)) { slab(from, o.t - o.w / 2, 0, h); slab(o.t - o.w / 2, o.t + o.w / 2, 0, Math.min(h, o.sill)); slab(o.t - o.w / 2, o.t + o.w / 2, o.sill + o.h, h); from = o.t + o.w / 2; }
        slab(from, s.length, 0, h);
      }), 'wall', s.id, s.room));
      for (const o of s.openings) if (h > 1.2) {
        const g = art.toObject(art.drawOpening(o.def, o.look, WALL_T, 1).parts);
        g.position.set(s.x0 + (alongX ? o.t : 0), s.y + o.sill, s.z0 + (alongX ? 0 : o.t)); g.rotation.y = { s: 0, e: Math.PI / 2, n: Math.PI, w: -Math.PI / 2 }[s.side];
        shell.add(tag(g, 'opening', o.id, s.room));
      }
    }
    if (!open) for (const f of layout.floors) shell.add(tag(make((k) => k.box([f.w + 0.3, 0.2, f.d + 0.3], [f.x + f.w / 2, f.y + WALL_H + 0.1, f.z + f.d / 2], { surface: 'shingle', colour: e.roofLook.c[0] })), 'roof'));
    if (open) for (const it of Object.values(house.items)) {
      if (!items.has(it.def)) continue;
      const room = it.at.kind === 'room' ? house.rooms[it.at.id] : null, o = art.itemObject(it.def, it.look), p = room ? roomToHouse(room, it.x, it.z) : { x: it.x, z: it.z, rot: 0 };
      o.position.set(p.x, it.y + (room ? roomFloorY(room) : 0), p.z); o.rotation.y = it.rot + p.rot;
      things.add(tag(o, 'item', it.id, room?.id));
    }
  };
  group.position.y = DECK_H;
  draw();
  return {
    id: first.id, group,
    sync(h) { house = h; draw(); },
    setCut(mode) { cut = mode; draw(); },
    update() {},
    setHidden(id, hide) { if (hide) hidden.add(id); else hidden.delete(id); const o = parts.get(id); if (o) o.visible = !hide; },
    dispose: empty,
  };
}
