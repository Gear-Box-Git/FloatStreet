/**
 * What each kind of content looks like as data. No three.js here, so the sim, the tests and the
 * UI can read it. Geometry for a def is registered separately under the same id (see art/contracts).
 */
import { Registry } from '@/core/registry';
import type { ClothingLayer, Look, NeedId } from '@/core/types';

export interface Slider { id: string; name: string; def: number; low?: string; high?: string }
/** Anything with three named colour parts. */
export interface Customisable {
  id: string; name: string;
  /** Names of the three colour slots, for example ['Fabric', 'Cushions', 'Legs']. */
  parts: [string, string, string];
  look: Look;
  sliders?: Slider[];
  printable?: boolean;
  /** Which slot colours the print. Default 1. */
  printSlot?: 0 | 1 | 2;
  /** What lies under the print: a slot, or a colour of its own. Default slot 0. Swatches use it to show true colours. */
  printOn?: 0 | 1 | 2 | string;
  price: number;
  /** If set, it must be unlocked first. The text says how. */
  locked?: string;
}

export type ItemCategory = 'seating' | 'tables' | 'beds' | 'storage' | 'kitchen' | 'bathroom' | 'lights' | 'rugs' | 'plants' | 'walls' | 'clutter' | 'fun' | 'outdoor';
/** What a resident can do here. The sim walks to `spot` (item-local metres), faces `face` radians, and plays `anim`. */
export interface Use {
  id: string; label: string; anim: string;
  /** For a piece whose sliders change how it is used, such as a sofa with its long end on either side. */
  animFor?: (shape: Record<string, number>) => string;
  spot: { x: number; z: number; y?: number }; face: number;
  /** Need gained per game hour. */
  gives: Partial<Record<NeedId, number>>;
  minutes: number;
  /** A wheelchair user can use it from their chair. Default true; stays in the chair. */
  fromChair?: boolean;
}
export interface ItemDef extends Customisable {
  category: ItemCategory;
  /** Footprint in metres at default sliders; `h` is height. Origin is the floor centre, front faces +z. */
  size: { w: number; d: number; h: number };
  /** Footprint for given sliders, if sliders change it. */
  sizeFor?: (shape: Record<string, number>) => { w: number; d: number; h: number };
  mount: 'floor' | 'wall' | 'surface' | 'ceiling' | 'rug';
  /** Height of the flat top that clutter can stand on, if it has one. */
  top?: number;
  uses?: Use[];
  tags?: string[];
}
export const items = new Registry<ItemDef>('items');

export type RoomKind = 'living' | 'kitchen' | 'bedroom' | 'bathroom' | 'study' | 'studio' | 'nursery' | 'garden' | 'hall' | 'workshop' | 'games' | 'dining';
export interface RoomDef {
  id: string; name: string; kind: RoomKind;
  /** Cells. */
  w: number; d: number; price: number; locked?: string;
  wall: Look; wallStyle: string; floor: Look; floorStyle: string;
  /** Rooms of an `open` kind join each other without a wall between them. */
  open?: boolean;
  /** Default windows and doors; `t` in metres along the wall. */
  openings: { side: 'n' | 'e' | 's' | 'w'; def: string; t: number }[];
  /** Furniture that comes with the furnished version, in room-local coordinates. `on` is an index into this list. */
  furniture: { def: string; x: number; z: number; rot?: number; y?: number; look?: Partial<Look>; on?: number; wall?: 'n' | 'e' | 's' | 'w' }[];
}
export const rooms = new Registry<RoomDef>('rooms');

export interface OpeningDef extends Customisable {
  kind: 'window' | 'door'; w: number; h: number; sill: number;
  /** Sits on the wall's faces instead of in a square hole. For round and arched windows. */
  flush?: boolean;
}
export const openings = new Registry<OpeningDef>('openings');

export interface StyleDef extends Customisable { }
export const roofs = new Registry<StyleDef>('roofs');
export const porches = new Registry<StyleDef>('porches');
export const sidings = new Registry<StyleDef>('sidings');
export const railings = new Registry<StyleDef>('railings');
/** Raft decking, chosen by `Exterior.deck`. */
export const decks = new Registry<StyleDef>('decks');
export const wallStyles = new Registry<StyleDef>('wallStyles');
export const floorStyles = new Registry<StyleDef>('floorStyles');
export const accessStyles = new Registry<StyleDef>('accessStyles');

