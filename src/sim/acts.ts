/** The things people do: use furniture, eat, sleep, talk, potter and wave. */
import type { Id, PlacedItem, Resident } from '@/core/types';
import { items as itemDefs, rooms as roomDefs, type Use } from '@/data/defs';
import type { NavPoint } from './contracts';
import { mayFallOut, meeting, rowBetween, sorry, temper } from './feelings';
import { FALLBACK_GREETINGS, GREETINGS, pairKey, PEACE, TOPICS, type Topic } from './lines';
import { angleTo, houseOf, navFor, resident, roomFor, type Chat, type Ctx, type Mind, type Script } from './mind';
import { edgeOf, face, freeSpot, PACE, shift, sidle, STEP_IN, standUp, turnTowards, wait, walkTo } from './moves';
import { fromItem, type HouseNav, type ItemBox } from './nav';
import type { Pastime } from './quirks';
import { factor } from './quirks';
import { doingWith } from './words';
import { toWorld } from './gangway';
import { isWet } from './weather';

export const seated = (use: Use): boolean => use.anim.startsWith('sit') || use.anim === 'sleep' || (use.spot.y ?? 0) > 0.1;
/** Somewhere to stand that is part of the piece, such as a shower tray. */
export const stepsIn = (use: Use): boolean => !seated(use) && (use.spot.y ?? 0) > 0.02;
/** Two houses can hold things with the same id, so the house is part of the name. */
export const slotKey = (house: Id | null, item: Id, use: string): string => `${house}:${item}:${use}`;
/** Sitting, reading and napping in one chair are different uses of the same seat, so nearby spots count as taken too. */
export function taken(c: Ctx, m: Mind, item: Id, def: string, use: Use): boolean {
  return itemDefs.find(def)?.uses?.some((u) => {
    const who = c.slots.get(slotKey(m.actor.house, item, u.id)) ?? visitorIn(c, m, item, u.id);
    return !!who && who !== m.id && Math.hypot(u.spot.x - use.spot.x, u.spot.z - use.spot.z) < 0.4;
  }) ?? false;
}

/** Friends' people are moved by their own device, so they never ask for a slot here. */
function visitorIn(c: Ctx, m: Mind, item: Id, use: string): Id | undefined {
  for (const a of c.game.actors.values()) if (a.held && a.id !== m.id && a.house === m.actor.house && a.using?.item === item && a.using.use === use) return a.id;
}

/** Is somebody right there already, say at the desk this stool belongs to? */
const occupied = (c: Ctx, m: Mind, p: NavPoint): boolean => [...c.minds.values()].some((o) => o !== m && o.actor.house === m.actor.house && Math.abs(o.actor.y - p.y) < 1 && Math.hypot(o.actor.x - p.x, o.actor.z - p.z) < 0.35);
/** Where to stand to use something, and where the use itself happens. */
export function stationFor(c: Ctx, m: Mind, nav: HouseNav, box: ItemBox, use: Use): { stand: NavPoint; at: NavPoint; face: number; sits: boolean } | null {
  const p = fromItem(box, use.spot.x, use.spot.z), floor = box.y - (c.game.store.state.houses[m.actor.house!].items[box.id]?.y ?? 0);
  const at = { x: p.x, z: p.z, y: floor }, free = roomFor(c, m);
  const here = nav.nearest(m.perch ?? m.actor, m.wheels, 1.2);
  if (!here || occupied(c, m, at)) return null;
  const area = nav.areaOf(here, m.wheels), sits = !m.wheels && (seated(use) || stepsIn(use));
  // The side they get in from: in front of the seat if there is room there.
  const front = { x: p.x + Math.sin(box.rot + use.face) * (sits ? 0.45 : 0), z: p.z + Math.cos(box.rot + use.face) * (sits ? 0.45 : 0), y: floor };
  const open = (x: number, z: number) => free(x, z) && Math.abs(nav.heightAt(x, z, nav.levelOf(floor)) - floor) < 0.1 && nav.openLine({ x, z, y: floor }, at);
  const stand = nav.nearest(front, m.wheels, m.wheels ? 1.7 : 1.5, area, open);
  if (!stand) return null;
  const turn = m.wheels || !sits ? (seated(use) ? box.rot + use.face : angleTo(stand, Math.hypot(box.x - stand.x, box.z - stand.z) > 0.2 ? box : at)) : box.rot + use.face;
  return { stand, at: sits ? { ...at, y: floor + (use.anim === 'sleep' || stepsIn(use) ? use.spot.y ?? 0 : 0) } : stand, face: turn, sits };
}

