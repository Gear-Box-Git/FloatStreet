import { describe, expect, it, vi } from 'vitest';
import { play, type Play } from '../../tests/support/play';
import { newGame } from '@/app/newGame';
import { look } from '@/data/palette';
import type { GameState, Id } from '@/core/types';
import { quests } from '@/quests/contracts';
import { dayName, tideName, timeText } from './clock';
import { navOf } from './nav';
import { QUIRKS } from './quirks';
import { quirks } from '@/data/defs';
import { colourWord } from './words';

/** Everything already asked and answered, so only daily life is left. */
const settled = (fix: 'ramp' | 'hoist' | 'move', facts: Record<string, string> = {}): GameState => {
  const s = newGame(), h = s.houses['oda-house'];
  if (fix === 'ramp') h.access = { up: { id: 'up', kind: 'ramp', look: look('coral'), x: 5.8, z: 7, dir: 's', width: 1, legs: [{ length: 1.2, turn: 0 }, { length: 4.4, turn: -1 }] } };
  if (fix === 'hoist') h.access = { up: { id: 'up', kind: 'hoist', look: look('sun'), x: 5.8, z: 7, dir: 's', width: 1.3 } };
  if (fix === 'move') { h.access = {}; for (const r of Object.values(h.rooms)) r.raised = false; }
  delete h.items['oda-house.d1'];
  s.residents.oda.needs = { rest: 70, company: 70, purpose: 70 };
  s.facts = { 'oda.fix': fix, 'oda.home': true, ...facts };
  for (const q of quests.all()) s.quests[q.id] = { status: 'done', step: q.steps.at(-1)!.id, answer: q.answers[0].id, vars: {}, startedDay: 0, doneDay: 0 };
  return s;
};
const at = (p: Play, id: Id) => p.game.actors.get(id);

describe('time', () => {
  it('names the tides and days', () => {
    expect([0, 320, 500, 700, 800, 1000, 1150, 1300, 1439].map(tideName)).toEqual(['deep night', 'first light', 'early tide', 'mid tide', 'high tide', 'late tide', 'dusk', 'lamplight', 'lamplight']);
    expect(timeText({ day: 5, minute: 1000 })).toBe('Saturday, late tide'); expect(dayName(7)).toBe('Monday');
  });
  it('runs a game minute a second, stops when asked, and rolls over at midnight', async () => {
    const p = await play(), hours: number[] = [], days: number[] = [];
    p.game.bus.on('hour.passed', (e) => hours.push(e.hour)); p.game.bus.on('day.started', (e) => days.push(e.day));
    await p.run(60); expect(p.s.clock.minute).toBeGreaterThanOrEqual(599); expect(p.s.clock.minute).toBeLessThanOrEqual(600);
    p.game.store.dispatch('clock.speed', { speed: 0 }); const was = { ...at(p, 'mara')! }, m = p.s.clock.minute; await p.run(5);
    expect(p.s.clock.minute).toBe(m); expect(at(p, 'mara')).toMatchObject({ x: was.x, z: was.z });
    p.edit((s) => { s.clock.minute = 1430; }); p.game.store.dispatch('clock.speed', { speed: 3 }); await p.run(5);
    expect(days).toEqual([6]); expect(hours).toContain(0); expect(p.s.clock.day).toBe(6);
    p.game.setMode('build'); const b = p.s.clock.minute; await p.run(3); expect(p.s.clock.minute).toBe(b);
  });
  it('forgets somebody the moment they move out, even in the middle of a chat', async () => {
    const p = await play(settled('ramp')), oops = vi.spyOn(console, 'error').mockImplementation(() => undefined);
void p.sim.talk('mara', 'ellis', 'kettle'); await p.run(60, () => /talk|listen/.test(at(p, 'mara')!.anim)); expect(at(p, 'mara')!.anim).toMatch(/talk|listen/);
    p.edit((s) => { delete s.residents.ellis; }); p.game.tick(0.1);
    expect(at(p, 'ellis')).toBeUndefined(); await p.run(20); expect(oops).not.toHaveBeenCalled(); oops.mockRestore();
  });
  it('minds its commands', async () => {
    const p = await play();
    expect(p.game.store.dispatch('player.active', { resident: 'ellis' }).ok).toBe(true); expect(p.s.player.active).toBe('ellis');
    expect(p.game.store.dispatch('player.active', { resident: 'oda' }).ok).toBe(false);
    p.game.store.dispatch('settings.set', { patch: { bigText: true } }); expect(p.s.settings).toMatchObject({ bigText: true, snap: true });
  });
});

