/**
 * Plays for weeks with nobody watching: random edits, conversations, undo, saves and reloads, checking
 * after each that the save still makes sense. Everything follows from the seed, except new ids.
 */
import '@/content';
import { createGame } from '@/app/createGame';
import { newGame } from '@/app/newGame';
import { buildSystem } from '@/build';
import { findItemSpot, findRoomSpot } from '@/build/aim';
import { itemProblem, mayEdit, restingOn, roomProblem } from '@/build/rules';
import '@/characters/commands';
import type { Game } from '@/core/game';
import type { Store } from '@/core/store';
import type { GameState, House, Id, PlacedItem, Turn } from '@/core/types';
import { newId, rng } from '@/core/util';
import { clothing, cloneLook, floorStyles, items, openings, porches, railings, roofs, rooms, sidings, wallStyles } from '@/data/defs';
import { PALETTE } from '@/data/palette';
import { createNetSystem } from '@/net';
import { questsSystem } from '@/quests';
import { quests } from '@/quests/contracts';
import { migrate, settle } from '@/save/migrate';
import { createSaveService, type Autosave } from '@/save/service';
import { Slots } from '@/save/slots';
import { MemoryVault } from '@/save/vault';
import { simSystem } from '@/sim';
import { navOf } from '@/sim/nav';
import type { Sim } from '@/sim/sim';

const read = (raw: unknown): GameState => settle(migrate(raw), newGame());
const listeners = (g: Game) => [...(g.bus as unknown as { handlers: Map<string, Set<unknown>> }).handlers.values()].reduce((n, s) => n + s.size, 0) + (g.store as unknown as { listeners: Set<unknown> }).listeners.size;

/** A way up may stand in something's way: the tools allow it and say so. */
const WAY = /^The (steps|ramp|hoist) (are|is) in the way/;
/** Nor is a neighbour's picture taken down when a doorway opens behind it. */
const HANGS = /^There is (a doorway|a window|no wall) there/;
/** Everything wrong with a save, in words. */
export function troubles(s: Readonly<GameState>): string[] {
  const out: string[] = [], bad = (v: unknown, path: string): void => {
    if (v === undefined || (typeof v === 'number' && !Number.isFinite(v))) out.push(`${path} is ${v}`);
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) bad(x, `${path}.${k}`);
  };
  bad(s, 'save');
  if (!Number.isInteger(s.shells) || s.shells < 0) out.push(`${s.shells} shells`);
  if (s.residents[s.player.active]?.home !== s.player.house) out.push('the player is nobody at home');
  if (!s.houses[s.player.house]) out.push('no house');
  for (const h of Object.values(s.houses)) {
    for (const [k, r] of Object.entries(h.rooms)) { if (k !== r.id) out.push(`${h.id}: room ${k} calls itself ${r.id}`); const no = roomProblem(h, r); if (no && !WAY.test(no)) out.push(`${h.id}: ${r.id}: ${no}`); }
    for (const [k, i] of Object.entries(h.items)) {
      if (k !== i.id) out.push(`${h.id}: item ${k} calls itself ${i.id}`);
      if (i.at.kind === 'room' && !h.rooms[i.at.id]) out.push(`${h.id}: ${i.def} ${k} is in a room that has gone`);
      if (i.on && !h.items[i.on]) out.push(`${h.id}: ${i.def} ${k} stands on something that has gone`);
      if (restingOn(h, k).some((q) => q.on === k && (q.at.kind !== i.at.kind || (q.at.kind === 'room' && i.at.kind === 'room' && q.at.id !== i.at.id)))) out.push(`${h.id}: something on ${k} was left behind`);
      if (i.at.kind !== 'room' || h.rooms[i.at.id]) { const no = itemProblem(h, i); if (no && !WAY.test(no) && !(h.owner !== 'player' && i.wall && HANGS.test(no))) out.push(`${h.id}: ${i.def} ${k}: ${no}`); }
    }
  }
  for (const r of Object.values(s.residents)) {
    if (r.spot.house && !s.houses[r.spot.house]) out.push(`${r.id} is in a house that has gone`);
    for (const [k, v] of Object.entries(r.needs)) if (v < 0 || v > 100) out.push(`${r.id} ${k} ${v}`);
  }
  return out;
}

