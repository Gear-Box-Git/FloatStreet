/** What people choose to do when nobody has told them to do anything. */
import { isSite } from '@/build/rules';
import type { House, NeedId } from '@/core/types';
import { items as itemDefs } from '@/data/defs';
import { canChat, chat, eat, placeFor, potter, seated, sleep, slotKey, stationFor, useItem, usesHere, wash } from './acts';
import { within } from './clock';
import { jettyEnd, quayEnd } from './gangway';
import { habits, inOrder } from './habits';
import { houseOf, navFor, resident, type Ctx, type Mind, type Script } from './mind';
import { travel } from './moves';
import { navOf } from './nav';
import { NEEDS, want } from './needs';
import { EVERYDAY, factor, sleepOf, type Pastime } from './quirks';
import { isWet } from './weather';

export const bedtime = (c: Ctx, m: Mind): [number, number] => sleepOf(m.fx, resident(c, m.id)?.body.age === 'child');
const isBedtime = (c: Ctx, m: Mind): boolean => within(c.minute(), ...bedtime(c, m));
const day = (c: Ctx) => c.game.store.state.clock.day;

/** Off home, wherever that is. Neighbours from further along simply walk out of sight. */
export function* goHome(c: Ctx, m: Mind): Script {
  const home = houseOf(c, resident(c, m.id)?.home ?? null);
  m.actor.doing = 'Heading home';
  if (yield* travel(c, m, home?.id ?? null, home ? undefined : quayEnd(m.id))) { m.visit = null; if (!home) m.gone = true; return true; }
  return false;
}
/** Finn's, when his place is not their own and there is a bed there they can get to. */
export function lodging(c: Ctx, m: Mind): House | null {
  const h = houseOf(c, resident(c, 'finn')?.home ?? null), mine = resident(c, m.id)?.home;
  return h && h.id !== mine && canSleepIn(h, m.wheels) ? h : null;
}
/** Oda's nights before her front step is sorted out: along to Finn's, his second-best bunk, and home for breakfast. */
function* lodgeElsewhere(c: Ctx, m: Mind): Script {
  const host = lodging(c, m), up = () => !within(c.minute(), ...bedtime(c, m));
  m.actor.doing = 'Off to Finn’s for the night';
  if (!host) { const finn = houseOf(c, resident(c, 'finn')?.home ?? null); if (yield* travel(c, m, null, finn ? jettyEnd(finn) : quayEnd('finn'))) m.gone = true; return true; }
  if (!(yield* travel(c, m, host.id))) return false;
  yield* sleep(c, m, up);
  if (up()) { m.done.wash = day(c); yield* wash(c, m); }
  return yield* goHome(c, m);
}
const canSleepIn = (h: House, wheels: boolean): boolean => { const nav = navOf(h); return bedsOf(h).some((b) => b.at.kind !== 'room' || nav.canReach(b.at.id, wheels).ok); };
const bedsOf = (h: House) => Object.values(h.items).filter((i) => itemDefs.find(i.def)?.uses?.some((u) => u.anim === 'sleep'));
/** Can they get to a bed at home? A home with no bed at all is nobody's fault, and they make do. */
export function hasBed(c: Ctx, m: Mind, h = houseOf(c, m.actor.house)): boolean { return !h || !bedsOf(h).length || canSleepIn(h, m.wheels); }

/** Things done once a day, near enough on time: [name, from, to], in minutes of the day. */
export function chores(c: Ctx, m: Mind): [string, number, number][] {
  const up = bedtime(c, m)[1];
  return [['wash', up, up + 150], ['breakfast', up + 12, up + 180], ['lunch', 735, 850], ['supper', 1095, 1210]];
}
function chore(c: Ctx, m: Mind): Script | null {
  const t = c.minute();
  for (const [name, from, to] of chores(c, m)) {
    if (m.done[name] === day(c) || t < from || t > to) continue;
    m.done[name] = day(c);
    // Someone locked out washes and eats where they are staying.
    if (name === 'wash') { if (hasBed(c, m)) return wash(c, m); continue; }
    return eat(c, m, name);
  }
  return null;
}

