import '@/content';
import { nearestSpot, itemProblem } from '@/build/rules';
import type { Game } from '@/core/game';
import { defineCommand, reject } from '@/core/store';
import type { GameState, Id, PlacedItem } from '@/core/types';
import { newId } from '@/core/util';
import { cloneLook, items } from '@/data/defs';
import { look } from '@/data/palette';
import { isForeign } from '@/net/doc';
import { goHome } from '@/sim/brain';
import { habits } from '@/sim/habits';
import type { Ctx, Mind } from '@/sim/mind';
import { shiftsOf } from '../work';
import type { LifePart } from '..';
import './contracts';
import { comeAshore, farewell, meet, tea } from './scenes';
import { AWAY, awayFor, bedFree, grow, mayAsk, NOTICE, stageAt, startDays, stretch, turn, voyageOf, voyageProblem, YEAR, yearsAt } from './rules';
import { HOMEWARD, NO_BED, POSTCARDS } from './words';

defineCommand('voyage.answer', {}, (s, a) => {
  if (voyageOf(s, a.resident) !== 'asks') return reject('That’s been settled.');
  if (!a.go) { s.facts[`voyage.${a.resident}`] = 'stays'; return; }
  const no = voyageProblem(s, a.resident);
  if (no) return reject(no);
  s.facts[`voyage.${a.resident}`] = `going:${s.clock.day}`;
});
defineCommand('voyage.gone', {}, (s, a) => {
  const r = s.residents[a.resident];
  if (voyageOf(s, a.resident) !== 'going') return reject('They’re not going anywhere.');
  const no = voyageProblem(s, a.resident);
  // Everyone else may have moved out while the bags were being packed.
  if (no) { s.facts[`voyage.${a.resident}`] = 'stays'; return; }
  const left = Object.values(s.residents).filter((o) => o.id !== r.id && o.home === s.player.house && !isForeign(o.id));
  s.facts[`voyage.${r.id}`] = `gone:${s.clock.day}`;
  s.facts[`postcards.${r.id}`] = 0;
  r.home = ''; r.spot = { house: '', x: 1, z: 15, y: 0, heading: 0 };
  if (s.player.active === r.id) s.player.active = (left.find((o) => o.body.age !== 'child') ?? left[0]).id;
  const bell = items.get('made-bell'); s.storage[newId('bell')] = { def: bell.id, look: { ...cloneLook(bell.look), c: ['sun', 'walnut', r.tint] } };
});
defineCommand('voyage.home', {}, (s, a) => {
  const r = s.residents[a.resident], h = s.houses[s.player.house];
  if (!r || voyageOf(s, a.resident) !== 'gone') return reject('They’re not away.');
  if (!bedFree(s)) return reject(`${h.name} is full.`);
  s.facts[`voyage.${r.id}`] = `home:${s.clock.day}`;
  delete s.facts[`postcards.${r.id}`]; delete s.facts[`homeward.${r.id}`];
  // No spot of their own yet, so a save made while the launch is still coming in finds them at the front door.
  r.home = h.id; r.spot = { house: '', x: 1, z: 15, y: 0, heading: 0 };
  // The rest of the day is a day off.
  s.facts['jobs.from'] = Math.max(Number(s.facts['jobs.from'] ?? -1), s.clock.day);
  for (const n of ['rest', 'company', 'purpose'] as const) r.needs[n] = Math.max(r.needs[n], 78);
  const bird = items.get('made-parrot'); s.storage[newId('parrot')] = { def: bird.id, look: cloneLook(bird.look) };
});