export interface UseOptions { minutes?: number; anim?: string; doing?: string; /** Said while walking there. */ going?: string; /** Nobody may stop them for a chat until it is done. */ busy?: boolean; until?: () => boolean; gives?: Use['gives'] }
export function* useItem(c: Ctx, m: Mind, item: Id, useId: string, o: UseOptions = {}): Script {
  const house = houseOf(c, m.actor.house), placed = house?.items[item], use = itemDefs.find(placed?.def ?? '')?.uses?.find((u) => u.id === useId);
  if (!house || !placed || !use || taken(c, m, item, placed.def, use)) return false;
  const key = slotKey(house.id, item, useId), me = resident(c, m.id)!;
  c.slots.set(key, m.id);
  if (o.busy) m.light = false;
  try {
    let nav = navFor(c, m)!, box = nav.boxes.get(item), st = box && stationFor(c, m, nav, box, use);
    if (!st) return false;
    m.actor.doing = o.going ?? `Off to ${use.label.charAt(0).toLowerCase()}${use.label.slice(1)}`;
    if (!(yield* walkTo(c, m, st.stand))) return false;
    // It may have been moved or packed away while they walked.
    nav = navFor(c, m)!; box = nav.boxes.get(item);
    const again = houseOf(c, m.actor.house)?.items[item];
    if (!box || !again || moved(placed, again) || occupied(c, m, st.at)) return false;
    const anim = o.anim ?? use.animFor?.(again.look.shape) ?? use.anim, settled = { using: { item, use: useId }, anim, doing: o.doing ?? doingWith(me, again, use, anim) };
    // With a table in front of the sofa they come at it from the side: edge along to the seat first, then sit.
    if (st.sits && anim !== 'sleep' && Math.hypot(st.at.x - st.stand.x, st.at.z - st.stand.z) > STEP_IN && !stepsIn(use)) {
      m.perch = { ...st.stand }; yield* sidle(m, { ...edgeOf(st.at, st.face), y: st.stand.y });
      // Somebody quicker may have sat down, or it may have been taken from under their nose.
      const here = houseOf(c, m.actor.house)?.items[item]; if (!here || moved(placed, here) || occupied(c, m, st.at)) { yield* standUp(c, m); return false; }
    }
    yield* face(m, st.face);
    // Down they go as they step back, not once they are standing in the cushions. Into bed is by way of sitting up in it.
    if (st.sits) { m.perch = { ...st.stand }; Object.assign(m.actor, settled, anim === 'sleep' ? { anim: 'sit-stretch' } : {}); yield* shift(m, st.at, st.face, anim === 'sleep' ? 1.1 : 0.7); m.claim = { x: st.stand.x, z: st.stand.z }; }
    Object.assign(m.actor, settled);
    m.gain = { ...(o.gives ?? use.gives) };
    m.light = !o.busy && anim !== 'sleep'; m.asleep = anim === 'sleep';
    for (const [a, extra] of m.fx.flatMap((f) => Object.entries(f.likes ?? {}))) if (a === anim) m.gain.purpose = (m.gain.purpose ?? 0) + extra / 2;
    const end = c.now() + (o.minutes ?? use.minutes);
    while (o.until ? !o.until() : c.now() < end) {
      yield;
      const now = houseOf(c, m.actor.house)?.items[item];
      if (!now || moved(placed, now)) break;
      if (m.actor.anim !== anim && !m.chat) m.actor.anim = anim;
    }
    m.recent.set(key, c.now()); m.recent.set(anim, c.now());
    m.gain = {};
    // Get up properly, so nobody is ever left standing on a sofa.
    if (st.sits) { m.actor.doing = 'Getting up'; yield* standUp(c, m); }
    return true;
  } finally {
    if (c.slots.get(key) === m.id) c.slots.delete(key);
    if (o.busy) m.light = true;
    m.gain = {}; m.asleep = false; m.actor.using = null;
  }
}
const moved = (a: PlacedItem, b: PlacedItem): boolean => a.x !== b.x || a.z !== b.z || a.rot !== b.rot || a.at.kind !== b.at.kind || (a.at.kind === 'room' && b.at.kind === 'room' && a.at.id !== b.at.id);

