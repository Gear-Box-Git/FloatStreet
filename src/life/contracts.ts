import type { Cat, Id, Look } from '@/core/types';

/**
 * Harbour life: who lives where, towing, company, work, hobbies, cats and growing up.
 * Each part is a file or folder in `src/life` that provides its own service, so any of them can be missing in a test.
 */

/* ---------- Moorings ---------- */
export interface Mooring {
  id: Id; name: string;
  /** One warm line about the spot. */
  about: string;
  state: 'mine' | 'neighbour' | 'free' | 'locked';
  /** Who is there. */
  house: Id | null;
  /** How to open it, when locked. */
  why?: string;
  /** 0 = in the thick of it, 1 = silence. Quiet spots rest people; busy ones bring visitors. */
  quiet: number;
  /** The nearest houses by jetty, closest first, in metres. */
  near: { house: Id; metres: number }[];
}
export interface MooringService {
  all(): Mooring[];
  at(berth: Id): Mooring | undefined;
  /** 0..1: how likely two houses are to drop in on each other. */
  closeness(a: Id, b: Id): number;
  /** Why this tow cannot happen, or null. */
  problem(berth: Id): string | null;
  /** Untie, tow, and tie up again. A neighbour already there swaps places. Resolves when moored; `skip` cuts to the end. */
  tow(berth: Id): Promise<boolean>;
  towing(): { house: Id; from: Id; to: Id; part: number } | null;
  /** Is this house off its mooring just now? Nobody can step on or off it. */
  loose(house: Id): boolean;
  skip(): void;
  onChange(fn: () => void): () => void;
}

/* ---------- Company ---------- */
export type Occasion = 'tea' | 'supper' | 'party' | 'story' | 'music';
export interface Gathering { id: Id; kind: Occasion; house: Id; guests: Id[]; coming: Id[]; day: number; from: number; to: number; state: 'planned' | 'on' | 'over' }
export interface CompanyService {
  /** Where someone is and what they are up to, in words, for a neighbour's card. */
  whereabouts(resident: Id): { text: string; here: boolean };
  /** Ask one person round now. They may have a reason not to. */
  invite(resident: Id): { ok: boolean; says: string };
  /** Plan something at the player's house, today or on another day. */
  host(kind: Occasion, guests: Id[], when: { day: number; from: number }): { ok: boolean; says: string };
  cancel(id: Id): void;
  gatherings(): Gathering[];
  /** How two people stand with each other, in words: "Thick as thieves". */
  bondWords(a: Id, b: Id): string;
  onChange(fn: () => void): () => void;
}

/* ---------- Work and play ---------- */
export interface Standing { id: string; title: string; rank: number; ranks: number; /** To the next rank, 0..1. */ part: number }
export interface WorkService {
  job(resident: Id): Standing | null;
  hobby(resident: Id): Standing | null;
  /** Jobs they could take now. `why` says what is in the way. */
  openings(resident: Id): { id: string; why?: string }[];
}

/* ---------- Cats ---------- */
export const CAT_WAYS = ['bold', 'shy', 'lazy', 'nosy', 'grand', 'daft'] as const;
export interface CatService {
  /** Live positions. World space when `house` is null. */
  cats(): { id: Id; house: Id | null; x: number; y: number; z: number; heading: number; anim: string; doing: string }[];
  /** Send someone over to make friends. */
  pet(resident: Id, cat: Id): Promise<boolean>;
  /** A little fish. Trust is slow, and bribery helps. */
  feed(resident: Id, cat: Id): Promise<boolean>;
  portrait(cat: Cat): Promise<string>;
}

declare module '@/core/services' {
  interface ServiceMap { moorings: MooringService; company: CompanyService; work: WorkService; cats: CatService }
}
declare module '@/core/store' {
  interface CommandMap {
    /** Moves a house at once. A neighbour in the way swaps with it. */
    'house.moor': { house: Id; berth: Id };
    'house.name': { house: Id; name: string };
    'resident.job': { resident: Id; job: string | null };
    'resident.hobby': { resident: Id; hobby: string | null };
    'cat.name': { cat: Id; name: string };
    'cat.look': { cat: Id; look: Look };
  }
}
declare module '@/core/events' {
  interface EventMap {
    'tow.start': { house: Id; from: Id; to: Id };
    'tow.end': { house: Id; to: Id };
    'gathering.start': { id: Id; kind: Occasion };
    'gathering.end': { id: Id; kind: Occasion; /** 0..1 */ went: number };
    'work.home': { resident: Id; job: string; pay: number; tale: string };
    'craft.rank': { resident: Id; id: string; title: string; gift: string | null };
    'birthday': { resident: Id; years: number; grew: string | null };
    'cat.chose': { cat: Id; resident: Id };
    'cat.pet': { cat: Id; resident: Id };
  }
}
