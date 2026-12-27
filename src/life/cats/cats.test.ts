import { BoxGeometry, Group, Mesh, Ray, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import '../../../tests/support/furnish';
import { createGame } from '@/app/createGame';
import { newGame } from '@/app/newGame';
import type { GameState, Id } from '@/core/types';
import { quests } from '@/quests/contracts';
import { questsSystem } from '@/quests';
import { simSystem } from '@/sim';
import { jettyEnd, toWorld } from '@/sim/gangway';
import { navOf } from '@/sim/nav';
import type { Sim } from '@/sim/sim';
import { CATS } from '@/content/cats/cats';
import { coats } from '@/data/defs';
import { WALKWAYS } from '@/world/berths';
import { pickAlong } from '@/world/picking';
import { part } from '.';
import { CHOOSE, FISH, kindDays } from './contracts';
import type { Herd } from './herd';
import { dry } from './puss';

/** A harbour with its first troubles over, so only daily life is left. */
const settled = (): GameState => {
  const s = newGame();
  s.facts = { 'oda.fix': 'move', 'oda.home': true }; for (const r of Object.values(s.houses['oda-house'].rooms)) r.raised = false; s.houses['oda-house'].access = {}; delete s.houses['oda-house'].items['oda-house.d1'];
  s.residents.oda.needs = { rest: 70, company: 70, purpose: 70 };
  for (const q of quests.all()) s.quests[q.id] = { status: 'done', step: q.steps.at(-1)!.id, answer: q.answers[0].id, vars: {}, startedDay: 0, doneDay: 0 };
  return s;
};
async function harbour(state = settled()) {
  const game = await createGame(state, [simSystem, part, questsSystem]), herd = game.services.get('cats') as Herd, sim = game.services.get('sim') as Sim, toasts: string[] = [], chose: { cat: Id; resident: Id }[] = [];
  game.bus.on('toast', (e) => toasts.push(e.text)); game.bus.on('cat.chose', (e) => chose.push(e));
  const run = async (seconds: number, until?: () => boolean, each?: () => void) => { for (let t = 0; t < seconds; t += 0.1) { game.tick(0.1); each?.(); if (until) { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); if (until()) return true; } } await Promise.resolve(); return !until; };
  const edit = (apply: (s: GameState) => void) => game.store.dispatch('sim.write', { apply });
  return { game, herd, sim, run, edit, toasts, chose, get s() { return game.store.state; } };
}
type Harbour = Awaited<ReturnType<typeof harbour>>;
/** Why this cat is somewhere no cat should be, or nothing. */
function astray(h: Harbour): string | null {
  for (const p of h.herd.all.values()) {
    const at = `${p.id} ${p.doing} [${p.anim}] ${p.house} ${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)}`;
    if (![p.x, p.y, p.z, p.heading].every(Number.isFinite)) return `not a number: ${at}`;
    if (p.anim === 'jump') continue;
    if (!p.house) { if (!dry(p.x, p.z, 0) && !p.crossing && !Object.values(h.s.houses).some((q) => { const e = jettyEnd(q), n = navOf(q), l = toWorld(q, n.landing(false) ?? n.gangway), t = Math.max(0, Math.min(1, ((p.x - e.x) * (l.x - e.x) + (p.z - e.z) * (l.z - e.z)) / ((l.x - e.x) ** 2 + (l.z - e.z) ** 2))); return Math.hypot(p.x - e.x - (l.x - e.x) * t, p.z - e.z - (l.z - e.z) * t) < 0.8; })) return `in the water: ${at}`; continue; }
    const q = h.s.houses[p.house], nav = navOf(q);
    if (p.x < 0 || p.z < 0 || p.x > q.raft.w || p.z > q.raft.d) return `overboard: ${at}`;
    if (p.place?.from) continue;
    // On the stairs, which are neither floor nor furniture.
    if (p.y > 0.1 && p.y < 2.75 && Object.values(q.rooms).some((r) => r.level === 1)) continue;
    if (nav !== p.nav || p.stuck) continue; // the house has only just changed
    if (nav.clearance(p.at) < -0.13) return `inside the furniture: ${at}`;
    if (Math.abs(nav.heightAt(p.x, p.z, nav.levelOf(p.y)) - p.y) > 0.13) return `off the floor: ${at}`;
  }
  return null;
}

