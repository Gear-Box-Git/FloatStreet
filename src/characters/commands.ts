import { defineCommand, reject } from '@/core/store';
import type { ClothingLayer, GameState } from '@/core/types';
import { aids, clothing, hairs, type Customisable } from '@/data/defs';

const who = (s: GameState, id: string) => s.residents[id];
const gone = () => reject('They are not in the harbour just now');
const locked = (s: GameState, kind: string, d: Customisable) => !!d.locked && !s.unlocks[`${kind}:${d.id}`];

defineCommand('resident.wear', { undo: true }, (s, a) => {
  const r = who(s, a.resident); if (!r) return gone();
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
  Object.assign(r, a.patch); if (a.patch.name) r.name = a.patch.name.trim();
});
