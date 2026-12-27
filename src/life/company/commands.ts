import { defineCommand, reject } from '@/core/store';
import type { Id } from '@/core/types';
import { isForeign } from '@/net/doc';
import { pairKey } from '@/sim/lines';
import './contracts';

/** People who knew each other long before the player tied up here. */
const OLD_FRIENDS: [Id, Id, number][] = [
  ['theo', 'pip', 90], ['finn', 'oda', 64], ['noor', 'theo', 48], ['finn', 'pip', 46], ['noor', 'oda', 42], ['oda', 'pip', 40], ['theo', 'finn', 38], ['wren', 'finn', 36],
  ['noor', 'pip', 34], ['theo', 'oda', 34], ['wren', 'pip', 30], ['noor', 'finn', 30], ['theo', 'wren', 28], ['wren', 'noor', 22], ['wren', 'oda', 24],
];
const young = (age: string): boolean => age === 'child' || age === 'teen';

defineCommand('company.settle', {}, (s) => {
  for (const [a, b, like] of OLD_FRIENDS) {
    const x = s.residents[a], y = s.residents[b];
    if (!x || !y) continue;
    if (!x.bonds[b]) x.bonds[b] = { like, love: 0, met: true };
    if (!y.bonds[a]) y.bonds[a] = { like, love: 0, met: true };
  }
  // Written down while they are small, so it still holds once they have grown up.
  for (const r of Object.values(s.residents)) if (young(r.body.age) && !isForeign(r.id)) {
    if (!s.facts[`young.${r.id}`]) s.facts[`young.${r.id}`] = true;
    for (const o of Object.values(s.residents)) if (o.id !== r.id && o.home && o.home === r.home && !isForeign(o.id) && !s.facts[`kin.${pairKey(o.id, r.id)}`]) s.facts[`kin.${pairKey(o.id, r.id)}`] = true;
  }
});
defineCommand('gathering.set', {}, (s, { plan }) => {
  if (!s.houses[plan.house] || isForeign(plan.house) || [...plan.guests, ...plan.coming].some(isForeign)) return reject('That can’t be planned from here.');
  s.facts[`gather.${plan.id}`] = JSON.stringify(plan);
});
defineCommand('gathering.drop', {}, (s, { id }) => { delete s.facts[`gather.${id}`]; });
defineCommand('gathering.note', {}, (s, { note }) => { if (note) s.facts['gather.note'] = JSON.stringify(note); else delete s.facts['gather.note']; });
defineCommand('gathering.warm', {}, (s, { people, like }) => {
  for (const a of people) for (const b of people) {
    const r = s.residents[a];
    if (a === b || !r || !s.residents[b] || isForeign(a) || isForeign(b)) continue;
    const k = (r.bonds[b] ??= { like: 0, love: 0, met: true });
    k.met = true;
    if (!k.feud) k.like = Math.min(100, Math.round((k.like + like * (k.like > 70 ? 0.4 : 1)) * 100) / 100);
  }
});
