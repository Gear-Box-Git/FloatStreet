/** Small questions that quests ask about houses and people, and a few effects they share. */
import type { Game } from '@/core/game';
import type { ClothingLayer, GameState, House, Id, Look, Occasion, Outfit, PlacedItem, Resident, Room, WornPiece } from '@/core/types';
import { boxOf, inBox, overlaps, type Box } from '@/build/boxes';
import { deriveLayout, itemBox, roomRect, stairBox } from '@/build/layout';
import { accessBoxes } from '@/build/wayUp';
import { cloneLook, clothing, items, rooms, type ItemCategory } from '@/data/defs';
import { hexOf } from '@/data/palette';
import { colourWord } from '@/sim/words';
import type { Choice, Effect, GoalStatus } from './contracts';

export const homeOf = (s: Readonly<GameState>): House => s.houses[s.player.house];
export const varsOf = (s: Readonly<GameState>, quest: string) => s.quests[quest]?.vars ?? {};
export const answerOf = (s: Readonly<GameState>, quest: string): string | null => s.quests[quest]?.answer ?? null;
export const roomOfKind = (h: House, kind: string): Id | undefined => Object.values(h.rooms).find((r) => rooms.find(r.def)?.kind === kind)?.id;
export const isA = (it: PlacedItem, ...kinds: ItemCategory[]): boolean => { const d = items.find(it.def); return !!d && kinds.includes(d.category); };
export const canSit = (it: PlacedItem): boolean => isA(it, 'seating') || !!items.find(it.def)?.uses?.some((u) => u.anim.startsWith('sit'));
export const placeOf = (it: PlacedItem): string => (it.at.kind === 'room' ? it.at.id : it.at.kind);
export const all = (h: House): PlacedItem[] => Object.values(h.items).filter((i) => items.has(i.def));
/** Metres between the middles of two things. */
export const apart = (h: House, a: PlacedItem, b: PlacedItem): number => { const [p, q] = [itemBox(h, a), itemBox(h, b)]; return Math.hypot(p.x - q.x, p.z - q.z); };
export function nearWindow(h: House, it: PlacedItem, reach: number): boolean {
  const p = itemBox(h, it);
  return it.at.kind === 'room' && deriveLayout(h).walls.some((w) => (w.room === placeOf(it) || w.other === placeOf(it)) && w.openings.some((o) => {
    if (o.kind !== 'window') return false;
    const t = o.t / w.length;
    return Math.hypot(w.x0 + (w.x1 - w.x0) * t - p.x, w.z0 + (w.z1 - w.z0) * t - p.z) < reach;
  }));
}
export const worn = (s: Readonly<GameState>, who: Id, layer: ClothingLayer): WornPiece | undefined => outfitOf(s, who)[layer];
/** Everything they have on. An outfit for an occasion takes the place of everyday clothes, as it does on screen. People at home put pyjamas on by themselves, so theirs never count, or a favour could finish itself at bedtime. */
export const outfitOf = (s: Readonly<GameState>, who: Id): Outfit => { const r = s.residents[who]; return (r?.wearing === 'sleep' && s.houses[r.home]?.owner === 'player' ? undefined : r?.outfits[r.wearing]) ?? r?.outfits.everyday ?? {}; };
export { colourWord };

/** A goal made of parts, done when all are. The hint is the first one still missing. */
export function checklist(parts: [boolean, string][]): GoalStatus {
  const done = parts.filter(([ok]) => ok).length, next = parts.find(([ok]) => !ok);
  return { done: !next, progress: done / parts.length, ...(next ? { hint: next[1] } : {}) };
}

export const setVars = (game: Game, quest: string, vars: Record<string, string | number | boolean>): void =>
  void game.store.dispatch('quest.apply', { quest, key: 'vars', effects: Object.entries(vars).map(([key, value]) => ({ do: 'set', key, value })) });
export const setFacts = (game: Game, quest: string, facts: Record<string, string | number | boolean>): void =>
  void game.store.dispatch('quest.apply', { quest, key: 'facts', effects: Object.entries(facts).map(([key, value]) => ({ do: 'fact', key, value })) });
