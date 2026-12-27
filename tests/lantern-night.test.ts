import { afterEach, describe, expect, it } from 'vitest';
import { newGame } from '@/app/newGame';
import { createGame } from '@/app/createGame';
import type { GameState } from '@/core/types';
import { items } from '@/data/defs';
import { createLanternNight } from '@/life/lantern';
import { lanternShapes, type EveningService } from '@/life/lantern/contracts';
import { fold } from '@/life/lantern/paperwork';
import { coloursOf, HANDS, isMade, keepsakeOf, launchFor, neighbourLantern, NEWS, placeOf, readGlow, stageFor } from '@/life/lantern/rules';
import { createNetSystem } from '@/net';
import * as check from '@/net/check';
import type { LanternService } from '@/net/contracts';
import { questsSystem } from '@/quests';
import { simSystem } from '@/sim';
import { Player, World } from './support/net';

const saturday = (minute = 19 * 60, day = 5): GameState => { const s = newGame(); s.clock.day = day; s.clock.minute = minute; return s; };
class Guest extends Player {
  get ev(): EveningService { return this.game.services.get('evening'); }
  get lantern(): LanternService { return this.game.services.get('lantern'); }
  /** Make one and put it on the water, with none of the waiting. */
  floatOne(style?: string): void { this.ev.make(); if (style) this.ev.change({ style }); expect(this.ev.finish().ok).toBe(true); expect(this.ev.float()).toBe(true); for (let i = 0; i < 3; i++) { this.ev.skip(); this.game.tick(0.05); } }
}
const open: Guest[] = [];
afterEach(() => { for (const p of open.splice(0)) p.game.dispose(); });
async function person(w: World, state = saturday(), name = 'Ann', withSim = true): Promise<Guest> {
  const s = structuredClone(state); s.player.name = name;
  const game = await createGame(s, [...(withSim ? [simSystem, questsSystem] : []), createNetSystem(w.clock), createLanternNight()]);
  if (!withSim) for (const r of Object.values(s.residents)) game.actors.set(r.id, { id: r.id, house: r.spot.house, x: r.spot.x, y: r.spot.y, z: r.spot.z, heading: 0, anim: 'idle', using: null, doing: '', speed: 0, held: null });
  const p = new Guest(w, name, game); w.players.push(p); open.push(p);
  return p;
}
const alone = async (s?: GameState) => { const w = new World(); return { w, p: await person(w, s) }; };
async function moored(n: number): Promise<{ w: World; all: Guest[] }> {
  const w = new World(), all: Guest[] = [];
  for (let i = 0; i < n; i++) all.push(await person(w, saturday(), ['Ann', 'Bo', 'Cy', 'Di'][i], false));
  all[0].friends.host(); for (const p of all.slice(1)) await p.joinTo(all[0]);
  await w.run(1);
  return { w, all };
}

