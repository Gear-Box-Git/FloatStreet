/** What people learn, what comes of it, and what they say about their day. */
import type { Id, Look } from '@/core/types';
import { newId } from '@/core/util';
import { clothing, hobbies, items, jobs, type HobbyDef, type JobDef } from '@/data/defs';
import { quests } from '@/quests/contracts';
import { resident, type Ctx, type Mind } from '@/sim/mind';
import { isForeign } from '@/net/doc';
import { employable, HOBBY_DAY, HOBBY_STEPS, hobbyOf, JOB_STEPS, rankAt, suitedBy, xpOf } from './rules';

/** Movements that are practice wherever they are done. Hammering might be anything, so that has to be said. */
const PLAIN = new Set(['paint', 'fish', 'tune', 'gaze', 'swim', 'knit', 'read', 'garden']);

export class Crafts {
  private told = new Map<Id, number[]>(); private pending = new Map<Id, number>(); private today = new Map<Id, { day: number; n: number }>();

  /** Is somebody part of a favour that is under way? */
  wanted(quest: string, step: string, id: Id): boolean {
    const q = quests.find(quest);
    return !!q && (q.giver === id || !!q.visitors?.includes(id) || q.steps.find((s) => s.id === step)?.talk?.with === id);
  }
  /** One they have not told lately. */
  tale(c: Ctx, id: Id, job: JobDef): string {
    const told = this.told.get(id) ?? [], fresh = job.tales.map((_, i) => i).filter((i) => !told.includes(i)), i = fresh[Math.floor(c.rand() * fresh.length)] ?? 0;
    this.told.set(id, [...told, i].slice(-Math.max(1, job.tales.length - 3)));
    return job.tales[i];
  }

  /* ---------- Practice ---------- */
  private practising(m: Mind, h: HobbyDef, def: string | undefined): boolean {
    const a = m.actor;
    if (m.moving || m.asleep || m.visit?.act === 'work') return false;
    if (a.using) return !!def && h.anims.includes(a.anim) && (!h.items || h.items.includes(def) || PLAIN.has(a.anim));
    return h.doing.includes(a.doing) || !!h.pastimes?.some((p) => p.doing === a.doing) || (h.anims.includes(a.anim) && PLAIN.has(a.anim));
  }
  count(c: Ctx): void {
    const s = c.game.store.state;
    for (const m of c.minds.values()) {
      const r = resident(c, m.id), h = hobbyOf(r);
      if (!r || !h) continue;
      const def = m.actor.using && m.actor.house ? s.houses[m.actor.house]?.items[m.actor.using.item]?.def : undefined;
      if (!this.practising(m, h, def)) continue;
      const t = this.today.get(m.id), n = t?.day === s.clock.day ? t.n + 1 : 1;
      this.today.set(m.id, { day: s.clock.day, n });
      if (n <= HOBBY_DAY) this.pending.set(m.id, (this.pending.get(m.id) ?? 0) + (suitedBy(r, 'hobby', h.id) ? 1.25 : 1));
    }
    // Written down now and then, not every minute.
    if (s.clock.minute % 10 || !this.pending.size) return;
    const add = [...this.pending]; this.pending.clear();
    const before = new Map(add.map(([id]) => { const h = hobbyOf(resident(c, id)); return [id, h ? rankAt(xpOf(s, id, h.id), HOBBY_STEPS) : 0]; }));
    c.game.store.dispatch('sim.write', { apply: (d) => { for (const [id, n] of add) { const h = d.residents[id]?.hobby; if (h && hobbies.has(h)) { const k = (d.crafts[id] ??= { xp: {} }); k.xp[h] = Math.round((k.xp[h] ?? 0) + n); } } } });
    for (const [id] of add) { const h = resident(c, id)?.hobby; if (h) this.ranked(c, id, 'hobby', h, before.get(id)!); }
  }

  /** If they have just moved up, say so, and give them what they made. */
  ranked(c: Ctx, id: Id, kind: 'job' | 'hobby', craft: string, before: number): void {
    const s = c.game.store.state, r = resident(c, id);
    if (!r || isForeign(id)) return;
    if (kind === 'job') {
      const job = jobs.find(craft), rank = job ? Math.min(job.ranks.length - 1, rankAt(xpOf(s, id, craft), JOB_STEPS)) : 0;
      if (job && rank > before && employable(s, r)) c.game.bus.emit('craft.rank', { resident: id, id: craft, title: job.ranks[rank].title, gift: `It comes with ${job.ranks[rank].pay} shells a day, and they get to say it out loud.` });
      return;
    }
    const h = hobbies.find(craft), rank = h ? Math.min(h.ranks.length - 1, rankAt(xpOf(s, id, craft), HOBBY_STEPS)) : 0;
    if (!h || !employable(s, r)) return;
    for (let k = before + 1; k <= rank; k++) {
      const g = h.gifts[k - 1];
      if (g) c.game.store.dispatch('sim.write', {
        apply: (d) => {
          const def = g.item ? items.find(g.item) : undefined, copy = (l: Look): Look => ({ c: [...l.c], print: l.print, shape: { ...l.shape } });
          if (def) d.storage[newId('made')] = { def: def.id, look: copy(g.look ?? def.look) };
          if (g.shells) d.shells += g.shells;
          if (g.unlock) d.unlocks[g.unlock] = true;
          if (g.recipe) d.recipes[`made.${id}.${h.id}`] ??= { id: `made.${id}.${h.id}`, name: g.recipe.name, look: copy(g.recipe.look), maker: r.name, createdDay: d.clock.day };
          if (g.wear && clothing.has(g.wear.def)) { const o = d.residents[id].outfits; (o.cold ??= JSON.parse(JSON.stringify(o.everyday ?? {})))[g.wear.layer] = { def: g.wear.def, look: copy(g.wear.look) }; }
        },
      });
      c.game.bus.emit('craft.rank', { resident: id, id: craft, title: h.ranks[k], gift: g?.says ?? null });
    }
  }
}
