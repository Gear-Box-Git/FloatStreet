import { Group, Mesh, type Object3D } from 'three';
import type { System } from '@/core/game';
import type { Look } from '@/core/types';
import { items, openings, type Customisable } from '@/data/defs';
import { itemDrawers, openingDrawers, type Anchor, type ArtService, type Drawn } from './contracts';
import { DrawKit } from './kit';
import type { Shade } from './occlusion';
import { bakeSurfaces, surfaceMaterial } from './materials';
import './drawn/commands';
import { printImage, syncDrawn } from './prints';
import { createThumbs } from '@/world/thumbs';

const defaultsOf = (def?: Customisable): Record<string, number> => ({
  ...Object.fromEntries((def?.sliders ?? []).map((s) => [s.id, s.def])), printSlot: def?.printSlot ?? 1,
});
const NO_CAST = new Set(['glass', 'glow', 'water']);

/** Small least-recently-used cache so recolouring does not leak geometry. */
class Cache<T> {
  private map = new Map<string, T>();
  constructor(private max: number) {}
  get(key: string, make: () => T, found?: (v: T) => void): T {
    let v = this.map.get(key);
    if (v === undefined) v = make(); else { this.map.delete(key); found?.(v); }
    this.map.set(key, v);
    if (this.map.size > this.max) this.map.delete(this.map.keys().next().value!);
    return v;
  }
}

export function createArt(): ArtService {
  const cache = new Cache<{ parts: Drawn[]; anchors: Anchor[] }>(400), shades = new Cache<Shade>(150);
  const art: ArtService = {
    drawItem: (id, look) => cache.get(`i:${id}:${JSON.stringify(look)}`, () => {
      const kit = new DrawKit(look, defaultsOf(items.get(id))); itemDrawers.get(id).draw(kit);
      const shape = `${id}:${JSON.stringify(look.shape)}`;
      shades.get(shape, () => kit.occlude(items.get(id).mount === 'wall' ? { wall: true } : { floor: true }), (known) => kit.occlude({}, known));
      return kit.finish();
    }),
    drawOpening: (id, look, wall, lit) => cache.get(`o:${id}:${wall}:${lit}:${JSON.stringify(look)}`, () => {
      const def = openings.get(id), kit = new DrawKit(look, defaultsOf(def));
      openingDrawers.get(id).draw(kit, { w: def.w, h: def.h, wall, lit }); return kit.finish();
    }),
    itemObject: (id, look) => art.toObject(art.drawItem(id, look).parts),
    toObject(parts): Object3D {
      const g = new Group();
      for (const p of parts) {
        const m = new Mesh(p.geometry, surfaceMaterial(p.surface, p.print));
        m.castShadow = !NO_CAST.has(p.surface); m.receiveShadow = true;
        g.add(m);
      }
      return g;
    },
    kit: (look: Look, defaults) => new DrawKit(look, defaults),
    material: surfaceMaterial,
    printImage,
  };
  return art;
}

export const artSystem: System = {
  id: 'art',
  init(game) {
    const art = createArt();
    game.services.provide('art', art);
    // Pictures and textures need a screen; the rules and the tests run without either.
    if (typeof document === 'undefined') return;
    bakeSurfaces();
    // Before anyone is drawn, and again after every save, redraw, undo or friend's arrival.
    game.store.watch((s) => s.prints, (p) => syncDrawn(p));
    game.services.provide('thumbs', createThumbs(art, () => game.services.find('characters')));
  },
};
