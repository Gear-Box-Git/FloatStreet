import { covering } from '@/characters/contracts';
import type { ClothingLayer, Look, Occasion, Outfit, Resident, WornPiece } from '@/core/types';
import { clothing, cloneLook, type ClothingDef, type Customisable } from '@/data/defs';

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

/** The plain pieces most people look for first. */
const STAPLES = ['top-tee', 'top-shirt', 'top-jumper', 'legs-jeans', 'legs-trousers', 'legs-shorts', 'legs-leggings', 'dress-slip', 'coat-cardigan', 'coat-reefer', 'shoes-trainers', 'shoes-boots', 'shoes-loafers', 'hat-cap', 'hat-beanie', 'hat-hijab', 'glasses-round', 'scarf-knit'];
/** Everything in a layer: what suits the occasion first, and staples before showpieces. */
export function shelf(layer: ClothingLayer, occasion: Occasion): ClothingDef[] {
  const rank = (c: ClothingDef) => (c.tags?.includes(occasion) ? 0 : 100) + (STAPLES.includes(c.id) ? STAPLES.indexOf(c.id) : 50);
  return clothing.all().filter((c) => c.layer === layer).sort((a, b) => rank(a) - rank(b));
}

/** Tips that match the hair are just hair, so they change colour with it. Tips dyed on purpose stay. */
export function dye(was: Look, now: Look): Look {
  if (was.c[1] !== was.c[0] || now.c[1] !== was.c[1]) return now;
  const l = cloneLook(now); l.c[1] = l.c[0]; return l;
}
/** A new cut keeps the hair colour, because it is still their hair, but brings its own tie, beads or ring. */
export function newCut(def: Customisable, was: Look): Look {
  const l = cloneLook(def.look); l.c = [was.c[0], was.c[1], def.parts[2] === def.parts[1] ? was.c[1] : l.c[2]]; return l;
}

const KIT: Partial<Record<Occasion, string[]>> = { sleep: ['top-pyjama', 'legs-pyjamas', 'shoes-slippers'], swim: ['top-rash', 'legs-swim', 'shoes-sandals'], cold: ['coat-duffle', 'hat-bobble', 'scarf-knit'] };
/** Pyjama colours, so a household does not look like a team. */
const NIGHT = ['mist', 'blush', 'sage', 'lilac', 'lemon', 'sky', 'peach'];
/** A first outfit for an occasion. Head coverings stay on, and so do glasses, except in bed. */
export function startOutfit(r: Resident, to: Occasion): Outfit {
  const usual: Outfit = JSON.parse(JSON.stringify(r.outfits.everyday ?? {})), kit = KIT[to]; if (!kit) return usual;
  const covered = covering(usual.hat?.def), out: Outfit = to === 'cold' ? usual : { ...(covered ? { hat: usual.hat } : {}), ...(usual.glasses && to !== 'sleep' ? { glasses: usual.glasses } : {}) };
  for (const id of kit) { const c = clothing.find(id); if (c && !c.locked && !(c.layer === 'hat' && covered)) out[c.layer] = fresh(id); }
  if (to === 'sleep') { const c = NIGHT[[...r.id].reduce((n, x) => n + x.charCodeAt(0), 0) % NIGHT.length]; for (const l of ['top', 'legs'] as const) if (out[l]) out[l].look.c[0] = c; }
  return out;
}