export interface ClothingDef extends Customisable {
  layer: ClothingLayer;
  /** Layers this hides while worn (a dress hides top and legs). */
  hides?: ClothingLayer[];
  warmth?: number; tags?: string[];
}
export const clothing = new Registry<ClothingDef>('clothing');
export const hairs = new Registry<Customisable & { kind: 'hair' | 'beard' }>('hairs');
export const aids = new Registry<Customisable & { kind: 'wheelchair' | 'cane' | 'hearing' }>('aids');
export interface PrintDef { id: string; name: string; locked?: string }
export const prints = new Registry<PrintDef>('prints');
export interface QuirkDef { id: string; name: string; text: string }
export const quirks = new Registry<QuirkDef>('quirks');
export interface VoiceDef { id: string; name: string }
export const voices = new Registry<VoiceDef>('voices');

/** Paid work. People see to it themselves; the player only chooses. */
export interface JobDef {
  id: string; name: string; text: string; icon: string;
  /** Days of the week, 0 = Monday, and minutes of the day. */
  days: number[]; from: number; to: number;
  /** `away` leaves the harbour, `quay` works where the player can see, `home` needs an item with one of these uses. */
  where: 'away' | 'quay' | 'home'; anims?: string[];
  /** Titles from beginner to best, and shells a day at each. */
  ranks: { title: string; pay: number }[];
  /** What the HUD says, for example "Hauling ropes on the ferry". */
  doing: string[];
  /** One-line stories from the day. */
  tales: string[];
  /** Hobbies and quirks that make someone quicker at it, and a line for each saying why. */
  suits: string[]; because?: Record<string, string>;
  ages?: ('teen' | 'adult' | 'elder')[];
  /** Where it is, after "Back from": "the ferry". */
  place: string;
  /** What they say on the way out. */
  off?: string[];
  /** Away work: by the launch at the end of the jetty, or on foot along the quay. */
  by?: 'launch' | 'foot';
  /** Quay work: where to stand and which way to look, in world metres. They go round these in order. */
  spots?: { x: number; z: number; face: number; anim?: string; doing?: string }[];
  /** Quay work behind something: the way in from the open quay. */
  via?: { x: number; z: number }[];
  /** Home work: any one of these items will do, and what to call them when there is none. */
  items?: string[]; needs?: string;
  /** Another job to be good at first. */
  first?: { job: string; rank: number; why: string };
}
export const jobs = new Registry<JobDef>('jobs');
export interface HobbyDef {
  id: string; name: string; text: string; icon: string;
  /** Uses of these items count as practice, and so do pastimes with these animations. */
  anims: string[]; items?: string[];
  ranks: string[];
  /** What each new rank brings, in order after the first. */
  gifts: { item?: string; look?: Look; shells?: number; unlock?: string; /** A finish to use on anything. */ recipe?: { name: string; look: Look }; /** Goes into their own wardrobe, for cold days. */ wear?: { layer: ClothingLayer; def: string; look: Look }; says: string }[];
  doing: string[]; quirks: string[]; because?: Record<string, string>;
  /** Ways to practise that need no furniture. `water` is over the side. */
  pastimes?: { doing: string; anim: string; minutes: number; where: 'edge' | 'deck' | 'room' | 'plant' | 'water'; gives: Partial<Record<NeedId, number>>; from?: number; to?: number; says?: string[] }[];
}
export const hobbies = new Registry<HobbyDef>('hobbies');
/** Cats' coats: how the three colours are laid over the body. */
export interface CoatDef extends Customisable { pattern: 'plain' | 'tabby' | 'bicolour' | 'tortie' | 'points' | 'socks' }
export const coats = new Registry<CoatDef>('coats');

/** Slider value for a look, falling back to the def's default. */
export const shapeOf = (def: Customisable, look: Look, id: string): number =>
  look.shape[id] ?? def.sliders?.find((s) => s.id === id)?.def ?? 0.5;
/** The two colours a print is seen in on this piece. */
export const printColours = (def: Customisable, look: Look): { ground: string; ink: string } => ({ ground: typeof def.printOn === 'string' ? def.printOn : look.c[def.printOn ?? 0], ink: look.c[def.printSlot ?? 1] });
export const cloneLook = (l: Look): Look => ({ c: [...l.c], print: l.print, shape: { ...l.shape } });
