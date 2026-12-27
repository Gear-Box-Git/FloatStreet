import { describe, expect, it } from 'vitest';
import { newGame } from '@/app/newGame';
import { ANIMS } from '@/characters/contracts';
import type { GameState, PlacedItem } from '@/core/types';
import { clothing, hobbies, items, jobs, quirks } from '@/data/defs';
import { JOB_STEPS, HOBBY_STEPS, backText, daysText, hoursText, idFor, rankAt, settle } from '@/life/work/rules';
import { SCHOOL } from '@/life/work/school';
import { WALKWAYS } from '@/world/berths';
import { live, type Live } from '../support/life';

const DAY = 1440, at = (g: Live, id: string) => g.game.actors.get(id), hour = (day: number, minute: number) => (s: GameState) => { s.clock.day = day; s.clock.minute = minute; };
const start = async (day = 7, minute = 420, more?: (s: GameState) => void) => { const s = newGame(); settle(s); hour(day, minute)(s); s.facts['jobs.from'] = day - 1; more?.(s); return live(s); };
const put = (def: string, x: number, z: number) => (s: GameState) => { const d = items.get(def), it: PlacedItem = { id: `t-${def}`, def, look: structuredClone(d.look), at: { kind: 'deck' }, x, z, y: 0, rot: 0 }; s.houses.home.items[it.id] = it; };

