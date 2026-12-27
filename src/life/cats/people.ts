/** What people do about cats: go over, crouch down, hold out a hand and wait. The cat does the rest, or doesn't. */
import type { NavPoint } from '@/sim/contracts';
import { angleTo, navFor, resident, turnGap, type Ctx, type Mind, type Script } from '@/sim/mind';
import { face, freeSpot, PACE, travel, turnTowards, wait, walkTo } from '@/sim/moves';
import { JETTY_Y } from '@/world/berths';
import { FISH } from './contracts';
import type { Herd } from './herd';
import { dry, type Puss } from './puss';

/** How far off the cat stands: by a crouching hand, by the knees of somebody in a wheelchair, and with a fish in between. */
const REACH = 0.46, KNEE = 0.7, FISH_GAP = 0.86;
const pick = <T,>(c: Ctx, l: readonly T[]): T => l[Math.floor(c.rand() * l.length)];
const FOND = ['Hello, you.', 'Who’s this, then?', 'There. Behind the ears.', 'You’re warm. Where have you been?', 'Oh, you like that.'];
const PASSED = ['Suit yourself.', 'No? All right.', 'Another time, then.'];
const CHOSEN = ['Oh. Hello. Are you staying?', 'I think this cat has made up its mind.', 'Well. That’s that settled, then.'];

/** Where they could stand to reach the cat. */
function standBy(c: Ctx, m: Mind, p: Puss): NavPoint | null {
  const cat = p.place?.from ?? p.at;
  if (p.house) return freeSpot(c, m, cat, 1.4, (x, z) => { const d = Math.hypot(x - cat.x, z - cat.z); return d > 0.5 && d < 1.35; });
  let best: NavPoint | null = null, score = Infinity;
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, x = cat.x + Math.sin(a) * 0.95, z = cat.z + Math.cos(a) * 0.95, d = m.actor.house ? 0 : Math.hypot(x - m.actor.x, z - m.actor.z); if (dry(x, z, 0.4) && d < score) { score = d; best = { x, y: JETTY_Y, z }; } }
  return best;
}
/** A bit of floor in front of them, within reach of a hand and as near the cat as can be. */
function inReach(c: Ctx, m: Mind, p: Puss, gap: number): NavPoint | null {
  const a = m.actor, nav = navFor(c, m), to = angleTo(a, p.place?.from ?? p.at);
  for (let i = 0; i < 16; i++) {
    const turn = to + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 8), q = { x: a.x + Math.sin(turn) * gap, y: a.y, z: a.z + Math.cos(turn) * gap };
    if (nav ? nav.clearance(q) >= 0 && Math.abs(nav.heightAt(q.x, q.z, nav.levelOf(a.y)) - a.y) < 0.03 && nav.openLine(a, q) : dry(q.x, q.z)) return q;
  }
  return null;
}
/** Walk over to a cat, wherever in the harbour it has got to. */
function* reach(c: Ctx, herd: Herd, m: Mind, p: Puss): Script {
  for (let tries = 0; tries < 5; tries++) {
    for (let t = 0; p.crossing && t < 15;) t += yield;
    if (!p.waits || p.waits.who === m.id) p.agree(p.attend(m), m.id, 240);
    else return false;
    if (p.house && m.actor.house !== p.house) { if (herd.adrift(p.house) || (m.actor.house && herd.adrift(m.actor.house)) || !(yield* travel(c, m, p.house, undefined, PACE.brisk))) return false; }
    const spot = standBy(c, m, p);
    if (!spot) return false;
    if (p.house) { if (!(yield* walkTo(c, m, spot, PACE.brisk))) continue; } else if (!(yield* travel(c, m, null, spot, PACE.brisk))) return false;
    if (p.house === m.actor.house) { const at = p.place?.from ?? p.at; if (Math.hypot(at.x - m.actor.x, at.z - m.actor.z) < 1.8) return true; }
  }
  return false;
}
/** Side on, so a hand can go all the way from ears to tail. */
const sideOn = (m: Mind, p: Puss): number => { const a = m.actor.heading; return Math.abs(turnGap(p.heading, a + Math.PI / 2)) < Math.abs(turnGap(p.heading, a - Math.PI / 2)) ? a + Math.PI / 2 : a - Math.PI / 2; };

