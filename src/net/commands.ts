import { isDraft, original } from 'immer';
import { defineCommand, reject, Rejection, runWithin, type CommandMap, type CommandType } from '@/core/store';
import type { GameState, House, Id, Recipe } from '@/core/types';
import { FRIEND_BERTHS } from './contracts';
import { isForeign, ownerOf, type Doc } from './doc';
import { graft } from './diff';

declare module '@/core/store' {
  interface CommandMap {
    /** Tie our house to a seat on the friends' jetty, remembering where it came from. */
    'net.moor': { seat: number };
    /** Cast off, and leave nothing of our friends behind but what they gave us. */
    'net.unmoor': Record<string, never>;
    'net.guest': { doc: Doc; seat: number };
    'net.guest.gone': { friend: Id };
    'net.lend': { house: Id; on: boolean };
    'net.note': { key: 'net.uid' | 'net.pass'; value: string };
    /** A friend's hand on our house. */
    'net.help': { type: CommandType; args: unknown };
    /** Take back, or do again, what a friend did. `house` is how it should end up. */
    'net.help.travel': { house: House; shells: number };
    'net.recipe': { recipe: Recipe; prints: GameState['prints'] };
    'net.lanterns': { day: number; made: number };
  }
}

/** Somewhere dry for a person whose floor has just sailed off. */
export const ashore = (h: House) => ({ x: h.raft.w / 2, z: h.raft.d - 0.6, y: 0 });

function clear(s: GameState, friend: Id | null): void {
  const gone = (id: Id) => isForeign(id) && (friend === null || ownerOf(id) === friend);
  for (const id of Object.keys(s.houses)) if (gone(id)) delete s.houses[id];
  for (const id of Object.keys(s.residents)) if (gone(id)) delete s.residents[id];
  for (const k of Object.keys(s.facts)) if (k.startsWith('lend.') && gone(k.slice(5))) delete s.facts[k];
  for (const r of Object.values(s.residents)) if (gone(r.spot.house)) {
    const h = s.houses[r.home] ?? s.houses[s.player.house];
    r.spot = { house: h.id, ...ashore(h), heading: 0 };
  }
}

/** Is there anything of a mooring in this save? True after the app was closed in the middle of one. */
export const moored = (s: Readonly<GameState>): boolean => 'net.berth' in s.facts || Object.keys(s.houses).some(isForeign) || Object.keys(s.residents).some(isForeign);

defineCommand('net.moor', {}, (s, a) => {
  const h = s.houses[s.player.house];
  if (!h || !FRIEND_BERTHS[a.seat]) return reject('There is no space on that jetty.');
  s.facts['net.berth'] ??= h.berth;
  h.berth = FRIEND_BERTHS[a.seat];
});
defineCommand('net.unmoor', {}, (s) => {
  const back = s.facts['net.berth'], h = s.houses[s.player.house];
  if (typeof back === 'string' && h) h.berth = back;
  delete s.facts['net.berth'];
  clear(s, null);
});
defineCommand('net.guest', {}, (s, a) => {
  const { house, residents, prints } = a.doc, who = ownerOf(house.id)!;
  for (const id of Object.keys(s.houses)) if (ownerOf(id) === who && id !== house.id) delete s.houses[id];
  for (const id of Object.keys(s.residents)) if (ownerOf(id) === who && !residents[id]) delete s.residents[id];
  s.houses[house.id] = graftOnto(s.houses[house.id], { ...house, berth: FRIEND_BERTHS[a.seat] });
  for (const r of Object.values(residents)) {
    const now = s.residents[r.id];
    s.residents[r.id] = graftOnto(now, now ? { ...r, spot: { ...now.spot } } : r);
  }
  // Never over one of ours that happens to share a name.
  for (const [id, p] of Object.entries(prints)) s.prints[id] ??= p;
});
/** Assigning an equal value through a draft still counts as a change, so hand back the very same parts. */
function graftOnto<T>(now: T | undefined, next: T): T { return now === undefined ? next : graft(plain(now), next); }
const plain = (v: unknown): unknown => (isDraft(v) ? original(v) : v);

defineCommand('net.guest.gone', {}, (s, a) => clear(s, a.friend));
defineCommand('net.lend', {}, (s, a) => { if (a.on) s.facts[`lend.${a.house}`] = true; else delete s.facts[`lend.${a.house}`]; });
defineCommand('net.note', {}, (s, a) => { s.facts[a.key] = a.value; });
defineCommand('net.lanterns', {}, (s, a) => { s.facts['lantern.day'] = a.day; s.facts['lantern.made'] = Number(s.facts['lantern.made'] ?? 0) + a.made; s.facts['lantern.nights'] = Number(s.facts['lantern.nights'] ?? 0) + 1; });
defineCommand('net.help.travel', {}, (s, a) => {
  if (a.house.id !== s.player.house) return reject('Only the owner can do that.');
  if (s.shells + a.shells < 0) return reject('You need a few more shells.');
  s.houses[a.house.id] = graftOnto(s.houses[a.house.id], a.house);
  s.shells += a.shells;
});
defineCommand('net.recipe', {}, (s, a) => {
  s.recipes[a.recipe.id] = a.recipe;
  for (const [id, p] of Object.entries(a.prints)) s.prints[id] ??= p;
});

/** What a friend may do with permission. Never throwing out or packing away: those stay with the owner. */
export const HELP = new Set<string>(['room.add', 'room.move', 'room.raise', 'room.style', 'opening.set', 'item.add', 'item.move', 'item.look', 'exterior.set', 'access.set', 'access.remove']);
defineCommand('net.help', {}, (s, a) => {
  const args = a.args as { house?: Id; stored?: unknown };
  if (!HELP.has(a.type) || args?.house !== s.player.house || args.stored !== undefined) return reject('Only the owner can do that.');
  const before = Object.keys(s.storage).length;
  const out = runWithin(s, a.type, args as CommandMap[CommandType]);
  if (out instanceof Rejection) return out;
  if (Object.keys(s.storage).length !== before) return reject('Something is in the way there.');
  return out;
});
