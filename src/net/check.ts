/**
 * Nothing from another device touches the save until it has been looked over here. A mistake, an
 * older build or a meddler must never crash the game or write outside its own house.
 */
import type { GameState, Look, Recipe } from '@/core/types';
import * as defs from '@/data/defs';
import { hash } from '@/core/util';
import { unsafeKey, type Op } from './diff';
import { ownerOf, PRINT_MAX, PRINTS, type Doc } from './doc';
import type { Lantern, Night } from './contracts';

type Rec = Record<string, unknown>;
const rec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown, lo = -1000, hi = 1000): v is number => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
export const text = (v: unknown, max = 60): v is string => typeof v === 'string' && v.length <= max;
export const id = (v: unknown): v is string => typeof v === 'string' && /^[\w.~:#-]{1,120}$/.test(v) && !unsafeKey(v);
const each = (v: unknown, max: number, ok: (v: unknown, k: string) => boolean): v is Rec => rec(v) && Object.keys(v).length <= max && Object.entries(v).every(([k, w]) => id(k) && ok(w, k));
const side = (v: unknown) => v === 'n' || v === 'e' || v === 's' || v === 'w';
const list = (v: unknown, max: number, ok: (v: unknown) => boolean): v is unknown[] => Array.isArray(v) && v.length <= max && v.every(ok);

/** A newer build may add a small field we do not know. It may not add a big one, or many. */
const extras = (v: Rec, names: string): boolean => { const known = new Set(names.split(' ')), more = Object.keys(v).filter((k) => !known.has(k)); return more.length <= 6 && more.every((k) => { const w = v[k]; return id(k) && (typeof w === 'number' || typeof w === 'boolean' || w === null || w === undefined || text(w, 80)); }); };

export const look = (v: unknown): v is Look => rec(v) && Array.isArray(v.c) && v.c.length === 3 && v.c.every((c) => typeof c === 'string' && /^(#[0-9a-f]{6}|[\w-]{1,32})$/i.test(c) && !unsafeKey(c))
  && (v.print === null || id(v.print)) && each(v.shape, 24, (n) => num(n, 0, 1)) && extras(v, 'c print shape');
const known = (reg: { has(id: string): boolean }) => (v: unknown): boolean => id(v) && reg.has(v);
/** Styles may be missing from a registry while an area is still being built, and views cope with that. */
const style = (reg: { has(id: string): boolean; all(): unknown[] }) => (v: unknown): boolean => id(v) && (reg.has(v) || !reg.all().length);
const styled = (reg: Parameters<typeof style>[0]) => (v: unknown): boolean => rec(v) && style(reg)(v.def) && look(v.look);

const room = (v: unknown, key: string): boolean => rec(v) && v.id === key && known(defs.rooms)(v.def) && num(v.x, 0, 32) && num(v.z, 0, 32) && Number.isInteger(v.x) && Number.isInteger(v.z)
  && num(v.rot, 0, 3) && Number.isInteger(v.rot) && (v.level === 0 || v.level === 1) && typeof v.raised === 'boolean' && look(v.wall) && look(v.floor) && id(v.wallStyle) && id(v.floorStyle)
  && each(v.openings, 40, (o) => styled(defs.openings)(o) && num((o as Rec).t, 0, 32) && side((o as Rec).side) && extras(o as Rec, 'def look t side')) && extras(v, 'id def x z rot level raised wall floor floorStyle wallStyle openings');
const item = (v: unknown, key: string): boolean => rec(v) && v.id === key && styled(defs.items)(v) && num(v.x) && num(v.y) && num(v.z) && num(v.rot) && (v.on === undefined || id(v.on)) && (v.wall === undefined || side(v.wall))
  && rec(v.at) && (((v.at.kind === 'deck' || v.at.kind === 'roof') && v.at.id === undefined) || (v.at.kind === 'room' && id(v.at.id))) && extras(v.at, 'kind id') && extras(v, 'id def look at x y z rot on wall');
const access = (v: unknown, key: string): boolean => rec(v) && v.id === key && (v.kind === 'steps' || v.kind === 'ramp' || v.kind === 'hoist') && look(v.look) && num(v.x) && num(v.z) && side(v.dir) && num(v.width, 0.3, 6)
  && (v.legs === undefined || list(v.legs, 8, (l) => rec(l) && num(l.length, 0.1, 20) && (l.turn === -1 || l.turn === 0 || l.turn === 1) && extras(l, 'length turn')))
  && (v.rail === undefined || typeof v.rail === 'boolean') && (v.kind !== 'ramp' || Array.isArray(v.legs)) && extras(v, 'id kind look x z dir width legs rail');
const exterior = (v: unknown): boolean => rec(v) && style(defs.roofs)(v.roof) && style(defs.porches)(v.porch) && style(defs.sidings)(v.siding) && style(defs.railings)(v.railing) && id(v.deck)
  && [v.roofLook, v.porchLook, v.sidingLook, v.deckLook, v.hullLook, v.railingLook, v.flagLook].every(look)
  && extras(v, 'roof roofLook porch porchLook siding sidingLook deck deckLook hullLook railing railingLook flagLook');

export function house(v: unknown): boolean {
  if (!rec(v) || !id(v.id) || !text(v.name) || v.owner !== 'guest' || !id(v.berth) || !rec(v.raft) || !num(v.raft.w, 4, 16) || !num(v.raft.d, 4, 14) || !num(v.raft.maxRooms, 1, 12)) return false;
  if (!each(v.rooms, 14, room) || !each(v.items, 900, item) || !each(v.access, 24, access) || !exterior(v.exterior) || !extras(v, 'id name raft rooms items access exterior berth owner') || !extras(v.raft, 'w d maxRooms')) return false;
  // Things must stand in rooms, and on things, that are really there.
  const rooms = v.rooms as Rec, items = v.items as Rec;
  type Placed = { at: { kind: string; id: string }; on?: string };
  return (Object.values(items) as Placed[]).every((it) => {
    if (it.at.kind === 'room' && !Object.hasOwn(rooms, it.at.id)) return false;
    // A cup on a book on a table. Never round in a ring.
    let deep = 0;
    for (let q: Placed | undefined = it; q?.on !== undefined; q = items[q.on] as Placed) if (!Object.hasOwn(items, q.on) || ++deep > 8) return false;
    return true;
  });
}
const outfit = (v: unknown): boolean => each(v, 12, (p) => p === undefined || styled(defs.clothing)(p));
const resident = (v: unknown, key: string): boolean => {
  if (!rec(v) || v.id !== key || !text(v.name) || !['she', 'he', 'they'].includes(v.pronouns as string) || !id(v.home)) return false;
  const b = v.body, h = v.hair;
  return rec(b) && ['height', 'weight', 'muscle', 'shoulders', 'hips', 'chest', 'freckles'].every((k) => num(b[k], -1, 2)) && ['child', 'teen', 'adult', 'elder'].includes(b.age as string) && id(b.skin) && id(b.eyes) && each(b.face, 80, (n) => num(n, -4, 4))
    && rec(h) && style(defs.hairs)(h.def) && look(h.look) && (v.beard === undefined || (rec(v.beard) && style(defs.hairs)(v.beard.def) && look(v.beard.look)))
    && list(v.aids, 6, (a) => rec(a) && style(defs.aids)(a.def) && look(a.look)) && id(v.voice) && num(v.voicePitch, -4, 4) && id(v.walk) && list(v.quirks, 6, id)
    && each(v.outfits, 8, outfit) && id(v.wearing) && each(v.needs, 6, (n) => num(n, 0, 100)) && ['rest', 'company', 'purpose'].every((k) => num((v.needs as Rec)[k], 0, 100))
    && each(v.bonds, 16, (q) => rec(q) && num(q.like, -100, 100) && num(q.love, 0, 100) && typeof q.met === 'boolean') && (v.job === undefined || text(v.job)) && (v.hobby === undefined || text(v.hobby))
    && num(v.ageDays, 0, 1e6) && text(v.tint, 32) && rec(v.spot) && num(v.spot.x) && num(v.spot.y) && num(v.spot.z) && num(v.spot.heading) && id(v.spot.house)
    && extras(v, 'id name pronouns body hair beard aids voice voicePitch walk quirks outfits wearing needs bonds home job hobby ageDays tint spot') && extras(b, 'height weight muscle shoulders hips chest age skin eyes face freckles');
};
export const prints = (v: unknown): v is GameState['prints'] => each(v, PRINTS, (p, k) => !k.startsWith('~') && rec(p) && num(p.size, 1, 256) && text(p.data, PRINT_MAX) && (p.name === undefined || text(p.name, 40)) && (p.by === undefined || text(p.by, 60)) && (p.repeat === undefined || num(p.repeat, 0.02, 4)) && (p.drop === undefined || num(p.drop, 0, 1)) && extras(p, 'size data name by repeat drop'));

/** A friend's whole doc, with every id in it belonging to them. */
export function doc(v: unknown, from: string): v is Doc {
  return rec(v) && house(v.house) && ownerOf((v.house as unknown as { id: string }).id) === from && each(v.residents, 16, (r, k) => ownerOf(k) === from && resident(r, k) && (r as { home: string }).home === (v.house as { id: string }).id) && prints(v.prints);
}
export const ops = (v: unknown): v is Op[] => list(v, 20_000, (o) => Array.isArray(o) && (o.length === 1 || o.length === 2) && Array.isArray(o[0]) && o[0].length > 0 && o[0].length < 12 && o[0].every(id));
export const recipe = (v: unknown): v is Recipe => rec(v) && id(v.id) && text(v.name, 60) && look(v.look) && text(v.maker) && num(v.createdDay, 0, 1e6);
export const lantern = (v: unknown): v is Lantern => rec(v) && id(v.id) && id(v.by) && text(v.maker) && id(v.style) && look(v.look) && (v.floated === null || num(v.floated, 0, 1e7)) && num(v.lane, 0, 1);
export const night = (v: unknown): v is Night => rec(v) && id(v.id) && num(v.goal, 1, 1000) && num(v.neighbours, 0, 1000) && each(v.lanterns, 200, (l, k) => lantern(l) && l.id === k);

/** Two games can only share houses if they know the same sofas. */
export const catalogueKey = (): number => hash(Object.values(defs).flatMap((r) => (r && typeof r === 'object' && 'all' in r && 'name' in r ? [`${r.name}:`, ...(r.all() as { id: string }[]).map((d) => d.id).sort()] : [])).join('|'));
