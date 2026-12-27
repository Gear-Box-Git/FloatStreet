/**
 * The save document. Everything here is plain JSON, and it is the only thing that is saved,
 * undone, or sent to a friend's device. Rules:
 *  - Collections are Records keyed by id, never arrays, so undo patches from one system
 *    cannot shift the indexes another system relies on.
 *  - Nothing derived is stored. Walls, doorways and nav grids are computed from rooms.
 *  - Units are metres. x runs right, z runs towards the front of the raft, y is up.
 *    A house's origin is the back-left corner of its raft, at deck height.
 *  - Quarter turns (`rot`: 0..3) turn anticlockwise seen from above, i.e. rotation.y = rot * PI / 2.
 */
export type Id = string;
export type Turn = 0 | 1 | 2 | 3;
export type Side = 'n' | 'e' | 's' | 'w'; // n = back (-z), s = front (+z)

/** Three colours, an optional print and shape sliders. Used by everything that can be customised. */
export interface Look {
  /** Palette ids, or '#rrggbb' for hand-mixed colours. Meaning of each slot comes from the item's `parts`. */
  c: [string, string, string];
  /** Print id, or null for plain. Printed in colour slot 1 over slot 0 unless the item says otherwise. */
  print: string | null;
  /** Slider values, 0..1, keyed by slider id. Missing means the item's default. */
  shape: Record<string, number>;
}

/** A finish the player saved to use anywhere. */
export interface Recipe { id: Id; name: string; look: Look; maker: string; createdDay: number }

export interface PlacedItem {
  id: Id;
  /** Key in the `items` registry. */
  def: string;
  look: Look;
  /** What it sits in. Coordinates are local to this: a room's own unrotated space, or the raft. */
  at: { kind: 'room'; id: Id } | { kind: 'deck' } | { kind: 'roof' };
  x: number; z: number;
  /** Height above the floor. For things on tables this is the table top. */
  y: number;
  /** Radians. */
  rot: number;
  /** If set, it stands on or hangs from this item and moves with it. */
  on?: Id;
  /** Set for wall-hung items: which wall of the room (room-local side). */
  wall?: Side;
}

export interface OpeningChoice {
  /** Key in `openings` registry (window or door style). */
  def: string; look: Look;
  /** Centre along the wall in metres from the wall's start (room-local; n/s run +x, e/w run +z). */
  t: number;
}

export interface Room {
  id: Id;
  /** Key in the `rooms` registry; gives size and kind. */
  def: string;
  /** Raft cell (1 m grid) of the back-left corner after rotation. */
  x: number; z: number;
  rot: Turn;
  level: 0 | 1;
  /** Ground-floor rooms can stand on a plinth (three steps up) or directly on the deck. */
  raised: boolean;
  wall: Look;      // interior wall finish
  floor: Look;
  floorStyle: string;
  wallStyle: string;
  /** Windows and doors the player chose, keyed by id. Joining doorways are derived, not stored. */
  openings: Record<Id, OpeningChoice & { side: Side }>;
}

/** Ways up to a raised door. Steps, ramps and hoists. */
export interface Access {
  id: Id;
  kind: 'steps' | 'ramp' | 'hoist';
  look: Look;
  /** House-space position of the top edge centre, and the direction it runs away from the door. */
  x: number; z: number; dir: Side;
  width: number;
  /** Ramp only: legs in order. Each leg runs `length` metres; turn is applied before the leg. */
  legs?: { length: number; turn: -1 | 0 | 1 }[];
  rail?: boolean;
}

export interface Exterior {
  roof: string; roofLook: Look;
  porch: string; porchLook: Look;
  siding: string; sidingLook: Look;   // cloth = siding, 2 = trim
  deck: string; deckLook: Look;
  hullLook: Look;
  railing: string; railingLook: Look;
  flagLook: Look;
}

export interface House {
  id: Id;
  name: string;
  /** Raft size in 1 m cells. */
  raft: { w: number; d: number; maxRooms: number };
  rooms: Record<Id, Room>;
  items: Record<Id, PlacedItem>;
  access: Record<Id, Access>;
  exterior: Exterior;
  /** Berth id in the harbour. */
  berth: Id;
  /** Player houses can be edited freely; neighbour houses only while a quest grants it. */
  owner: 'player' | 'neighbour' | 'guest';
}

