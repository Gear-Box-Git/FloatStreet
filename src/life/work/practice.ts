/** Hobbies as things to do: at a piece of furniture if there is one, or anywhere with a bit of room. */
import { railGaps } from '@/build/access';
import type { HobbyDef } from '@/data/defs';
import { placeFor, potter, stationFor, useItem, usesHere } from '@/sim/acts';
import { within } from '@/sim/clock';
import { houseOf, navFor, resident, type Ctx, type Mind, type Script } from '@/sim/mind';
import { face, shift, walkTo } from '@/sim/moves';
import { JETTY_Y } from '@/world/berths';
import { hobbyOf } from './rules';

type Pastime = NonNullable<HobbyDef['pastimes']>[number];
const pick = <T,>(c: Ctx, l: T[]): T => l[Math.floor(c.rand() * l.length)];

/** Where there is no rail along the front, so it is possible to get in, and more to the point out. */
function wayIn(c: Ctx, m: Mind): { x: number; z: number } | null {
  const h = houseOf(c, m.actor.house), nav = navFor(c, m);
  if (!h || !nav || m.wheels) return null;
  for (const g of railGaps(h)) if (g.side === 's' && g.to - g.from > 0.8) { const p = { x: (g.from + g.to) / 2, z: h.raft.d - 0.5 }; if (!nav.roomAt(p.x, p.z) && nav.nearest({ ...p, y: 0 }, false, 0.3)) return p; }
  return null;
}
function* swim(c: Ctx, m: Mind, p: Pastime, at: { x: number; z: number }): Script {
  const a = m.actor, h = houseOf(c, a.house)!, dry = resident(c, m.id)!.wearing, d = h.raft.d, home = a.house;
  a.doing = 'Working up to it';
  if (!(yield* walkTo(c, m, { x: at.x, y: 0, z: at.z }))) return false;
  yield* face(m, 0);
  if (c.game.store.state.residents[m.id]?.outfits.swim && dry === 'everyday') c.game.store.dispatch('sim.write', { apply: (s) => { s.residents[m.id].wearing = 'swim'; } });
  let wet = false;
  try {
    a.anim = 'cheer';
    for (let t = 0; t < 1.1;) t += yield;
    wet = true; m.light = false;
    yield* shift(m, { x: at.x, y: -JETTY_Y, z: d + 1.3 }, 0, 0.75);
    a.anim = 'swim'; a.doing = p.doing; m.gain = { ...p.gives };
    if (p.says && c.rand() < 0.7) c.says(m.id, pick(c, p.says), 'happy');
    // Lengths along the front, turning wide at each end.
    const mid = h.raft.w / 2, rx = Math.max(2, h.raft.w / 2 - 1.5), cz = d + 3.4, start = Math.asin(Math.max(-1, Math.min(1, (at.x - mid) / rx)));
    let k = start; const end = c.now() + p.minutes * (0.8 + c.rand() * 0.4);
    const aim = (q: number) => ({ x: mid + Math.sin(q) * rx, z: cz - Math.cos(q) * 1.5 });
    const towards = function* (to: { x: number; z: number }, near: number): Script {
      for (let t = 0; t < 60;) {
        const dt = yield, dx = to.x - a.x, dz = to.z - a.z, left = Math.hypot(dx, dz); t += dt;
        if (left < near) return true;
        const want = Math.atan2(dx, dz), gap = Math.atan2(Math.sin(want - a.heading), Math.cos(want - a.heading));
        a.heading += Math.sign(gap) * Math.min(Math.abs(gap), 1.5 * dt);
        const go = Math.min(left, 0.62 * dt * (Math.abs(gap) > 1 ? 0.35 : 1));
        a.x += Math.sin(a.heading) * go; a.z += Math.cos(a.heading) * go; a.z = Math.max(d + 1.1, a.z); a.y = -JETTY_Y; if (!m.chat) a.anim = 'swim';
      }
      return false;
    };
    while (c.now() < end && a.house === home) { k += 0.5; if (!(yield* towards(aim(k), 0.6))) break; }
    m.gain = {}; a.doing = 'Getting out, with dignity';
    yield* towards({ x: at.x, z: d + 1.15 }, 0.25);
    a.anim = 'idle';
    yield* shift(m, { x: at.x, y: 0, z: at.z - 0.2 }, Math.PI, 0.9);
    wet = false; m.recent.set(p.doing, c.now());
    c.says(m.id, pick(c, ['Towel. Towel. Towel.', 'I feel marvellous. I can’t feel my feet.', 'Right. Tea.']), 'happy');
    return true;
  } finally {
    m.gain = {}; m.light = true;
    if (wet && a.house === home) Object.assign(a, { x: at.x, y: 0, z: at.z - 0.2, anim: 'idle' });
    if (dry === 'everyday' && resident(c, m.id)?.wearing === 'swim') c.game.store.dispatch('sim.write', { apply: (s) => { s.residents[m.id].wearing = 'everyday'; } });
  }
}

export function pastimes(c: Ctx, m: Mind): { score: number; go: () => Script | null }[] {
  const r = resident(c, m.id), h = hobbyOf(r);
  if (!r || !h || m.actor.house !== r.home) return [];
  const since = (k: string) => c.now() - (m.recent.get(k) ?? -1e6), tired = since('hobby') < 200 ? 16 : since('hobby') < 420 ? 6 : 0, want = 13 + (100 - r.needs.purpose) * 0.12 - tired - (r.needs.rest < 35 ? 8 : 0), out: { score: number; go: () => Script | null }[] = [];
  const note = function* (s: Script): Script { const ok = yield* s; if (ok) m.recent.set('hobby', c.now()); return ok; };
  const nav = navFor(c, m), late = c.minute() > 1290 || c.minute() < 420;
  for (const { it, use } of usesHere(c, m, (u, i) => h.anims.includes(u.anim) && !!h.items?.includes(i.def)).slice(0, 6)) {
    const box = nav?.boxes.get(it.id);
    // Nobody likes a midnight sawyer.
    if (!box || (late && use.anim === 'work-hands')) continue;
    out.push({ score: want + 2 - Math.hypot(box.x - m.actor.x, box.z - m.actor.z) * 0.2, go: () => (stationFor(c, m, nav!, box, use) ? note(useItem(c, m, it.id, use.id, { minutes: Math.min(70, use.minutes) * (0.7 + c.rand() * 0.5), doing: pick(c, h.doing) })) : null) });
  }
  for (const p of h.pastimes ?? []) {
    if (!within(c.minute(), p.from ?? 0, p.to ?? 1441)) continue;
    const score = want - (since(p.doing) < 300 ? 9 : 0);
    if (p.where === 'water') { const at = wayIn(c, m); if (at) out.push({ score: score + 2, go: () => note(swim(c, m, p, at)) }); continue; }
    const where = p.where;
    out.push({ score, go: () => { const at = placeFor(c, m, where); return at && note(potter(c, m, { ...p, where }, at)); } });
  }
  return out;
}