/** A cake on the biggest table with room for one, since there will be a crowd round it, until it has been eaten. */
const CAKE = 'birthday-cake';
function setCake(s: GameState, years: number): void {
  const h = s.houses[s.player.house], plain = JSON.parse(JSON.stringify(h)) as typeof h;
  const area = (t: PlacedItem) => { const q = items.find(t.def)?.size; return q ? q.w * q.d : 0; };
  for (const t of Object.values(plain.items).sort((a, b) => area(b) - area(a))) {
    const def = items.find(t.def);
    if (def?.category !== 'tables' || !def.top || t.on) continue;
    const it: PlacedItem = { id: CAKE, def: 'made-cake', look: look('blush', 'red', 'white', null, { layers: 0.5, lean: 0.4, candles: Math.min(1, 0.4 + years / 120) }), at: t.at, x: t.x, z: t.z, y: t.y + def.top, rot: 0, on: t.id };
    const p = itemProblem(plain, it) ? nearestSpot(plain, it, 0.6) : it;
    if (p && p.on === t.id) { h.items[CAKE] = p; return; }
  }
}
/** Only ever ours. A friend moored here may have a cake out too, and it goes by the same id. */
const clearCake = (g: Game): void => { const s = g.store.state, h = s.player.house; if (s.houses[h]?.items[CAKE]) g.store.dispatch('sim.write', { apply: (d) => { delete d.houses[h].items[CAKE]; } }); };

/** `due`: somebody whose family is on the way to the jetty, since when, and the minute their launch sets out. Not saved: it just starts again. */
let live: { game: Game; day: number; due?: { id: Id; from: number; at: number } } | null = null;
let off: (() => void)[] = [];

/** One night goes by for everybody. */
function overnight(g: Game): void {
  const s = g.store.state;
  clearCake(g);
  if (!s.settings.ageing) return;
  const grown: { id: Id; years: number; grew: string | null }[] = [];
  g.store.dispatch('sim.write', {
    apply: (d) => {
      for (const r of Object.values(d.residents)) {
        if (isForeign(r.id) || voyageOf(d, r.id) === 'gone') continue;
        // Never counted before, or somebody has changed their age in the mirror since.
        if (r.ageDays <= 0) r.ageDays = startDays(r); else if (stageAt(r.ageDays) !== r.body.age) r.ageDays = startDays(r);
        r.ageDays++;
        const to = stageAt(r.ageDays), grew = to !== r.body.age ? to : null;
        if (grew) grow(d, r, to); else stretch(d, r);
        turn(d, r, r.ageDays);
        if (r.ageDays % YEAR === 0) { const years = yearsAt(r.ageDays); (d.crafts[r.id] ??= { xp: {} }).birthday = years; grown.push({ id: r.id, years, grew }); if (r.home === d.player.house) d.facts[`birthday.${r.id}`] = `${d.clock.day}|${grew ?? ''}`; }
      }
    },
  });
  // Next door keeps its own birthdays. Growing up is news, though.
  for (const b of grown) if (b.grew && g.store.state.residents[b.id].home !== s.player.house) g.bus.emit('birthday', { resident: b.id, years: b.years, grew: b.grew });
}