describe('Lantern Night: how it begins', () => {
  it('asks a new player on their first evening, and not before dusk or on a Sunday', async () => {
    expect((await alone(saturday(17 * 60))).p.ev.invite()).toBeNull();
    expect((await alone(saturday(19 * 60, 6))).p.ev.invite()).toBeNull();
    expect((await alone()).p.ev.invite()).toMatchObject({ kind: 'gathering', text: 'The street is gathering on the quay.' });
  });
  it('gathers the whole street and the household on the quay, even people nobody has met', async () => {
    const { w, p } = await alone();
    p.ev.go(); await w.run(1);
    expect(p.game.mode.id).toBe('lantern'); expect(p.ev.phase).toBe('quay');
    for (const id of ['mara', 'ellis', 'oda', 'finn', 'noor', 'theo', 'wren', 'pip']) { const a = p.game.actors.get(id)!; expect(a.house, id).toBeNull(); expect(a.z, id).toBeLessThan(-46); expect(a.z, id).toBeGreaterThan(-57.5); }
    expect(p.ev.visiting()).toHaveLength(6); expect(p.lantern.tally().made).toBeGreaterThan(20);
  });
  it('does no harm when it is missed', async () => {
    const { w, p } = await alone(saturday(23 * 60)), before = JSON.stringify(p.s.facts);
    await w.run(30, 0.1);
    expect(p.ev.phase).toBe('away'); expect(JSON.parse(before)['lantern.day']).toBeUndefined(); expect(p.s.facts['lantern.day']).toBeUndefined(); expect(Object.values(p.s.storage)).toHaveLength(0);
  });
  it('a few people wait at dusk and go home when it is late', async () => {
    const { w, p } = await alone();
    const waiting = () => [...p.game.actors.values()].filter((a) => a.doing.startsWith('Waiting on the quay'));
    await w.run(150, 0.2); expect(waiting().length).toBeGreaterThan(1); for (const a of waiting()) { expect(a.house).toBeNull(); expect(a.held).toBeNull(); }
    p.game.store.dispatch('sim.write', { apply: (s) => { s.clock.minute = 22 * 60 + 20; } }); await w.run(12, 0.1); expect(waiting()).toEqual([]);
  });
});

describe('Lantern Night: making and floating', () => {
  it('starts from what the maker is wearing, and changes with the maker', async () => {
    const { w, p } = await alone(); p.ev.go(); await w.run(0.5); p.ev.make();
    expect(p.ev.phase).toBe('making'); expect(p.ev.draft!.look.c).toEqual(coloursOf(p.s.residents[p.ev.draft!.maker]).c);
    const first = p.ev.draft!.look.c.join(); p.ev.change({ maker: 'ellis' }); expect(p.ev.draft!.look.c.join()).not.toBe(first); expect(p.ev.draft!.look.c).toEqual(coloursOf(p.s.residents.ellis).c);
  });
  it('keeps a half-made lantern for next time', async () => {
    const { w, p } = await alone(); p.ev.go(); await w.run(0.5); p.ev.make(); p.ev.change({ wish: 'Dry socks' }); p.ev.putDown();
    expect(p.ev.phase).toBe('quay'); p.ev.make(); expect(p.ev.draft!.wish).toBe('Dry socks');
  });
  it('every surprise is something friends’ games accept, in a shape that is open', async () => {
    const { w, p } = await alone(); p.ev.go(); await w.run(0.5); p.ev.make(); let n = 0.13; const random = () => (n = (n * 7.31 + 0.17) % 1);
    for (let i = 0; i < 60; i++) { p.ev.surprise(random); const { style, look } = p.ev.draft!; expect(lanternShapes.get(style).locked).toBeUndefined(); expect(check.lantern({ id: 'l', by: 'me', maker: 'Mara', style, look, floated: null, lane: 0.5 })).toBe(true); }
  });
  it('carries it to the edge, sets it down, and counts it once', async () => {
    const { w, p } = await alone(); p.ev.go(); await w.run(0.5); p.ev.make(); p.ev.change({ wish: 'Calm water' }); const r = p.ev.finish(); if (!r.ok) throw new Error(r.reason);
    expect(p.ev.inHand()).toEqual([r.id]); expect(p.ev.float()).toBe(true); expect(p.ev.float()).toBe(false);
    const { touch, end, maker } = p.ev.act!; await w.run(touch - 0.4);
    const a = p.game.actors.get(maker)!; expect(a.anim).toBe('set-down'); expect(a.z).toBeGreaterThan(stageFor(p.s).landing.tip - 0.6); expect(a.y).toBeLessThan(0.4); expect(p.lantern.mine()[0].floated).toBeNull();
    await w.run(0.6); expect(p.lantern.mine()[0].floated).not.toBeNull();
    await w.run(end - touch + 6); expect(p.ev.phase).toBe('quay'); expect(p.game.actors.get(maker)!.z).toBeLessThan(-51);
    expect(p.ev.label(r.id)).toMatchObject({ text: 'Made by Mara.', wish: 'Calm water' });
  });
  it('lets a household make six and no more', async () => {
    const { w, p } = await alone(); p.ev.go(); await w.run(0.5);
    for (let i = 0; i < 6; i++) { p.floatOne(); if (p.ev.phase === 'goal') await w.run(24, 0.2); }
    expect(p.ev.left()).toBe(0); p.ev.make(); expect(p.ev.phase).toBe('quay'); expect(p.s.facts['lantern.made']).toBe(6);
  });
});