/** Note how something looks now, so a goal can tell when the player has changed it. Only the first note counts. */
export const remember = (quest: string, key: string, read: (s: Readonly<GameState>) => string): Effect => ({
  do: 'run', fn: (game) => { if (varsOf(game.store.state, quest)[key] === undefined) setVars(game, quest, { [key]: read(game.store.state) }); },
});
/** Friendship with whoever went over, and a little with the rest of the house. */
export const thank = (quest: string, who: Id, like: number): Effect => ({
  do: 'run', fn: (game) => {
    const s = game.store.state, mine = Object.values(s.residents).filter((r) => r.home === s.player.house && r.id !== who);
    game.store.dispatch('quest.apply', { quest, key: `thanks.${who}`, effects: mine.map((r) => ({ do: 'bond', a: r.id, b: who, like: r.id === s.player.active ? like : Math.round(like / 2) })) });
  },
});
/** Open the current step's tool once the talk is over. */
export const openTool: Effect = { do: 'mode', mode: 'tool' };

/* ---------- When a quest may be offered ---------- */
export const isDone = (s: Readonly<GameState>, ...ids: string[]): boolean => ids.every((id) => s.quests[id]?.status === 'done');
/** Finished, and at least this many days ago. For the gap between one part of a story and the next. */
export const rested = (s: Readonly<GameState>, id: string, days: number): boolean => isDone(s, id) && s.clock.day - (s.quests[id].doneDay ?? 0) >= days;
/** How many quests are behind them, Oda's step included. */
export const tally = (s: Readonly<GameState>): number => Object.values(s.quests).filter((q) => q.status === 'done').length;
export const family = (s: Readonly<GameState>): Resident[] => Object.values(s.residents).filter((r) => r.home === s.player.house);
export const livesHere = (s: Readonly<GameState>, who: Id): boolean => s.residents[who]?.home === s.player.house;
/** Words for someone, for a line about someone the player may have changed. */
export const pronoun = (s: Readonly<GameState>, who: Id): { they: string; them: string; their: string } => ({ she: { they: 'she', them: 'her', their: 'her' }, he: { they: 'he', them: 'him', their: 'his' }, they: { they: 'they', them: 'them', their: 'their' } })[s.residents[who]?.pronouns ?? 'they'];

/* ---------- What is new since the quest began ---------- */
/** Everything about a piece that a player can change. */
export const itemSign = (i: PlacedItem): string => `${i.id}@${placeOf(i)}:${i.x.toFixed(2)},${i.z.toFixed(2)}:${lookSign(i.look)}`;
export const lookSign = (l: Look): string => `${l.c.join()}/${l.print ?? ''}/${Object.entries(l.shape).map(([k, v]) => `${k}${v.toFixed(2)}`).sort().join()}`;
export const roomSign = (r: Room): string => `${r.id}:${r.wallStyle}/${lookSign(r.wall)};${r.floorStyle}/${lookSign(r.floor)}`;
const listed = (s: Readonly<GameState>, quest: string, key: string): Set<string> => new Set(String(varsOf(s, quest)[key] ?? '').split('|'));
/**
 * `noteItems(ID)` in the first talk, then `freshItems(s, ID, house)` in goals: pieces that are new, moved,
 * recoloured or reshaped since. Without it a goal may be met before the player has done anything.
 */
export const noteItems = (quest: string, house: (s: Readonly<GameState>) => House | undefined = homeOf, key = 'had'): Effect => remember(quest, key, (s) => { const h = house(s); return h ? all(h).map(itemSign).join('|') : ''; });
export const freshItems = (s: Readonly<GameState>, quest: string, h: House, key = 'had'): PlacedItem[] => { const was = listed(s, quest, key); return all(h).filter((i) => !was.has(itemSign(i))); };
/** The same for rooms: `freshRooms` gives those added, or with new walls or floors. */
export const noteRooms = (quest: string, house: (s: Readonly<GameState>) => House | undefined = homeOf, key = 'rooms'): Effect => remember(quest, key, (s) => { const h = house(s); return h ? Object.values(h.rooms).map(roomSign).join('|') : ''; });
export const freshRooms = (s: Readonly<GameState>, quest: string, h: House, key = 'rooms'): Room[] => { const was = listed(s, quest, key); return Object.values(h.rooms).filter((r) => !was.has(roomSign(r))); };
export const noteClothes = (quest: string, who: Id, key = `wore.${who}`): Effect => remember(quest, key, (s) => clothesSign(s, who));
export const changedClothes = (s: Readonly<GameState>, quest: string, who: Id, key = `wore.${who}`): boolean => clothesSign(s, who) !== varsOf(s, quest)[key];
export const clothesSign = (s: Readonly<GameState>, who: Id): string => Object.entries(outfitOf(s, who)).filter(([, p]) => p).map(([k, p]) => `${k}=${p!.def}/${lookSign(p!.look)}`).sort().join('|');

