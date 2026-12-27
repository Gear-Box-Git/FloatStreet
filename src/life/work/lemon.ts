/**
 * The harbour's first lemon. Theo's favour ends with a feeling of lemon; this is what comes of it.
 * `lemon.day` is when the tree settled in and `lemon.stage` how far it has got. It happens once.
 */
import { nearestSpot, itemProblem } from '@/build/rules';
import type { GameState, PlacedItem } from '@/core/types';
import { newId } from '@/core/util';
import { cloneLook, items } from '@/data/defs';
import { isForeign } from '@/net/doc';
import type { Ctx } from '@/sim/mind';

/** Days after it settles in: blossom, a green bead, a green lemon, a lemon. Rather more than two weeks in all. */
export const LEMON_DAYS = [3, 7, 11, 16];
const SAYS = ['', 'The lemon tree is in blossom. Theo has been told. Theo has told everybody.', 'There’s a small green bead on the lemon tree. It’s either a lemon or a very committed leaf.', 'It’s a lemon. A green one, but it’s shaped like it means it.', 'It’s yellow. There is a lemon.'];
type S = Readonly<GameState>;
export const lemonStage = (s: S): number => Number(s.facts['lemon.stage'] ?? 0);

/** The tree Theo left: whatever round tree was not here before he came. */
function theirs(s: S): { house?: string; id: string } | null {
  const before = String(s.quests['theo-lemon']?.vars.plants ?? '').split('|');
  for (const h of Object.values(s.houses)) if (!isForeign(h.id)) for (const i of Object.values(h.items)) if (i.def === 'theo-lemon-tree') return { house: h.id, id: i.id };
  for (const [id, i] of Object.entries(s.storage)) if (i.def === 'theo-lemon-tree') return { id };
  const tree = Object.values(s.houses[s.player.house]?.items ?? {}).find((i) => i.def === 'tree-pot' && !before.includes(i.id));
  if (tree) return { house: s.player.house, id: tree.id };
  const packed = Object.keys(s.storage).find((id) => id.startsWith('lemon.') && s.storage[id].def === 'tree-pot');
  return packed ? { id: packed } : null;
}
function grow(d: GameState, stage: number): void {
  const def = items.get('theo-lemon-tree'), look = cloneLook(def.look), at = theirs(d);
  look.shape.growth = stage / 4;
  d.facts['lemon.stage'] = stage;
  const held = at && (at.house ? d.houses[at.house].items[at.id] : d.storage[at.id]);
  if (held) {
    // Whatever pot and colours it has been given since are kept. Only the tree changes.
    if (held.def === 'theo-lemon-tree') held.look.shape.growth = stage / 4; else { look.c[2] = held.look.c[2]; held.def = 'theo-lemon-tree'; held.look = look; }
    return;
  }
  const oda = d.houses['oda-house'];
  if (d.facts['lemon.end'] === 'oda' && oda) {
    const it: PlacedItem = { id: 'oda-house.lemon', def: 'theo-lemon-tree', look, at: { kind: 'deck' }, x: oda.raft.w - 2.6, z: oda.raft.d - 1.2, y: 0, rot: 0 }, plain = JSON.parse(JSON.stringify(oda)), spot = itemProblem(plain, it) ? nearestSpot(plain, it) : it;
    if (spot) { oda.items[spot.id] = spot; return; }
  }
  // Packed off and lost. Theo kept a cutting, being Theo.
  d.storage[newId('lemon')] = { def: 'theo-lemon-tree', look };
}

export function tickLemon(c: Ctx): void {
  const s = c.game.store.state, { day, minute } = s.clock, stage = lemonStage(s);
  if (typeof s.facts['lemon.end'] !== 'string' || stage >= 4 || c.game.mode.id !== 'live') return;
  const from = s.facts['lemon.day'];
  if (typeof from !== 'number') { c.game.store.dispatch('sim.write', { apply: (d) => { d.facts['lemon.day'] = day; } }); return; }
  // Settled in the first night, and then only ever found changed in the morning.
  const due = LEMON_DAYS.filter((n) => day - from >= n).length;
  if (minute < 480 || (due <= stage && !(day > from && s.facts['lemon.stage'] === undefined))) return;
  const next = s.facts['lemon.stage'] === undefined ? 0 : stage + 1;
  c.game.store.dispatch('sim.write', {
    apply: (d) => {
      grow(d, next);
      if (next < 4) return;
      d.storage[newId('lemon')] = { def: 'first-lemon', look: cloneLook(items.get('first-lemon').look) };
      for (const r of Object.values(d.residents)) if (!isForeign(r.id) && (r.home === d.player.house || r.id === 'theo' || r.id === 'oda')) { r.needs.purpose = Math.min(100, r.needs.purpose + 25); r.needs.company = Math.min(100, r.needs.company + 15); }
    },
  });
  if (next) c.game.bus.emit('lemon.grew', { stage: next, text: SAYS[next] });
  if (next === 4) {
    const theo = c.minds.get('theo'), any = theo ?? [...c.minds.values()].find((m) => m.actor.house === s.player.house && !m.asleep);
    if (any) c.says(any.id, theo ? 'It’s here. I don’t know what to say to it.' : 'Someone fetch Theo. Quietly. Don’t startle it.', 'happy');
  }
}