describe('Lantern Night: the harbour’s moment', () => {
  it('needs the player, comes once, and leaves the stars up', async () => {
    const { w, p } = await alone(); p.ev.go(); await w.run(100, 0.25);
    expect(p.lantern.tally().made).toBe(39); expect(p.ev.phase).toBe('quay');
    // One of ours is always enough. Nobody should go home on 39 without knowing why.
    p.floatOne(); await w.run(2);
    expect(p.ev.phase).toBe('goal'); await w.run(24); expect(p.ev.phase).toBe('quay'); expect(p.ev.lit).toBe(true);
    await w.run(30, 0.25); expect(p.ev.phase).toBe('quay'); expect(readGlow(p.s)!.lit).toBe(true);
  });
  it('waits for a lantern in somebody’s hands, but not for ever', async () => {
    const { w, p } = await alone(); p.ev.go(); await w.run(100, 0.25); p.floatOne(); p.ev.make(); p.ev.finish(); await w.run(10, 0.1);
    expect(p.ev.phase).toBe('quay'); await w.run(12, 0.1); expect(p.ev.phase).toBe('goal');
  });
});

describe('Lantern Night: two at the water’s edge', () => {
  it('leaves room beside a neighbour who is setting theirs down', async () => {
    const { w, p } = await alone(); p.ev.go(); await w.run(HANDS[1].at[0] - 6, 0.25); p.ev.make(); p.ev.finish();
    const stage = stageFor(p.s), n = p.lantern.night()!, theirs = launchFor(stage, neighbourLantern(n, 1).lane).x; expect(p.ev.float()).toBe(true);
    const x = p.ev.act!.path[p.ev.act!.path.length - 1].x; expect(Math.abs(x - theirs)).toBeGreaterThan(1); expect(Math.abs(x - stage.x)).toBeLessThan(stage.landing.w / 2);
  });
});