/** Three in the afternoon, or as soon after as they are home and free. By dusk it is just said. */
function birthdays(c: Ctx): void {
  const g = c.game, s = g.store.state, { day, minute } = s.clock;
  for (const m of c.minds.values()) if (m.visit?.act === 'birthday' && m.actor.house === s.residents[m.id]?.home && day * 1440 + minute >= m.visit.until) m.visit = null;
  for (const [k, v] of Object.entries(s.facts)) {
    if (!k.startsWith('birthday.')) continue;
    const id = k.slice(9), [on, grew] = String(v).split('|'), r = s.residents[id], m = c.minds.get(id), over = Number(on) !== day || minute > 1170;
    if (!r || (!s.settings.ageing && !over)) { g.store.dispatch('sim.write', { apply: (d) => { delete d.facts[k]; } }); continue; }
    // The rest of the house is fetched home in good time, kept from wandering off again, and waited for a little.
    const house = over || minute < 800 ? [] : [...c.minds.values()].filter((o) => s.residents[o.id]?.home === r.home && o.kind === 'auto' && !o.actor.held && !s.facts[`visit.${o.id}`] && !shiftsOf(c)?.needed(c, o.id, minute, 960));
    const out = house.filter((o) => o.id !== id && o.actor.house !== r.home), stay = { house: r.home, until: day * 1440 + 990, act: 'birthday' };
    for (const o of house) if (!o.visit) o.visit = stay; else if (o.actor.house !== r.home && !o.chat && !['birthday', 'work', 'gathering', 'farewell', 'voyage'].includes(o.visit.act ?? '')) { o.visit = stay; c.start(o, goHome(c, o)); }
    if (out.length && minute < 930) continue;
    const ready = minute >= 900 && m && m.actor.house === r.home && m.kind === 'auto' && !m.actor.held && !m.chat && !m.asleep && g.mode.id === 'live' && !g.services.find('quests')?.talk();
    if (!ready && !over) continue;
    const years = s.crafts[id]?.birthday ?? yearsAt(r.ageDays);
    g.store.dispatch('sim.write', { apply: (d) => { delete d.facts[k]; if (ready) setCake(d, years); const n = d.residents[id].needs; n.company = Math.min(100, n.company + 15); } });
    if (ready) tea(c, m, guests(c, id), g.store.state.houses[r.home].items[CAKE], grew || null);
    g.bus.emit('birthday', { resident: id, years, grew: grew || null });
    return;
  }
}
/** Whoever is in, and the two neighbours who like them best. */
function guests(c: Ctx, id: Id): { m: Mind; far: boolean }[] {
  const s = c.game.store.state, me = s.residents[id], free = (m: Mind | undefined): m is Mind => !!m && m.kind === 'auto' && !m.actor.held && !m.chat && !m.asleep && (!m.visit || (m.visit.act === 'birthday' && m.visit.house === me.home));
  const family = [...c.minds.values()].filter((m) => m.id !== id && m.actor.house === me.home && s.residents[m.id]?.home === me.home && free(m)).map((m) => ({ m, far: false }));
  const keen = Object.values(s.residents).filter((r) => r.home !== me.home && !isForeign(r.id) && voyageOf(s, r.id) !== 'gone' && !c.absent(r.id) && !s.facts[`visit.${r.id}`] && !shiftsOf(c)?.needed(c, r.id, 880, 1020) && (!c.minds.has(r.id) || free(c.minds.get(r.id))))
    .sort((a, b) => (me.bonds[b.id]?.like ?? 0) - (me.bonds[a.id]?.like ?? 0)).slice(0, 2);
  return [...family, ...keen.flatMap((r) => { const m = c.minds.get(r.id) ?? c.appear(r.id, { x: 1.5, y: 0.62, z: -30 }); return m ? [{ m, far: true }] : []; })];
}

/** The last part of a voyage: a card to say so, everybody down to the jetty, and in on the launch. True once it has begun. */
function homeward(c: Ctx, id: Id): boolean {
  const g = c.game, s = g.store.state, { day, minute } = s.clock, now = day * 1440 + minute, key = `homeward.${id}`, on = s.facts[key], room = bedFree(s);
  if (awayFor(s, id) < AWAY - NOTICE) return false;
  const quiet = g.mode.id === 'live' && !g.services.find('quests')?.talk(), note = (v: number | string) => g.store.dispatch('sim.write', { apply: (d) => { d.facts[key] = v; } });
  // One card, two days ahead. If the house is full they say so once, and then it is up to the player.
  if (typeof on !== 'number') {
    if (minute !== 600 || !quiet || (!room && on === 'full')) return true;
    note(room ? day + NOTICE : 'full');
    g.bus.emit('postcard', { resident: id, ...(room ? HOMEWARD : NO_BED) });
    return true;
  }
  const boat = shiftsOf(c)?.boat;
  if (live!.due?.id === id) {
    // Nobody waits on a jetty all day for a launch that is busy, or for somebody whose bed has gone.
    if (!room || now > live!.due.from + 160) { live!.due = undefined; return true; }
    if (now < live!.due.at || !quiet || !boat?.free) return true;
    live!.due = undefined;
    if (!g.store.dispatch('voyage.home', { resident: id }).ok) return true;
    c.release(id); comeAshore(c, id, boat);
    g.bus.emit('voyage.back', { resident: id });
    return true;
  }
  // The last bed went after they wrote. They say so, and write again when there is one.
  if (day >= on && !room && quiet && !live!.due) { note('full'); g.bus.emit('postcard', { resident: id, ...NO_BED }); return true; }
  if (day < on || live!.due || !room || !quiet || !boat?.free || minute < 570 || minute > 1020) return true;
  // Whoever is in, or already out on the jetty. If they are all busy it can wait a while, but not past noon.
  const family = [...c.minds.values()].filter((o) => s.residents[o.id]?.home === s.player.house && (o.actor.house === s.player.house || !o.actor.house) && !o.asleep && !o.actor.held && o.kind === 'auto' && !o.visit && !o.chat && !shiftsOf(c)?.needed(c, o.id, minute, minute + 60));
  if (!family.length && minute < 720) return true;
  // It sets out once the first of them is at the end of the jetty, however far that is, and the rest are close behind.
  const due: { id: Id; from: number; at: number } = { id, from: now, at: now + (family.length ? 90 : 0) }, l = live!;
  l.due = due;
  meet(c, id, boat, family.slice(0, 5), () => l.due === due, () => { const t = g.store.state.clock; due.at = Math.min(due.at, t.day * 1440 + t.minute + 5); });
  return true;
}