describe('orders', () => {
  it('sends people where they are told, indoors, next door and on to the jetty', async () => {
    const p = await play();
    let done: boolean | null = null;
    void p.sim.goTo('mara', 'home', { x: 3.4, z: 4, y: 0 }).then((ok) => { done = ok; });
    await p.run(30, () => done !== null); expect(done).toBe(true); expect(Math.hypot(at(p, 'mara')!.x - 3.4, at(p, 'mara')!.z - 4)).toBeLessThan(1);
    done = null; void p.sim.goTo('mara', 'oda-house', { x: 8, z: 9, y: 0 }).then((ok) => { done = ok; });
    await p.run(60, () => at(p, 'mara')!.house === null); expect(at(p, 'mara')!.house).toBe(null);
    await p.run(60, () => done !== null); expect(done).toBe(true); expect(at(p, 'mara')!.house).toBe('oda-house');
    done = null; void p.sim.goTo('mara', null, { x: 1.3, z: 5, y: 0.62 }).then((ok) => { done = ok; });
    await p.run(60, () => done !== null); expect(done).toBe(true); expect(at(p, 'mara')).toMatchObject({ house: null });
    // Left alone, she makes her own way home.
    await p.run(90, () => at(p, 'mara')!.house === 'home'); expect(at(p, 'mara')!.house).toBe('home');
  });
  it('uses furniture, says what it looks like, and gives the seat back', async () => {
    const p = await play(), sofa = Object.values(p.s.houses.home.items).find((i) => i.def === 'sofa-three')!.id;
    void p.sim.use('ellis', sofa, 'seat0');
    await p.run(25, () => at(p, 'ellis')!.using !== null);
    expect(at(p, 'ellis')).toMatchObject({ using: { item: sofa, use: 'seat0' }, doing: 'Relaxing on the blue sofa' });
    let other: boolean | null = null; void p.sim.use('mara', sofa, 'seat0').then((ok) => { other = ok; });
    await p.run(20, () => other !== null); expect(other).toBe(false);
    void p.sim.goTo('ellis', 'home', { x: 7, z: 10, y: 0 }); await p.run(20);
    void p.sim.use('mara', sofa, 'seat0'); await p.run(25, () => at(p, 'mara')!.using !== null); expect(at(p, 'mara')!.using?.item).toBe(sofa);
  });
  it('sits down at a friend’s when both houses have the very same sofa, unless a friend is on it', async () => {
    const p = await play(), sofa = Object.values(p.s.houses.home.items).find((i) => i.def === 'sofa-three')!.id;
    const twin = structuredClone(p.s.houses.home); p.edit((s) => { s.houses['pal~home'] = { ...twin, id: 'pal~home', owner: 'guest', berth: 'f3' }; s.houses.home.berth = 'f1'; });
    // Ellis on the same seat at home takes nothing away from the one next door.
    void p.sim.use('ellis', sofa, 'seat0', 'home'); await p.run(25, () => at(p, 'ellis')!.using !== null);
    void p.sim.use('mara', sofa, 'seat0', 'pal~home'); await p.run(60, () => at(p, 'mara')!.using !== null);
    expect(at(p, 'mara')).toMatchObject({ house: 'pal~home', using: { item: sofa, use: 'seat0' } }); expect(at(p, 'ellis')!.house).toBe('home');
    p.game.actors.set('pal~zed', { ...at(p, 'mara')!, id: 'pal~zed', house: 'home', held: 'friend', using: { item: sofa, use: 'seat1' } });
    let ok: boolean | null = null; void p.sim.use('ellis', sofa, 'seat1', 'home').then((v) => { ok = v; });
    await p.run(20, () => ok !== null); expect(ok).toBe(false);
  });
  it('lets a new order take over from an old one, and says no when there is no way', async () => {
    const p = await play(); let first: boolean | null = null, second: boolean | null = null;
    void p.sim.goTo('mara', 'home', { x: 12, z: 4, y: 0 }).then((ok) => { first = ok; }); await p.run(1);
    void p.sim.goTo('mara', 'home', { x: 9, z: 10, y: 0 }).then((ok) => { second = ok; }); await p.run(0.2); expect(first).toBe(false);
    await p.run(20, () => second !== null); expect(second).toBe(true);
    let up: boolean | null = null; void p.sim.goTo('oda', 'oda-house', { x: 7.5, z: 5, y: 0.54 }).then((ok) => { up = ok; });
    await p.run(20, () => up !== null); expect(up).toBe(false); expect(at(p, 'oda')!.y).toBe(0);
  });
  it('has them talk, taking turns and facing each other', async () => {
    const p = await play(); let ok: boolean | null = null;
    void p.sim.talk('mara', 'ellis', 'kettle').then((r) => { ok = r; });
    const pairs: string[] = [];
    await p.run(60, () => { const [m, e] = ['mara', 'ellis'].map((i) => at(p, i)!); if (/talk|listen/.test(m.anim)) { pairs.push(`${m.anim}/${e.anim}`); } return ok !== null; });
    expect(ok).toBe(true); expect(pairs.some((x) => x.startsWith('talk'))).toBe(true); expect(pairs.some((x) => x.startsWith('listen'))).toBe(true);
    expect(p.said.filter((l) => /^(mara|ellis)/.test(l)).slice(0, 3)).toEqual(['mara: Is the kettle on?', 'ellis: It’s always on.', 'mara: That’s why I asked.']);
    expect(p.s.residents.mara.bonds.ellis.like).toBeGreaterThan(60);
  });
  it('holds people for a scene and lets them go', async () => {
    const p = await play(); p.sim.hold('mara', 'scene'); const a = at(p, 'mara')!, was = [a.x, a.z]; await p.run(20);
    expect([a.x, a.z]).toEqual(was); expect(a.held).toBe('scene'); p.sim.hold('mara', null); await p.run(60); expect(a.held).toBe(null); expect([a.x, a.z]).not.toEqual(was);
  });
});