describe('Lantern Night: going home', () => {
  it('puts everyone back, moves the clock on, and leaves them better for it', async () => {
    const { w, p } = await alone(), before = structuredClone(p.s.residents), at = p.game.actors.get('ellis')!, was = { house: at.house, x: at.x, z: at.z };
    p.ev.go(); await w.run(1); p.floatOne(); await w.run(2); p.ev.leave();
    expect(p.game.mode.id).toBe('live'); expect(p.s.clock.minute).toBeGreaterThanOrEqual(22 * 60 + 15); expect(p.s.clock.day).toBe(5);
    const now = p.game.actors.get('ellis')!; expect({ house: now.house, x: now.x, z: now.z }).toEqual(was); expect([...p.game.actors.values()].some((a) => a.held)).toBe(false);
    expect(p.s.residents.mara.needs.company).toBeGreaterThan(before.mara.needs.company); expect(p.s.residents.mara.bonds.pip).toMatchObject({ met: true }); expect(p.s.residents.mara.bonds.pip.like).toBeGreaterThan(0);
    await w.run(90, 0.1); for (const id of ['pip', 'noor', 'wren']) { const a = p.game.actors.get(id); if (a) { expect(a.held, id).toBeNull(); expect(a.house ?? 'walking home', id).toMatch(/-house|walking/); } }
  });
  it('gives one lantern to hang at home, exactly as made, and only one', async () => {
    const { w, p } = await alone(); p.ev.go(); await w.run(0.5); p.ev.make(); p.ev.change({ style: 'lantern-star' }); const look = p.ev.draft!.look; p.ev.finish(); p.ev.float(); p.ev.skip(); p.ev.skip(); await w.run(0.2);
    const kept = Object.values(p.s.storage); expect(kept).toHaveLength(1); expect(kept[0]).toMatchObject({ def: 'keepsake-star', look: { c: look.c, print: look.print } });
    const def = items.get('keepsake-star'); expect(def.category).toBe('lights'); expect(def.mount).toBe('ceiling'); expect(p.s.unlocks['item:keepsake-star']).toBe(true); expect(p.ev.gift).toMatchObject({ kind: 'keepsake' });
    await w.run(7); p.floatOne(); expect(Object.values(p.s.storage)).toHaveLength(1);
  });
  it('sets down anything still in our hands when we go', async () => {
    const { w, p } = await alone(); p.ev.go(); await w.run(0.5); p.ev.make(); p.ev.finish(); p.ev.leave();
    expect(p.lantern.mine()[0].floated).not.toBeNull(); expect(p.s.facts['lantern.made']).toBe(1);
  });
  it('leaves the clock alone if nobody made anything', async () => { const { w, p } = await alone(); p.ev.go(); await w.run(1); p.ev.leave(); expect(p.s.clock.minute).toBeLessThan(19 * 60 + 5); expect(p.ev.invite()).toMatchObject({ kind: 'on' }); });
  it('can be gone back to the same night, with everything still on the water', async () => {
    const { w, p } = await alone(); p.ev.go(); await w.run(1); p.floatOne(); p.ev.leave(); await w.run(5);
    const n = p.lantern.night()!.id; expect(p.ev.invite()).toMatchObject({ kind: 'on' }); p.ev.go(); await w.run(1); expect(p.ev.phase).toBe('quay'); expect(p.lantern.night()!.id).toBe(n); expect(p.lantern.mine()).toHaveLength(1);
    const facts = { ...p.s.facts }; p.ev.leave(); expect(p.s.facts['lantern.nights']).toBe(facts['lantern.nights']); expect(p.s.residents.mara.needs.company).toBeLessThanOrEqual(100);
  });
  it('is over by midnight, and comes round again next week with something new', async () => {
    const { w, p } = await alone(); p.ev.go(); await w.run(1); p.floatOne(); p.ev.leave();
    p.game.store.dispatch('sim.write', { apply: (s) => { s.clock.minute = 23 * 60 + 55; } }); await w.run(1); expect(p.lantern.night()).toBeNull(); expect(p.ev.invite()).toBeNull();
    for (const [i, news] of NEWS.entries()) {
      p.game.store.dispatch('sim.write', { apply: (s) => { s.clock.day = 12 + i * 7; s.clock.minute = 19 * 60; } }); await w.run(0.5);
      p.ev.go(); await w.run(0.5); p.floatOne(); expect(p.s.unlocks[news.key], news.key).toBe(true); expect(p.ev.gift?.name).toBeTruthy(); p.ev.leave();
      p.game.store.dispatch('sim.write', { apply: (s) => { s.clock.minute = 23 * 60 + 55; } }); await w.run(1);
    }
    expect(p.s.facts['lantern.nights']).toBe(1 + NEWS.length);
  });
});