type Outside = 'roof' | 'porch' | 'siding' | 'deck' | 'hull' | 'railing' | 'flag';
const outsideSign = (h: House, part: Outside): string => `${part}:${part === 'hull' || part === 'flag' ? '' : h.exterior[part]}/${lookSign(h.exterior[`${part}Look`])}`;
/** The same for the outside of a house: `changedOutside(s, ID, h, 'roof')` once the roof has a new shape or a new colour. */
export const noteOutside = (quest: string, house: (s: Readonly<GameState>) => House | undefined = homeOf, key = 'outside'): Effect => remember(quest, key, (s) => { const h = house(s); return h ? (['roof', 'porch', 'siding', 'deck', 'hull', 'railing', 'flag'] as const).map((p) => outsideSign(h, p)).join('|') : ''; });
export const changedOutside = (s: Readonly<GameState>, quest: string, h: House, part: Outside, key = 'outside'): boolean => !listed(s, quest, key).has(outsideSign(h, part));

/* ---------- Rooms and furniture ---------- */
export const roomsOfKind = (h: House, ...kinds: string[]): Room[] => Object.values(h.rooms).filter((r) => kinds.includes(rooms.find(r.def)?.kind ?? ''));
export const inPlace = (h: House, place: Id | 'deck' | 'roof'): PlacedItem[] => all(h).filter((i) => placeOf(i) === place);
export const hasTag = (i: PlacedItem, ...tags: string[]): boolean => { const d = items.find(i.def); return !!d?.tags?.some((t) => tags.includes(t)); };
/** Anything made for sleeping in, cots included. */
export const isBed = (i: PlacedItem): boolean => isA(i, 'beds') && !!items.find(i.def)?.uses?.some((u) => u.anim === 'sleep');
/** Somewhere a grown person could spend the night. */
export const isGrownBed = (i: PlacedItem): boolean => isBed(i) && !hasTag(i, 'child');
/** How many people could sit on these. */
export const seatCount = (list: PlacedItem[]): number => list.filter(canSit).reduce((n, i) => n + (/sofa/.test(i.def) ? 3 : /bench|loveseat|settee/.test(i.def) ? 2 : 1), 0);
/** Others in the same room or on the same deck, within reach. */
export const near = (h: House, it: PlacedItem, reach = 2.3): PlacedItem[] => all(h).filter((i) => i.id !== it.id && placeOf(i) === placeOf(it) && apart(h, i, it) < reach);
/** Turned towards it, more or less. */
export const faces = (h: House, a: PlacedItem, b: PlacedItem): boolean => { const [p, q] = [itemBox(h, a), itemBox(h, b)], far = Math.hypot(q.x - p.x, q.z - p.z) || 1; return ((q.x - p.x) * Math.sin(p.rot) + (q.z - p.z) * Math.cos(p.rot)) / far > 0.7; };
export const onTopOf = (h: House, it: PlacedItem): PlacedItem[] => all(h).filter((i) => i.on === it.id);
/** What people call where something stands: "living room", "deck". */
export const placeWord = (h: House, place: string): string => (h.rooms[place] ? rooms.find(h.rooms[place].def)?.name.toLowerCase() ?? 'room' : place);
/** The colours somebody picked for a piece, leaving out those it comes in. */
export const chosenColours = (i: PlacedItem): string[] => { const was = items.find(i.def)?.look.c; return i.look.c.filter((c) => !was?.includes(c)); };
/** Is there a square this big with nothing standing in it? Rugs do not count, because people dance on them. */
export function clearFloor(h: House, room: Id, size = 3): boolean {
  const r = roomRect(h.rooms[room]), level = h.rooms[room].level;
  const taken = [...inPlace(h, room).filter((i) => !i.on && items.get(i.def).mount === 'floor').map((i) => itemBox(h, i)), ...deriveLayout(h).stairs.filter((f) => f.from === room || level === 1).map(stairBox)];
  for (let x = r.x + 0.06; x + size <= r.x + r.w; x += 0.2) for (let z = r.z + 0.06; z + size <= r.z + r.d; z += 0.2) { const b = boxOf(x, z, size, size); if (!taken.some((t) => overlaps(t, b))) return true; }
  return false;
}
/** Out on the deck, looking at the water and not at a wall. */
export function facesWater(h: House, seat: PlacedItem): boolean {
  if (seat.at.kind !== 'deck') return false;
  const ground = Object.values(h.rooms).filter((r) => r.level === 0).map(roomRect);
  for (let x = seat.x, z = seat.z; x > 0 && z > 0 && x < h.raft.w && z < h.raft.d; x += Math.sin(seat.rot) * 0.25, z += Math.cos(seat.rot) * 0.25) if (ground.some((r) => x > r.x && x < r.x + r.w && z > r.z && z < r.z + r.d)) return false;
  return true;
}
/** The windows that show from one room, by the side of the house they look out of. */
export const windowsOf = (h: House, room: Id): string[] => deriveLayout(h).walls.filter((w) => w.room === room && !w.other).flatMap((w) => w.openings.filter((o) => o.kind === 'window').map(() => w.side));

