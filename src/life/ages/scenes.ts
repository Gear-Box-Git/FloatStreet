/** Birthday tea, and seeing somebody off. */
import type { Id, PlacedItem } from '@/core/types';
import { goHome } from '@/sim/brain';
import { angleTo, navFor, resident, type Ctx, type Mind, type Script } from '@/sim/mind';
import { face, freeSpot, PACE, shift, travel, wait, walkTo } from '@/sim/moves';
import { STEP, type LaunchBoat } from '../work/launch';
import { voyageOf } from './rules';
import { FAREWELL, GREW, RETURNED, SUNG, THANKS, WAVED, WELCOMED } from './words';

const pick = <T,>(c: Ctx, l: T[]): T => l[Math.floor(c.rand() * l.length)];

export function tea(c: Ctx, m: Mind, guests: { m: Mind; far: boolean }[], cake: PlacedItem | undefined, grew: string | null): void {
  const house = m.actor.house!, name = resident(c, m.id)!.name, nav = navFor(c, m), box = cake?.on ? nav?.boxes.get(cake.on) : undefined, middle = box ? { x: box.x, y: box.y, z: box.z } : { x: m.actor.x, y: m.actor.y, z: m.actor.z };
  if (cake && nav && box) middle.y = nav.heightAt(box.x, box.z, nav.levelOf(box.y));
  const until = c.now() + 75, lines = [...SUNG];
  const come = function* (q: Mind, far: boolean, i: number): Script {
    q.actor.doing = q === m ? 'Pretending not to have noticed' : far ? `Off to ${name}’s birthday tea` : 'Hiding a candle';
    q.light = false; // no stopping for a chat on the way to the cake
    if (far) { if (!(yield* travel(c, q, house, undefined, PACE.brisk))) { q.light = true; return false; } c.says(q.id, `Many happy returns, ${name}.`, 'happy'); }
    const angle = (i / Math.max(2, guests.length + 1)) * Math.PI * 2, p = freeSpot(c, q, { x: middle.x + Math.sin(angle) * 1.2, y: middle.y, z: middle.z + Math.cos(angle) * 1.2 }, 2.2, (x, z) => Math.hypot(x - middle.x, z - middle.z) > 0.7);
    if (p) yield* walkTo(c, q, p);
    yield* face(q, angleTo(q.actor, middle));
    q.light = false; q.gain = { company: 26, purpose: 8 };
    try {
      let n = 0;
      while (c.now() < until + (far ? 25 : 0)) {
        q.actor.doing = q === m ? (n ? 'Having the big slice' : 'Being sung to, roughly together') : n ? 'Eating cake off a napkin' : 'Singing, roughly together';
        q.actor.anim = n ? ['eat', 'laugh', 'eat', 'talk'][(n + i) % 4] : q === m ? 'laugh' : 'cheer';
        if (q === m && n === 1) c.says(q.id, grew ? pick(c, GREW[grew] ?? THANKS) : pick(c, THANKS), 'happy'); else if (q !== m && lines.length && n === (i % 3)) c.says(q.id, lines.splice(Math.floor(c.rand() * lines.length), 1)[0], 'happy');
        n++; yield* wait(9 + c.rand() * 5);
      }
    } finally { q.light = true; q.gain = {}; q.actor.anim = 'idle'; }
    return far ? yield* goHome(c, q) : true;
  };
  const clock = c.game.store.state.clock, end = clock.day * 1440 + clock.minute + 170;
  c.start(m, come(m, false, 0));
  for (const [i, g] of guests.entries()) { if (g.far) g.m.visit = { house, until: end, act: 'birthday' }; c.start(g.m, come(g.m, g.far, i + 1)); }
}

/** Everybody walks them to the end of the jetty. If anything gets in the way, they simply set off another time. */
export function farewell(c: Ctx, m: Mind, boat: LaunchBoat, others: Mind[]): void {
  const r = resident(c, m.id)!, clock = c.game.store.state.clock, end = clock.day * 1440 + clock.minute + 240, home = m.actor.house!;
  m.visit = { house: home, until: end, act: 'voyage' };
  const see = function* (q: Mind, i: number): Script {
    q.actor.doing = `Seeing ${r.name} off`;
    yield* wait(2 + i * 2.5);
    const p = { x: 0.55 + (i % 3) * 0.75, y: STEP.y, z: STEP.z - 2.1 - Math.floor(i / 3) * 0.9 };
    if (!(yield* travel(c, q, null, p))) return false;
    yield* face(q, 0);
    q.light = false;
    try {
      let said = false;
      for (let t = 0; t < 130; t += yield) { q.actor.anim = boat.phase === 'out' ? 'wave' : 'idle'; if (boat.phase === 'out' && !said) { said = true; c.says(q.id, WAVED[i % WAVED.length], 'happy'); } if (said && boat.phase === 'gone') break; }
    } finally { q.light = true; q.actor.anim = 'idle'; }
    q.actor.doing = 'Walking back, not saying much';
    return yield* travel(c, q, resident(c, q.id)?.home || null);
  };
  const go = function* (): Script {
    let done = false;
    m.gait = 'carry';
    m.actor.doing = 'Off on a long voyage, with one bag';
    try {
      c.says(m.id, FAREWELL[0], 'happy');
      yield* wait(3);
      if (!(yield* travel(c, m, null, STEP))) return false;
      m.gait = 'walk';
      for (let t = 0; !boat.free; t += yield) if (t > 80) return false;
      boat.call(m.id, false);
      yield* face(m, Math.PI); c.says(m.id, FAREWELL[1], 'happy');
      for (let t = 0; boat.phase !== 'moored' || t < 24; t += yield) { m.actor.anim = t % 9 < 3 ? 'wave' : 'idle'; if (t > 80) return false; }
      c.says(m.id, FAREWELL[2], 'happy');
      yield* wait(3);
      const p = boat.seat(); yield* shift(m, p, p.heading, 0.9); boat.aboard = m.id; m.actor.anim = 'wave'; boat.leave();
      const out = () => (boat.phase as string) === 'out';
      for (let t = 0; out(); t += yield) m.actor.anim = t % 11 < 6 ? 'wave' : 'sit';
      c.game.store.dispatch('voyage.gone', { resident: m.id });
      // Somebody has to mind the house, and that can change while the boat is loading.
      if (voyageOf(c.game.store.state, m.id) !== 'gone') return false;
      done = true;
      c.game.bus.emit('voyage.left', { resident: m.id });
      // Out of sight, and off the map with the next minute.
      for (;;) yield;
    } finally { if (!done) { m.visit = null; if (m.actor.house === null && m.actor.z > STEP.z + 0.7) Object.assign(m.actor, { ...STEP, speed: 0 }); boat.forget(m.id); } }
  };
  c.start(m, go());
  others.forEach((q, i) => { q.visit = { house: home, until: end, act: 'farewell' }; c.start(q, see(q, i)); });
}

