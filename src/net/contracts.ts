import type { Id, Look, Recipe } from '@/core/types';

/** How many houses one jetty takes, the host's included. */
export const JETTY_SIZE = 4;
/** Berths of the friends' jetty, by seat. The world area draws them; every device uses the same ones. */
export const FRIEND_BERTHS = ['f1', 'f2', 'f3', 'f4'] as const;

export interface Friend {
  /** Stable for as long as they keep the same save. */
  id: Id;
  name: string;
  seat: number;
  me: boolean;
  host: boolean;
  /** `away` = their game is in the background or their link is wobbling. The house stays. */
  state: 'here' | 'away';
  /** Their house in our save, once it has arrived. */
  house: Id | null;
  /** May visitors come in? */
  doorOpen: boolean;
  /** We may build at theirs. */
  weMayHelp: boolean;
  /** They may build at ours. */
  theyMayHelp: boolean;
}
export type JettyState = 'alone' | 'joining' | 'waiting' | 'moored' | 'lost';
export interface Offered { id: Id; from: Id; name: string; recipe: Recipe }

/** A jetty on the same Wi-Fi that would like company. */
export interface Near { id: string; name: string }
/** Only the installed app can do this. In a browser `supported` is false and nothing is ever found. */
export interface NearbyService {
  readonly supported: boolean;
  /** The player told Android no, so nothing on this Wi-Fi can be reached. */
  readonly blocked: boolean;
  /** Ask Android again. Only when the player says so: it stops showing the question after a second no. */
  ask(): Promise<boolean>;
  /** Looking stopped by itself. `look(true)` tries again. */
  readonly stuck: boolean;
  look(on: boolean): void;
  list(): Near[];
  /** Knock at one of them. `moored` settles once the host has let us in, or not. */
  moor(id: string): { moored: Promise<void>; cancel(): void };
  /** Host: let devices on this Wi-Fi see our jetty and knock. Off again when the jetty closes. */
  welcome(on: boolean): void;
  readonly welcoming: boolean;
}

/**
 * Friends. Devices talk to each other directly: the host keeps the list of who is moored, and each
 * device alone decides what happens to its own house.
 */
export interface FriendsService {
  readonly state: JettyState;
  readonly nearby: NearbyService;
  /** Everyone on the jetty, ourselves first. Empty when alone. */
  friends(): Friend[];
  /** Start a jetty with our house at the first berth. */
  host(): void;
  /**
   * An invitation for one friend, to send them any way you like. They answer with a reply code.
   * `far` also looks up our internet address, for a friend on another network.
   */
  invite(opts?: { far?: boolean }): Promise<{ code: string; accept(reply: string): Promise<void>; cancel(): void }>;
  /** Answer an invitation. Give `reply` back to the host; `moored` settles when the lines are tied. */
  join(code: string, opts?: { far?: boolean }): Promise<{ reply: string; moored: Promise<void>; cancel(): void }>;
  /** Someone came from nearby without an invitation. See the `friends.knock` event. */
  letIn(friend: Id, yes: boolean): void;
  /** Those still waiting for an answer to their knock. */
  knocks(): { id: Id; name: string }[];
  /** Untie. Everyone keeps their own house; a host who leaves closes the jetty. */
  leave(): void;
  /** The host can untie somebody else. */
  untie(friend: Id): void;

  setDoor(open: boolean): void;
  /** May our people go in there? */
  canVisit(house: Id): boolean;
  /** Send a visitor back to their own house. */
  sendHome(resident: Id): void;
  /** Friends' people who are in our house now. */
  visitors(): Id[];

  /** Ask to help with their build. They get a `friends.ask` event. */
  askToHelp(friend: Id): void;
  /** Say no to a friend who asked, kindly. */
  declineHelp(friend: Id): void;
  /** Let a friend change our house, or stop. Lasts until one of us unties. */
  allowHelp(friend: Id, yes: boolean): void;
  /** Take back the last thing a friend did to our house. */
  undoHelp(friend: Id): boolean;
  /** Has this friend changed anything here that can still be taken back? */
  hasHelped(friend: Id): boolean;

  offerRecipe(recipe: Id, to?: Id): boolean;
  offered(): Offered[];
  /** Keep a recipe a friend offered, or pass. */
  takeRecipe(offer: Id, yes: boolean): void;

  /** Bumps whenever anything above may have changed. */
  onChange(fn: () => void): () => void;
}

export interface Lantern {
  id: Id;
  by: Id;
  /** Who made it, for its label. */
  maker: string;
  /** Lantern shape, by id. */
  style: string;
  look: Look;
  /** Seconds into the night when it went on the water, or null while it is still in someone's hands. */
  floated: number | null;
  /** 0..1, picks its path over the water. The same on every device. */
  lane: number;
}
export interface Night { id: Id; goal: number; /** Most the neighbours will make by themselves. */ neighbours: number; lanterns: Record<Id, Lantern> }
/** Lantern Night. Works the same alone, and is shared with everyone moored. */
export interface LanternService {
  /** Is it Saturday evening in this save, with this week's lanterns still to make? */
  due(): boolean;
  night(): Night | null;
  /** Seconds since it began, on the host's clock. */
  elapsed(): number;
  /** For the banner: the whole harbour has made 38 of 40. */
  tally(): { made: number; goal: number };
  open(): { ok: true } | { ok: false; reason: string };
  make(l: { style: string; look: Look; maker?: string }): { ok: true; id: Id } | { ok: false; reason: string };
  float(lantern: Id): boolean;
  mine(): Lantern[];
  /** Go home. The host or a lone player ends the night; a guest just leaves it. */
  close(): void;
  onChange(fn: () => void): () => void;
}
declare module '@/core/services' { interface ServiceMap { friends: FriendsService; lantern: LanternService } }
declare module '@/core/events' {
  interface EventMap {
    'friends.changed': { state: JettyState };
    /** Somebody nearby would like to moor. Answer with `letIn`. */
    'friends.knock': { friend: Id; name: string };
    'friends.ask': { friend: Id; name: string };
    'friends.arrived': { friend: Id; name: string; house: Id };
    'friends.left': { friend: Id; name: string; /** We untied them ourselves. */ untied: boolean };
    'friends.recipe': { offer: Id; from: string; name: string };
    'lantern.opened': { night: Id };
    'lantern.floated': { lantern: Id; by: Id; mine: boolean };
    'lantern.goal': { made: number };
  }
}