describe('changing the house around people', () => {
  it('moves people out from under furniture and off missing seats', async () => {
    const p = await play(), a = at(p, 'mara')!;
    await p.run(0.2); p.sim.place('mara', 'home', { x: 7, z: 10.2, y: 0 }); await p.run(0.2);
    p.put('big', 'home', 'bed-double', { kind: 'deck' }, 7, 10.2); await p.run(3);
    expect(navOf(p.s.houses.home).clearance(a)).toBeGreaterThan(-0.05);
    const sofa = Object.values(p.s.houses.home.items).find((i) => i.def === 'sofa-three')!.id;
    void p.sim.use('ellis', sofa, 'seat1'); await p.run(25, () => at(p, 'ellis')!.using !== null); await p.run(2);
    p.house('home', (h) => { delete h.items[sofa]; }); await p.run(4);
    expect(at(p, 'ellis')!.using).toBe(null); expect(navOf(p.s.houses.home).clearance(at(p, 'ellis')!)).toBeGreaterThan(-0.05);
  });
  it('gets a stranded person out again', async () => {
    const p = await play(settled('ramp'));
    p.sim.place('oda', 'oda-house', { x: 7.6, z: 5.1, y: 0.54 }); await p.run(1); expect(at(p, 'oda')!.y).toBeCloseTo(0.54);
    p.house('oda-house', (h) => { h.access = {}; }); await p.run(8);
    const oda = at(p, 'oda')!; expect(oda.y).toBeCloseTo(oda.house ? 0 : 0.62); expect(p.sim.flagOf('oda-house')).toBe('waves');
  });
  it('copes with the floor going from under them', async () => {
    const p = await play(); p.sim.place('ellis', 'home', { x: 3, z: 4.4, y: 0 }); await p.run(0.5);
    p.house('home', (h) => { delete h.rooms['home.bed']; for (const i of Object.values(h.items)) if (i.at.kind === 'room' && i.at.id === 'home.bed') delete h.items[i.id]; });
    await p.run(5); expect(at(p, 'ellis')!.house).toBe('home'); expect(navOf(p.s.houses.home).clearance(at(p, 'ellis')!)).toBeGreaterThan(-0.05);
  });
});