/* ---------- Colours, prints and clothes ---------- */
export const shares = (a: Look, b: Look): string | null => a.c.find((c) => b.c.includes(c)) ?? null;
/** The colour found on most of these, and on how many. Each piece counts once for a colour. */
export function theme(looks: Look[]): { colour: string; count: number } {
  const votes = new Map<string, number>();
  for (const l of looks) for (const c of new Set(l.c)) votes.set(c, (votes.get(c) ?? 0) + 1);
  const best = [...votes].sort((a, b) => b[1] - a[1])[0];
  return best ? { colour: best[0], count: best[1] } : { colour: '', count: 0 };
}
const BRIGHT = new Set('coral marigold red orange sun lemon lagoon rose violet lilac blue peach amber salmon mint sky'.split(' '));
export const isBright = (l: Look): boolean => l.c.some((c) => BRIGHT.has(c) || c.startsWith('#'));
const channels = (colour: string): number[] => [1, 3, 5].map((i) => parseInt(hexOf(colour).slice(i, i + 2), 16) / 255);
/** 0 is a coal hole at night, 1 is a clean sheet. */
export const lightness = (colour: string): number => { const [r, g, b] = channels(colour); return r * 0.299 + g * 0.587 + b * 0.114; };
/** A colour you could hear from across the harbour. Stricter than `isBright`, and works for hand-mixed colours. */
export const isLoud = (colour: string): boolean => {
  const c = channels(colour), hi = Math.max(...c), lo = Math.min(...c), mid = (hi + lo) / 2;
  return hi > lo && (hi - lo) / (1 - Math.abs(2 * mid - 1)) >= 0.5 && mid > 0.3 && mid < 0.73;
};
/** What someone has laid out for an occasion, or nothing if they would go in everyday clothes. */
export const outfitFor = (s: Readonly<GameState>, who: Id, when: Occasion): Outfit | undefined => s.residents[who]?.outfits[when];
/** Put clothes on somebody as part of the story. Any piece of that layer will do if the named one has gone. */
export const putOn = (who: Id, layer: ClothingLayer, def: string, look: Look): Effect => ({
  do: 'run', fn: (game) => {
    const id = clothing.has(def) ? def : clothing.all().find((c) => c.layer === layer)?.id;
    if (id) game.store.dispatch('sim.write', { apply: (s) => { const r = s.residents[who]; if (r) (r.outfits[r.wearing] ??= { ...r.outfits.everyday })[layer] = { def: id, look: cloneLook(look) }; } });
  },
});
/** Change someone into their clothes for an occasion, so the dressing screen opens on the right ones. Send them back to 'everyday' afterwards. */
export const dressFor = (who: Id, when: Occasion): Effect => ({
  do: 'run', fn: (game) => void game.store.dispatch('sim.write', { apply: (s) => { const r = s.residents[who]; if (r) { r.outfits[when] ??= JSON.parse(JSON.stringify(r.outfits.everyday ?? {})) as Outfit; r.wearing = when; } } }),
});
export const takeOff = (who: Id, layer: ClothingLayer): Effect => ({ do: 'run', fn: (game) => void game.store.dispatch('sim.write', { apply: (s) => { for (const o of Object.values(s.residents[who]?.outfits ?? {})) if (o) delete o[layer]; } }) });
/** Put something in the storage chest, unless it is there or out in the house already. */
export const lendItem = (def: string, look?: Look): Effect => ({
  do: 'run', fn: (game) => {
    const s = game.store.state, d = items.find(def), id = `quest.${def}`;
    if (d && !Object.values(s.storage).some((i) => i.def === def) && !all(homeOf(s)).some((i) => i.def === def)) game.store.dispatch('sim.write', { apply: (w) => { w.storage[id] = { def, look: cloneLook(look ?? d.look) }; } });
  },
});