function voyages(c: Ctx): void {
  const g = c.game, s = g.store.state, { day, minute } = s.clock;
  for (const k of Object.keys(s.facts)) {
    if (!k.startsWith('voyage.')) continue;
    const id = k.slice(7), how = voyageOf(s, id), m = c.minds.get(id);
    if (how === 'gone') {
      if (!s.residents[id]) continue;
      if (!c.absent(id)) c.sendAway(id, (day + 3650) * 1440, 'On a long voyage, and enjoying it');
      if (homeward(c, id)) continue;
      const since = awayFor(s, id), sent = Number(s.facts[`postcards.${id}`] ?? 0);
      // Every five days at first, and then whenever they remember.
      const due = sent < 4 ? 4 + sent * 5 : 19 + (sent - 3) * 12;
      if (minute === 600 && since >= due && g.mode.id === 'live') { const p = POSTCARDS[sent % POSTCARDS.length]; g.store.dispatch('sim.write', { apply: (d) => { d.facts[`postcards.${id}`] = sent + 1; if (sent === 1) d.recipes[`postcard.${id}`] ??= { id: `postcard.${id}`, name: 'Somewhere warm', look: look('#e8a27c', '#f3e3c3', '#2f8f9d'), maker: d.residents[id].name, createdDay: d.clock.day }; } }); g.bus.emit('postcard', { resident: id, ...p }); }
    } else if (how === 'going' && m && m.actor.house && m.visit?.act !== 'voyage' && !m.actor.held && m.kind === 'auto' && !m.asleep && minute > 420 && minute < 1230) {
      const boat = shiftsOf(c)?.boat;
      if (boat && boat.free) farewell(c, m, boat, [...c.minds.values()].filter((o) => o !== m && o.actor.house && !o.asleep && !o.actor.held && o.kind === 'auto' && !o.visit).slice(0, 4));
    }
  }
  // It is raised once, in the quiet of a morning, and never again once answered.
  if (!s.settings.ageing || minute !== 630 || g.mode.id !== 'live') return;
  const who = Object.values(s.residents).find((r) => r.home === s.player.house && !isForeign(r.id) && c.minds.has(r.id) && !shiftsOf(c)?.needed(c, r.id, 600, 720) && mayAsk(s, r));
  if (!who) return;
  g.store.dispatch('sim.write', { apply: (d) => { d.facts[`voyage.${who.id}`] = 'asks'; } });
  g.bus.emit('voyage.asks', { resident: who.id });
}

if (!habits.has('ages')) habits.add({
  id: 'ages', order: 60,
  minute(c) {
    if (live?.game !== c.game) return;
    const { day } = c.game.store.state.clock;
    if (day !== live.day) { live.day = day; overnight(c.game); }
    birthdays(c); voyages(c);
  },
});

export const part: LifePart = {
  id: 'life.ages', order: 21,
  init(game) {
    live = { game, day: game.store.state.clock.day };
    const c = game.services.get('sim') as unknown as Ctx;
    const again = () => { if (live?.game === game) { live.day = game.store.state.clock.day; live.due = undefined; for (const k of Object.keys(game.store.state.facts)) if (k.startsWith('voyage.') && voyageOf(game.store.state, k.slice(7)) === 'gone') c.sendAway(k.slice(7), (live.day + 3650) * 1440, 'On a long voyage, and enjoying it'); } };
    again();
    off = [game.store.subscribe((_, ch) => { if (ch.type === 'replace') again(); }), game.bus.on('game.loaded', again)];
  },
  dispose() { off.forEach((f) => f()); off = []; live = null; },
};
