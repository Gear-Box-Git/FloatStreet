/** The sums behind Lantern Night. No screen, no services: the same answers on every device. */
import { drift } from '@/net';
import type { Lantern, Night } from '@/net/contracts';
import { FRIEND_BERTHS } from '@/net/contracts';
import { PEOPLE } from '@/content/people/starters';
import type { Id, Look, Resident } from '@/core/types';
import { clamp, hash, rng } from '@/core/util';
import { cloneLook, prints } from '@/data/defs';
import { hexOf } from '@/data/palette';
import { BERTHS, JETTY_Y, WALKWAYS, berthRect, MAX_RAFT, type Berth, type Walkway } from '@/world/berths';
import { lanternShapes, type Glow, type S } from './contracts';

export const SATURDAY = 5, DUSK = 18 * 60, LATE = 22 * 60 + 15, DAWN = 5 * 60;
/** How long a neighbour takes over one lantern, in seconds. The same pace `net/lantern` counts at. */
const PACE = 5;

/* ---------- Where ---------- */
/** World metres. The water is to the south, towards the camera. */
/** How far the landing takes to come down, in metres. */
export const SLOPE = 2.9;
export interface Stage { x: number; front: number; back: number; floor: number; /** Half the width in use. */ half: number; landing: { w: number; /** Its far end. */ tip: number; low: number } }
const make = (x: number, q: Walkway): Stage => ({ x, front: q.z1, back: q.z0, floor: JETTY_Y, half: 9.5, landing: { w: 3.4, tip: q.z1 + 4.6, low: 0.31 } });
const isQuay = (w: Walkway) => w.x1 - w.x0 > w.z1 - w.z0 && w.z1 - w.z0 > 4.5;
/** Open water in front of a stretch of quay, whoever may be moored there one day. */
function clear(x: number, q: Walkway, walks: Walkway[], berths: Berth[]): boolean {
  const a = { x0: x - 9.8, x1: x + 9.8, z0: q.z1 + 0.1, z1: q.z1 + 15 }, hits = (b: { x0: number; z0: number; x1: number; z1: number }) => b.x0 < a.x1 && b.x1 > a.x0 && b.z0 < a.z1 && b.z1 > a.z0;
  return x - 9 >= q.x0 && x + 9 <= q.x1 && !walks.some((w) => w !== q && hits(w)) && !berths.some((b) => hits(berthRect(b, MAX_RAFT)));
}
/**
 * Where the street gathers. With friends moored it is the free stretch of quay nearest their finger,
 * found from the harbour's plan, so every device picks the same one.
 */
export function stageFor(s: S, walks: Walkway[] = WALKWAYS, berths: Berth[] = Object.values(BERTHS)): Stage {
  const quay = walks.find((w) => w.id === 'quay') ?? walks.find(isQuay)!, usual = make(-13, quay), seats: readonly string[] = FRIEND_BERTHS;
  if (!Object.values(s.houses).some((h) => seats.includes(h.berth))) return usual;
  const theirs = berths.filter((b) => seats.includes(b.id));
  if (!theirs.length) return usual;
  const finger = theirs.reduce((n, b) => n + b.jetty.x, 0) / theirs.length;
  let best: { x: number; q: Walkway } | null = null;
  for (const q of walks.filter(isQuay)) for (let x = Math.ceil(q.x0 + 9); x <= q.x1 - 9; x++) if (clear(x, q, walks, berths) && (!best || Math.abs(x - finger) < Math.abs(best.x - finger))) best = { x, q };
  return best ? make(best.x, best.q) : usual;
}
/** Height underfoot. The landing slopes down gently enough for wheels, then lies flat just above the water. */
export function floorAt(st: Stage, x: number, z: number): number {
  if (z <= st.front || Math.abs(x - st.x) > st.landing.w / 2 + 0.1) return st.floor;
  return st.floor + (st.landing.low - st.floor) * clamp((z - st.front) / SLOPE);
}
/** Where a lantern first touches the water, off the end of the landing. */
export const launchFor = (st: Stage, lane: number): { x: number; z: number } => ({ x: st.x + (lane - 0.5) * (st.landing.w - 1.2), z: st.landing.tip + 0.42 });

export interface Afloat { x: number; z: number; y: number; turn: number }
const ease = (t: number) => { const k = clamp(t); return k * k * (3 - 2 * k); };
/**
 * `drift` turned into metres on this stretch of water, starting from wherever the lantern was set down.
 */
