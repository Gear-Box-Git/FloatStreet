import { describe, expect, it } from 'vitest';
import { newGame } from '@/app/newGame';
import { ANIMS } from '@/characters/contracts';
import { measure } from '@/characters/geom/rig';
import type { GameState } from '@/core/types';
import { grow, sameHeight, STAGES, stageAt, startDays, turn, voyageOf, voyageProblem, yearsAt, YEAR } from '@/life/ages/rules';
import { settle } from '@/life/work/rules';
import { look } from '@/data/palette';
import { PEOPLE } from '@/content/people/starters';
import { live, type Live } from '../support/life';

const start = (more?: (s: GameState) => void) => { const s = newGame(); settle(s); s.settings.ageing = true; more?.(s); return live(s); };
const fast = (g: Live) => { g.game.store.dispatch('clock.speed', { speed: 3 }); return g; };
/** Skip to a night's end without living through the day. */
const tomorrow = (g: Live) => { g.edit((s) => { s.clock.minute = 1438; }); g.minutes(3); };
const moveIn = (id: string, age?: 'child' | 'elder') => (s: GameState) => { const r = structuredClone(PEOPLE[id]); r.home = 'home'; r.spot = { house: 'home', x: 5, y: 0, z: 10.5, heading: 0 }; if (age) r.body.age = age; s.residents[id] = r; s.crafts[id] = { xp: {} }; };
const elderMara = (s: GameState) => { s.residents.mara.body.age = 'elder'; s.residents.mara.ageDays = 240; delete s.residents.mara.job; delete s.residents.ellis.job; for (const q of ['ellis-nook', 'oda-front-step', 'finn-scarf', 'noor-crumbs', 'pip-museum', 'theo-lemon', 'wren-party']) s.quests[q] = { status: 'done', step: 'end', answer: null, vars: {}, startedDay: 0, doneDay: 1 }; };

describe('growing older, switched off', () => {
  it('changes nobody, for as long as you like', async () => {
    const g = await start((s) => { s.settings.ageing = false; }), before = JSON.stringify(['mara', 'ellis', 'oda'].map((id) => g.s.residents[id]).map((r) => [r.id, r.body, r.hair, r.voice, r.voicePitch, r.ageDays]));
    for (let i = 0; i < 80; i++) tomorrow(g);
    expect(JSON.stringify(['mara', 'ellis', 'oda'].map((id) => g.s.residents[id]).map((r) => [r.id, r.body, r.hair, r.voice, r.voicePitch, r.ageDays]))).toBe(before);
    expect(g.born).toEqual([]); expect(Object.keys(g.s.facts).filter((k) => /^(birthday|grow|grey|voyage)\./.test(k))).toEqual([]);
  });
  it('stops everything where it is when it is switched off again', async () => {
    const g = await start(moveIn('pip'));
    for (let i = 0; i < 22; i++) tomorrow(g);
    g.edit((s) => { s.settings.ageing = false; });
    const all = () => JSON.stringify(Object.values(g.s.residents).map((r) => [r.id, r.body, r.hair, r.ageDays])), was = all(), n = g.born.length;
    for (let i = 0; i < 40; i++) tomorrow(g);
    expect(all()).toBe(was); expect(g.born.length).toBe(n);
  });
});