/* ---------- Dressing for something, room to move, and changing your mind ---------- */
const pieceSign = (layer: string, p: WornPiece): string => `${layer}=${p.def}/${lookSign(p.look)}`;
const pieceSigns = (o: Outfit | undefined): string[] => Object.entries(o ?? {}).flatMap(([k, p]) => (p ? [pieceSign(k, p)] : []));
/**
 * `noteOutfit(ID, who, when)` in the first talk, then `freshPieces(s, ID, who, when)` in goals: what has been laid
 * out for that occasion since, leaving out anything they wear every day.
 */
export const noteOutfit = (quest: string, who: Id, when: Occasion, key = `laid.${who}`): Effect => remember(quest, key, (s) => [...pieceSigns(outfitFor(s, who, 'everyday')), ...pieceSigns(outfitFor(s, who, when))].join('|'));
export const freshPieces = (s: Readonly<GameState>, quest: string, who: Id, when: Occasion, key = `laid.${who}`): (WornPiece & { layer: ClothingLayer })[] => {
  const was = listed(s, quest, key);
  return Object.entries(outfitFor(s, who, when) ?? {}).flatMap(([k, p]) => (p && !was.has(pieceSign(k, p)) ? [{ ...p, layer: k as ClothingLayer }] : []));
};
/** Everything a household owns, whichever outfit it is in, so that changing for work or meeting somebody new is not mistaken for designing. */
export const noteWardrobes = (quest: string, who: (s: Readonly<GameState>) => Resident[]): Effect => remember(quest, 'wardrobes', (s) => who(s).flatMap((r) => [`${r.id}:`, ...Object.values(r.outfits).flatMap((o) => pieceSigns(o).map((p) => `${r.id}:${p}`))]).join('|'));
/** Did the player make this piece for them since? Never true of somebody who has moved in since. */
export function madeFor(s: Readonly<GameState>, quest: string, who: Id, layer: ClothingLayer, piece: WornPiece): boolean {
  if (varsOf(s, quest).wardrobes === undefined) return true; // a favour begun before this was noted
  const was = listed(s, quest, 'wardrobes'); return was.has(`${who}:`) && !was.has(`${who}:${pieceSign(layer, piece)}`);
}
/** Is there a clear circle of floor this many metres across? Rugs are fine to dance on. */
export function clearing(h: House, place: Id | 'deck', across: number): boolean {
  const deck = place === 'deck', r = deck ? { x: 0, z: 0, w: h.raft.w, d: h.raft.d } : roomRect(h.rooms[place]), half = across / 2;
  const solid: Box[] = [
    ...inPlace(h, place).filter((i) => !i.on && items.get(i.def).mount === 'floor').map((i) => itemBox(h, i)),
    ...(deck ? [...Object.values(h.rooms).filter((q) => q.level === 0).map((q) => { const b = roomRect(q); return boxOf(b.x, b.z, b.w, b.d); }), ...Object.values(h.access).flatMap((a) => accessBoxes(h, a))] : []),
  ];
  for (let x = r.x + half; x <= r.x + r.w - half + 1e-6; x += 0.2) for (let z = r.z + half; z <= r.z + r.d - half + 1e-6; z += 0.2) if (!solid.some((b) => inBox(b, { x, z }, half))) return true;
  return false;
}
/** A line in an `again` talk that changes the player's mind to another answer. Its node has the answer's own id. */
export const instead = (quest: string, answer: string, text: string, icon: string, tone: Choice['tone'] = 'warm'): Choice => ({ id: answer, text, icon, tone, when: (s) => answerOf(s, quest) !== answer, answer, to: answer });
