import { defineCommand, reject } from '@/core/store';
import type { ClothingLayer, GameState, Occasion, Resident, WornPiece } from '@/core/types';
import { aids, clothing, hairs, quirks, type Customisable } from '@/data/defs';
import { covering, HOUSEFUL } from './contracts';

const who = (s: GameState, id: string) => s.residents[id];
const gone = () => reject('They are not in the harbour just now');
/**
 * A head covering is worn all day. Putting one on, in any outfit, puts it on in all of them. Changing or taking off the
 * everyday one does the same wherever that one is worn; doing so in another outfit is only for that outfit.
 */
function carry(r: Resident, on: Occasion, now: WornPiece | null): void {
  const was = (r.outfits[on] ?? r.outfits.everyday)?.hat, before = covering(was?.def), after = covering(now?.def); if (before ? on !== 'everyday' : !after) return;
  for (const [k, o] of Object.entries(r.outfits)) {
    if (k === on || !o || (before ? o.hat?.def !== was!.def : covering(o.hat?.def))) continue;
    if (after) o.hat = structuredClone(now!); else delete o.hat;
  }
}
const locked = (s: GameState, kind: string, d: Customisable) => !!d.locked && !s.unlocks[`${kind}:${d.id}`];

defineCommand('resident.outfits', { undo: true }, (s, a) => {
  const r = who(s, a.resident); if (!r) return gone();
  for (const o of Object.values(a.outfits)) for (const [layer, p] of Object.entries(o ?? {})) { const d = clothing.find(p!.def); if (d?.layer !== layer) return reject('That does not go there'); if (locked(s, 'clothing', d)) return reject(d.locked!); }
  r.outfits = a.outfits; r.wearing = 'everyday';
});
defineCommand('resident.wear', { undo: true }, (s, a) => {
  const r = who(s, a.resident); if (!r) return gone();
  if (a.layer === 'hat') carry(r, a.occasion, a.piece);
  const outfit = (r.outfits[a.occasion] ??= JSON.parse(JSON.stringify(r.outfits.everyday ?? {})));
  if (!a.piece) { delete outfit[a.layer]; return; }
  const def = clothing.find(a.piece.def); if (!def || def.layer !== a.layer) return reject('That does not go there');
  if (locked(s, 'clothing', def)) return reject(def.locked!);
  outfit[a.layer] = a.piece;
  // A dress takes the place of a top and trousers, and the other way round.
  for (const l of def.hides ?? []) delete outfit[l];
  for (const l of Object.keys(outfit) as ClothingLayer[]) if (l !== a.layer && clothing.find(outfit[l]!.def)?.hides?.includes(a.layer)) delete outfit[l];
});
defineCommand('resident.occasion', { undo: true }, (s, a) => { const r = who(s, a.resident); if (!r) return gone(); r.wearing = a.occasion; });
defineCommand('resident.hair', { undo: true }, (s, a) => {
  const r = who(s, a.resident); if (!r) return gone();
  if (a.hair) { if (hairs.find(a.hair.def)?.kind !== 'hair') return reject('That is not a hairstyle'); r.hair = a.hair; }
  if (a.beard === null) delete r.beard; else if (a.beard) { if (hairs.find(a.beard.def)?.kind !== 'beard') return reject('That is not a beard'); r.beard = a.beard; }
});
defineCommand('resident.body', { undo: true }, (s, a) => {
  const r = who(s, a.resident); if (!r) return gone();
  const { face, ...rest } = a.patch; Object.assign(r.body, rest); if (face) Object.assign(r.body.face, face);
});
defineCommand('resident.aid', { undo: true }, (s, a) => {
  const r = who(s, a.resident); if (!r) return gone();
  if (a.aids.some((x) => !aids.has(x.def))) return reject('That is not something they can use'); r.aids = a.aids;
});
defineCommand('resident.about', { undo: true }, (s, a) => {
  const r = who(s, a.resident); if (!r) return gone();
  if (a.patch.name !== undefined && !a.patch.name.trim()) return reject('Everyone needs a name');
  if (a.patch.quirks && (new Set(a.patch.quirks).size !== 3 || !a.patch.quirks.every((q) => quirks.has(q)))) return reject('Everyone has three quirks');
  Object.assign(r, a.patch); if (a.patch.name) r.name = a.patch.name.trim();
});
defineCommand('resident.add', {}, (s, { resident: r }) => {
  const h = s.houses[r.home]; if (!h || h.owner !== 'player') return reject('They need a home of yours to move into');
  if (s.residents[r.id]) return reject('They live here already');
  const family = Object.values(s.residents).filter((p) => p.home === h.id);
  if (family.length >= HOUSEFUL) return reject(`${h.name} is full. Eight is plenty for one kettle.`);
  if (!r.name.trim()) return reject('Everyone needs a name');
  if (r.quirks.length !== 3 || new Set(r.quirks).size !== 3 || !r.quirks.every((q) => quirks.has(q))) return reject('Everyone has three quirks');
  const them = structuredClone(r); them.bonds = {}; s.residents[r.id] = them;
  // Nobody moves in with strangers.
  for (const p of family) { them.bonds[p.id] = { like: 35, love: 0, met: true }; p.bonds[r.id] = { like: 35, love: 0, met: true }; }
});
defineCommand('resident.remove', {}, (s, { resident: id }) => {
  const r = who(s, id); if (!r) return gone();
  const next = Object.values(s.residents).find((p) => p.home === r.home && p.id !== id); if (!next || s.houses[r.home]?.owner !== 'player') return reject('Somebody has to stay');
  delete s.residents[id]; for (const p of Object.values(s.residents)) delete p.bonds[id];
  if (s.player.active === id) s.player.active = next.id;
});