describe('growing older, switched on', () => {
  it('keeps birthdays, turns children into themselves, greys gently, and loses nobody in half a year', async () => {
    const g = fast(await start(moveIn('pip'))), face = JSON.stringify(g.s.residents.pip.body.face), people = Object.keys(g.s.residents).length, ages: string[] = [], tall: number[] = [];
    for (let i = 0; i < 190; i++) { tomorrow(g); if (i % 10 === 0) g.minutes(200); ages.push(g.s.residents.pip.body.age); tall.push(measure(g.s.residents.pip.body).S); }
    expect([...new Set(ages)]).toEqual(['child', 'teen', 'adult', 'elder']); expect(JSON.stringify(g.s.residents.pip.body.face)).toBe(face);
    // Never a jump: a hand's width in a night would be alarming.
    tall.slice(1).forEach((h, i) => expect(Math.abs(h - tall[i]), `night ${i}`).toBeLessThan(0.05));
    expect(Math.max(...tall)).toBeGreaterThan(1.65); expect(g.s.residents.pip.voice).toBe('voice-bright');
    expect(Object.keys(g.s.residents).length).toBeGreaterThanOrEqual(people); expect(Object.values(g.s.residents).filter((r) => r.home === 'home').length).toBe(3);
    expect(g.s.residents.mara.body.age).toBe('elder'); expect(g.s.residents.mara.hair.look.c[0]).not.toBe('hairdark'); expect(g.s.residents.mara.body.skin).toBe('skin6');
    expect(g.born.filter((b) => b.resident === 'mara').length).toBeGreaterThanOrEqual(12); expect(g.born.find((b) => b.resident === 'pip' && b.grew === 'teen')).toBeTruthy();
  }, 60000);
  it('has cake, candles and company at three o’clock', async () => {
    const g = await start((s) => { s.residents.mara.ageDays = 6 * YEAR - 1; s.clock.day = 5; s.facts['jobs.from'] = 99; moveIn('theo')(s); s.residents.theo.home = ''; s.residents.mara.bonds.theo = { like: 40, love: 0, met: true }; });
    tomorrow(g); const seen = new Set<string>(); let cake = false, crowd = 0;
    g.minutes(1100, () => { for (const a of g.game.actors.values()) seen.add(a.doing); cake ||= !!g.s.houses.home.items['birthday-cake']; crowd = Math.max(crowd, [...g.game.actors.values()].filter((a) => a.house === 'home' && /cake|sung|Singing|slice/.test(a.doing)).length); });
    expect(g.born).toEqual([{ resident: 'mara', years: yearsAt(84), grew: null }]); expect(cake).toBe(true); expect(crowd).toBeGreaterThanOrEqual(3); expect([...seen]).toContain('Having the big slice');
    tomorrow(g); expect(g.s.houses.home.items['birthday-cake']).toBeUndefined();
  });
  it('clears our own cake at midnight and leaves a friend’s where it is', async () => {
    const g = await start((s) => { const cake = { id: 'birthday-cake', def: 'made-cake', look: look('blush', 'red', 'white'), at: { kind: 'deck' as const }, x: 3, z: 10, y: 0, rot: 0 }, theirs = structuredClone(s.houses.home); s.houses['ann~home'] = { ...theirs, id: 'ann~home', berth: 'f1', owner: 'guest', items: { 'birthday-cake': cake } }; s.houses.home.items['birthday-cake'] = structuredClone(cake); });
    tomorrow(g);
    expect(g.s.houses.home.items['birthday-cake']).toBeUndefined(); expect(g.s.houses['ann~home'].items['birthday-cake']).toBeDefined();
  });
  it('leaves hair alone for good once somebody has been to the wardrobe about it', () => {
    const s = newGame(), r = s.residents.mara;
    turn(s, r, 100); expect(r.hair.look.c[0]).toBe('hairdark');
    turn(s, r, 126); const first = r.hair.look.c[0]; expect(first).toMatch(/^#/); turn(s, r, 130); expect(r.hair.look.c[0]).toBe(first);
    turn(s, r, 150); expect(r.hair.look.c[0]).not.toBe(first);
    r.hair.look.c[0] = 'hairred'; for (const d of [151, 170, 200, 400]) turn(s, r, d); expect(r.hair.look.c[0]).toBe('hairred');
    turn(s, s.residents.oda, 200); expect(s.residents.oda.hair.look.c[0]).toBe('hairgrey');
  });
  it('counts in sums that agree with each other', () => {
    STAGES.forEach((q) => expect(stageAt(q.from)).toBe(q.id)); for (let d = 1; d < 400; d++) expect(yearsAt(d)).toBeGreaterThanOrEqual(yearsAt(d - 1));
    for (const r of Object.values(PEOPLE)) expect(stageAt(startDays(r)), r.id).toBe(r.body.age); expect(new Set(Object.values(PEOPLE).map((r) => startDays(r) % YEAR)).size).toBe(8);
    expect(sameHeight(0.5, 'adult', 'adult')).toBeCloseTo(0.5); const s = newGame(), r = s.residents.ellis, was = measure(r.body).S; grow(s, r, 'elder'); expect(measure(r.body).S).toBeCloseTo(was, 1);
    expect(ANIMS).toContain('cheer');
  });
});

describe('the long voyage', () => {
  it('is only ever a question, asked once, and staying is for good', async () => {
    const g = await start(elderMara), asked: string[] = []; g.game.bus.on('voyage.asks', (e) => asked.push(e.resident));
    g.minutes(200); expect(asked).toEqual(['mara']); expect(voyageOf(g.s, 'mara')).toBe('asks');
    for (let i = 0; i < 5; i++) { tomorrow(g); g.minutes(700); } expect(g.s.residents.mara.home).toBe('home'); expect(asked.length).toBe(1);
    expect(g.game.store.dispatch('voyage.answer', { resident: 'mara', go: false }).ok).toBe(true); expect(g.game.store.dispatch('voyage.answer', { resident: 'mara', go: true }).ok).toBe(false);
    for (let i = 0; i < 60; i++) { tomorrow(g); if (i % 6 === 0) g.minutes(640); } expect(asked).toEqual(['mara']); expect(g.s.residents.mara.home).toBe('home');
  }, 40000);
  it('says goodbye properly, leaves a bell, sends postcards, and moves the player on to somebody who is there', async () => {
    const g = await start(elderMara), cards: string[] = [], left: string[] = []; g.game.bus.on('postcard', (e) => cards.push(e.text)); g.game.bus.on('voyage.left', (e) => left.push(e.resident));
    g.minutes(200); expect(g.game.store.dispatch('voyage.answer', { resident: 'mara', go: true }).ok).toBe(true);
    const seen = new Set<string>(); g.minutes(400, () => { for (const a of g.game.actors.values()) seen.add(a.doing); });
    expect(left).toEqual(['mara']); expect([...seen]).toContain('Seeing Mara off'); expect(g.s.residents.mara.home).toBe(''); expect(g.s.player.active).toBe('ellis'); expect(Object.values(g.s.storage).some((i) => i.def === 'made-bell')).toBe(true);
    expect(g.game.actors.has('mara')).toBe(false); expect(g.sim.absent('mara')?.doing).toMatch(/voyage/);
    for (let i = 0; i < 12; i++) { g.edit((s) => { s.clock.day++; s.clock.minute = 595; }); g.minutes(10); } expect(cards.length).toBe(2);
    const h = await g.reload(); h.minutes(30); expect(h.game.actors.has('mara')).toBe(false); expect(h.sim.absent('mara')).toBeTruthy(); expect(h.s.residents.mara.name).toBe('Mara');
  }, 30000);
  it('never empties the house, nor leaves it to a child', async () => {
    const g = await start((s) => { elderMara(s); delete s.residents.ellis; }); g.minutes(300); expect(voyageOf(g.s, 'mara')).toBe('none'); expect(voyageProblem(g.s, 'mara')).toMatch(/mind the house/);
    const k = await start((s) => { elderMara(s); delete s.residents.ellis; moveIn('pip')(s); }); k.minutes(300); expect(voyageOf(k.s, 'mara')).toBe('none');
    // Said yes, and then everybody else moved out while the bag was being packed.
    const w = await start(elderMara); w.minutes(200); w.game.store.dispatch('voyage.answer', { resident: 'mara', go: true }); w.edit((s) => { s.residents.ellis.home = 'oda-house'; }); w.minutes(500); expect(w.s.residents.mara.home).toBe('home');
  }, 30000);
  it('is not raised by a neighbour, by anyone a favour still needs, or with growing older switched off', async () => {
    const n = await start((s) => { elderMara(s); s.quests['ellis-nook'].status = 'active'; s.residents.oda.ageDays = 300; }); n.minutes(300); expect(voyageOf(n.s, 'oda')).toBe('none'); expect(voyageOf(n.s, 'mara')).toBe('none');
    const o = await start((s) => { elderMara(s); s.settings.ageing = false; }); o.minutes(300); expect(voyageOf(o.s, 'mara')).toBe('none');
  });
});