describe('Lantern Night: when things go wrong', () => {
  it('keeps everything earned when the app closes in the middle', async () => {
    const { w, p } = await alone(); p.ev.go(); await w.run(1); p.floatOne(); await w.run(1);
    const q = await person(new World(), JSON.parse(JSON.stringify(p.s)) as GameState);
    expect(q.game.mode.id).toBe('live'); expect(q.s.facts['lantern.nights']).toBe(1); expect(Object.values(q.s.storage)).toHaveLength(1); expect(q.ev.invite()).toBeNull(); expect(readGlow(q.s)!.ours).toHaveLength(1);
    await w.run(1); const a = q.game.actors.get('mara')!; expect(a.house).toBe('home');
  });
  it('can still be joined after closing before anything was floated', async () => { const { w, p } = await alone(); p.ev.go(); await w.run(1); const q = await person(new World(), JSON.parse(JSON.stringify(p.s)) as GameState); expect(q.ev.invite()).toMatchObject({ kind: 'gathering' }); });
  it('waits while somebody has a word, then carries on', async () => {
    const { w, p } = await alone(); p.ev.go(); await w.run(1); p.game.setMode('talk', { resident: 'oda' }); await w.run(2); expect(p.ev.phase).toBe('quay'); expect(p.ev.paused).toBe(true);
    p.game.setMode('live'); await w.run(0.2); expect(p.game.mode.id).toBe('lantern'); expect(p.ev.paused).toBe(false); expect(p.game.actors.get('oda')!.house).toBeNull();
  });
  it('Android’s back button takes everyone home', async () => { const { w, p } = await alone(); p.ev.go(); await w.run(1); p.game.setMode('live'); expect(p.ev.phase).toBe('away'); expect(p.game.actors.get('mara')!.house).toBe('home'); });
  it('opens a save from before lanterns, and shrugs at nonsense in the facts', async () => {
    const s = saturday(21 * 60); s.facts['lantern.glow'] = '{broken'; s.facts['lantern.wishes'] = '[1'; s.facts['lantern.nights'] = 3;
    const { w, p } = await alone(s); await w.run(0.5); expect(readGlow(p.s)).toBeNull(); p.ev.go(); await w.run(0.5); p.floatOne(); expect(p.ev.label(p.lantern.mine()[0].id)).not.toBeNull();
  });
});

describe('Lantern Night with friends', () => {
  it('a guest is invited when the host opens it, joins, and both see the same water', async () => {
    const { w, all: [ann, bo] } = await moored(2); ann.ev.go(); await w.run(1);
    expect(bo.ev.invite()).toMatchObject({ kind: 'opened' }); expect(bo.ev.invite()!.text).toContain('Ann'); bo.ev.go(); await w.run(1); expect(bo.ev.phase).toBe('quay');
    bo.floatOne(); await w.run(1); const l = Object.values(ann.lantern.night()!.lanterns)[0]; expect(l.maker).toBe('Mara'); expect(ann.ev.label(l.id)!.text).toBe('Made by Mara.');
    const st = stageFor(ann.s), a = placeOf(l, 30, st), b = placeOf(Object.values(bo.lantern.night()!.lanterns)[0], 30, stageFor(bo.s)); expect(b.z).toBeCloseTo(a.z, 1); expect(b.x).toBeCloseTo(a.x, 1);
    expect(neighbourLantern(ann.lantern.night()!, 7)).toEqual(neighbourLantern(bo.lantern.night()!, 7));
  });
  it('a guest may ask the host to begin', async () => { const { w, all: [ann, bo] } = await moored(2); bo.ev.go(); expect(bo.ev.phase).toBe('away'); await w.run(1); expect(bo.ev.phase).toBe('quay'); expect(ann.ev.phase).toBe('away'); expect(ann.ev.invite()).not.toBeNull(); });
  it('their people stand on our quay, and are the ones visiting', async () => {
    const { w, all: [ann, bo] } = await moored(2); ann.ev.go(); await w.run(1); bo.ev.go(); await w.run(3);
    const v = ann.ev.visiting(); expect(v.length).toBeGreaterThan(0); expect(v.every((id) => id.includes('~'))).toBe(true); expect(ann.ev.endsForOthers()).toBe(true); expect(bo.ev.endsForOthers()).toBe(false);
    const ours = ann.game.actors.get('mara')!, theirs = ann.game.actors.get(v.find((id) => id.endsWith('mara'))!)!; expect(Math.hypot(ours.x - theirs.x, ours.z - theirs.z)).toBeGreaterThan(0.6);
  });
  it('the host ending it sends guests home with what they earned', async () => {
    const { w, all: [ann, bo] } = await moored(2); ann.ev.go(); await w.run(1); bo.ev.go(); await w.run(1); bo.floatOne(); await w.run(1); ann.ev.leave(); ann.lantern.close(); await w.run(1);
    expect(bo.ev.phase).toBe('away'); expect(bo.game.mode.id).toBe('live'); expect(bo.game.actors.get('mara')!.house).toBe('home'); expect(bo.s.facts['lantern.nights']).toBe(1); expect(Object.values(bo.s.storage)).toHaveLength(1);
  });
  it('carries on alone when the others drop out', async () => {
    const { w, all: [ann, bo] } = await moored(2); ann.ev.go(); await w.run(1); bo.ev.go(); await w.run(1); bo.floatOne(); await w.run(1); ann.friends.leave(); await w.run(1);
    expect(bo.ev.phase).toBe('quay'); expect(bo.lantern.mine()).toHaveLength(1); bo.ev.leave(); expect(bo.game.mode.id).toBe('live');
  });
  it('never gives friends’ people our needs or friendships', async () => { const { w, all: [ann, bo] } = await moored(2); ann.ev.go(); bo.ev.go(); await w.run(2); ann.ev.go(); ann.floatOne(); await w.run(1); expect(Object.keys(ann.s.residents.mara.bonds).some((id) => id.includes('~'))).toBe(false); });
});