export function placeOf(l: Lantern, seconds: number, st: Stage, from: { x: number; z: number } = launchFor(st, l.lane), out: Afloat = { x: 0, y: 0, z: 0, turn: 0 }): Afloat {
  const t = Math.max(0, seconds - (l.floated ?? seconds)), d = drift(l, t);
  // The part of the water people can see, with a gap either side of the landing.
  const side = d.along < 0 ? -1 : 1, beside = st.landing.w / 2 + 0.55, x = st.x + side * (beside + Math.abs(d.along) * 6.4), z = st.front + 1.0 + 4.0 * (1 - Math.exp(-(d.out - 0.6) / 9)) ** 1.25;
  // Off the end first, then round the corner and in among the others.
  const k = ease(t / 24), j = 1 - k, x1 = from.x + side * 0.5, z1 = Math.max(from.z, z) + 1.5, x2 = st.x + side * (beside + 1.1), z2 = z1 - 0.3;
  const near = from.z > st.landing.tip - 0.5 && Math.abs(from.x - st.x) < beside;
  out.x = near ? j * j * j * from.x + 3 * j * j * k * x1 + 3 * j * k * k * x2 + k * k * k * x : from.x + (x - from.x) * k;
  out.z = near ? j * j * j * from.z + 3 * j * j * k * z1 + 3 * j * k * k * z2 + k * k * k * z : from.z + (z - from.z) * k;
  out.y = d.bob; out.turn = d.turn;
  return out;
}