describe('needs, flags and memory', () => {
  it('lifts everyone to a comfortable floor when the game is opened again', async () => {
    const p = await play(); p.edit((s) => { s.residents.mara.needs = { rest: 8, company: 90, purpose: 20 }; });
    p.game.bus.emit('game.loaded', { fresh: false });
    expect(p.s.residents.mara.needs).toEqual({ rest: 55, company: 90, purpose: 55 });
  });
  it('flies the right flag and says why', async () => {
    const p = await play(settled('ramp')), was: string[] = []; p.game.bus.on('flag.changed', (e) => was.push(`${e.house}:${e.to}`));
    await p.run(1.5); expect(p.sim.flagOf('home')).toBe('sun'); expect(p.sim.flagReason('home')).toBe('Mara and Ellis are doing nicely');
    p.edit((s) => { s.residents.mara.needs.company = 20; }); await p.run(1.5); expect(p.sim.flagOf('home')).toBe('waves'); expect(p.sim.flagReason('home')).toBe('Mara wants company');
    p.edit((s) => { s.residents.mara.bonds.ellis.feud = true; }); await p.run(1.5); expect(p.sim.flagOf('home')).toBe('lightning');
    p.edit((s) => { s.residents.mara.needs.company = 80; delete s.residents.mara.bonds.ellis.feud; s.residents.mara.bonds.ellis.love = 70; }); await p.run(1.5); expect(p.sim.flagOf('home')).toBe('heart');
    p.edit((s) => { s.facts['flag.home'] = 'waves:Something is up'; }); await p.run(1.5); expect(p.sim.flagReason('home')).toBe('Something is up');
    expect(was).toEqual(['home:waves', 'home:lightning', 'home:heart', 'home:waves']);
  });
  it('writes down where people are, and puts them back there', async () => {
    const p = await play(); await p.run(30); const a = at(p, 'mara')!, s = p.s.residents.mara.spot; expect(Math.hypot(a.x - s.x, a.z - s.z)).toBeLessThan(20);
    const spot = { ...s }, q = await p.reload(); expect(Math.hypot(at(q, 'mara')!.x - spot.x, at(q, 'mara')!.z - spot.z)).toBeLessThan(0.6);
  });
  it('knows two dozen quirks, each of which does something', () => {
    expect(quirks.all().length).toBeGreaterThanOrEqual(24);
    for (const q of quirks.all()) expect(Object.keys(QUIRKS[q.id] ?? {}).length, q.id).toBeGreaterThan(0);
    for (const id of Object.keys(QUIRKS)) expect(quirks.has(id), id).toBe(true);
    for (const r of Object.values(newGame().residents)) for (const q of r.quirks) expect(quirks.has(q), q).toBe(true);
    expect(colourWord('#d08a70')).toBe('pink'); expect(colourWord('mist')).toBe('blue');
  });
});