export interface Report { trouble: Map<string, string>; done: Record<string, number>; refused: Record<string, number>; questsDone: string[]; day: number; endings: string[]; listeners: number[]; onJetty: Record<string, number>; snaps: string[] }

export async function soak(seed: number, days: number, tell: (s: string) => void = () => {}): Promise<Report> {
  const rand = rng(seed), pick = <T,>(l: readonly T[]): T => l[Math.floor(rand() * l.length)], chance = (p: number) => rand() < p;
  const out: Report = { trouble: new Map(), done: {}, refused: {}, questsDone: [], day: 0, endings: [], listeners: [], onJetty: {}, snaps: [] };
  const vault = new MemoryVault();
  let game!: Awaited<ReturnType<typeof createGame>>, save!: Autosave, last = 'the start', slot = 'one', known = new Set<string>();
  const note = (what: string) => { if (!out.trouble.has(what)) { out.trouble.set(what, `day ${game.store.state.clock.day} ${game.store.state.clock.minute}, after ${last}`); tell(`${what} (${out.trouble.get(what)})`); } };
  const check = (after: string) => { last = after; const now = troubles(game.store.state); for (const t of now) if (!known.has(t)) note(t); known = new Set(now); };
  const open = async (state: GameState) => {
    game = await createGame(state, [simSystem, buildSystem, questsSystem, createNetSystem(() => 0)]);
    save = createSaveService(game, { slots: new Slots(vault), slot, clean: true, platform: { give: async () => true, pick: async () => null, restart() {} }, read });
    game.bus.emit('game.loaded', { fresh: false });
  };
  await open(newGame(seed));
  known = new Set(troubles(game.store.state)); for (const k of known) note(`from the start: ${k}`);
  const sim = () => game.services.get('sim') as Sim, qs = () => game.services.get('quests'), tools = () => game.services.get('build'), s = () => game.store.state;
  const colour = () => pick(PALETTE).id, paint = (l: { c: [string, string, string]; print: string | null; shape: Record<string, number> }) => ({ ...cloneLook(l), c: [colour(), colour(), colour()] as [string, string, string] });

  const send = (type: Parameters<Store['dispatch']>[0], args: unknown): boolean => {
    const before = s();
    let ok = false;
    try { const r = game.store.dispatch(type, args as never); ok = r.ok; if (!r.ok && s() !== before) note(`${type} was refused but changed something`); } catch (e) { last = type; note(`${type} threw ${(e as Error).message}`); }
    const tally = ok ? out.done : out.refused; tally[type] = (tally[type] ?? 0) + 1;
    if (ok) { const n = out.trouble.size; check(type); if (out.trouble.size > n) tell(`  by ${JSON.stringify(args)} from ${JSON.stringify([...out.trouble.keys()].slice(n).map((t) => Object.values(before.houses).map((h) => h.items[t.split(' ')[2]?.slice(0, -1)])))}`); }
    return ok;
  };
  const edit = (hid: Id): void => {
    const h: House = s().houses[hid], room = pick(Object.values(h.rooms)), item = pick(Object.values(h.items)), turn = Math.floor(rand() * 4) as Turn;
    const n = rand() * 17;
    if (n < 1) { const d = pick(rooms.all()), furnished = chance(0.6), at = findRoomSpot(h, d.id, furnished); send('room.add', { house: hid, def: d.id, furnished, ...(at ?? { x: Math.floor(rand() * h.raft.w), z: Math.floor(rand() * h.raft.d), rot: turn, level: chance(0.4) ? 1 : 0, raised: chance(0.3) }) }); }
    else if (n < 3 && room) send('room.move', { house: hid, room: room.id, x: room.x + Math.round(rand() * 6 - 3), z: room.z + Math.round(rand() * 6 - 3), rot: chance(0.5) ? room.rot : turn, level: chance(0.85) ? room.level : 1, raised: room.raised });
    else if (n < 3.6 && room && Object.keys(h.rooms).length > 2) send('room.remove', { house: hid, room: room.id, keep: chance(0.6) });
    else if (n < 4.4 && room) send('room.raise', { house: hid, room: room.id, raised: !room.raised });
    else if (n < 5.4 && room) { const wall = chance(0.5); send('room.style', { house: hid, room: room.id, part: wall ? 'wall' : 'floor', look: paint(wall ? room.wall : room.floor), ...(chance(0.5) ? { style: pick((wall ? wallStyles : floorStyles).all()).id } : {}) }); }
    else if (n < 6.4 && room) { const has = Object.keys(room.openings); if (has.length && chance(0.4)) send('opening.set', { house: hid, room: room.id, id: pick(has), opening: null }); else { const d = pick(openings.all()); send('opening.set', { house: hid, room: room.id, id: newId('open'), opening: { def: d.id, look: paint(d.look), side: pick(['n', 'e', 's', 'w'] as const), t: Math.round(rand() * 40) / 10 } }); } }
    else if (n < 9) {
      const stored = chance(0.4) ? pick(Object.keys(s().storage)) : undefined, d = stored ? items.get(s().storage[stored].def) : pick(items.all());
      const it: PlacedItem = { id: newId('item'), def: d.id, look: paint(d.look), at: { kind: 'deck' }, x: 0, y: 0, z: 0, rot: 0 }, at = findItemSpot(h, it, chance(0.7) ? room?.id ?? null : null, room?.level ?? 0);
      if (at) send('item.add', { house: hid, item: at, ...(stored ? { stored } : {}) });
    } else if (n < 11.5 && item) {
      const d = items.get(item.def);
      if (d.mount === 'floor' || d.mount === 'rug') { const to = chance(0.75) && room ? { at: { kind: 'room' as const, id: room.id }, x: rand() * rooms.get(room.def).w, z: rand() * rooms.get(room.def).d } : { at: { kind: chance(0.9) ? 'deck' as const : 'roof' as const }, x: rand() * h.raft.w, z: rand() * h.raft.d }; send('item.move', { house: hid, item: item.id, ...to, y: 0, rot: turn * Math.PI / 2 }); }
      else { const at = findItemSpot(h, item, room?.id ?? null, room?.level ?? 0); if (at) send('item.move', { house: hid, item: item.id, at: at.at, x: at.x, y: at.y, z: at.z, rot: at.rot, on: at.on, wall: at.wall }); }
    } else if (n < 12.5 && item) { const d = items.get(item.def), l = paint(item.look); for (const q of d.sliders ?? []) if (chance(0.5)) l.shape[q.id] = rand(); send('item.look', { house: hid, item: item.id, look: l }); }
    else if (n < 13.3 && item) send(chance(0.7) ? 'item.store' : 'item.remove', { house: hid, item: item.id });
    else if (n < 14.3) { const [k, reg] = pick([['roof', roofs], ['porch', porches], ['siding', sidings], ['railing', railings]] as const); send('exterior.set', { house: hid, patch: { [k]: pick(reg.all()).id, [`${k}Look`]: paint(h.exterior.roofLook) } }); }
    else if (n < 15.3) { const kind = chance(0.5) ? 'ramp' : 'hoist'; tools().designAccess(hid, kind); check(`design ${kind}`); if (kind === 'ramp') for (let i = 0; i < 4; i++) { const a = pick(['longer', 'shorter', 'turn', 'add-leg', 'drop-leg', 'wider', 'narrower', 'rail'] as const); tools().ramp(a); check(`ramp ${a}`); } }
    else if (n < 15.8) { const a = pick(Object.keys(h.access)); if (a) send('access.remove', { house: hid, id: a }); }
    else { const r = pick(Object.values(s().residents)), c = pick(clothing.all()); send('resident.wear', { resident: r.id, occasion: r.wearing, layer: c.layer, piece: { def: c.id, look: paint(c.look) } }); }
  };

  /** A visit to the building screen, as the interface does it: a clean history in, and a clean one out. */
  const session = async (): Promise<void> => {
    const lent = Object.keys(s().houses).filter((h) => h !== s().player.house && mayEdit(s(), h)), hid = lent.length && chance(0.5) ? pick(lent) : s().player.house, live = chance(0.2);
    if (!live) { game.setMode(chance(0.5) ? 'build' : 'decorate', { house: hid }); game.store.clearHistory(); }
    if (chance(0.5)) send('sim.write', { apply: (d: GameState) => { d.shells += 400; } });
    for (let i = 0, n = 3 + Math.floor(rand() * 12); i < n; i++) {
      if (!mayEdit(s(), hid)) break;
      edit(hid);
      if (chance(0.25)) { game.store.undo(); check('undo'); if (chance(0.5)) { game.store.redo(); check('redo'); } }
      if (chance(0.5)) await run(rand() * 3);
    }
    if (chance(0.3)) {
      while (game.store.redo()) check('redo');
      const was = JSON.stringify(s().houses[hid]); let n = 0;
      while (game.store.undo()) { n++; check('undo'); }
      while (game.store.redo()) { n--; check('redo'); }
      if (n || JSON.stringify(sorted(s().houses[hid])) !== JSON.stringify(sorted(JSON.parse(was)))) note(`undoing and redoing everything did not come back to the same house (${n})`);
    }
    if (!live) { game.store.clearHistory(); game.setMode('live'); }
  };

  const lost = new Map<Id, number>(), shut = new Map<Id, number>(), shutIn = new Set<Id>();
  const people = (dt: number): void => {
    for (const a of game.actors.values()) {
      if (![a.x, a.y, a.z, a.heading].every(Number.isFinite)) note(`${a.id} is nowhere`);
      if (!s().residents[a.id]) note(`${a.id} is about but not in the save`);
      const h = a.house ? s().houses[a.house] : undefined;
      if (a.house && !h) note(`${a.id} is in a house that is not here`);
      lost.set(a.id, a.house ? 0 : (lost.get(a.id) ?? 0) + dt); out.onJetty[a.id] = Math.max(out.onJetty[a.id] ?? 0, lost.get(a.id)!);
      if (lost.get(a.id)! > 1500) note(`${a.id} has been on the jetty for ever, ${a.doing}`);
      if (!h || game.mode.id !== 'live') { shut.set(a.id, 0); continue; }
      const m = sim().minds.get(a.id)!, nav = navOf(h), from = nav.nearest(m.perch ?? a, m.wheels, 1.2), land = nav.landing(m.wheels), ok = !!from && !!land && nav.areaOf(from, m.wheels) === nav.areaOf(land, m.wheels);
      shut.set(a.id, ok ? 0 : (shut.get(a.id) ?? 0) + dt);
      if (shut.get(a.id)! > 120 && !shutIn.has(a.id)) { shutIn.add(a.id); note(`${a.id} has been shut in at ${h.id} for two minutes, ${a.doing} ${a.x.toFixed(1)},${a.y.toFixed(1)},${a.z.toFixed(1)} held ${a.held}, landing ${!!land}`); out.snaps.push(JSON.stringify(s())); }
      if (ok) shutIn.delete(a.id);
    }
    for (const [k, id] of sim().slots) if (!sim().minds.has(id)) note(`${k} is kept for ${id}, who is not here`);
  };
  let talkFor = 0;
  const run = async (seconds: number): Promise<void> => {
    for (let t = 0; t < seconds; t += 0.1) { game.tick(0.1); if (Math.floor(t * 10) % 5 === 0) await Promise.resolve(); if (Math.floor(t * 10) % 40 === 0) { people(4); await Promise.resolve(); } }
  };
  const converse = async (): Promise<void> => {
    talkFor = 0;
    while (qs().talk()) { const t = qs().talk()!; if (t.choices.length) qs().choose(pick(t.choices).id); else qs().next(); if (++talkFor > 80) { note(`${t.quest} talks for ever`); break; } if (chance(0.3)) await run(0.4); }
    check('a talk');
  };
  const before = new Map<string, number>();
  let next = 0, reloads = 0;
  while (s().clock.day < 5 + days) {
    const { day, minute } = s().clock, now = day * 1440 + minute;
    if (s().clock.speed !== 3) send('clock.speed', { speed: 3 });
    if (qs().talk()) { await converse(); continue; }
    if (['build', 'decorate', 'dress'].includes(game.mode.id)) game.setMode('live');
    await run(8);
    if (now < next) continue;
    next = now + 20 + rand() * 160;
    for (const [id, q] of Object.entries(s().quests)) {
      if (q.status === 'done') { if (!out.questsDone.includes(id)) { out.questsDone.push(id); out.endings.push(`${id}:${q.answer} day ${day}`); } continue; }
      if (!before.has(id)) before.set(id, day);
      if (day - before.get(id)! > 12) {
        // Random furniture can block a doorway for weeks. That is fair, so long as the card says so.
        const hint = quests.get(id).steps.find((x) => x.id === q.step)?.goal?.(game).hint;
        if (!hint) note(`${id} has been stuck at ${q.step} for twelve days with nothing to say why`);
      }
    }
    const n = rand();
    if (n < 0.35) await session();
    else if (n < 0.6) {
      const q = Object.entries(s().quests).find(([, v]) => v.status !== 'done');
      if (q) {
        const def = quests.get(q[0]), step = def.steps.find((x) => x.id === q[1].step);
        if (q[0] === 'oda-front-step' && q[1].step === 'build' && chance(0.6)) {
          const h = s().houses['oda-house'], way = pick(['hoist', 'move', 'ramp'] as const);
          game.setMode('build', { house: 'oda-house', task: way }); game.store.clearHistory();
          if (way === 'move') for (const r of Object.values(h.rooms)) { if (r.raised) send('room.raise', { house: 'oda-house', room: r.id, raised: false }); } else { tools().designAccess('oda-house', way); check(`design ${way}`); }
          await run(2); game.setMode('live'); await run(3);
        } else if (step?.talk) { qs().startTalk(step.talk.with); await run(45); if (qs().talk()) await converse(); }
        else qs().follow();
      }
    } else if (n < 0.75) { const who = pick(Object.values(s().residents)), h = pick(Object.values(s().houses)); void sim().goTo(who.id, h.id, { x: rand() * h.raft.w, y: 0, z: rand() * h.raft.d }); }
    else if (n < 0.82) { const h = s().houses[s().player.house], it = pick(Object.values(h.items).filter((i) => items.get(i.def).uses?.length)); if (it) void sim().use(s().player.active, it.id, pick(items.get(it.def).uses!).id); }
    else if (n < 0.86) { const r = pick(Object.values(s().residents)); send('player.active', { resident: r.id }); }
    else if (n < 0.93) {
      // Save, then open it again: either a fresh start or straight over the running game.
      await save.save(); reloads++;
      const got = (await new Slots(vault).read(read))!.value;
      if (JSON.stringify(got) !== JSON.stringify(s())) note('what was read back is not what was saved');
      if (chance(0.5)) { save.dispose(); game.dispose(); await open(got); } else { game.store.replace((await save.load(save.active))!); game.bus.emit('game.loaded', { fresh: false }); game.setMode('live'); }
      check('a reload'); out.listeners.push(listeners(game));
      if (new Set([...vault.map.keys()].map((k) => k.split('/')[0])).size !== 1) note(`slots: ${[...vault.map.keys()]}`);
    }
    check('daily life');
  }
  out.day = s().clock.day; tell(`reloads ${reloads}`);
  save.dispose(); game.dispose();
  return out;
}
const sorted = (v: unknown): unknown => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, sorted(x)])) : v);