/* ---------- The makers' own colours ---------- */
export const light = (colour: string): number => { const h = hexOf(colour), [r, g, b] = [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const apart = (a: string, b: string): number => { const f = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const p = f(hexOf(a)), q = f(hexOf(b)); return Math.hypot(...p.map((v, i) => v - q[i])); };
/** Paper from the lightest thing they wear, print from what stands out against it, frame from the darkest. */
export function coloursOf(r: Resident): Pick<Look, 'c' | 'print'> {
  const o = r.outfits[r.wearing] ?? r.outfits.everyday ?? {}, worn = [o.dress, o.top, o.coat, o.scarf, o.hat, o.legs, o.shoes].filter((p) => !!p), main = o.dress ?? o.top ?? o.coat ?? worn[0];
  const all = [...worn.map((p) => p.look.c[0]), ...worn.map((p) => p.look.c[1]), ...(r.aids[0]?.look.c.slice(0, 2) ?? [])];
  // Light has to get through it, so somebody all in navy gets cream paper and a navy pattern.
  const paper = main && light(main.look.c[0]) > 0.1 ? main.look.c[0] : all.find((c) => light(c) > 0.3) ?? 'cream';
  const print = all.find((c) => apart(c, paper) > 110) ?? (light(paper) > 0.45 ? 'brick' : 'cream');
  const frame = [...all].sort((a, b) => light(a) - light(b)).find((c) => c !== print && light(c) < 0.06) ?? 'bark';
  return { c: [paper, print, frame], print: main?.look.print && prints.has(main.look.print) ? main.look.print : null };
}
export const freshLook = (r: Resident | undefined, style: string): Look => { const def = lanternShapes.find(style), look = def ? cloneLook(def.look) : { c: ['cream', 'brick', 'bark'] as Look['c'], print: null, shape: {} }; return r ? { ...look, ...coloursOf(r) } : look; };

/* ---------- The neighbours' lanterns ---------- */
/** The street from the first night on, whoever the player has or has not met. Every device must agree on it, since it decides who made which lantern. */
export const NEIGHBOURS: Id[] = ['oda', 'finn', 'noor', 'theo', 'wren', 'pip'];
/** People from further along, who are only ever a name on a lantern. */
const FURTHER: [string, Look['c'], string | null][] = [
  ['the ferry crew', ['white', 'red', 'navy'], 'stripe'], ['the lock keeper', ['mint', 'bottle', 'bark'], null], ['the post boat', ['sun', 'red', 'soot'], 'stripe-pin'], ['the twins on Gull Row', ['sky', 'navy', 'oak'], 'gulls'],
  ['the night baker', ['cream', 'brick', 'walnut'], 'check'], ['somebody who signed it with a fish', ['lagoon', 'white', 'ink'], 'fish'], ['the chandler', ['peach', 'wine', 'bark'], 'knots'], ['the choir, in shifts', ['lilac', 'violet', 'ink'], 'stars'],
];
/** In people's hands when the night begins, set down one by one. The rest arrive on the water from either side. */
export const HANDS: { who: Id; at: number[] }[] = [{ who: 'pip', at: [34, 262] }, { who: 'wren', at: [66, 318] }, { who: 'theo', at: [108, 390] }, { who: 'noor', at: [158, 452] }, { who: 'finn', at: [212, 520] }];
const held = HANDS.length * 2;
/** Neighbour `i`'s lantern. It can be worked out from the night alone, so nothing has to be sent. */
export function neighbourLantern(night: Pick<Night, 'id' | 'neighbours'>, i: number): Lantern & { who: Id | null } {
  const r = rng(hash(`${night.id}/${i}`)), shapes = lanternShapes.all().filter((d) => !d.locked), pick = <T>(a: T[]): T => a[Math.min(a.length - 1, Math.floor(r() * a.length))];
  const hands = i < held ? HANDS[i % HANDS.length] : null, street = NEIGHBOURS;
  const who = hands ? hands.who : r() < 0.55 ? pick(street) : null, def = pick(shapes), base = cloneLook(def.look);
  const far = who ? null : pick(FURTHER), dress = who ? coloursOf(PEOPLE[who]) : { c: far![1], print: far![2] };
  const all = prints.all().filter((p) => !p.locked), print = dress.print ?? (r() < 0.4 && all.length ? pick(all).id : null);
  // Everyone makes more than one, and nobody makes the same one twice.
  const c = r() < 0.4 ? [dress.c[1], dress.c[0], dress.c[2]] as Look['c'] : [...dress.c] as Look['c'];
  if (light(c[0]) < 0.08) c[0] = 'cream';
  const shape = { ...base.shape, height: 0.25 + r() * 0.5, width: 0.3 + r() * 0.45, twist: r() < 0.25 ? 0.25 + r() * 0.5 : 0, glow: 0.3 + r() * 0.6 };
  const first = Math.floor(night.neighbours * 0.6), made = i < first ? 0 : (i - first + 1) * PACE + 0.5;
  const floated = hands ? hands.at[Math.floor(i / HANDS.length)] : i < first ? -12 - r() * 260 : made + 2;
  return { id: `${night.id}.n${i}`, by: 'street', maker: who ? PEOPLE[who].name : far![0], who, style: def.id, look: { c, print, shape }, floated, lane: r() };
}
/** Is it made yet? Lanterns people are carrying were made before anyone else got there. */
export const isMade = (night: Pick<Night, 'neighbours'>, i: number, seconds: number): boolean => i < Math.min(night.neighbours, Math.floor(night.neighbours * 0.6 + seconds / PACE));
/** Neighbours' lanterns come in on the tide from the ends of the quay, out of sight. */
export const sideOf = (st: Stage, l: Lantern): { x: number; z: number } => ({ x: st.x + (l.lane < 0.5 ? -1 : 1) * (st.half + 5), z: st.front + 1.4 + ((l.lane * 7) % 1) * 5 });

/* ---------- What the evening brings ---------- */
/** Nights after the first each open one new thing. Later ones are just nice evenings. */
export const NEWS: { night: number; key: string; kind: 'shape' | 'print' }[] = [
  { night: 2, key: 'lantern:lantern-lily', kind: 'shape' }, { night: 3, key: 'print:moons', kind: 'print' }, { night: 4, key: 'lantern:lantern-lighthouse', kind: 'shape' },
  { night: 5, key: 'print:bulbs', kind: 'print' }, { night: 6, key: 'lantern:lantern-cat', kind: 'shape' },
];
/** The keepsake for a shape, in the items registry. */
export const keepsakeOf = (style: string): string => style.replace(/^lantern-/, 'keepsake-');
export const readGlow = (s: S): Glow | null => { try { const g = JSON.parse(String(s.facts['lantern.glow'] ?? 'null')) as Glow | null; return g && typeof g.night === 'string' && Array.isArray(g.ours) ? g : null; } catch { return null; } };
export const readWishes = (s: S): Record<Id, string> => { try { const w = JSON.parse(String(s.facts['lantern.wishes'] ?? '{}')) as unknown; return w && typeof w === 'object' ? (w as Record<Id, string>) : {}; } catch { return {}; } };
/** Tonight's water can still be looked at until first light. */
export const glowing = (s: S, g: Glow | null): boolean => !!g && ((s.clock.day === g.day && s.clock.minute >= DUSK) || (s.clock.day === g.day + 1 && s.clock.minute < DAWN));
/** Is it an evening of our own, so that going home late makes sense? A guest's own clock may say Tuesday lunchtime. */
export const isOurEvening = (s: S): boolean => s.clock.day % 7 === SATURDAY && s.clock.minute >= DUSK - 60;

export const WISHES = ['Calm water', 'A long letter from home', 'Fewer gulls, or better ones', 'Somebody to dance with', 'A good year for lemons', 'That the kettle holds out', 'More evenings like this', 'A cat to choose me', 'Dry socks until spring', 'Room for one more at the table'];
export const WISH_MAX = 60;