/** Lives a number of days as fast as it can, watching for anything a player would call broken. */
async function soak(p: Play, days: number) {
  const errors = vi.spyOn(console, 'error'), faults: string[] = [], did = new Map<string, Set<string>>(), low: Record<string, number> = {};
  const still = new Map<Id, { x: number; z: number; since: number; doing: string }>(), over = new Map<string, number>(), inside = new Map<Id, number>(), turns = new Map<Id, { h: number; way: number; flips: number }>();
  p.game.store.dispatch('clock.speed', { speed: 3 });
  const from = p.s.clock.day, time = () => `day ${p.s.clock.day} ${Math.floor(p.s.clock.minute / 60)}:${p.s.clock.minute % 60}`;
  let last = -1;
  while (p.s.clock.day < from + days) {
    p.game.tick(0.1);
    const now = p.s.clock.day * 1440 + p.s.clock.minute;
    for (const a of p.game.actors.values()) {
      const t = turns.get(a.id) ?? { h: a.heading, way: 0, flips: 0 }, d = a.heading - t.h, way = Math.abs(d) > 0.02 ? Math.sign(d) : 0;
      t.flips = way && t.way && way !== t.way ? t.flips + 1 : way === 0 ? Math.max(0, t.flips - 0.2) : t.flips * 0.9; t.h = a.heading; t.way = way || t.way; turns.set(a.id, t);
      if (t.flips > 5) { faults.push(`${time()} ${a.id} is twitching while ${a.doing} at ${a.house} ${a.x.toFixed(1)},${a.z.toFixed(1)}`); t.flips = 0; }
      if (![a.x, a.y, a.z, a.heading].every(Number.isFinite)) faults.push(`${a.id} is nowhere`);
    }
    if (now === last) { continue; }
    last = now;
    if (now % 5 === 0) await Promise.resolve();
    for (const r of Object.values(p.s.residents)) for (const [n, v] of Object.entries(r.needs)) low[`${r.id}.${n}`] = Math.min(low[`${r.id}.${n}`] ?? 100, v);
    const list = [...p.game.actors.values()];
    for (const a of list) {
      (did.get(a.id) ?? did.set(a.id, new Set()).get(a.id)!).add(a.doing);
      const s = still.get(a.id);
      if (!s || Math.hypot(s.x - a.x, s.z - a.z) > 0.05 || s.doing !== a.doing) still.set(a.id, { x: a.x, z: a.z, since: now, doing: a.doing });
      else if (now - s.since > (/sleep/i.test(a.doing + a.anim) ? 660 : 150)) { faults.push(`${time()} ${a.id} stuck: ${a.doing} at ${a.house} ${a.x.toFixed(1)},${a.z.toFixed(1)}`); s.since = now; }
      const climbing = a.y > 0.1 && a.y < 2.7 && Object.values(p.s.houses[a.house ?? '']?.rooms ?? {}).some((r) => r.level === 1);
      if (a.house && !a.using && !climbing && a.speed === 0 && navOf(p.s.houses[a.house]).clearance(a, a.id === 'oda') < -0.12) { const n = (inside.get(a.id) ?? 0) + 1; inside.set(a.id, n); if (n === 4) faults.push(`${time()} ${a.id} is inside something: ${a.doing} ${a.x.toFixed(2)},${a.z.toFixed(2)}`); } else inside.delete(a.id);
      for (const b of list) if (a.id < b.id && a.house === b.house) {
        const k = `${a.id}+${b.id}`, near = Math.hypot(a.x - b.x, a.z - b.z) < 0.35 && Math.abs(a.y - b.y) < 1 && a.anim !== 'hug';
        over.set(k, near ? (over.get(k) ?? 0) + 1 : 0);
        if (over.get(k) === 6) faults.push(`${time()} ${k} are standing in one spot: ${a.doing} / ${b.doing}`);
      }
    }
  }
  if (errors.mock.calls.length) faults.push(`errors: ${errors.mock.calls.slice(0, 3).map((c) => c.map(String).join(' '))}`);
  errors.mockRestore();
  return { faults, did, low };
}

describe('two weeks on the water', () => {
  for (const fix of ['ramp', 'hoist', 'move'] as const) it(`goes well with a ${fix}`, async () => {
    const p = await play(settled(fix, { 'lemon.end': 'deck', 'museum.end': 'shelf', 'party.end': 'colour', 'crumbs.end': 'floor', 'scarf.end': 'hat' })), r = await soak(p, 14);
    expect(r.faults).toEqual([]);
    for (const [who, v] of Object.entries(r.low)) expect(v, who).toBeGreaterThan(30);
    // Days are not all alike, and the player's answer goes on showing.
    for (const id of ['mara', 'ellis', 'oda']) expect(r.did.get(id)!.size, id).toBeGreaterThan(18);
    const heard = [...r.did.values()].flatMap((v) => [...v]);
    expect(heard).toContain({ ramp: 'Wheeling a cake up Oda’s ramp', hoist: 'Riding Oda’s hoist. Again.', move: 'Listening to Oda' }[fix]);
    expect(p.game.actors.size).toBeLessThanOrEqual(8);
  }, 120000);
  it('goes well before anybody has helped Oda', async () => {
    const r = await soak(await play(), 14); expect(r.faults).toEqual([]); expect(Math.min(...Object.values(r.low))).toBeGreaterThan(20);
    expect(r.did.get('oda')).toContain('Off to Finn’s for the night');
  }, 120000);
});