/** Body and face. All numbers 0..1 with 0.5 as the neutral middle unless noted. */
export interface Body {
  height: number; weight: number; muscle: number; shoulders: number; hips: number; chest: number;
  /** 'child' | 'teen' | 'adult' | 'elder' drives proportions and skin. */
  age: 'child' | 'teen' | 'adult' | 'elder';
  skin: string;            // skin palette id
  eyes: string;            // eye palette id
  /** Face sculpt offsets keyed by handle id (jaw, nose, brow, cheeks, lips...). */
  face: Record<string, number>;
  freckles: number;
}

export interface WornPiece { def: string; look: Look }
export type ClothingLayer = 'hat' | 'scarf' | 'top' | 'coat' | 'legs' | 'shoes' | 'glasses' | 'dress';
export type Occasion = 'everyday' | 'work' | 'party' | 'swim' | 'sleep' | 'cold';
export type Outfit = Partial<Record<ClothingLayer, WornPiece>>;

export type NeedId = 'rest' | 'company' | 'purpose';
export type FlagId = 'sun' | 'heart' | 'waves' | 'lightning';

export interface Resident {
  id: Id;
  name: string;
  pronouns: 'she' | 'he' | 'they';
  body: Body;
  hair: { def: string; look: Look };
  beard?: { def: string; look: Look };
  aids: { def: string; look: Look }[];   // wheelchair, cane, hearing aid
  voice: string; voicePitch: number;
  walk: string;
  quirks: string[];                       // exactly three once made
  outfits: Partial<Record<Occasion, Outfit>>;
  wearing: Occasion;
  needs: Record<NeedId, number>;          // 0..100
  /** Friendship -100..100 and romance 0..100 by resident id. */
  bonds: Record<Id, { like: number; love: number; met: boolean; feud?: boolean }>;
  home: Id;                               // house id
  /** Keys in the `jobs` and `hobbies` registries. Anything else is shown as plain words. */
  job?: string; hobby?: string;
  ageDays: number;
  /** Portrait background. */
  tint: string;
  /** Last known place, so a load puts people back where they were. House space. */
  spot: { house: Id; x: number; z: number; y: number; heading: number };
}

export interface QuestState {
  status: 'offered' | 'active' | 'done';
  step: string;
  /** Which answer the player picked, if the quest has reached that point. */
  answer: string | null;
  vars: Record<string, string | number | boolean>;
  startedDay: number;
  doneDay?: number;
}

export interface Settings {
  music: number; sound: number; voices: number;
  quality: 'auto' | 'low' | 'medium' | 'high';
  ageing: boolean; leftHanded: boolean; bigText: boolean; reduceMotion: boolean; snap: boolean;
  /** Missing means all of it. `calm` turns storms into rain, `fine` keeps every day dry. */
  weather?: 'all' | 'calm' | 'fine';
}

/** A harbour cat. Nobody owns one; now and then one chooses somebody. */
export interface Cat {
  id: Id; name: string;
  /** Key in the `coats` registry. */
  coat: string; look: Look;
  /** One word for how it carries on. See life/contracts CAT_WAYS. */
  way: string;
  /** Trust in each person, 0..100. */
  trust: Record<Id, number>;
  /** Who it has chosen, and so where it lives. */
  chose?: Id;
  spot: { house: Id | null; x: number; y: number; z: number };
}
/** How someone is getting on at work and at play. Kept beside residents, because friends' devices check those strictly. */
export interface Craft {
  /** Experience by job or hobby id. */
  xp: Record<string, number>;
  /** Day they last went to work, and the days they have worked in all. */
  worked?: number; days?: number;
  /** The last birthday that was kept, in years. */
  birthday?: number;
}

export interface GameState {
  version: number;
  seed: number;
  /** Harbour clock. A day is 1440 game minutes. Day 0 is a Monday; Lantern Night is every Saturday. */
  clock: { day: number; minute: number; speed: 0 | 1 | 2 | 3 };
  shells: number;
  houses: Record<Id, House>;
  residents: Record<Id, Resident>;
  player: { house: Id; active: Id; name: string };
  /** Pieces packed away in the storage chest. */
  storage: Record<Id, { def: string; look: Look }>;
  /** Unlocked content, keyed `kind:id` (for example `roof:gable`). Absent means locked, if the def is lockable. */
  unlocks: Record<string, true>;
  recipes: Record<Id, Recipe>;
  quests: Record<string, QuestState>;
  /** Lasting facts that quests and street life can read, for example `oda.fix = "ramp"`. */
  facts: Record<string, string | number | boolean>;
  /** Prints drawn by the player: id → small bitmap and how to lay it (see art/drawn/bitmap). */
  prints: Record<Id, { size: number; data: string; name?: string; repeat?: number; drop?: number; by?: string }>;
  settings: Settings;
  cats: Record<Id, Cat>;
  crafts: Record<Id, Craft>;
}