/** Every use of every item in the house they are in, with the item. */
export function usesHere(c: Ctx, m: Mind, want: (u: Use, it: PlacedItem) => boolean): { it: PlacedItem; use: Use }[] {
  const h = houseOf(c, m.actor.house);
  if (!h) return [];
  const out: { it: PlacedItem; use: Use }[] = [];
  for (const it of Object.values(h.items)) for (const use of itemDefs.find(it.def)?.uses ?? []) if (want(use, it) && !taken(c, m, it.id, it.def, use)) out.push({ it, use });
  return out;
}
export const nearestFirst = (m: Mind, nav: HouseNav | null) => (a: { it: PlacedItem }, b: { it: PlacedItem }): number => {
  const d = (it: PlacedItem) => { const q = nav?.boxes.get(it.id); return q ? Math.hypot(q.x - m.actor.x, q.z - m.actor.z) : 99; };
  return d(a.it) - d(b.it);
};

/* ---------- Pottering ---------- */
export function placeFor(c: Ctx, m: Mind, where: Pastime['where']): { p: NavPoint; face?: number } | null {
  const nav = navFor(c, m), h = houseOf(c, m.actor.house);
  if (!nav || !h) return null;
  // Plants mostly live outside, and in the rain they can see to themselves.
  if (where === 'plant' && isWet(c.game.store.state)) where = 'room';
  const { w, d } = h.raft, pick = <T,>(l: T[]): T => l[Math.floor(c.rand() * l.length)];
  for (let n = 0; n < 8; n++) {
    if (where === 'edge') {
      const front = c.rand() < 0.7, x = front ? 0.6 + c.rand() * (w - 1.2) : pick([0.4, w - 0.4]), z = front ? d - 0.4 : 0.6 + c.rand() * (d - 1.2);
      const p = freeSpot(c, m, { x, z, y: 0 }, 0.6, (px, pz) => !nav.roomAt(px, pz) && !nav.wayAt(px, pz));
      if (p) return { p, face: front ? 0 : x < 1 ? -Math.PI / 2 : Math.PI / 2 };
    } else if (where === 'plant') {
      const plant = pick(Object.values(h.items).filter((i) => itemDefs.find(i.def)?.category === 'plants' && !i.on));
      const box = plant && nav.boxes.get(plant.id), p = box && freeSpot(c, m, { x: box.x, z: box.z, y: box.y }, 1.1, (x, z) => nav.openLine({ x, z, y: 0 }, { x: box.x, z: box.z, y: 0 }));
      if (p) return { p, face: angleTo(p, box) };
      where = 'deck';
    } else {
      const floors = nav.layout.floors, f = where === 'room' && floors.length ? pick(floors) : { x: 0, z: 0, w, d, y: 0 };
      const p = freeSpot(c, m, { x: f.x + c.rand() * f.w, z: f.z + c.rand() * f.d, y: f.y }, 1, where === 'deck' ? (x, z) => !nav.roomAt(x, z) && !nav.wayAt(x, z) : undefined);
      if (p) return { p };
    }
  }
  return null;
}
export function* potter(c: Ctx, m: Mind, p: Pastime, at = placeFor(c, m, p.where)): Script {
  if (!at) return false;
  m.actor.doing = 'Having a wander'; m.light = true;
  if (!(yield* walkTo(c, m, at.p))) return false;
  yield* face(m, at.face ?? m.actor.heading + (c.rand() - 0.5) * 2);
  m.actor.anim = p.anim; m.actor.doing = p.doing; m.gain = { ...p.gives };
  try {
    if (p.says && c.rand() < 0.5) { yield* wait(3); c.says(m.id, p.says[Math.floor(c.rand() * p.says.length)]); }
    const end = c.now() + p.minutes * (0.8 + c.rand() * 0.4);
    while (c.now() < end) { yield; if (!m.chat && m.actor.anim !== p.anim) m.actor.anim = p.anim; }
    m.recent.set(p.doing, c.now());
    if (p.shells) { const n = p.shells; c.game.store.dispatch('sim.write', { apply: (s) => { if (s.residents[m.id]?.home === s.player.house) s.shells += n; } }); }
    return true;
  } finally { m.gain = {}; }
}

