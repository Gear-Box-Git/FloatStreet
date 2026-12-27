import { describe, expect, it, vi } from 'vitest';
import { harbour, watch } from '../../../tests/support/harbour';
import { play, type Play } from '../../../tests/support/play';
import type { GameState, Id } from '@/core/types';
import type { Occasion } from '../contracts';
import type { Company } from './contracts';
import { part, STARTS } from '.';

const open = (s: GameState = harbour()) => play(s, [part]);
const company = (p: Play) => p.game.services.get('company') as Company;
const actor = (p: Play, id: Id) => p.game.actors.get(id);
const until = async (p: Play, day: number, minute: number, each?: () => void) => { for (let n = 0; n < 40000 && p.s.clock.day * 1440 + p.s.clock.minute < day * 1440 + minute; n++) { p.game.tick(0.1); if (n % 4 === 0) await Promise.resolve(); each?.(); } };
const SHOW = !!process.env.SHOW;

describe('having people round', () => {
  for (const kind of ['tea', 'supper', 'party', 'story', 'music'] as Occasion[]) it(`plays out ${kind} from the asking to the goodbyes`, async () => {
    const errors = vi.spyOn(console, 'error'), p = await open(), c = company(p), from = STARTS[kind].at(kind === 'tea' ? 2 : 1)!, ends: number[] = [];
    p.edit((s) => { s.clock.minute = from - 240; });
    p.game.bus.on('gathering.end', (e) => ends.push(e.went));
    const r = c.host(kind, ['finn', 'noor', 'theo', 'pip', 'oda'], { day: 5, from });
    expect(r.ok, r.says).toBe(true);
    const g = c.plans()[0], pal = g.coming[0], was = p.s.residents.mara.bonds[pal]?.like ?? 0, seen = new Map<Id, Set<string>>(), arrived = new Map<Id, number>();
    await until(p, 5, g.to, () => { for (const a of p.game.actors.values()) if (a.house === 'home') { (seen.get(a.id) ?? seen.set(a.id, new Set()).get(a.id)!).add(`${a.doing} [${a.anim}]`); if (g.coming.includes(a.id) && !arrived.has(a.id)) arrived.set(a.id, p.s.clock.minute); } });
    if (SHOW) { console.log(r.says, JSON.stringify([...arrived]), from); for (const [k, v] of seen) console.log(k, [...v].join(' | ')); console.log(p.said.slice(-60).join('\n')); }
    // They come, a little apart, and near enough on time.
    expect(arrived.size).toBe(g.coming.length);
    const times = [...arrived.values()]; expect(new Set(times).size).toBeGreaterThan(2); expect(Math.min(...times)).toBeGreaterThan(from - 26); expect(Math.max(...times)).toBeLessThan(from + 35);
    const did = [...seen.values()].flatMap((v) => [...v]).join('\n');
    expect(did).toMatch({ tea: /Having tea and .*\[drink\]/, supper: /Having .*\[eat\]/, party: /Dancing.*\[dance\]/, story: /Telling .*\[talk-big\]/, music: /Singing/ }[kind]);
    if (kind === 'supper') expect(did).toMatch(/Cooking for (seven|six)/);
    if (kind === 'story') expect(did).toMatch(/Listening to/);
    await until(p, 5, g.to + 2); expect(ends.length).toBe(1); expect(ends[0]).toBeGreaterThan(0.3); expect(ends[0]).toBeLessThanOrEqual(1);
    const note = c.note()!; if (SHOW) console.log(ends[0], note.text);
    expect(note.kind).toBe(kind); expect(note.text.split(' ').length).toBeGreaterThan(20); expect(note.text).not.toMatch(/\{|undefined|fail|score|!/);
    expect(p.s.residents.mara.bonds[pal].like).toBeGreaterThan(was + 2);
    // And they all get home to bed.
    await until(p, 6, 200);
    for (const a of p.game.actors.values()) expect(`${a.id} ${a.house} ${a.anim}`).toBe(`${a.id} ${p.s.residents[a.id].home} sleep`);
    expect(c.plans()).toEqual([]); expect(errors.mock.calls).toEqual([]); errors.mockRestore();
  }, 60000);

  it('carries on after a reload in the middle', async () => {
    let p = await open(); p.edit((s) => { s.clock.minute = 930; });
    expect(company(p).host('supper', ['finn', 'wren', 'theo'], { day: 5, from: 1150 }).ok).toBe(true);
    await until(p, 5, 1185); p = await p.reload();
    expect(company(p).plans()[0].state).toBe('on');
    let ate = 0; await until(p, 5, 1240, () => { ate = Math.max(ate, [...p.game.actors.values()].filter((a) => a.house === 'home' && a.anim === 'eat').length); });
    expect(ate).toBeGreaterThanOrEqual(4);
    await until(p, 5, 1285); expect(company(p).note()?.kind).toBe('supper');
  }, 60000);
  it('copes with the house being changed in the middle, and nobody is left on a chair that has gone', async () => {
    const p = await open(); p.edit((s) => { s.clock.minute = 930; });
    company(p).host('supper', ['finn', 'noor', 'theo'], { day: 5, from: 1150 });
    await until(p, 5, 1202); expect([...p.game.actors.values()].filter((a) => a.anim === 'eat').length).toBeGreaterThan(2);
    p.house('home', (h) => { for (const i of Object.values(h.items)) if (/dining/.test(i.def)) delete h.items[i.id]; });
    await until(p, 5, 1225); expect([...p.game.actors.values()].filter((a) => a.house === 'home' && a.anim === 'eat').length).toBeGreaterThan(2);
    expect([...p.game.actors.values()].every((a) => !a.using || !!p.s.houses[a.house!]?.items[a.using.item])).toBe(true);
    await until(p, 5, 1285); expect(company(p).note()?.text).toMatch(/chair/);
  }, 60000);
  it('brings supper outside when somebody could not get up the steps', async () => {
    const s = harbour(); for (const r of Object.values(s.houses.home.rooms)) r.raised = true;
    s.houses.home.access = { up: { ...Object.values(s.houses['oda-house'].access)[0], id: 'up', kind: 'steps', x: 6.8, z: 9, width: 1.6, legs: undefined } };
    const p = await open(s); p.edit((d) => { d.clock.minute = 930; });
    company(p).host('supper', ['oda', 'finn', 'noor'], { day: 5, from: 1150 });
    await until(p, 5, 1190);
    // It is a long way round to the table by the ramp, and people stop to chat, so Oda may join at any time in the evening.
    const at = (id: Id) => actor(p, id)!; let joined = false;
    const look = () => { const o = at('oda'), f = at('finn'); joined ||= o.house === 'home' && /eat|talk|listen/.test(o.anim) && Math.hypot(o.x - f.x, o.z - f.z) < 3; };
    await until(p, 5, 1215, look); expect(at('oda').house).toBe('home');
    expect(['finn', 'noor', 'mara', 'ellis'].filter((id) => at(id).house === 'home' && at(id).y < 0.2).length).toBe(4);
    await until(p, 5, 1285, look); expect(joined).toBe(true); expect(company(p).note()!.text).toMatch(/out on deck/);
  }, 60000);
  it('waits for a house on tow, and finds it again at its new mooring', async () => {
    const p = await open(); p.edit((s) => { s.clock.minute = 700; });
    company(p).host('tea', ['finn', 'theo'], { day: 5, from: 810 });
    let towing: { house: Id; from: Id; to: Id; part: number } | null = null;
    p.game.services.provide('moorings', { towing: () => towing, closeness: () => 0.5, loose: (id: Id) => towing?.house === id } as never);
    await until(p, 5, 795); towing = { house: 'home', from: 'b1', to: 'b3', part: 0.5 };
    await until(p, 5, 802); p.edit((s) => { s.houses.home.berth = 'b3'; }); towing = null;
    await until(p, 5, 885);
    expect(company(p).plans()[0]?.came.length ?? 2).toBeGreaterThan(0);
    await until(p, 5, 892); expect(company(p).note()?.text).toMatch(/came for tea/);
  }, 60000);
  it('refuses the past, the small hours, a second party in one day, and nobody at all', async () => {
    const p = await open(), c = company(p);
    expect(c.host('tea', [], { day: 6, from: 810 }).ok).toBe(false); expect(c.host('tea', ['finn'], { day: 5, from: 500 }).ok).toBe(false); expect(c.host('party', ['finn'], { day: 6, from: 200 }).ok).toBe(false);
    expect(c.host('party', ['finn'], { day: 6, from: 1000 }).ok).toBe(true); expect(c.host('tea', ['noor'], { day: 6, from: 660 }).ok).toBe(false);
    expect(c.host('party', ['pip'], { day: 7, from: 1265 })).toMatchObject({ ok: false }); expect(c.host('party', ['someone~finn'], { day: 7, from: 1000 }).ok).toBe(false);
    c.cancel(c.plans()[0].id); expect(c.plans()).toEqual([]); expect(Object.keys(p.s.facts).filter((k) => k.startsWith('gather.'))).toEqual([]);
  });
});

describe('asking one person', () => {
  it('has them answer in character, walk over, and go home again', async () => {
    const p = await open(), c = company(p), r = c.invite('finn'); expect(r.ok).toBe(true); expect(r.says.length).toBeGreaterThan(10);
    expect(await p.run(220, () => actor(p, 'finn')?.house === 'home')).toBe(true); expect(c.whereabouts('finn')).toMatchObject({ here: true });
    expect(c.invite('finn').ok).toBe(false);
    expect(await p.run(400, () => actor(p, 'finn')?.house === 'finn-house')).toBe(true);
  }, 30000);
  it('says no for real reasons', async () => {
    const p = await open(), c = company(p);
    p.edit((s) => { s.clock.minute = 60; }); await p.run(12); expect(c.invite('noor').ok).toBe(false);
    p.edit((s) => { s.clock.minute = 700; }); await p.run(3);
    p.edit((s) => { s.residents.wren.bonds.ellis = { like: 30, love: 0, met: true, feud: true }; }); expect(c.invite('wren')).toMatchObject({ ok: false, says: expect.stringContaining('Ellis') });
    expect(c.invite('mara').ok).toBe(false); expect(c.invite('x~mara').ok).toBe(false);
  });
});

describe('how people feel', () => {
  it('puts a friendship into words', async () => {
    const p = await open(), c = company(p); expect(c.bondWords('mara', 'wren')).toBe('Haven’t really met'); expect(c.bondWords('theo', 'pip')).toBe('Family, and glad of it'); expect(c.bondWords('finn', 'oda')).toBe('Good friends');
  });
  it('mends a row when somebody is sent to say sorry', async () => {
    const p = await open(), c = company(p);
    p.edit((s) => { for (const [a, b] of [['mara', 'finn'], ['finn', 'mara']]) s.residents[a].bonds[b] = { like: 40, love: 0, met: true, feud: true }; s.facts['row.finn+mara'] = `row-rope|${5 * 1440 + 500}||finn`; });
    await p.run(1.5); expect(p.sim.flagOf('home')).toBe('lightning'); expect(p.sim.flagReason('home')).toBe('Mara borrowed Finn’s good rope and it came back shorter'); expect(c.row('finn')).toMatchObject({ with: 'mara' });
    let ok: boolean | null = null; void c.mend('mara', 'finn').then((r) => { ok = r; });
    await p.run(300, () => ok !== null); expect(ok).toBe(true); expect(p.said).toContain('mara: I’ve found the other half of the rope.');
    expect(p.s.residents.finn.bonds.mara.feud).toBeUndefined(); expect(c.bondWords('mara', 'finn')).toBe('Made up, and very polite'); await p.run(1.5); expect(p.sim.flagOf('home')).toBe('sun');
  }, 30000);
  it('has visitors knock when the lightning flag is up', async () => {
    const p = await open(); p.edit((s) => { for (const [a, b] of [['mara', 'ellis'], ['ellis', 'mara']]) s.residents[a].bonds[b].feud = true; s.facts['row.ellis+mara'] = `wash|${5 * 1440 + 530}||ellis`; });
    expect(company(p).invite('oda').ok).toBe(true); let knocked = false;
    await p.run(200, () => { knocked ||= actor(p, 'oda')?.doing === 'Knocking first'; return actor(p, 'oda')?.house === 'home'; }); expect(knocked).toBe(true); expect(actor(p, 'oda')!.house).toBe('home');
  }, 30000);
  it('goes on for two months: friendships move, love is slow, rows are rare and always mend, and children stay out of it', async () => {
    const p = await open(), rows: number[] = [], sweet: string[] = [], mended: number[] = []; p.game.store.dispatch('clock.speed', { speed: 3 });
    p.game.bus.on('bond.turned', (e) => { const now = p.s.clock.day; if (e.to === 'row') rows.push(now); if (e.to === 'mended') mended.push(now); if (e.to === 'sweet') sweet.push(`${e.a}+${e.b} on ${now}`); });
    const r = await watch(p, 60); if (SHOW) { console.log({ rows, mended, sweet }); for (const x of Object.values(p.s.residents)) console.log(x.id, Object.entries(x.bonds).map(([o, b]) => `${o}:${Math.round(b.like)}/${Math.round(b.love)}${b.feud ? '!' : ''}`).join(' ')); console.log(p.s.facts); }
    expect(r.faults).toEqual([]);
    expect(rows.length).toBeGreaterThan(1); expect(rows.length).toBeLessThan(12); expect(rows.length - mended.length).toBeLessThanOrEqual(1);
    for (const [i, d] of mended.entries()) expect(d - rows[i]).toBeLessThanOrEqual(4);
    expect(Object.values(p.s.residents.pip.bonds).every((b) => b.love === 0 && !b.feud)).toBe(true); expect(p.s.residents.theo.bonds.pip.love).toBe(0);
    for (const x of sweet) expect(Number(x.split(' on ')[1]) - 5).toBeGreaterThan(14);
    expect(new Set(Object.values(p.s.residents).flatMap((x) => Object.values(x.bonds).map((b) => Math.round(b.like / 10)))).size).toBeGreaterThan(4);
  }, 180000);
});

describe('old saves', () => {
  it('open without any of this in them, and get their histories', async () => {
    const s = harbour(); for (const r of Object.values(s.residents)) if (r.id !== 'mara' && r.id !== 'ellis') r.bonds = {};
    const p = await open(JSON.parse(JSON.stringify(s)) as GameState);
    expect(p.s.residents.finn.bonds.oda.like).toBeGreaterThan(50); expect(p.s.facts['kin.pip+theo']).toBe(true); expect(company(p).plans()).toEqual([]); expect(company(p).note()).toBe(null);
    p.edit((d) => { d.facts['gather.bad'] = '{nonsense'; }); expect(company(p).plans()).toEqual([]);
  });
});