export function decide(c: Ctx, m: Mind): Script | null {
  const r = resident(c, m.id), h = houseOf(c, m.actor.house);
  if (!r) return null;
  for (const b of inOrder()) { const first = b.must?.(c, m); if (first) return first; }
  const home = m.actor.house === r.home, late = isBedtime(c, m);
  if (!h) return goHome(c, m);
  if (!home) {
    const now = c.game.store.state.clock;
    // Whoever the player is steering came to a building project to look at it, so they stop a while.
    if (!m.visit && !late && m.id === c.game.store.state.player.active && isSite(c.game.store.state, h.id)) m.visit = { house: h.id, until: now.day * 1440 + now.minute + 60, act: 'look' };
    const over = !m.visit || now.day * 1440 + now.minute >= m.visit.until;
    // Already tucked in at Finn's when the game was put down.
    if (late && h.id === lodging(c, m)?.id && !hasBed(c, m, houseOf(c, r.home))) return lodgeElsewhere(c, m);
    // Somebody here with a favour to ask is about to be told to wait. They should not wander off first.
    const asking = m.visit?.act !== 'visit' && !late && c.game.store.state.facts[`visit.${m.id}`] === m.actor.house;
    if (!asking && (over || late || r.needs.rest < 25)) return goHome(c, m);
  } else {
    m.visit = null;
    if (late) { const [, up] = bedtime(c, m); return hasBed(c, m) ? sleep(c, m, () => !within(c.minute(), bedtime(c, m)[0], up)) : lodgeElsewhere(c, m); }
    const next = chore(c, m);
    if (next) return next;
  }
  return leisure(c, m);
}

const value = (r: { needs: Record<NeedId, number> }, gives: Partial<Record<NeedId, number>>, minutes: number): number =>
  NEEDS.reduce((n, k) => n + (gives[k] ?? 0) * Math.min(1, minutes / 40) * want(r.needs[k]), 0);

function leisure(c: Ctx, m: Mind): Script | null {
  const r = resident(c, m.id)!, nav = navFor(c, m), t = c.now(), since = (k: string) => t - (m.recent.get(k) ?? -1e6);
  const here = nav?.nearest(m.perch ?? m.actor, m.wheels, 1.2), area = here && nav ? nav.areaOf(here, m.wheels) : 0;
  // Nobody starts anything out on deck in the rain.
  const wet = isWet(c.game.store.state), options: { score: number; go: () => Script | null }[] = [];
  for (const { it, use } of usesHere(c, m, (u, i) => u.anim !== 'sleep' && u.anim !== 'eat' && !(u.anim === 'wash' && itemDefs.find(i.def)?.category === 'bathroom'))) {
    const box = nav?.boxes.get(it.id);
    if (!box || (wet && it.at.kind !== 'room') || (it.at.kind === 'room' && !nav!.roomReachable(it.at.id, area, m.wheels))) continue;
    const like = m.fx.reduce((n, f) => n + (f.likes?.[use.anim] ?? 0), 0), far = Math.hypot(box.x - m.actor.x, box.z - m.actor.z);
    const stale = (since(slotKey(m.actor.house, it.id, use.id)) < 240 ? 9 : 0) + (since(use.anim) < 120 ? 6 : since(use.anim) < 240 ? 2 : 0);
    // The spot somebody made for them is where they would rather be.
    const mine = m.id === 'ellis' && c.game.store.state.facts['nook.item'] === it.id;
    options.push({
      score: (mine ? (c.minute() > 1020 ? 12 : 4) : 0) + value(r, use.gives, use.minutes) + like + c.rand() * 7 - far * 0.3 - stale - (m.wheels && seated(use) ? 2 : 0),
      go: () => (nav && stationFor(c, m, nav, box, use) ? useItem(c, m, it.id, use.id, { minutes: use.minutes * (0.6 + c.rand() * 0.6), ...(mine ? { doing: 'Reading in a corner of his own', gives: { ...use.gives, purpose: 14 } } : {}) }) : null),
    });
  }
  const minute = c.minute(), add = (p: Pastime, own: boolean) => {
    if (!within(minute, p.from ?? 0, p.to ?? 1441) || (wet && (p.where === 'edge' || p.where === 'deck'))) return;
    options.push({ score: value(r, p.gives, p.minutes) + (own ? 5 : 1) + c.rand() * 7 - (since(p.doing) < 300 ? 10 : 0), go: () => { const at = placeFor(c, m, p.where); return at && potter(c, m, p, at); } });
  };
  for (const f of m.fx) for (const p of f.pastimes ?? []) add(p, true);
  for (const p of EVERYDAY) add(p, false);
  const chatty = factor(m.fx, (f) => f.chatty);
  for (const o of c.minds.values()) if (canChat(c, m, o)) {
    const guest = resident(c, o.id)!.home !== r.home ? 5 : 0;
    options.push({ score: (want(r.needs.company) * 9 + 4 + guest) * chatty + c.rand() * 7 - (since('chat') < 45 ? 14 : 0) - (since(`with:${o.id}`) < 90 ? 6 : 0), go: () => chat(c, m, o.id) });
  }
  for (const b of habits.all()) for (const o of b.may?.(c, m) ?? []) options.push({ score: o.score + c.rand() * 7, go: o.go });
  // Try the best few: one may turn out to be out of reach.
  for (const o of options.sort((a, b) => b.score - a.score).slice(0, 10)) { const s = o.go(); if (s) return s; }
  return null;
}