/* ---------- Eating and washing ---------- */
export function* eat(c: Ctx, m: Mind, meal: string): Script {
  const h = houseOf(c, m.actor.house), key = `meal:${h?.id}`;
  if (!h) return false;
  // One pot does for everybody: whoever is hungry first cooks.
  if (c.now() - (served.get(c)?.get(key) ?? -999) > 80) {
    const cook = usesHere(c, m, (u) => u.anim === 'cook').sort(nearestFirst(m, navFor(c, m)))[0];
    if (cook) {
      serve(c, key);
      yield* useItem(c, m, cook.it.id, cook.use.id, { minutes: 14, doing: `Making ${meal}` });
    }
  }
  const chairs = tableSeats(c, m);
  for (const s of chairs.slice(0, 5)) if (yield* useItem(c, m, s.it.id, s.use.id, { minutes: 20, anim: 'eat', doing: `Having ${meal}`, gives: { rest: 14, company: 6 } })) return true;
  const wet = isWet(c.game.store.state);
  return yield* potter(c, m, { doing: wet ? `Having ${meal} standing up, in the dry` : `Having ${meal} out on deck`, anim: 'eat', minutes: 10, where: wet ? 'room' : 'deck', gives: { rest: 6 } });
}
/** Chairs drawn up to a table, nearest first. */
export function tableSeats(c: Ctx, m: Mind): { it: PlacedItem; use: Use }[] {
  const h = houseOf(c, m.actor.house), nav = navFor(c, m);
  if (!h) return [];
  const tables = Object.values(h.items).filter((i) => itemDefs.find(i.def)?.category === 'tables').map((i) => nav?.boxes.get(i.id)).filter((b) => b !== undefined);
  return usesHere(c, m, (u, it) => { const b = nav?.boxes.get(it.id); return !!b && (u.anim === 'eat' || (u.anim === 'sit' && tables.some((t) => Math.hypot(t.x - b.x, t.z - b.z) < 1.4))); }).sort(nearestFirst(m, nav));
}
const served = new WeakMap<Ctx, Map<string, number>>();
const serve = (c: Ctx, key: string): void => { let s = served.get(c); if (!s) served.set(c, (s = new Map())); s.set(key, c.now()); };

export function* wash(c: Ctx, m: Mind): Script {
  const h = houseOf(c, m.actor.house);
  const list = usesHere(c, m, (u, it) => u.anim === 'wash' && (itemDefs.find(it.def)?.category === 'bathroom' || (it.at.kind === 'room' && roomDefs.find(h?.rooms[it.at.id]?.def ?? '')?.kind === 'bathroom')));
  for (const s of list.sort(() => c.rand() - 0.5).slice(0, 3)) if (yield* useItem(c, m, s.it.id, s.use.id, { minutes: Math.min(s.use.minutes, 14) })) return true;
  return false;
}
/**
 * Whose bed is whose. Children get the small ones. People who can manage the stairs sleep up them, so
 * that a guest on wheels never finds the only bed they could reach already snored in.
 */
