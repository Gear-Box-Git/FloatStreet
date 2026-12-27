import { CATS } from '@/content/cats/cats';
import { defineCommand, reject } from '@/core/store';
import { cloneLook } from '@/data/defs';
import { isForeign } from '@/net/doc';
import { JETTY_Y } from '@/world/berths';
import { chosenOne } from './contracts';

defineCommand('cats.arrive', {}, (s) => {
  s.cats ??= {};
  for (const c of CATS) if (!s.cats[c.id]) {
    const house = c.start.house && s.houses[c.start.house] ? c.start.house : null, lost = c.start.house && !house;
    s.cats[c.id] = { id: c.id, name: c.name, coat: c.coat, look: cloneLook(c.collar), way: c.way, trust: { ...c.knows }, spot: { house, x: lost ? 2.2 : c.start.x, y: house ? 0 : JETTY_Y, z: lost ? -8 : c.start.z } };
  }
});
defineCommand('cat.trust', {}, (s, a) => {
  const c = s.cats?.[a.cat], r = s.residents[a.resident];
  if (!c || !r || isForeign(a.resident)) return reject('The cat has other plans.');
  if (a.shells) { if (s.shells < a.shells) return reject('You need a few more shells.'); s.shells -= a.shells; }
  const was = c.trust[a.resident] ?? 0;
  // The last stretch is slow, and it never goes down.
  c.trust[a.resident] = Math.min(100, Math.round((was + Math.max(0, a.by) * (1 - was / 150)) * 100) / 100);
  if (a.kind && r.home === s.player.house && s.facts[`${a.cat}.last`] !== s.clock.day) { s.facts[`${a.cat}.last`] = s.clock.day; s.facts[`${a.cat}.days`] = Number(s.facts[`${a.cat}.days`] ?? 0) + 1; }
});
defineCommand('cat.choose', {}, (s, a) => {
  const c = s.cats?.[a.cat];
  if (!c || chosenOne(s, c) !== a.resident) return reject('The cat hasn’t made up its mind.');
  c.chose = a.resident;
});
defineCommand('cat.name', {}, (s, a) => {
  const c = s.cats?.[a.cat], name = a.name.replace(/\s+/g, ' ').trim().slice(0, 18);
  if (!c?.chose) return reject('It isn’t yours to name. Not yet.');
  if (!name) return reject('Even a cat needs a name.');
  c.name = name;
});
/** A cat's look is its collar: band, tag and nothing else. The coat is its own business. */
defineCommand('cat.look', {}, (s, a) => {
  const c = s.cats?.[a.cat];
  if (!c?.chose) return reject('It isn’t wearing a collar for just anybody.');
  c.look = cloneLook(a.look);
});