describe('jobs as content', () => {
  it('has plenty of work, all of it with ranks that pay better, words of its own and tales to tell', () => {
    expect(jobs.all().length).toBeGreaterThanOrEqual(12);
    const doing = new Set<string>(), tales = new Set<string>();
    for (const j of [...jobs.all(), SCHOOL]) {
      if (j !== SCHOOL) { expect(j.ranks.length, j.id).toBe(5); expect(j.suits.length, j.id).toBe(3); }
      expect(j.doing.length, j.id).toBeGreaterThanOrEqual(5); expect(j.tales.length, j.id).toBeGreaterThanOrEqual(8); expect(j.to - j.from).toBeGreaterThanOrEqual(120); expect(j.days.length).toBeGreaterThan(2);
      j.ranks.slice(1).forEach((r, i) => expect(r.pay, j.id).toBeGreaterThan(j.ranks[i].pay));
      for (const t of [j.text, ...j.doing, ...j.tales, ...j.ranks.map((r) => r.title), ...Object.values(j.because ?? {})]) { expect(t, j.id).not.toMatch(/!|'|"|TODO|\|/); expect(t.trim()).toBe(t); }
      for (const t of j.doing) { expect(doing.has(t), t).toBe(false); doing.add(t); } for (const t of j.tales) { expect(tales.has(t), t).toBe(false); tales.add(t); }
      for (const k of j.suits) { expect(quirks.has(k) || hobbies.has(k), `${j.id} suits ${k}`).toBe(true); expect(j.because?.[k], `${j.id} ${k}`).toBeTruthy(); }
      for (const a of [...(j.anims ?? []), ...(j.spots ?? []).map((q) => q.anim ?? 'idle')]) expect(ANIMS as readonly string[]).toContain(a);
      if (j.where === 'home') for (const i of j.items!) expect(items.get(i).uses?.length, i).toBeGreaterThan(0);
      if (j.first) expect(jobs.get(j.first.job).ranks[j.first.rank]).toBeTruthy();
      expect(daysText(j).length + hoursText(j).length).toBeGreaterThan(10);
    }
  });
  it('stands quay workers on the planks', () => {
    for (const j of jobs.all()) for (const p of [...(j.spots ?? []), ...(j.via ?? [])]) expect(WALKWAYS.some((w) => p.x > w.x0 + 0.2 && p.x < w.x1 - 0.2 && p.z > w.z0 + 0.2 && p.z < w.z1 - 0.2), `${j.id} ${p.x},${p.z}`).toBe(true);
  });
  it('gives every hobby five ranks, a way to practise with no furniture, and something real for each new rank', () => {
    expect(hobbies.all().length).toBeGreaterThanOrEqual(10);
    for (const h of hobbies.all()) {
      expect(h.ranks.length, h.id).toBe(5); expect(h.gifts.length, h.id).toBe(4); expect(h.pastimes?.length, h.id).toBeGreaterThan(0);
      for (const a of [...h.anims, ...h.pastimes!.map((p) => p.anim)]) expect(ANIMS as readonly string[], h.id).toContain(a);
      for (const i of h.items ?? []) expect(items.has(i), i).toBe(true);
      for (const g of h.gifts) { expect(g.item || g.shells || g.recipe || g.wear, h.id).toBeTruthy(); expect(g.says.length).toBeGreaterThan(30); expect(g.says).not.toMatch(/!|'/); if (g.item) expect(items.has(g.item), g.item).toBe(true); if (g.wear) expect(clothing.get(g.wear.def).layer).toBe(g.wear.layer); if (g.unlock) expect(items.get(g.unlock.slice(5)).locked, g.unlock).toBeTruthy(); }
      for (const q of h.quirks) { expect(quirks.has(q)).toBe(true); expect(h.because?.[q], `${h.id} ${q}`).toBeTruthy(); }
    }
  });
});

describe('a working week', () => {
  it('sends everyone who should work out and brings them home, fed and rested, with somebody always in', async () => {
    const g = await start(7, 300), before = g.s.shells, lonely: string[] = [], stuck: Record<string, number> = {}, last: Record<string, string> = {}; let empty = 0, gained = 0;
    g.game.store.dispatch('clock.speed', { speed: 3 });
    g.minutes(14 * DAY, () => {
      const inside = ['mara', 'ellis'].filter((id) => at(g, id)?.house === 'home').length;
      if (!inside) empty++;
      for (const id of ['mara', 'ellis']) {
        const a = at(g, id);
        if (!a && !g.sim.absent(id)) lonely.push(`${id} is nowhere on day ${g.s.clock.day} at ${g.s.clock.minute}`);
        const now = a ? `${a.house}:${a.x.toFixed(2)}:${a.z.toFixed(2)}:${a.anim}:${a.doing}` : 'away';
        stuck[id] = now === last[id] && a && a.anim !== 'sleep' ? (stuck[id] ?? 0) + 1 : 0; last[id] = now;
        if (stuck[id] > 170) throw new Error(`${id} has been stuck: ${now}`);
        if (a && a.house === null) expect(a.y).toBeGreaterThan(0.15);
        expect(g.s.residents[id].needs.rest).toBeGreaterThan(25);
      }
    });
    gained = g.s.shells - before;
    expect(lonely).toEqual([]);
    // Mara goes to see Oda some days, so the house may have nobody in for an hour or so. Not for a morning.
    expect(empty).toBeLessThan(14 * 75);
    const days = (who: string) => g.homes.filter((h) => h.resident === who).length;
    expect(days('mara')).toBeGreaterThanOrEqual(7); expect(days('mara')).toBeLessThanOrEqual(8); expect(days('ellis')).toBeGreaterThanOrEqual(7);
    expect(gained / 14).toBeGreaterThan(55); expect(gained / 14).toBeLessThan(165);
    for (const h of g.homes) expect(jobs.get(h.job).tales).toContain(h.tale);
    // Nobody tells the same one twice in a week.
    for (const who of ['mara', 'ellis']) { const t = g.homes.filter((h) => h.resident === who).map((h) => h.tale); t.forEach((x, i) => expect(t.slice(Math.max(0, i - 5), i)).not.toContain(x)); }
    expect(Object.keys(g.s.facts).filter((k) => k.startsWith('work.')).length).toBeLessThan(4);
  }, 60000);
  it('pays at the top of the trade no more than sixty to a hundred and sixty a day for two', () => {
    const week = (rank: number, ...ids: string[]) => ids.reduce((n, id) => n + jobs.get(id).ranks[rank].pay * jobs.get(id).days.length, 0) / 7;
    for (const a of jobs.all()) for (const b of jobs.all()) if (a !== b) { expect(week(0, a.id, b.id), `${a.id} ${b.id}`).toBeGreaterThan(50); expect(week(4, a.id, b.id), `${a.id} ${b.id}`).toBeLessThan(170); }
  });
  it('takes the launch to the boat shed and says where they are in words', async () => {
    const g = await start(7, 420), seen = new Set<string>();
    g.minutes(120, () => { const l = g.work.launch(); if (l?.on === 'mara') seen.add('aboard'); const a = at(g, 'mara'); if (a) seen.add(a.doing); });
    expect([...seen]).toContain('aboard'); expect([...seen]).toContain('Off to the boat shed');
    const w = g.work.working('mara')!;
    expect(w.where).toBe('away'); expect(w.back).toMatch(/^back (by|before|any)/); expect(jobs.get('boat-builder').doing).toContain(w.doing); expect(g.sim.absent('mara')?.doing).toBe(w.doing);
    expect(backText(500, 780)).toBe('back by high tide'); expect(backText(770, 780)).toBe('back any minute');
  });
  it('gets an early baker up before the kettle and home before the crumbs', async () => {
    const g = await start(7, 1200, (s) => { s.residents.ellis.job = 'baker'; s.residents.ellis.quirks = ['bookish', 'tea-first', 'cake-maker']; delete s.residents.mara.job; });
    g.game.store.dispatch('clock.speed', { speed: 3 });
    let slept = 0, left = 0;
    g.minutes(DAY - 1, () => { if (at(g, 'ellis')?.anim === 'sleep') slept++; if (!left && g.sim.absent('ellis')) left = g.s.clock.minute; });
    expect(slept).toBeGreaterThan(300); expect(left).toBeGreaterThan(330); expect(left).toBeLessThan(400);
    expect(g.homes.map((h) => h.resident)).toEqual(['ellis']);
  });
  it('puts work on the quay where it can be watched', async () => {
    for (const id of ['net-mender', 'lamp-keeper', 'band', 'tea-hut', 'gardener']) {
      const job = jobs.get(id), g = await start(7 + job.days[0], job.from - 60, (s) => { s.residents.mara.job = id; delete s.residents.ellis.job; }), doing = new Set<string>(); let close = 0;
      g.minutes(job.to - job.from + 170, () => { const a = at(g, 'mara'); if (a && a.house === null && a.speed === 0) { doing.add(a.doing); if (job.spots!.some((q) => Math.hypot(q.x - a.x, q.z - a.z) < 0.2)) close++; } });
      expect(close, id).toBeGreaterThan(60); expect(g.homes.map((h) => h.job), id).toEqual([id]); expect(at(g, 'mara')?.house, id).toBe('home');
      expect([...doing].filter((d) => job.doing.includes(d)).length, id).toBeGreaterThan(0);
    }
  }, 30000);
  it('works from home at a real easel, in stretches', async () => {
    const g = await start(8, 700, (s) => { s.residents.ellis.job = 'sign-painter'; delete s.residents.mara.job; put('easel', 11, 9.6)(s); }); let at_ = 0;
    g.minutes(420, () => { const a = at(g, 'ellis'); if (a?.using?.item === 't-easel') { at_++; expect(a.anim).toMatch(/paint|laugh|talk|listen|idle|wave/); } });
    expect(at_).toBeGreaterThan(80); expect(g.homes.map((h) => h.job)).toEqual(['sign-painter']);
  });
});

describe('work gives way', () => {
  it('leaves people alone when a favour, a visit or the player needs them', async () => {
    const quest = await start(7, 420, (s) => { s.quests['ellis-nook'] = { status: 'active', step: 'x', answer: null, vars: {}, startedDay: 6 }; delete s.residents.mara.job; });
    quest.minutes(600); expect(quest.homes).toEqual([]); expect(at(quest, 'ellis')).toBeTruthy();
    const told = await start(7, 440); void told.sim.use('mara', Object.keys(told.s.houses.home.items).find((i) => told.s.houses.home.items[i].def === 'sofa-three')!, 'seat0');
    told.minutes(40); expect(at(told, 'mara')?.house).toBe('home');
    const held = await start(7, 440); held.sim.hold('mara', 'scene'); held.minutes(60); expect(at(held, 'mara')?.held).toBe('scene'); expect(held.s.facts['work.mara']).toBeUndefined();
  });
  it('lets somebody be called back from work at once, and never leaves them on the water', async () => {
    for (const minutes of [20, 50, 64, 80, 200]) {
      const g = await start(7, 420);
      g.minutes(minutes);
      const go = g.sim.goTo('mara', 'home', { x: 6, y: 0, z: 10.5 });
      let there = false; void go.then(() => { there = true; });
      for (let i = 0; i < 1600 && !there; i++) { g.game.tick(0.1); await Promise.resolve(); const a = at(g, 'mara'); if (a?.house === null) expect(a.z, `after ${minutes}`).toBeLessThan(16.2); }
      expect(await go, `after ${minutes}`).toBe(true); expect(at(g, 'mara')!.house).toBe('home');
      g.minutes(30); expect(g.s.facts['work.mara']).toBeUndefined();
    }
  });
  it('takes nothing away for a missed day', async () => {
    const g = await start(7, 420, (s) => { s.crafts.mara = { xp: { 'boat-builder': 44 }, worked: 4, days: 2 }; s.facts['visit.mara'] = 'oda-house'; });
    const shells = g.s.shells; g.minutes(DAY); expect(g.s.crafts.mara.xp['boat-builder']).toBe(44); expect(g.s.shells).toBeGreaterThanOrEqual(shells); expect(g.s.residents.mara.job).toBe('boat-builder');
  });
  it('sends only one of two out at a time', async () => {
    const g = await start(7, 420, (s) => { s.residents.ellis.job = 'boat-builder'; }); let both = 0;
    g.minutes(5 * DAY, () => { if (g.s.facts['work.mara'] && g.s.facts['work.ellis']) both++; });
    expect(both).toBe(0); expect(new Set(g.homes.map((h) => h.resident)).size).toBe(2);
  }, 30000);
});

describe('school', () => {
  it('has Pip at lessons in the morning, for no pay and no less fun', async () => {
    const g = await start(7, 500, (s) => { const r = structuredClone(s.residents.mara); Object.assign(r, { id: 'pip', name: 'Pip', home: 'home', body: { ...r.body, age: 'child' } }); delete r.job; s.residents.pip = r; delete s.residents.mara.job; });
    const shells = g.s.shells; g.minutes(400);
    expect(g.homes.filter((h) => h.resident === 'pip').map((h) => [h.job, h.pay])).toEqual([['school', 0]]); expect(g.s.shells).toBeGreaterThanOrEqual(shells);
    expect(g.game.store.dispatch('resident.job', { resident: 'pip', job: 'baker' }).ok).toBe(false);
    expect(g.work.openings('pip').every((o) => o.why)).toBe(true);
  });
});

describe('choosing', () => {
  it('changes a job or hobby by command, and says no in words', async () => {
    const g = await start(), go = (job: string | null) => g.game.store.dispatch('resident.job', { resident: 'mara', job });
    expect(go('tailor')).toEqual({ ok: false, reason: 'Mara would need a desk or a workbench at home first.' });
    expect(go('tug-pilot').ok).toBe(false); expect(g.work.openings('mara').find((o) => o.id === 'tug-pilot')?.why).toMatch(/Deckhand/);
    g.edit((s) => { s.crafts.mara.xp.deckhand = 100; put('desk', 11, 9.6)(s); });
    expect(go('tug-pilot').ok).toBe(true); expect(go('tailor').ok).toBe(true); expect(g.work.job('mara')).toMatchObject({ id: 'tailor', rank: 0, title: 'Holder of pins' });
    expect(go('boat-builder').ok).toBe(true); expect(g.s.crafts.mara.xp['boat-builder']).toBeGreaterThan(0);
    expect(go(null).ok).toBe(true); expect(g.work.job('mara')).toBeNull();
    expect(g.game.store.dispatch('resident.hobby', { resident: 'ellis', hobby: 'swimming' }).ok).toBe(true); expect(g.work.hobby('ellis')?.id).toBe('swimming');
    expect(g.game.store.dispatch('resident.job', { resident: 'oda', job: 'baker' }).ok).toBe(false);
    expect(g.work.suits('mara', 'job', 'boat-builder')).toBe('Knows which way wood wants to go.');
  });
  it('keeps a friend’s people out of it altogether', async () => {
    const g = await start(7, 420, (s) => { const r = structuredClone(s.residents.mara); r.id = 'pal~mara'; r.home = 'pal~home'; r.job = 'Bakes for the ferry'; s.residents['pal~mara'] = r; s.houses['pal~home'] = { ...structuredClone(s.houses.home), id: 'pal~home', berth: 'b3', owner: 'guest' }; });
    g.minutes(200); expect(g.s.crafts['pal~mara']).toBeUndefined(); expect(g.s.residents['pal~mara'].job).toBe('Bakes for the ferry'); expect(g.s.facts['work.pal~mara']).toBeUndefined();
    expect(g.game.store.dispatch('resident.hobby', { resident: 'pal~mara', hobby: 'music' }).ok).toBe(false);
  });
});

describe('old saves', () => {
  it('turns the words people used to have into jobs and hobbies, once', () => {
    const s = newGame(); Object.assign(s.residents.mara, { hobby: 'building' }); delete s.residents.mara.job; s.residents.ellis.hobby = 'reading'; s.residents.oda.job = 'Bakes for the ferry'; s.residents.oda.hobby = 'Arguing with gulls';
    settle(s);
    expect(s.residents.mara).toMatchObject({ hobby: 'woodwork', job: 'boat-builder' }); expect(s.residents.oda).toMatchObject({ job: 'baker', hobby: 'Arguing with gulls' });
    const once = JSON.stringify(s); settle(s); expect(JSON.stringify(s)).toBe(once);
    delete s.residents.mara.job; settle(s); expect(s.residents.mara.job).toBeUndefined();
    expect(idFor('hobby', 'growing the harbour’s first lemon')).toBe('gardening'); expect(idFor('job', 'Ferry baker')).toBe('baker'); expect(idFor('job', 'Admiral')).toBe('Admiral');
  });
  it('opens a game closed at noon with the same people out, and brings them back', async () => {
    for (const [id, minute] of [['boat-builder', 600], ['net-mender', 800], ['boat-builder', 474]] as const) {
      const g = await start(7, jobs.get(id).from - 60, (s) => { s.residents.mara.job = id; delete s.residents.ellis.job; });
      g.minutes(minute - (jobs.get(id).from - 60));
      const h = await g.reload();
      expect(h.work.working('mara')?.job, id).toBe(id); expect(at(h, 'mara')?.house ?? null).toBeNull();
      h.minutes(500); expect(h.homes.length, `${id} ${minute}`).toBe(1); expect(at(h, 'mara')?.house).toBe('home');
    }
  });
});

describe('practice', () => {
  it('climbs with what people actually do, and leaves something real behind', async () => {
    const g = await start(7, 600, (s) => { delete s.residents.mara.job; s.crafts.mara = { xp: { woodwork: HOBBY_STEPS[1] - 20 } }; }), kept = Object.keys(g.s.storage).length;
    g.minutes(2 * DAY, () => g.ranks.length > 0);
    expect(g.ranks[0]).toMatchObject({ resident: 'mara', id: 'woodwork', title: 'Has all their fingers' }); expect(g.ranks[0].gift).toMatch(/duck/);
    expect(Object.values(g.s.storage).some((i) => i.def === 'made-duck')).toBe(true); expect(Object.keys(g.s.storage).length).toBe(kept + 1);
  });
  it('gives each kind of gift', async () => {
    const g = await start(7, 600, (s) => { delete s.residents.mara.job; delete s.residents.ellis.job; });
    for (const [hobby, step] of [['knitting', 1], ['knitting', 2], ['knitting', 3], ['knitting', 4], ['fishing', 1]] as const) {
      g.edit((s) => { s.residents.mara.hobby = hobby; s.crafts.mara = { xp: { [hobby]: HOBBY_STEPS[step] - 1 } }; });
      const n = g.ranks.length; g.minutes(2 * DAY, () => g.ranks.length > n);
      expect(g.ranks.length, `${hobby} ${step}`).toBeGreaterThan(n);
    }
    expect(g.s.residents.mara.outfits.cold?.scarf?.def).toBe('scarf-knit'); expect(g.s.recipes['made.mara.knitting']?.name).toBe('End of the wool'); expect(g.s.unlocks['item:made-bunting']).toBe(true); expect(Object.values(g.s.storage).filter((i) => i.def === 'made-bunting').length).toBe(2);
  }, 40000);
  it('goes swimming off the front and gets out again dry side up', async () => {
    const g = await start(7, 600, (s) => { delete s.residents.mara.job; s.residents.mara.hobby = 'swimming'; }); let swam = 0;
    g.minutes(2 * DAY, () => { const a = at(g, 'mara'); if (a?.anim === 'swim') { swam++; expect(a.y).toBeLessThan(-0.5); expect(a.z).toBeGreaterThan(g.s.houses.home.raft.d + 0.9); expect(a.speed).toBe(0); } });
    expect(swam).toBeGreaterThan(15); expect(at(g, 'mara')!.y).toBeGreaterThan(-0.05);
    // Called in half way round.
    const h = await start(7, 600, (s) => { delete s.residents.mara.job; s.residents.mara.hobby = 'swimming'; });
    h.minutes(2 * DAY, () => at(h, 'mara')?.anim === 'swim'); h.sim.hold('mara', 'scene'); expect(at(h, 'mara')!.y).toBe(0); expect(at(h, 'mara')!.z).toBeLessThan(h.s.houses.home.raft.d);
  }, 30000);
  it('keeps the steps and their names in step', () => { expect([0, 29, 30, 400, 9999].map((x) => rankAt(x, JOB_STEPS))).toEqual([0, 0, 1, 4, 4]); });
});

describe('the lemon', () => {
  const settled = (end: string) => (s: GameState) => { s.facts['lemon.end'] = end; s.facts['oda.home'] = true; s.quests['theo-lemon'] = { status: 'done', step: 'end', answer: end, vars: { plants: Object.keys(s.houses.home.items).join('|') }, startedDay: 6, doneDay: 7 }; if (end !== 'oda') put('tree-pot', 11.2, 9.8)(s); };
  it('grows over days in the pot it was given, once, and stays put', async () => {
    const g = await start(8, 1300, settled('deck')), grew: number[] = []; g.game.bus.on('lemon.grew', (e) => grew.push(e.stage)); g.game.store.dispatch('clock.speed', { speed: 3 });
    g.minutes(DAY); expect(g.s.houses.home.items['t-tree-pot'].def).toBe('theo-lemon-tree'); expect(grew).toEqual([]);
    g.minutes(17 * DAY); expect(grew).toEqual([1, 2, 3, 4]); expect(g.s.houses.home.items['t-tree-pot'].look.shape.growth).toBe(1); expect(Object.values(g.s.storage).filter((i) => i.def === 'first-lemon').length).toBe(1);
    g.minutes(6 * DAY); expect(grew.length).toBe(4); expect(Object.values(g.s.houses).flatMap((h) => Object.values(h.items)).filter((i) => i.def === 'theo-lemon-tree').length).toBe(1);
  }, 60000);
  it('grows on Oda’s deck if that is where it went, and not at all before Theo has given it away', async () => {
    const g = await start(8, 1300, settled('oda')); g.game.store.dispatch('clock.speed', { speed: 3 }); g.minutes(DAY); expect(Object.values(g.s.houses['oda-house'].items).filter((i) => i.def === 'theo-lemon-tree').length).toBe(1);
    const n = await start(8, 400); n.minutes(DAY); expect(n.s.facts['lemon.day']).toBeUndefined();
  }, 30000);
});

describe('changing your mind half way', () => {
  it('puts somebody back on the planks when their job goes while they are on the launch', async () => {
    const g = await start(7, 300);
    expect(g.minutes(400, () => at(g, 'mara')?.doing.startsWith('On the launch') && g.work.launch()?.on === 'mara' && (g.work.launch()?.speed ?? 0) > 2)).toBe(true);
    expect(g.game.store.dispatch('resident.job', { resident: 'mara', job: null }).ok).toBe(true);
    g.minutes(3); const a = at(g, 'mara')!; expect(a.y).toBeGreaterThan(0.5); expect(g.s.facts['work.mara']).toBeUndefined();
    expect(g.minutes(120, () => at(g, 'mara')?.house === 'home')).toBe(true);
  }, 60000);
  it('does the same when the whole shift is taken back', async () => {
    const g = await start(7, 300);
    expect(g.minutes(400, () => g.work.launch()?.on === 'mara' && (g.work.launch()?.speed ?? 0) > 2)).toBe(true);
    g.edit((s) => { delete s.facts['work.mara']; }); g.minutes(3);
    expect(at(g, 'mara')!.y).toBeGreaterThan(0.5); expect(g.minutes(120, () => at(g, 'mara')?.house === 'home')).toBe(true);
  }, 60000);
});