function bedsFor(c: Ctx, m: Mind): { it: PlacedItem; use: Use }[] {
  const nav = navFor(c, m), h = houseOf(c, m.actor.house), child = resident(c, m.id)?.body.age === 'child', near = nearestFirst(m, nav);
  const odd = (it: PlacedItem) => (!!itemDefs.find(it.def)?.tags?.includes('child') !== child ? 2 : 0) + (!m.wheels && it.at.kind === 'room' && h?.rooms[it.at.id]?.level === 0 ? 1 : 0);
  return usesHere(c, m, (u) => u.anim === 'sleep').sort((a, b) => odd(a.it) - odd(b.it) || near(a, b));
}
export function* sleep(c: Ctx, m: Mind, awake: () => boolean): Script {
  const nav = navFor(c, m), beds = bedsFor(c, m);
  for (const b of beds) if (yield* useItem(c, m, b.it.id, b.use.id, { until: awake })) return true;
  const seats = usesHere(c, m, (u) => u.anim === 'sit-relax').sort(nearestFirst(m, nav));
  for (const s of seats) if (yield* useItem(c, m, s.it.id, s.use.id, { until: awake, doing: 'Nodded off in a chair', gives: { rest: 10 } })) return true;
  const at = placeFor(c, m, 'deck');
  if (at) yield* walkTo(c, m, at.p);
  m.actor.anim = 'sleep'; m.actor.doing = 'Asleep under the stars'; m.gain = { rest: 9 }; m.asleep = true; m.light = false;
  try { while (!awake()) yield; } finally { m.gain = {}; m.asleep = false; m.light = true; }
  return true;
}

/* ---------- Talking ---------- */
const chattable = (o: Mind): boolean => !o.chat && !o.asleep && !o.actor.held && o.kind === 'auto';
export const canChat = (c: Ctx, m: Mind, o: Mind): boolean => o !== m && !!o.actor.house && o.actor.house === m.actor.house && chattable(o) && o.light && (!o.script || o.v < 0.05) && !!resident(c, o.id) && !rowBetween(c.game.store.state, m.id, o.id);

export function pickTopic(c: Ctx, m: Mind, o: Mind, wanted?: string): Topic {
  const s = c.game.store.state, a = resident(c, m.id)!, b = resident(c, o.id)!, t = c.minute();
  // Sent round to put in a word for somebody else.
  if (wanted?.startsWith('peace:')) { const l = PEACE[Math.floor(c.rand() * PEACE.length)], them = resident(c, wanted.slice(6))?.name ?? 'Somebody'; return { id: 'peace', lines: l.map((x) => x.replaceAll('{them}', them)), mood: 'happy' }; }
  // Two people who are not speaking have only one thing to say to each other.
  if (rowBetween(s, a.id, b.id)) return sorry(s, a.id, b.id, () => c.rand());
  const fits = (p: Topic) => (p.quirk ? a.quirks.includes(p.quirk) : true) && (!p.who || p.who === a.id) && (!p.to || p.to === b.id) && (p.from ?? 0) <= t && t < (p.until ?? 1441) && (!p.when || p.when(s, a, b));
  const named = wanted && TOPICS.find((p) => p.id === wanted);
  if (named) return fill(c, named, a, b);
  if (c.rand() < temper(a, b) && mayFallOut(s, a, b)) { const rows = TOPICS.filter((p) => p.tiff && fits(p)); if (rows.length) return rows[Math.floor(c.rand() * rows.length)]; }
  const fit = TOPICS.filter((p) => !p.tiff && fits(p)), fresh = fit.filter((p) => c.now() - (m.recent.get(`topic:${p.id}`) ?? -9999) > 2800), from = fresh.length ? fresh : fit;
  // What only these two would say comes before what anybody might.
  const own = from.filter((p) => p.quirk || p.who || p.when), special = own.filter((p) => p.to || p.mood === 'love' || p.id.startsWith('made-up')), r = c.rand();
  const list = special.length && r < 0.4 ? special : own.length && r < 0.75 ? own : from;
  return fill(c, list[Math.floor(c.rand() * list.length)], a, b);
}
/** Puts today's names into a line. */
function fill(c: Ctx, t: Topic, a: Resident, b: Resident): Topic {
  if (!t.lines.some((l) => l.includes('{'))) return t;
  const s = c.game.store.state, cats = Object.values(s.cats ?? {}), cat = cats[Math.floor(c.rand() * cats.length)]?.name ?? 'The cat', put = (l: string) => l.replaceAll('{me}', a.name).replaceAll('{you}', b.name).replaceAll('{cat}', cat).replaceAll('{boat}', s.houses[b.home]?.name ?? 'Home');
  return { ...t, lines: t.lines.map(put) };
}

