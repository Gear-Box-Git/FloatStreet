import { LENT } from '@/art/drawn/commands';
import { current, isDraft, original } from 'immer';
import { defineCommand, reject, Rejection, runWithin, type CommandMap, type CommandType } from '@/core/store';
import type { GameState, House, Id, Recipe } from '@/core/types';
import { FRIEND_BERTHS } from './contracts';
import { isForeign, ownerOf, usedPrints, type Doc } from './doc';
import { graft } from './diff';

declare module '@/core/store' {
  interface CommandMap {
    /** Tie our house to a seat on the friends' jetty, remembering where it came from. */
    'net.moor': { seat: number };
    /** Cast off, and leave nothing of our friends behind but what they gave us. */
    'net.unmoor': Record<string, never>;
    'net.guest': { doc: Doc; seat: number };
    'net.guest.gone': { friend: Id };
    /** What friends and neighbours call the player. */
    'player.name': { name: string };
    'net.lend': { house: Id; on: boolean };
    'net.note': { key: 'net.uid' | 'net.pass'; value: string };
    /** A friend's hand on our house. */
    'net.help': { type: CommandType; args: unknown; friend: Id; prints: GameState['prints'] };
    /** Take back, or do again, what a friend did. `house` is how it should end up. */
    'net.help.travel': { house: House; shells: number };
    'net.recipe': { recipe: Recipe; prints: GameState['prints'] };
    /** Which of ours were made that night. Telling us about one twice does no harm. */
    'net.lanterns': { night: Id; day: number; made: Id[] };
  }
}

/** Somewhere dry for a person whose floor has just sailed off. */
export const ashore = (h: House) => ({ x: h.raft.w / 2, z: h.raft.d - 0.6, y: 0 });

function clear(s: GameState, friend: Id | null): void {
  const gone = (id: Id) => isForeign(id) && (friend === null || ownerOf(id) === friend);
  for (const id of Object.keys(s.houses)) if (gone(id)) delete s.houses[id];
  for (const id of Object.keys(s.residents)) if (gone(id)) delete s.residents[id];
  for (const k of Object.keys(s.facts)) if (k.startsWith('lend.') && gone(k.slice(5))) delete s.facts[k];
  for (const r of Object.values(s.residents)) for (const k of Object.keys(r.bonds)) if (gone(k)) delete r.bonds[k];
  dropPrints(s, (who) => friend === null || who === friend);
  for (const r of Object.values(s.residents)) if (gone(r.spot.house)) {
    const h = s.houses[r.home] ?? s.houses[s.player.house];
    r.spot = { house: h.id, ...ashore(h), heading: 0 };
  }
}

/** Friends' hand-drawn prints are marked with whose they are, and go home with them unless we have used one. */
const PRINT = LENT;
function dropPrints(s: GameState, of: (friend: Id) => boolean, keep: GameState['prints'] = {}): void {
  const lent = Object.keys(s.facts).filter((k) => k.startsWith(PRINT) && of(String(s.facts[k])) && !Object.hasOwn(keep, k.slice(PRINT.length)));
  if (!lent.length) return;
  const now = isDraft(s) ? current(s) : s, all = [...Object.values(now.houses), ...Object.values(now.residents)];
  const ours = usedPrints([all.filter((v) => !isForeign(v.id)), now.recipes, now.storage], now.prints);
  for (const k of lent) {
    const id = k.slice(PRINT.length), other = Object.hasOwn(ours, id) ? null : all.find((v) => Object.hasOwn(usedPrints([v], { [id]: now.prints[id] }), id));
    // Two friends may wear the same print. Then it stays, on the other one's account.
    if (other) { s.facts[k] = ownerOf(other.id)!; continue; }
    if (!Object.hasOwn(ours, id)) delete s.prints[id];
    delete s.facts[k];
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
  dropPrints(s, (f) => f === who, prints);
  for (const [id, p] of Object.entries(prints)) {
    // Never over one of ours that happens to share a name.
    if (Object.hasOwn(s.prints, id) && s.facts[PRINT + id] !== who) continue;
    s.facts[PRINT + id] = who;
    s.prints[id] = graftOnto(s.prints[id], p);
  }
});
/** Assigning an equal value through a draft still counts as a change, so hand back the very same parts. */
function graftOnto<T>(now: T | undefined, next: T): T { return now === undefined ? next : graft(plain(now), next); }
const plain = (v: unknown): unknown => (isDraft(v) ? original(v) : v);

defineCommand('net.guest.gone', {}, (s, a) => clear(s, a.friend));
defineCommand('net.lend', {}, (s, a) => { if (a.on) s.facts[`lend.${a.house}`] = true; else delete s.facts[`lend.${a.house}`]; });
defineCommand('player.name', {}, (s, a) => { s.player.name = a.name.trim().slice(0, 18) || 'Neighbour'; });
defineCommand('net.note', {}, (s, a) => { s.facts[a.key] = a.value; });
/** Lantern Night comes once a week, and Saturday is always in the same week as the days before it. */
export const weekOf = (day: number): number => Math.floor(day / 7);
defineCommand('net.lanterns', {}, (s, a) => {
  const n = (k: string) => Number(s.facts[k] ?? 0), again = s.facts['lantern.night'] === a.night, had = again ? String(s.facts['lantern.last'] ?? '').split(' ').filter(Boolean) : [], all = new Set([...had, ...a.made]);
  if (!again && (s.facts['lantern.day'] === undefined || weekOf(n('lantern.day')) !== weekOf(a.day))) s.facts['lantern.nights'] = n('lantern.nights') + 1;
  Object.assign(s.facts, { 'lantern.made': n('lantern.made') + all.size - had.length, 'lantern.last': [...all].join(' '), 'lantern.night': a.night, 'lantern.day': a.day });
});
defineCommand('net.help.travel', {}, (s, a) => {
  if (a.house.id !== s.player.house) return reject('Only the owner can do that.');
  if (s.shells + a.shells < 0) return reject('You need a few more shells.');
  s.houses[a.house.id] = graftOnto(s.houses[a.house.id], a.house);
  s.shells += a.shells;
});
defineCommand('net.recipe', {}, (s, a) => {
  s.recipes[a.recipe.id] = a.recipe;
  for (const [id, p] of Object.entries(a.prints)) { s.prints[id] ??= p; delete s.facts[PRINT + id]; }
});

/** What a friend may do with permission. Never throwing out or packing away: those stay with the owner. */
export const HELP = new Set<string>(['room.add', 'room.move', 'room.raise', 'room.style', 'opening.set', 'item.add', 'item.move', 'item.look', 'exterior.set', 'access.set', 'access.remove']);
defineCommand('net.help', {}, (s, a) => {
  const args = a.args as { house?: Id; stored?: unknown };
  if (!HELP.has(a.type) || args?.house !== s.player.house || args.stored !== undefined) return reject('Only the owner can do that.');
  // A name that is already taken would write over something of the owner's.
  const h = s.houses[s.player.house], fresh = args as { id?: Id; item?: { id?: Id } };
  if ((a.type === 'item.add' && h.items[fresh.item?.id ?? '']) || (a.type === 'room.add' && h.rooms[fresh.id ?? ''])) return reject('That is already here.');
  const before = Object.keys(s.storage).length;
  const out = runWithin(s, a.type, args as CommandMap[CommandType]);
  if (out instanceof Rejection) return out;
  if (Object.keys(s.storage).length !== before) return reject('Something is in the way there.');
  for (const [id, p] of Object.entries(a.prints)) if (!Object.hasOwn(s.prints, id)) { s.prints[id] = p; s.facts[PRINT + id] = a.friend; }
  return out;
});