describe('the cats', () => {
  it('live several days on solid ground, sleep a lot, get about, and keep out of the way', async () => {
    const h = await harbour(), bad = new Map<string, number>(), tally = new Map<Id, { asleep: number; houses: Set<string>; draws: Set<string>; doing: Set<string>; still: number; far: number; last: string }>();
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    let trod = 0, blocks = 0, n = 0, minutes = 0;
    h.edit((s) => { s.clock.speed = 3; });
    for (const id of h.herd.all.keys()) tally.set(id, { asleep: 0, houses: new Set(), draws: new Set(), doing: new Set(), still: 0, far: 0, last: '' });
    const day = h.s.clock.day;
    while (h.s.clock.day < day + 4) {
      const was = h.s.clock.minute; h.game.tick(0.1); n++; const passed = (h.s.clock.minute - was + 1440) % 1440; minutes += passed;
      const why = astray(h); if (why) bad.set(why.split(' ')[0] + why.split(':')[0], (bad.get(why) ?? 0) + 1), bad.size < 4 && process.stdout.write(why + '\n');
      for (const p of h.herd.all.values()) {
        const t = tally.get(p.id)!; if (p.asleep) t.asleep += passed; t.houses.add(String(p.house)); if (p.place) t.draws.add(p.place.draw); t.doing.add(p.doing);
        const k = `${p.house} ${p.x.toFixed(1)} ${p.z.toFixed(1)} ${p.anim}`; if (k === t.last && !p.asleep) t.still++; else { t.last = k; t.still = 0; } t.far = Math.max(t.far, t.still);
        for (const m of h.sim.minds.values()) if (m.actor.house === p.house && !m.perch && !p.place?.from && Math.hypot(m.actor.x - p.x, m.actor.z - p.z) < 0.24 && p.waits?.who !== m.id) trod++;
        if (p.house && p.speed === 0 && !p.place?.from && p.script === null) { const g = navOf(h.s.houses[p.house]).gangway; if (Math.hypot(g.x - p.x, g.z - p.z) < 0.7) blocks++; }
      }
    }
    if (process.env.CATS) for (const [id, t] of tally) process.stdout.write(`${id} asleep ${(t.asleep / minutes).toFixed(2)} still ${t.far} houses ${[...t.houses]} draws ${[...t.draws]}\n   ${[...t.doing].join(' | ')}\n   trust ${JSON.stringify(h.s.cats[id].trust)}\n`);
    if (process.env.CATS) process.stdout.write(`trod ${trod} of ${n * 5}, blocks ${blocks} ${JSON.stringify([...bad])}\n`);
    expect([...bad.keys()]).toEqual([]);
    expect(errors.mock.calls.filter((c) => String(c[0]).includes('cat-'))).toEqual([]); errors.mockRestore();
    expect(trod / (n * 5)).toBeLessThan(0.004); expect(blocks / n).toBeLessThan(0.02);
    for (const [id, t] of tally) {
      expect(t.asleep / minutes, id).toBeGreaterThan(0.25); expect(t.asleep / minutes, id).toBeLessThan(0.85);
      expect(t.draws.size, id).toBeGreaterThan(3); expect(t.doing.size, id).toBeGreaterThan(8);
      expect(t.far, `${id} never moved`).toBeLessThan(1400);
    }
    // Now and then one of them spends all four days at home. The rest go calling.
    expect([...tally.values()].filter((t) => t.houses.size < 2).length).toBeLessThan(2);
    expect(h.chose).toEqual([]);
  }, 120_000);

  it('arrive in saves that never had any, and pick up where they were in those that did', async () => {
    const old = settled(); delete (old as Partial<GameState>).cats;
    const h = await harbour(old); expect(Object.keys(h.s.cats).sort()).toEqual(CATS.map((c) => c.id).sort());
    for (const c of Object.values(h.s.cats)) expect(coats.find(c.coat), c.coat).toBeTruthy();
    await h.run(300); h.game.bus.emit('save.before', {});
    const before = h.herd.cats(), copy = JSON.parse(JSON.stringify(h.s)) as GameState; h.game.dispose();
    const next = await harbour(copy); expect(astray(next)).toBe(null);
    for (const c of next.herd.cats()) { const was = before.find((b) => b.id === c.id)!; if (was.anim === 'jump') continue; expect(c.house, c.id).toBe(was.house); if (!Object.values(copy.cats).find((q) => q.id === c.id)!.spot.y) expect(Math.hypot(c.x - was.x, c.z - was.z), c.id).toBeLessThan(0.7); }
    await next.run(5); expect(astray(next)).toBe(null);
    // A save dropped in whole, as when a copy is loaded.
    next.game.store.replace(settled()); await next.run(1); expect(next.herd.all.size).toBe(5); expect(astray(next)).toBe(null);
  });

  it('warm to people slowly: stroking counts for less each time, fish only while they want it, and nothing is ever lost', async () => {
    const h = await harbour(); h.edit((s) => { s.clock.minute = 600; s.cats['cat-biscuit'].trust = { ellis: 12 }; });
    const p = h.herd.all.get('cat-biscuit')!, trust = () => h.s.cats['cat-biscuit'].trust.ellis ?? 0, gains: number[] = [];
    for (let i = 0; i < 3; i++) { p.fuss = 0; const was = trust(); let ok: boolean | null = null; void h.herd.pet('ellis', 'cat-biscuit').then((v) => { ok = v; }); await h.run(120, () => ok !== null); expect(ok).toBe(true); gains.push(trust() - was); await h.run(3); }
    expect(gains[0]).toBeGreaterThan(gains[1]); expect(gains[1]).toBeGreaterThan(gains[2]); expect(kindDays(h.s, 'cat-biscuit')).toBe(1);
    const shells = h.s.shells, t0 = trust(); let ok: boolean | null = null; void h.herd.feed('ellis', 'cat-biscuit').then((v) => { ok = v; }); await h.run(120, () => ok !== null);
    expect(ok).toBe(true); expect(h.s.shells).toBe(shells - FISH); expect(trust()).toBeGreaterThan(t0 + 3);
    ok = null; const t1 = trust(); void h.herd.feed('ellis', 'cat-biscuit').then((v) => { ok = v; }); await h.run(120, () => ok !== null);
    expect(h.s.shells).toBe(shells - FISH); expect(trust()).toBeLessThan(t1 + 1.5); expect(h.toasts.at(-1)).toContain('You keep the shells');
    h.edit((s) => { s.shells = 1; }); expect(await h.herd.feed('ellis', 'cat-biscuit')).toBe(false);
    expect(h.game.store.dispatch('cat.trust', { cat: 'cat-biscuit', resident: 'ellis', by: -50 }).ok).toBe(true); expect(trust()).toBeGreaterThanOrEqual(t1);
    expect(h.game.store.dispatch('cat.name', { cat: 'cat-biscuit', name: 'Rusk' }).ok).toBe(false);
    expect(h.game.store.dispatch('cat.choose', { cat: 'cat-biscuit', resident: 'ellis' }).ok).toBe(false);
  });

  it('come round in about a week when somebody is good to them, and then live there', async () => {
    const h = await harbour(), start = h.s.clock.day, cat = 'cat-barnacle'; h.edit((s) => { s.clock.speed = 3; s.shells = 500; });
    const care = [600, 1020]; let done = '';
    while (!h.chose.length && h.s.clock.day < start + 16) {
      await h.run(0.5); const { day, minute } = h.s.clock;
      for (const at of care) if (minute >= at && minute < at + 60 && done !== `${day}:${at}`) { done = `${day}:${at}`; let ok: boolean | null = null; void h.herd.pet('ellis', cat).then((v) => { ok = v; }); await h.run(90, () => ok !== null); if (at === 600) { ok = null; void h.herd.feed('ellis', cat).then((v) => { ok = v; }); await h.run(90, () => ok !== null); } }
    }
    const days = h.s.clock.day - start; if (process.env.CATS) process.stdout.write(`chosen after ${days} days ${JSON.stringify(h.chose)} ${JSON.stringify(h.s.cats[cat].trust)}\n`);
    expect(h.chose[0]).toEqual({ cat, resident: 'ellis' }); expect(days).toBeGreaterThanOrEqual(4); expect(days).toBeLessThanOrEqual(11);
    expect(h.game.store.dispatch('cat.name', { cat, name: '  Sir  Barnacle the Third of the Jetty ' }).ok).toBe(true); expect(h.s.cats[cat].name).toBe('Sir Barnacle the T');
    // It sleeps at home, and it still goes out.
    let home = 0, nights = 0, bed = 0, out = 0; const p = h.herd.all.get(cat)!;
    for (let d = 0, last = -1; d < 4;) { await h.run(0.3); const { minute, day } = h.s.clock; if (p.house !== 'home') out++; if (minute > 90 && minute < 200 && day !== last) { last = day; d++; nights++; if (p.house === 'home') home++; if (p.place?.draw === 'bed') bed++; } }
    if (process.env.CATS) process.stdout.write(`home ${home} bed ${bed} of ${nights}, out ${out}\n`);
    expect(home).toBeGreaterThanOrEqual(3); expect(bed).toBeGreaterThanOrEqual(2); expect(out).toBeGreaterThan(20);
  }, 120_000);

  it('do not choose anybody who has only been walked past, and never more than two in one house', async () => {
    const h = await harbour(), start = h.s.clock.day; h.edit((s) => { s.clock.speed = 3; });
    while (h.s.clock.day < start + 12) await h.run(5);
    if (process.env.CATS) process.stdout.write(`${JSON.stringify(Object.values(h.s.cats).map((c) => c.trust))}\n`);
    expect(h.chose.length).toBeLessThanOrEqual(1);
    h.edit((s) => { for (const c of Object.values(s.cats)) { delete c.chose; c.trust.mara = 100; s.facts[`${c.id}.days`] = 9; } });
    for (const c of Object.keys(h.s.cats)) h.game.store.dispatch('cat.choose', { cat: c, resident: 'mara' });
    expect(Object.values(h.s.cats).filter((c) => c.chose === 'mara').length).toBe(2); expect(Object.values(h.s.cats).every((c) => c.trust.mara === 100 && c.trust.mara >= CHOOSE)).toBe(true);
  }, 120_000);

  it('cope with walls going up, houses leaving, and houses being towed', async () => {
    const h = await harbour(), p = h.herd.all.get('cat-biscuit')!; h.edit((s) => { s.clock.minute = 700; });
    await h.run(40);
    // The furniture under every cat vanishes, and then comes back on top of them.
    const items = h.s.houses.home.items; h.edit((s) => { s.houses.home.items = {}; }); await h.run(4); expect(astray(h)).toBe(null);
    h.edit((s) => { s.houses.home.items = items; }); await h.run(4); expect(astray(h)).toBe(null);
    h.edit((s) => { s.houses.home.raft = { ...s.houses.home.raft }; }); await h.run(1); expect(astray(h)).toBe(null);
    // Cast off: whoever is aboard stays aboard, and nobody else gets on.
    const aboard = () => [...h.herd.all.values()].filter((q) => q.house === 'home').map((q) => q.id).sort().join(), was = (h.game.bus.emit('tow.start', { house: 'home', from: 'b1', to: 'b1' }), aboard());
    for (let i = 0; i < 240; i++) { await h.run(1); expect(astray(h)).toBe(null); expect(aboard()).toBe(was); }
    h.game.bus.emit('tow.end', { house: 'home', to: 'b1' });
    if (p.house !== 'home') await h.run(5);
    // And a house that is simply gone leaves its cats on the jetty.
    for (const q of h.herd.all.values()) { q.interrupt(); Object.assign(q, { house: 'oda-house', x: 5, y: 0, z: 10, place: null }); }
    h.edit((s) => { for (const r of Object.values(s.residents)) if (r.home === 'oda-house') delete s.residents[r.id]; delete s.houses['oda-house']; }); await h.run(1);
    for (const q of h.herd.all.values()) expect(q.house).toBe(null); expect(astray(h)).toBe(null); await h.run(60); expect(astray(h)).toBe(null);
  }, 60_000);

  it('leave friends’ houses and friends’ people alone', async () => {
    const s = settled(); s.houses['friend~h1'] = { ...s.houses['oda-house'], id: 'friend~h1', berth: 'b4' };
    const h = await harbour(s); h.edit((d) => { d.clock.speed = 3; }); const day = h.s.clock.day;
    while (h.s.clock.day < day + 2) { h.game.tick(0.1); for (const p of h.herd.all.values()) expect(p.house).not.toBe('friend~h1'); }
    expect(await h.herd.pet('friend~r1', 'cat-biscuit')).toBe(false);
    expect(h.game.store.dispatch('cat.trust', { cat: 'cat-biscuit', resident: 'friend~r1', by: 5 }).ok).toBe(false);
  }, 60_000);

  it('notice somebody on their way to the seat they are on', async () => {
    const h = await harbour(), p = h.herd.all.get('cat-biscuit')!, nav = navOf(h.s.houses.home), sofa = Object.values(h.s.houses.home.items).find((i) => i.def.startsWith('sofa'))!, box = nav.boxes.get(sofa.id)!;
    p.interrupt(); Object.assign(p, { house: 'home', x: box.x, z: box.z, y: 0.45, place: { item: sofa.id, from: { x: box.x, z: box.z + 1, y: 0 } } });
    const sim = h.game.services.get('sim') as unknown as Sim, m = sim.minds.get('ellis')!; Object.assign(m.actor, { house: 'home', x: box.x, z: box.z + 1.2, using: undefined });
    const way = () => (p as unknown as { inTheWay(): { id: Id } | null }).inTheWay(); sim.slots.clear(); expect(way()).toBe(null);
    for (const use of ['sit', 'nap', 'relax']) sim.slots.set(`home:${sofa.id}:${use}`, 'ellis');
    expect(way()?.id).toBe('ellis');
  });
  it('stay on boards wherever two walkways meet', () => { for (const w of WALKWAYS) { expect(dry((w.x0 + w.x1) / 2, (w.z0 + w.z1) / 2)).toBe(true); expect(dry(w.x0 - 0.3, w.z1 + 0.5)).toBe(false); } });

  it('can be tapped by a finger that nearly misses, and win over the sofa they are sinking into', () => {
    const cat = new Group(); cat.userData.pick = { kind: 'cat', id: 'cat-biscuit' }; cat.userData.pickHeight = 0.46; cat.position.set(0, 0.4, 0); cat.updateMatrixWorld();
    const sofa = new Mesh(new BoxGeometry(2, 0.5, 1)); sofa.userData.pick = { kind: 'item', id: 'sofa' }; sofa.position.y = 0.25; sofa.updateMatrixWorld();
    const at = (x: number) => pickAlong(new Ray(new Vector3(x, 0.6, 6), new Vector3(0, 0, -1)), [sofa, cat], 0.02)?.tag;
    expect(at(0)).toEqual({ kind: 'cat', id: 'cat-biscuit' }); expect(at(0.17)?.kind).toBe('cat'); expect(at(0.6)?.kind).not.toBe('cat');
  });
});