/** Stand near someone so the two can talk, facing each other. Ends with both in place. */
export function* approach(c: Ctx, m: Mind, o: Mind, pace = PACE.easy, company?: () => void): Script {
  const gap = m.wheels || o.wheels ? 1.35 : 1.05;
  for (let tries = 0; tries < 4; tries++) {
    if (o.actor.house !== m.actor.house) return false;
    const at = o.actor, nav = navFor(c, m);
    if (!nav) return false;
    let best: NavPoint | null = null, score = Infinity;
    for (let k = 0; k < 12; k++) {
      const turn = at.heading + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 6), p = { x: at.x + Math.sin(turn) * gap, z: at.z + Math.cos(turn) * gap, y: at.y };
      const s = freeSpot(c, m, p, 0.45, (x, z) => { const d = Math.hypot(x - at.x, z - at.z); return d > gap * 0.72 && d < gap * 1.5 && nav.openLine({ x, z, y: at.y }, at); });
      const cost = s ? Math.abs(turn - at.heading) + Math.hypot(s.x - m.actor.x, s.z - m.actor.z) * 0.15 : Infinity;
      if (cost < score) { score = cost; best = s; }
    }
    if (!best) return false;
    company?.();
    if (!(yield* walkTo(c, m, best, pace))) return false;
    if (Math.hypot(o.actor.x - m.actor.x, o.actor.z - m.actor.z) < gap * 1.7) { yield* face(m, angleTo(m.actor, o.actor)); return true; }
  }
  return false;
}
/** The other half of a chat: stop, turn round, and listen for as long as it goes on. */
function* attend(c: Ctx, m: Mind, chat: Chat): Script {
  const o = c.minds.get(chat.a === m.id ? chat.b : chat.a);
  yield* standUp(c, m);
  try {
    // Asked to stop while squeezing past somebody: step clear of them first.
    // Asked half way up the stairs, or half way round a table: the same.
    const nav = navFor(c, m), awkward = !!nav && nav.clearance(m.actor, m.wheels) < -0.05;
    const spot = awkward || [...c.minds.values()].some((q) => q !== m && q.actor.house === m.actor.house && Math.hypot(q.actor.x - m.actor.x, q.actor.z - m.actor.z) < 0.4) ? freeSpot(c, m, { x: m.actor.x, y: m.actor.y, z: m.actor.z }) : null;
    if (spot) yield* walkTo(c, m, spot);
    m.actor.anim = 'idle';
    for (let t = 0; !chat.over && t < 240;) { const dt = yield; t += dt; if (o && o.actor.house === m.actor.house) turnTowards(m, angleTo(m.actor, o.actor), dt, 4); }
    return true;
  } finally { chat.over = true; }
}