describe('Lanterns themselves', () => {
  it('there are ten, seven of them open from the start, each with a twin to hang at home', () => {
    const all = lanternShapes.all(); expect(all).toHaveLength(10); expect(all.filter((d) => !d.locked)).toHaveLength(7);
    for (const d of all) { expect(items.has(keepsakeOf(d.id)), d.id).toBe(true); const roles = new Set(fold(d).map((s) => s.role)); expect(roles.has('paper'), d.id).toBe(true); expect(roles.has('frame'), d.id).toBe(true); }
  });
  it('fold into sound, light shapes', () => {
    for (const d of lanternShapes.all()) { let n = 0; for (const { geometry: g } of fold(d)) { n += g.attributes.position.count / 3; for (const k of ['position', 'normal', 'uv']) expect([...g.attributes[k].array].every(Number.isFinite), `${d.id} ${k}`).toBe(true); } expect(n, d.id).toBeLessThan(2600); }
  });
  it('neighbours’ are the same everywhere, pass the check, and arrive in time', () => {
    const night = { id: 'night_x', goal: 40, neighbours: 38, lanterns: {} };
    for (let i = 0; i < 38; i++) { const l = neighbourLantern(night, i); expect(l).toEqual(neighbourLantern(night, i)); expect(check.lantern({ id: l.id, by: l.by, maker: l.maker, style: l.style, look: l.look, floated: Math.max(0, l.floated!), lane: l.lane })).toBe(true); }
    expect(Array.from({ length: 38 }, (_, i) => isMade(night, i, 0)).filter(Boolean)).toHaveLength(22); expect(Array.from({ length: 38 }, (_, i) => isMade(night, i, 80)).every(Boolean)).toBe(true); expect(new Set(HANDS.map((h) => h.who)).size).toBe(HANDS.length);
  });
  it('drift clear of the landing and stay near the quay', () => {
    const st = stageFor(newGame()), night = { id: 'n', neighbours: 38 };
    for (let i = 0; i < 38; i++) { const l = neighbourLantern(night, i); for (const t of [60, 200, 900]) { const p = placeOf({ ...l, floated: 0 }, t, st); expect(Math.abs(p.x - st.x)).toBeGreaterThan(st.landing.w / 2 + 0.2); expect(p.z).toBeGreaterThan(st.front + 0.5); expect(p.z).toBeLessThan(st.front + 8); } for (let t = 0; t < 24; t += 0.5) { const p = placeOf({ ...l, floated: 0 }, t, st); expect(p.z > st.landing.tip + 0.2 || Math.abs(p.x - st.x) > st.landing.w / 2 + 0.2, `${i} at ${t}`).toBe(true); } }
  });
});