const missed = (c: Ctx, herd: Herd, m: Mind, p: Puss, own = false): false => { if (!own) c.game.bus.emit('toast', { text: `${resident(c, m.id)?.name ?? 'They'} can’t get to ${herd.name(p.id)} just now.` }); return false; };
export interface Fuss { /** Nobody sent them. */ own?: boolean; /** The cat has just chosen them. */ chosen?: boolean }
export function* strokeCat(c: Ctx, herd: Herd, m: Mind, p: Puss, o: Fuss = {}): Script {
  const name = herd.name(p.id), a = m.actor;
  a.doing = `Off to see ${name}`; m.light = false;
  try {
    if (!(yield* reach(c, herd, m, p))) return missed(c, herd, m, p, o.own || o.chosen);
    const q = inReach(c, m, p, m.wheels ? KNEE : REACH);
    if (!q) return missed(c, herd, m, p, o.own || o.chosen);
    if (!o.chosen && herd.wary(p, m.id)) {
      a.doing = `Holding out a hand to ${name}`; yield* face(m, angleTo(a, p.at)); yield* wait(1.6);
      p.agree(p.backAway(a), null); c.says(m.id, pick(c, PASSED)); herd.trust(p, m.id, 0.8, !o.own);
      yield* wait(1.2);
      return true;
    }
    p.agree(p.comeTo(q, () => (m.wheels ? angleTo(q, a) : sideOn(m, p))), m.id, 30);
    for (let t = 0; t < 9 && !p.ready;) { const dt = yield; t += dt; turnTowards(m, angleTo(a, q), dt); }
    if (!p.ready) return false;
    a.doing = `Making a fuss of ${name}`; a.anim = 'pet-cat'; m.gain = { company: 26, rest: 4 };
    p.agree(p.fussed(m.wheels ? 'reach' : 'stroked'), m.id, 30);
    if (o.chosen) c.says(m.id, pick(c, CHOSEN), 'love'); else if (c.rand() < (o.own ? 0.35 : 0.6)) c.says(m.id, pick(c, FOND), 'happy');
    yield* wait(o.own ? 8 : 6.5, () => { if (a.anim !== 'pet-cat') a.anim = 'pet-cat'; });
    herd.stroked(p, m.id, !!o.own);
    return true;
  } finally { m.gain = {}; m.light = true; m.recent.set('cat', c.now()); if (a.anim === 'pet-cat') a.anim = 'idle'; herd.letGo(p, m.id); }
}

export function* feedCat(c: Ctx, herd: Herd, m: Mind, p: Puss): Script {
  const name = herd.name(p.id), a = m.actor;
  a.doing = `Taking ${name} a little fish`; m.light = false;
  try {
    if (!(yield* reach(c, herd, m, p))) return missed(c, herd, m, p);
    const q = inReach(c, m, p, FISH_GAP) ?? inReach(c, m, p, REACH + 0.12);
    if (!q) return missed(c, herd, m, p);
    p.agree(p.comeTo(q, () => angleTo(q, a)), m.id, 30);
    for (let t = 0; t < 9 && !p.ready;) { const dt = yield; t += dt; turnTowards(m, angleTo(a, q), dt); }
    if (!p.ready) return false;
    if (!herd.hungry(p)) {
      // It has had enough fish for now, and says so in the usual way.
      a.doing = `Offering ${name} a fish`; p.agree(p.sniff(a), m.id, 20); yield* wait(3.2);
      c.game.bus.emit('toast', { text: `${name} has had enough fish for now. You keep the shells.` });
      return true;
    }
    if (!herd.trust(p, m.id, herd.fishWorth(p), true, FISH)) { c.game.bus.emit('toast', { text: 'You need a few more shells.' }); return false; }
    a.doing = `Watching ${name} eat`; m.gain = { company: 18, purpose: 8 };
    p.agree(p.eats(), m.id, 30);
    yield* wait(7, () => { if (a.anim === 'idle') a.anim = 'listen'; });
    herd.fed(p);
    return true;
  } finally { m.gain = {}; m.light = true; if (a.anim === 'listen') a.anim = 'idle'; herd.letGo(p, m.id); }
}

/** Standing at the edge of the deck, calling a name into the dusk. */
export function* callCat(c: Ctx, herd: Herd, m: Mind, p: Puss, at: { p: NavPoint; face?: number }): Script {
  const name = herd.name(p.id), r = resident(c, m.id);
  if (!r) return false;
  m.actor.doing = 'Having a wander';
  if (!(yield* walkTo(c, m, at.p))) return false;
  yield* face(m, at.face ?? m.actor.heading);
  m.actor.doing = `Calling for ${name}`; m.actor.anim = 'wave'; m.recent.set('call-cat', c.now());
  try {
    yield* wait(1.5); c.says(m.id, pick(c, [`${name}. Pss pss.`, `${name}? It’s getting late.`, `Has anyone seen ${name}?`]));
    yield* wait(2.5); herd.called(p, m.id); m.actor.anim = 'think'; yield* wait(8);
    return true;
  } finally { if (m.actor.anim === 'wave' || m.actor.anim === 'think') m.actor.anim = 'idle'; }
}