/** Say one topic's lines, turn and turn about. Ends early, with false, if they are parted. `still` people keep their hands and seats as they are. */
export function* exchange(c: Ctx, first: Mind, second: Mind, said: Topic, talk: { speaker: Id | null; over: boolean }, still: (m: Mind) => boolean = () => false): Script {
  for (const [i, line] of said.lines.entries()) {
    const who = i % 2 ? second : first, them = i % 2 ? first : second;
    if (talk.over || them.actor.house !== who.actor.house) return false;
    talk.speaker = who.id;
    if (!still(who)) who.actor.anim = said.tiff ? 'argue' : who.fx.some((f) => f.likes?.['talk-big']) ? 'talk-big' : 'talk';
    if (!still(them)) them.actor.anim = 'listen';
    c.says(who.id, line, said.mood);
    yield* wait(1.9 + line.length * 0.045, (dt) => { for (const [a, b] of [[first, second], [second, first]]) if (!still(a)) turnTowards(a, angleTo(a.actor, b.actor), dt, 3); });
  }
  return true;
}

export function* chat(c: Ctx, m: Mind, other: Id, topic?: string, ordered = false): Script {
  const o = c.minds.get(other);
  if (!o || o === m || o.chat || o.actor.held) return false;
  const talk: Chat = { a: m.id, b: o.id, speaker: null, over: false }, name = resident(c, o.id)!.name;
  m.actor.doing = `Going over to ${name}`;
  o.chat = talk; m.chat = talk;
  if (ordered && o.asleep) c.interrupt(o);
  // Someone sitting comfortably can talk from where they are.
  const stays = () => !!o.perch || (!!o.actor.using && o.wheels);
  try {
    let asked = false;
    const joined = () => { if (!asked && !stays() && !talk.over && o.chat === talk && o.kind === 'auto') { asked = true; c.start(o, attend(c, o, talk)); o.chat = talk; o.actor.doing = `Waiting for ${resident(c, m.id)!.name}`; } };
    if (!(yield* approach(c, m, o, PACE.easy, joined)) || talk.over) return false;
    const t = pickTopic(c, m, o, topic), fx = [m.fx, o.fx];
    m.recent.set(`topic:${t.id}`, c.now()); o.recent.set(`topic:${t.id}`, c.now());
    const seats = [m, o].map((q) => (q === o && stays() ? q.actor.anim : null)), was = o.actor.doing;
    m.actor.doing = `Chatting with ${name}`; if (!seats[1]) o.actor.doing = `Chatting with ${resident(c, m.id)!.name}`;
    m.chatGain = 20 * factor(fx[0], (f) => f.talk) * factor(fx[1], (f) => f.heard); o.chatGain = 20 * factor(fx[1], (f) => f.talk) * factor(fx[0], (f) => f.heard);
    const rounds = t.id === 'sorry' || t.id === 'peace' ? 1 : 1 + Math.round(c.rand() * 1.4);
    try {
      for (let r = 0; r < rounds; r++) {
        const first: Mind = r % 2 ? o : m, second: Mind = r % 2 ? m : o, said: Topic = r ? pickTopic(c, first, second) : t;
        if (!(yield* exchange(c, first, second, said, talk, (q) => q === o && !!seats[1]))) return true;
        if (!said.tiff && c.rand() < 0.5) { for (const q of [m, o]) if (!(q === o && seats[1])) q.actor.anim = 'laugh'; yield* wait(1.6); }
        if (said.tiff) { bond(c, first.id, second.id, -8, said.id); return true; }
      }
      const like = resident(c, m.id)!.bonds[o.id]?.like ?? 0, keen = Math.max(...[m, o].map((q) => Math.max(0, ...q.fx.map((f) => f.hugs ?? 0))));
      const back = { x: m.actor.x, z: m.actor.z, y: m.actor.y }, d = angleTo(o.actor, m.actor);
      const near = { x: o.actor.x + Math.sin(d) * 0.4, z: o.actor.z + Math.cos(d) * 0.4, y: m.actor.y }, nav = navFor(c, m);
      // They may have been called apart while they talked. Nobody is dragged across the room for a hug.
      const close = Math.hypot(o.actor.x - m.actor.x, o.actor.z - m.actor.z) < 1.9 && !stays() && !m.wheels && !o.wheels && like > 35 && (!nav || nav.clearance(near, false) > 0) && c.rand() < keen;
      if (close) {
        yield* shift(m, near, angleTo(m.actor, o.actor), 0.5);
        m.actor.anim = o.actor.anim = 'hug'; m.actor.doing = `Hugging ${name}`;
        yield* wait(2.4);
        m.actor.anim = o.actor.anim = 'idle';
        yield* shift(m, back, angleTo(back, o.actor), 0.5);
      }
      bond(c, m.id, o.id, close ? 3 : 1.5);
      return true;
    } finally {
      m.chatGain = 0; o.chatGain = 0; m.actor.anim = 'idle';
      if (seats[1]) { o.actor.anim = seats[1]; o.actor.doing = was; } else o.actor.anim = 'idle';
    }
  } finally {
    talk.over = true; m.chat = null; if (o.chat === talk) o.chat = null;
    m.recent.set('chat', c.now()); o.recent.set('chat', c.now()); m.recent.set(`with:${o.id}`, c.now()); o.recent.set(`with:${m.id}`, c.now());
  }
}
/** Friendship after a chat. A falling-out, given its cause, is remembered until they next talk it over. */
export function bond(c: Ctx, a: Id, b: Id, like: number, row?: string): void {
  const day = c.game.store.state.clock.day, seen = metOn(c, day), key = pairKey(a, b), today = seen.get(key) ?? 0;
  let turned: ReturnType<typeof meeting> = null;
  c.game.store.dispatch('sim.write', { apply: (s) => { turned = meeting(s, { a, b, like, today, ...(row === undefined ? {} : { row }) }); } });
  seen.set(key, today + 1);
  if (turned) c.game.bus.emit('bond.turned', { a, b, to: turned, why: turned === 'row' ? rowBetween(c.game.store.state, a, b)?.why ?? '' : '' });
}
const met = new WeakMap<Ctx, { day: number; pairs: Map<string, number> }>();
/** Who has met whom on a day, and how often. */
export function metOn(c: Ctx, day: number): Map<string, number> {
  let m = met.get(c);
  if (m?.day !== day) met.set(c, (m = { day, pairs: new Map() }));
  return m.pairs;
}

