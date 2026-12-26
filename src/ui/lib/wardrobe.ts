import type { ClothingLayer, Outfit, Resident, WornPiece } from '@/core/types';
import { clothing, cloneLook } from '@/data/defs';

export type DressTab = 'hair' | 'hat' | 'outfit' | 'shoes' | 'extras';
export const LAYERS: Record<Exclude<DressTab, 'hair'>, ClothingLayer[]> = { hat: ['hat'], outfit: ['top', 'legs', 'dress', 'coat'], shoes: ['shoes'], extras: ['glasses', 'scarf'] };
export const LAYER_NAMES: Record<ClothingLayer, string> = { hat: 'Hats', top: 'Tops', legs: 'Bottoms', dress: 'Dresses', coat: 'Coats', shoes: 'Shoes', glasses: 'Glasses', scarf: 'Scarves' };
/** Layers nobody has to wear. A top and legs only come off when a dress goes on. */
export const OPTIONAL: ClothingLayer[] = ['hat', 'coat', 'shoes', 'glasses', 'scarf'];

export const outfitOf = (r: Resident): Outfit => r.outfits[r.wearing] ?? r.outfits.everyday ?? {};
export type WearStep = { layer: ClothingLayer; piece: WornPiece | null };
const fresh = (def: string): WornPiece => ({ def, look: cloneLook(clothing.get(def).look) });

/**
 * What to change so that `def` shows. Putting on a dress leaves the top and trousers in the
 * wardrobe rather than underneath; putting on a top takes the dress off and finds some trousers.
 */
export function wearSteps(outfit: Outfit, def: string): WearStep[] {
  const piece = clothing.get(def), steps: WearStep[] = [];
  const hides = (id: string): ClothingLayer[] => clothing.find(id)?.hides ?? [];
  for (const layer of hides(def)) if (outfit[layer]) steps.push({ layer, piece: null });
  for (const [layer, worn] of Object.entries(outfit) as [ClothingLayer, WornPiece][]) {
    if (layer === piece.layer || !hides(worn.def).includes(piece.layer)) continue;
    steps.push({ layer, piece: null });
    for (const bare of hides(worn.def)) {
      if (bare === piece.layer || outfit[bare] || OPTIONAL.includes(bare)) continue;
      const spare = clothing.all().find((c) => c.layer === bare);
      if (spare) steps.push({ layer: bare, piece: fresh(spare.id) });
    }
  }
  steps.push({ layer: piece.layer, piece: fresh(def) });
  return steps;
}
