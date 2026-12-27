import type { Body, GameState, Id, Look, Outfit, Resident } from '@/core/types';
import { FACE_HANDLES } from '@/characters/geom/head';
import { aids, clothing, cloneLook, hairs, prints, quirks, voices } from '@/data/defs';
import { EYES, HAIR_COLOURS, SKINS } from '@/data/palette';
import { WALKS } from '@/content/people/voices';
import { surprise } from './customise';
import { newCut, startOutfit } from './wardrobe';
import { isLocked } from './words';

const NAMES = {
  she: ['Ada', 'Bea', 'Cleo', 'Dilys', 'Esme', 'Farah', 'Greta', 'Ines', 'Kezia', 'Lowri', 'Maeve', 'Nadia', 'Priya', 'Rosa', 'Sunniva', 'Thandi', 'Uma', 'Yuki'],
  he: ['Abel', 'Bram', 'Callum', 'Dev', 'Emrys', 'Felix', 'Gus', 'Hamish', 'Idris', 'Jonah', 'Kofi', 'Leif', 'Mateo', 'Olu', 'Rafi', 'Stellan', 'Tomas', 'Yusuf'],
  they: ['Ash', 'Bay', 'Cove', 'Dara', 'Ember', 'Fern', 'Indy', 'Jules', 'Kit', 'Lark', 'Marlow', 'Perry', 'Quill', 'Robin', 'Sam', 'Tide', 'Vesper', 'Wyn'],
};
export const TINTS = ['salmon', 'sky', 'sun', 'peach', 'lilac', 'mint', 'sage', 'blush'];

type Random = () => number;
/** `random` returns 0..1, so a test can ask for the same person twice. */
const pick = <T>(all: readonly T[], random: Random): T => all[Math.floor(random() * all.length)];
/** Near the middle more often than not, and never at the very end of a slider. */
const mid = (random: Random, reach = 0.4): number => Math.round((0.5 + (random() + random() - 1) * reach) * 100) / 100;

export function anyFace(random: Random): Record<string, number> { return Object.fromEntries(FACE_HANDLES.map((h) => [h.id, mid(random)])); }
export function anyBody(random: Random): Omit<Body, 'age' | 'face'> {
  return { height: mid(random), weight: mid(random, 0.5), muscle: mid(random), shoulders: mid(random), hips: mid(random), chest: mid(random, 0.5), skin: pick(SKINS, random).id, eyes: pick(EYES, random).id, freckles: random() < 0.3 ? mid(random) : 0 };
}
export function anyAge(random: Random): Body['age'] { const n = random(); return n < 0.12 ? 'child' : n < 0.27 ? 'teen' : n < 0.8 ? 'adult' : 'elder'; }
export function anyQuirks(random: Random): string[] { const left = quirks.all().map((q) => q.id), out: string[] = []; while (out.length < 3) out.push(...left.splice(Math.floor(random() * left.length), 1)); return out; }

const free = (s: Readonly<GameState>, kind: string) => <T extends { id: string; locked?: string }>(d: T): boolean => !isLocked(s, kind, d as never);
export function anyHair(s: Readonly<GameState>, age: Body['age'], random: Random, beards = true): Pick<Resident, 'hair' | 'beard'> {
  const colour = age === 'elder' && random() < 0.85 ? pick(['hairgrey', 'hairwhite'], random) : pick(HAIR_COLOURS.slice(0, 5), random).id, was: Look = { c: [colour, colour, colour], print: null, shape: {} };
  const cut = (kind: 'hair' | 'beard') => { const d = pick(hairs.all().filter((h) => h.kind === kind).filter(free(s, kind)), random); return { def: d.id, look: newCut(d, was) }; };
  const grown = age === 'adult' || age === 'elder';
  return { hair: cut('hair'), ...(beards && grown && random() < 0.3 ? { beard: cut('beard') } : {}) };
}
/** Another beard in the same colours as `was`. */
export function anyBeard(s: Readonly<GameState>, was: Look, random: Random): NonNullable<Resident['beard']> { const d = pick(hairs.all().filter((h) => h.kind === 'beard').filter(free(s, 'beard')), random); return { def: d.id, look: newCut(d, was) }; }
/** Something to wear on an ordinary day: a dress, or a top and something below, and perhaps a hat or a coat. */
export function anyOutfit(s: Readonly<GameState>, random: Random): Outfit {
  const patterns = prints.all().filter(free(s, 'print')).map((p) => p.id), can = clothing.all().filter((c) => c.tags?.includes('everyday')).filter(free(s, 'clothing')), out: Outfit = {};
  // One print is a choice; two are an argument.
  let plain = false;
  const add = (layer: keyof Outfit) => { const all = can.filter((c) => c.layer === layer); if (!all.length) return; const d = pick(all, random), look = surprise(d, d.look, plain ? [] : patterns, random); plain ||= !!look.print; out[layer] = { def: d.id, look }; };
  if (random() < 0.3) add('dress'); else { add('top'); add('legs'); }
  add('shoes'); if (random() < 0.25) add('coat'); if (random() < 0.2) add('hat'); if (random() < 0.25) add('glasses'); if (random() < 0.15) add('scarf');
  return out;
}

/** A whole new person, ready to live at `home`. */
export function someone(s: Readonly<GameState>, home: Id, id: Id, random: Random): Resident {
  const n = random(), pronouns = n < 0.45 ? 'she' : n < 0.9 ? 'he' : 'they', taken = new Set(Object.values(s.residents).map((r) => r.name)), age = anyAge(random), names = NAMES[pronouns].filter((x) => !taken.has(x));
  const aid = random() < 0.12 ? pick(aids.all(), random) : null, host = s.residents[s.player.active], at = host?.spot.house === home ? host.spot : null, raft = s.houses[home].raft;
  const them: Resident = {
    id, name: pick(names.length ? names : NAMES.they, random), pronouns, body: { ...anyBody(random), age, face: anyFace(random) }, ...anyHair(s, age, random, pronouns !== 'she'),
    aids: aid ? [{ def: aid.id, look: cloneLook(aid.look) }] : [], voice: age === 'child' ? 'voice-small' : pick(voices.all(), random).id, voicePitch: mid(random), walk: pick(WALKS, random).id, quirks: anyQuirks(random),
    outfits: { everyday: anyOutfit(s, random) }, wearing: 'everyday', needs: { rest: 80, company: 60, purpose: 65 }, bonds: {}, home, ageDays: 0, tint: pick(TINTS, random),
    spot: { house: home, x: at?.x ?? raft.w / 2, z: at?.z ?? raft.d - 1, y: at?.y ?? 0, heading: 0 },
  };
  them.outfits.sleep = startOutfit(them, 'sleep'); return them;
}