/* ---------- Waving ---------- */
export const greetingFor = (c: Ctx, id: Id): string => { const l = GREETINGS[id] ?? FALLBACK_GREETINGS; return l[Math.floor(c.rand() * l.length)]; };
export function worldOf(c: Ctx, m: Mind): { x: number; z: number; heading: number } {
  const h = houseOf(c, m.actor.house);
  return h ? toWorld(h, m.actor, m.actor.heading) : m.actor;
}
export function* wave(c: Ctx, m: Mind, o: Mind, speak: boolean): Script {
  const me = worldOf(c, m), them = worldOf(c, o), before = m.actor.anim;
  m.greeted.set(o.id, c.now());
  yield* face(m, angleTo(me, them) - (me.heading - m.actor.heading));
  m.actor.anim = 'wave'; m.actor.doing = `Waving to ${resident(c, o.id)?.name ?? 'someone'}`;
  if (speak) c.says(m.id, greetingFor(c, m.id), 'happy');
  yield* wait(2.4);
  // Being waved at counts for something.
  c.game.store.dispatch('sim.write', { apply: (s) => { for (const id of [m.id, o.id]) { const n = s.residents[id]?.needs; if (n) n.company = Math.min(100, n.company + 2); } } });
  m.actor.anim = before === 'wave' ? 'idle' : before;
  return true;
}
