import { describe, expect, it } from 'vitest';
import { newGame } from '@/app/newGame';
import { ANIMS } from '@/characters/contracts';
import { measure } from '@/characters/geom/rig';
import type { GameState } from '@/core/types';
import { AWAY, grow, NOTICE, sameHeight, STAGES, stageAt, startDays, turn, voyageOf, voyageProblem, yearsAt, YEAR } from '@/life/ages/rules';
import { HOMEWARD, NO_BED } from '@/life/ages/words';
import { settle } from '@/life/work/rules';
import { quests } from '@/quests/contracts';
import { look } from '@/data/palette';
import { PEOPLE } from '@/content/people/starters';
import { live, type Live } from '../support/life';

const start = (more?: (s: GameState) => void) => { const s = newGame(); settle(s); s.settings.ageing = true; more?.(s); return live(s); };
const fast = (g: Live) => { g.game.store.dispatch('clock.speed', { speed: 3 }); return g; };
/** Skip to a night's end without living through the day. */
const tomorrow = (g: Live) => { g.edit((s) => { s.clock.minute = 1438; }); g.minutes(3); };
const moveIn = (id: string, age?: 'child' | 'elder') => (s: GameState) => { const r = structuredClone(PEOPLE[id]); r.home = 'home'; r.spot = { house: 'home', x: 5, y: 0, z: 10.5, heading: 0 }; if (age) r.body.age = age; s.residents[id] = r; s.crafts[id] = { xp: {} }; };
const elderMara = (s: GameState) => { s.residents.mara.body.age = 'elder'; s.residents.mara.ageDays = 240; delete s.residents.mara.job; delete s.residents.ellis.job; for (const q of quests.all()) s.quests[q.id] = { status: 'done', step: 'end', answer: null, vars: {}, startedDay: 0, doneDay: 1 }; };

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
    for (const r of Object.values(PEOPLE)) expect(stageAt(startDays(r)), r.id).toBe(r.body.age); expect(new Set(Object.values(PEOPLE).map((r) => startDays(r) % YEAR)).size).toBe(Object.keys(PEOPLE).length);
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
  /** Mara, however many days out, with the clock at five to ten. */
  const atSea = (days: number, more?: (s: GameState) => void) => start((s) => { elderMara(s); s.clock.day = 60; s.clock.minute = 595; s.facts['voyage.mara'] = `gone:${60 - days}`; s.facts['postcards.mara'] = 5; s.residents.mara.home = ''; s.residents.mara.spot = { house: '', x: 1, z: 15, y: 0, heading: 0 }; s.player.active = 'ellis'; more?.(s); });
  const nextDay = (g: Live, minute = 595) => g.edit((s) => { s.clock.day++; s.clock.minute = minute; });
  it('brings them home after six weeks, met at the jetty, with a parrot, and never asks again', async () => {
    const g = await atSea(AWAY - NOTICE), cards: string[] = [], back: string[] = [], asked: string[] = []; g.game.bus.on('postcard', (e) => cards.push(e.place)); g.game.bus.on('voyage.back', (e) => back.push(e.resident)); g.game.bus.on('voyage.asks', (e) => asked.push(e.resident));
    g.minutes(200); expect(cards).toEqual([HOMEWARD.place]); expect(back).toEqual([]);
    nextDay(g); g.minutes(300); expect(back).toEqual([]); expect(cards.length).toBe(1);
    nextDay(g); const seen = new Set<string>(); let rode = false;
    g.minutes(300, () => { for (const [id, a] of g.game.actors) { seen.add(`${id}: ${a.doing}`); if (id === 'mara' && a.z > 15.6) rode = true; } });
    expect(back).toEqual(['mara']); expect(rode).toBe(true); expect([...seen]).toContain('mara: Home from a long voyage'); expect([...seen]).toContain('ellis: Walking Mara home');
    expect(g.s.residents.mara.home).toBe('home'); expect(g.game.actors.get('mara')?.house).toBe('home'); expect(g.sim.absent('mara')).toBeNull(); expect(voyageOf(g.s, 'mara')).toBe('home');
    expect(Object.values(g.s.storage).filter((i) => i.def === 'made-parrot').length).toBe(1); expect(Object.keys(g.s.facts).filter((k) => /^(postcards|homeward)\./.test(k))).toEqual([]);
    for (let i = 0; i < 20; i++) { nextDay(g, 625); g.minutes(10); } expect(asked).toEqual([]); expect(g.s.residents.mara.home).toBe('home');
  }, 40000);
  it('fetches home somebody who sailed long ago in an older save, even with growing older switched off since', async () => {
    const g = await atSea(400, (s) => { s.settings.ageing = false; }); g.minutes(20); expect(g.s.residents.mara.home).toBe('');
    nextDay(g); nextDay(g); g.minutes(200); expect(g.s.residents.mara.home).toBe('home');
  }, 30000);
  it('waits outside while the house is full, says so once, and comes when there is a bed', async () => {
    const g = await atSea(AWAY, (s) => { for (let i = 0; i < 7; i++) s.residents[`x${i}`] = { ...structuredClone(s.residents.ellis), id: `x${i}`, bonds: {} }; }), cards: string[] = []; g.game.bus.on('postcard', (e) => cards.push(e.place));
    for (let i = 0; i < 4; i++) { g.minutes(120); nextDay(g); } expect(cards).toEqual([NO_BED.place]); expect(g.s.residents.mara.home).toBe(''); expect(g.game.store.dispatch('voyage.home', { resident: 'mara' }).ok).toBe(false);
    g.edit((s) => { delete s.residents.x0; }); g.minutes(120); nextDay(g); nextDay(g); g.minutes(200); expect(cards).toEqual([NO_BED.place, HOMEWARD.place]); expect(g.s.residents.mara.home).toBe('home');
  }, 40000);
  it('is safe to close the game while the launch is coming in', async () => {
    const g = await atSea(AWAY), back: string[] = []; g.game.bus.on('voyage.back', (e) => back.push(e.resident)); g.minutes(20); nextDay(g); nextDay(g);
    // Once with the family on its way down, and once with the launch in sight.
    g.minutes(8); expect(back).toEqual([]); const h = await g.reload(), again: string[] = []; h.game.bus.on('voyage.back', (e) => again.push(e.resident));
    expect(h.minutes(200, () => again.length > 0)).toBe(true); h.minutes(2); const k = await h.reload(); k.minutes(3);
    expect(k.s.residents.mara.home).toBe('home'); expect(k.game.actors.get('mara')?.house).toBe('home'); expect(Object.values(k.s.storage).filter((i) => i.def === 'made-parrot').length).toBe(1);
  }, 40000);
  it('lets go of the launch and the family, whenever the arrival is interrupted', async () => {
    for (const after of [0, 4]) {
      const g = await atSea(AWAY, (s) => { s.facts['homeward.mara'] = 60; }), back: string[] = []; g.game.bus.on('voyage.back', (e) => back.push(e.resident));
      expect(g.minutes(200, () => back.length > 0)).toBe(true); if (after) g.minutes(after);
      g.sim.hold('mara', 'talk'); g.minutes(3); g.sim.hold('mara', null);
      g.minutes(25); expect(g.game.actors.get('ellis')?.doing).not.toMatch(/Looking out/); expect(g.game.actors.get('mara')!.y).toBeGreaterThan(-0.01);
      expect(g.minutes(120, () => g.game.actors.get('mara')?.house === 'home')).toBe(true);
      // The launch is free again, so the next one home gets a ride too.
      g.edit((s) => { s.residents.ellis.home = ''; s.facts['voyage.ellis'] = `gone:${s.clock.day - AWAY + 1}`; s.facts['homeward.ellis'] = s.clock.day + 1; }); nextDay(g, 565);
      expect(g.minutes(300, () => back.length > 1)).toBe(true);
    }
  }, 40000);
  it('says so if the last bed goes after they have written', async () => {
    const g = await atSea(AWAY, (s) => { s.facts['homeward.mara'] = 61; for (let i = 0; i < 7; i++) s.residents[`x${i}`] = { ...structuredClone(s.residents.ellis), id: `x${i}`, bonds: {} }; }), cards: string[] = []; g.game.bus.on('postcard', (e) => cards.push(e.place));
    nextDay(g); g.minutes(60); expect(cards).toEqual([NO_BED.place]); g.edit((s) => { delete s.residents.x0; });
    nextDay(g); g.minutes(20); expect(cards).toEqual([NO_BED.place, HOMEWARD.place]); nextDay(g); nextDay(g); g.minutes(300); expect(g.s.residents.mara.home).toBe('home');
  }, 40000);
  it('waits for the family to get there from the far end of the harbour', async () => {
    const g = await atSea(AWAY, (s) => { s.facts['homeward.mara'] = 60; const taken = Object.values(s.houses).find((h) => h.berth === 'b5'); if (taken) taken.berth = s.houses.home.berth; s.houses.home.berth = 'b5'; }); let met = false;
    g.minutes(400, () => { met ||= g.game.actors.get('mara')?.doing === 'Home from a long voyage' && g.game.actors.get('ellis')?.anim === 'cheer'; }); expect(met).toBe(true);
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
