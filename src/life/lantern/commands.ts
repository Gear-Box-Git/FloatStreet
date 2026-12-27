import { PEOPLE } from '@/content/people/starters';
import { defineCommand } from '@/core/store';
import { newId } from '@/core/util';
import { cloneLook, items, prints } from '@/data/defs';
import { isForeign } from '@/net/doc';
import { quayEnd } from '@/sim/gangway';
import { lanternShapes, type Gift } from './contracts';
import { keepsakeOf, NEWS, readWishes, WISH_MAX } from './rules';

/** The street, whoever the player has or has not met. The first two live at the player's. */
export const STREET = Object.keys(PEOPLE).filter((id) => id !== 'mara' && id !== 'ellis');

defineCommand('lantern.gather', {}, (s) => {
  for (const id of STREET) {
    if (s.residents[id]) continue;
    const r = structuredClone(PEOPLE[id]), at = quayEnd(id);
    r.spot = { house: '', x: at.x, y: at.y, z: at.z, heading: 0 };
    s.residents[id] = r;
  }
});
defineCommand('lantern.joined', {}, (s, a): Gift | null => {
  if (s.facts['lantern.joined'] === a.night) return null;
  s.facts['lantern.joined'] = a.night;
  const here = [...a.mine, ...a.street].filter((id) => s.residents[id] && !isForeign(id)), more = (v: number, by: number) => Math.min(100, Math.max(v, Math.min(96, v + by)));
  for (const id of here) { const n = s.residents[id].needs; n.company = more(n.company, 24); n.purpose = more(n.purpose, 18); }
  for (const x of a.mine) for (const y of here) {
    if (x === y || !s.residents[x]) continue;
    for (const [p, q] of [[x, y], [y, x]]) { const b = (s.residents[p].bonds[q] ??= { like: 0, love: 0, met: false }); b.met = true; b.like = Math.min(100, b.like + 5); }
  }
  // Counted by `net.lanterns`, which has already heard about this lantern.
  const night = Number(s.facts['lantern.nights'] ?? 1), item = items.find(keepsakeOf(a.style));
  if (item) s.unlocks[`item:${item.id}`] = true;
  if (!s.facts['lantern.keepsake'] && item) {
    s.storage[newId('kept')] = { def: item.id, look: cloneLook(a.look) };
    s.facts['lantern.keepsake'] = a.night;
    return { kind: 'keepsake', id: item.id, name: item.name };
  }
  const news = NEWS.find((n) => n.night <= night && !s.unlocks[n.key]);
  if (!news) return null;
  s.unlocks[news.key] = true;
  const id = news.key.split(':')[1];
  return { kind: news.kind, id, name: (news.kind === 'shape' ? lanternShapes : prints).find(id)?.name ?? '' };
});
defineCommand('lantern.glow', {}, (s, a) => { s.facts['lantern.glow'] = JSON.stringify(a.glow); });
defineCommand('lantern.wish', {}, (s, a) => {
  // Only tonight's: a wish has gone out with the tide by next week.
  const wishes = readWishes(s), kept = Object.fromEntries(Object.entries(wishes).slice(-5)), wish = a.wish.trim().slice(0, WISH_MAX);
  if (wish) s.facts['lantern.wishes'] = JSON.stringify({ ...kept, [a.lantern]: wish });
});
defineCommand('lantern.home', {}, (s, a) => { if (s.clock.minute < a.minute) s.clock.minute = a.minute; });