/**
 * Everybody at home goes down to the end of the jetty to meet the launch, and walks back with them. `due` says the
 * launch has yet to set out; without it, and with nobody in the boat, they are not coming, or are home already.
 */
export function meet(c: Ctx, id: Id, boat: LaunchBoat, others: Mind[], due: () => boolean, waiting: () => void): void {
  const name = resident(c, id)!.name, clock = c.game.store.state.clock, end = clock.day * 1440 + clock.minute + 240;
  others.forEach((q, i) => {
    const home = resident(c, q.id)!.home;
    q.visit = { house: home, until: end, act: 'farewell' };
    c.start(q, (function* (): Script {
      q.actor.doing = `Off to meet ${name}`;
      yield* wait(1 + i * 2);
      const p = { x: 0.55 + (i % 3) * 0.75, y: STEP.y, z: STEP.z - 2.1 - Math.floor(i / 3) * 0.9 };
      q.light = false; // no stopping for a chat, or they miss it
      try { if (!(yield* travel(c, q, null, p, PACE.brisk))) return false; } finally { q.light = true; }
      yield* face(q, 0);
      q.light = false; q.gain = { company: 20 };
      try {
        q.actor.doing = `Looking out for ${name}`; waiting();
        let said = false;
        while (due() || boat.booked === id) {
          const coming = boat.booked === id, ashore = c.minds.get(id)?.actor.doing === ASHORE;
          q.actor.anim = ashore ? 'cheer' : coming ? 'wave' : 'idle';
          if (ashore && !said) { said = true; c.says(q.id, WELCOMED[i % WELCOMED.length], 'happy'); }
          yield;
        }
      } finally { q.light = true; q.gain = {}; q.actor.anim = 'idle'; }
      q.actor.doing = resident(c, id)?.home === home ? `Walking ${name} home` : 'Walking back, for now';
      return yield* travel(c, q, resident(c, q.id)?.home || null);
    })());
  });
}
const ASHORE = 'Home from a long voyage';
/** In on the launch and up the jetty. They already live here again, so if anything interrupts, they simply walk in. */
export function comeAshore(c: Ctx, id: Id, boat: LaunchBoat): void {
  const m = c.appear(id, STEP), clock = c.game.store.state.clock, home = resident(c, id)!.home;
  if (!m) return;
  m.visit = { house: home, until: clock.day * 1440 + clock.minute + 240, act: 'voyage' };
  boat.call(id, true);
  const seat = boat.seat(); Object.assign(m.actor, { house: null, x: seat.x, y: seat.y, z: seat.z, heading: seat.heading, anim: 'sit' });
  const ride = (function* (): Script {
    let landed = false;
    m.actor.doing = 'Nearly home, and standing up too early';
    try {
      for (let t = 0; boat.phase === 'in'; t += yield) m.actor.anim = t % 9 < 5 ? 'wave' : 'sit';
      boat.aboard = null;
      yield* shift(m, STEP, Math.PI, 0.9);
      landed = true; m.actor.doing = ASHORE;
      c.says(id, RETURNED[0], 'happy'); m.actor.anim = 'wave';
      yield* wait(4);
      c.says(id, RETURNED[1], 'happy'); m.actor.anim = 'laugh';
      yield* wait(4);
      boat.forget(id); m.gait = 'carry';
      if (!(yield* travel(c, m, home))) return false;
      c.says(id, RETURNED[2], 'happy');
      return true;
    } finally { m.gait = 'walk'; m.visit = null; m.actor.anim = 'idle'; if (!landed) Object.assign(m.actor, { ...STEP, speed: 0 }); boat.forget(id); }
  })();
  // Into the scene at once: one that is stopped before it has begun would never let go of the launch.
  c.start(m, ride); ride.next();
}
