import { defineCommand, reject } from '@/core/store';
import type { GameState } from '@/core/types';
import { cloneLook, items, openings } from '@/data/defs';
import { newId } from '@/core/util';
import { quests, sites, type Effect } from './contracts';

/** Effects that would be wrong to do twice. The rest only set things, so repeating them is harmless. */
const ONCE = new Set<Effect['do']>(['shells', 'give', 'bond']);

/** The building screens call these shelves by shorter names than the rules do. */
function alsoKnownAs(key: string): string[] {
  const [shelf, id] = key.split(':');
  return shelf === 'opening' ? [`${openings.find(id)?.kind ?? 'window'}:${id}`] : shelf === 'wallStyle' ? [`wall:${id}`] : shelf === 'floorStyle' ? [`floor:${id}`] : [];
}
/** Raft sizes by how many rooms they hold. The last is the largest a berth takes. */
const RAFTS: Record<number, { w: number; d: number }> = { 6: { w: 14, d: 12 }, 8: { w: 15, d: 13 }, 10: { w: 16, d: 13 }, 12: { w: 16, d: 14 } };

/** The part of an effect that lives in the save. Modes, scenes and functions are left to the runner. */
function change(s: GameState, quest: string, e: Effect): void {
  const q = s.quests[quest];
  switch (e.do) {
    case 'step': q.step = e.step; break;
    case 'set': q.vars[e.key] = e.value; break;
    case 'fact': s.facts[e.key] = e.value; break;
    case 'unlock': s.unlocks[e.key] = true; for (const k of alsoKnownAs(e.key)) s.unlocks[k] = true; break;
    case 'shells': s.shells = Math.max(0, s.shells + e.amount); break;
    case 'give': { const def = items.find(e.def); if (def) s.storage[newId('gift')] = { def: def.id, look: cloneLook(def.look) }; break; }
    case 'bond': for (const [a, b] of [[e.a, e.b], [e.b, e.a]]) {
      const r = s.residents[a];
      if (!r || !s.residents[b]) continue;
      const k = (r.bonds[b] ??= { like: 0, love: 0, met: true });
      k.met = true; k.like = Math.max(-100, Math.min(100, k.like + (e.like ?? 0))); k.love = Math.max(0, Math.min(100, k.love + (e.love ?? 0)));
    } break;
    case 'raft': {
      const raft = s.houses[s.player.house]?.raft, to = RAFTS[e.rooms];
      if (raft && to) { raft.w = Math.max(raft.w, to.w); raft.d = Math.max(raft.d, to.d); raft.maxRooms = Math.max(raft.maxRooms, e.rooms); }
      break;
    }
    case 'site': { const def = sites.find(e.site); if (def) { s.houses[def.id] ??= def.make(); s.facts[`lend.${def.id}`] = true; } break; }
    case 'gather': if (s.houses[e.house]) for (const who of e.who) s.facts[`visit.${who}`] = e.house; break;
    case 'about': { const r = s.residents[e.resident]; if (r) { if (e.job !== undefined) r.job = e.job; if (e.hobby !== undefined) r.hobby = e.hobby; } break; }
    case 'feud': for (const [a, b] of [[e.a, e.b], [e.b, e.a]]) {
      if (!s.residents[a] || !s.residents[b]) continue;
      const k = (s.residents[a].bonds[b] ??= { like: 0, love: 0, met: true });
      if (e.on) k.feud = true; else delete k.feud;
    } break;
    case 'moveIn': if (s.residents[e.resident] && s.houses[e.house]) s.residents[e.resident].home = e.house; break;
    case 'lend': if (e.on) s.facts[`lend.${e.house}`] = true; else delete s.facts[`lend.${e.house}`]; break;
    case 'recipe': s.recipes[e.id] ??= { id: e.id, name: e.name, maker: e.maker, look: cloneLook(e.look), createdDay: s.clock.day }; break;
    // Written down so a scene cut off by closing the game is played when it is next opened.
    case 'scene': if (!q.vars[`seen.${e.scene}`]) q.vars.scene = e.scene; break;
    default: break;
  }
}
function applyAll(s: GameState, quest: string, key: string, effects: Effect[]): void {
  const q = s.quests[quest], mark = `did.${key}`, again = q.vars[mark] === true;
  for (const e of effects) if (!again || !ONCE.has(e.do)) change(s, quest, e);
  if (effects.some((e) => ONCE.has(e.do))) q.vars[mark] = true;
}

defineCommand('quest.offer', {}, (s, a) => {
  const def = quests.find(a.quest);
  if (!def || s.quests[a.quest]) return reject('Already offered.');
  s.quests[a.quest] = { status: 'offered', step: def.steps[0].id, answer: null, vars: {}, startedDay: s.clock.day };
  s.facts['quests.offered'] = s.clock.day * 1440 + s.clock.minute;
  for (const v of def.visitors ?? []) s.facts[`visit.${v}`] = s.player.house;
});
defineCommand('quest.begin', {}, (s, a) => {
  const def = quests.find(a.quest);
  if (!def) return reject('There is no such favour.');
  const q = (s.quests[a.quest] ??= { status: 'offered', step: def.steps[0].id, answer: null, vars: {}, startedDay: s.clock.day });
  if (q.status !== 'offered') return reject('Already begun.');
  q.status = 'active'; q.startedDay = s.clock.day;
  // Whatever was begun last is what they are doing.
  s.facts['quests.pin'] = a.quest;
});
defineCommand('quest.pin', {}, (s, a) => { if (!s.quests[a.quest] || s.quests[a.quest].status === 'done') return reject('That one is finished.'); s.facts['quests.pin'] = a.quest; });
/** Unlocks a finished quest gives that this save has not got, because the save is older than the reward. */
export const owed = (s: Readonly<GameState>): Extract<Effect, { do: 'unlock' }>[] => Object.entries(s.quests).flatMap(([id, q]) => (q.status === 'done' ? quests.find(id)?.rewards ?? [] : []).filter((e): e is Extract<Effect, { do: 'unlock' }> => e.do === 'unlock' && !s.unlocks[e.key]));
defineCommand('quest.catch-up', {}, (s) => { for (const e of owed(s)) change(s, '', e); });
defineCommand('quest.answer', {}, (s, a) => {
  const q = s.quests[a.quest], def = quests.find(a.quest);
  if (!q || !def?.answers.some((x) => x.id === a.answer)) return reject('That is not one of the answers.');
  q.answer = a.answer;
});
defineCommand('quest.apply', {}, (s, a) => {
  if (!s.quests[a.quest]) return reject('That favour has not begun.');
  applyAll(s, a.quest, a.key, a.effects);
});
defineCommand('quest.finish', {}, (s, a) => {
  const q = s.quests[a.quest], def = quests.find(a.quest);
  if (!q || !def || q.status === 'done') return reject('Already finished.');
  q.status = 'done'; q.doneDay = s.clock.day;
  applyAll(s, a.quest, 'rewards', def.rewards);
  s.facts['quests.lastId'] = a.quest;
  s.facts['quests.last'] = s.clock.day * 1440 + s.clock.minute;
  // Someone with other business on the deck stays for that.
  const waited = new Set(Object.entries(s.quests).flatMap(([id, o]) => (o.status === 'done' ? [] : quests.find(id)?.visitors ?? [])));
  for (const v of def.visitors ?? []) if (waited.has(v)) s.facts[`visit.${v}`] = s.player.house; else delete s.facts[`visit.${v}`];
});
