import type { GameState, House, Id, Resident } from '@/core/types';

/**
 * What a device shows its friends: the house, the people who live there, and any hand-drawn prints
 * they use. Everybody starts with a house called `home` and someone called `mara`, so houses and
 * people travel under full names, `<friend>~<id>`. Ids inside a house stay as they are.
 */
export interface Doc {
  house: House;
  residents: Record<Id, Resident>;
  prints: GameState['prints'];
}

export const fullId = (friend: Id, id: Id): Id => `${friend}~${id}`;
export const ownerOf = (id: Id): Id | null => { const i = id.indexOf('~'); return i < 0 ? null : id.slice(0, i); };
export const isForeign = (id: Id | null | undefined): boolean => !!id && id.includes('~');
/** One of our ids as friends know it. Ids that are already full stay so. */
export const outward = (me: Id, id: Id): Id => (isForeign(id) ? id : fullId(me, id));
/** A full id as we know it. */
export const inward = (me: Id, id: Id): Id => (ownerOf(id) === me ? id.slice(me.length + 1) : id);

/** Most hand-drawn prints one house may send, and how big each may be. Past that, friends see plain cloth. */
export const PRINTS = 24, PRINT_MAX = 70_000;
const round5 = (n: number) => Math.round(n / 5) * 5;

/** Remembers its last answer, so parts that did not change stay the same object and cost nothing to compare. */
export class Publisher {
  private seen: { houses?: unknown; residents?: unknown; prints?: unknown; me?: Id } = {};
  private people = new Map<Id, { from: Resident; bonds: string; to: Resident }>();
  private doc: Doc | null = null;

  read(s: Readonly<GameState>, me: Id): Doc | null {
    const mine = s.houses[s.player.house];
    if (!mine) return null;
    if (this.doc && this.seen.me === me && this.seen.houses === mine && this.seen.residents === s.residents && this.seen.prints === s.prints) return this.doc;
    if (this.seen.me !== me) this.people.clear();
    const residents: Doc['residents'] = {}, kin = new Set(Object.values(s.residents).filter((r) => r.home === mine.id).map((r) => r.id));
    for (const id of kin) residents[fullId(me, id)] = this.person(s.residents[id], me, kin);
    const same = this.doc && Object.keys(residents).length === Object.keys(this.doc.residents).length && Object.entries(residents).every(([k, v]) => this.doc!.residents[k] === v);
    const house = this.doc && this.seen.me === me && this.seen.houses === mine ? this.doc.house : { ...mine, id: fullId(me, mine.id), name: mine.name.slice(0, 60), owner: 'guest' as const };
    this.seen = { houses: mine, residents: s.residents, prints: s.prints, me };
    const people = same ? this.doc!.residents : residents;
    if (this.doc && this.doc.house === house && this.doc.residents === people && Object.keys(s.prints).length === 0) return this.doc;
    return this.doc = { house, residents: people, prints: Object.fromEntries(Object.entries(usedPrints([house, people], s.prints)).filter(([, p]) => p.data.length <= PRINT_MAX).slice(0, PRINTS)) };
  }

  /** Where someone stands is sent separately, many times a second, and most of what they feel is private. */
  private person(r: Resident, me: Id, kin: Set<Id>): Resident {
    const had = this.people.get(r.id), bonds = Object.fromEntries(Object.entries(r.bonds).filter(([k]) => kin.has(k)).map(([k, v]) => [fullId(me, k), v]));
    const bondKey = JSON.stringify(bonds), needs = { rest: round5(r.needs.rest), company: round5(r.needs.company), purpose: round5(r.needs.purpose) };
    if (had && had.bonds === bondKey && (Object.keys(needs) as (keyof typeof needs)[]).every((k) => had.to.needs[k] === needs[k])
      && (Object.keys(r) as (keyof Resident)[]).every((k) => k === 'needs' || k === 'bonds' || k === 'spot' || had.from[k] === r[k]) && Object.keys(had.from).length === Object.keys(r).length) return had.to;
    const home = fullId(me, r.home), to: Resident = { ...r, id: fullId(me, r.id), name: r.name.slice(0, 60), home, needs, bonds, spot: { house: home, x: 0, y: 0, z: 0, heading: 0 } };
    this.people.set(r.id, { from: r, bonds: bondKey, to });
    return to;
  }
}

/** Hand-drawn prints that something in `trees` wears. */
export function usedPrints(trees: unknown[], prints: GameState['prints']): GameState['prints'] {
  const out: GameState['prints'] = {};
  if (!Object.keys(prints).length) return out;
  const look = (v: unknown): void => {
    if (typeof v !== 'object' || v === null) return;
    for (const [k, w] of Object.entries(v)) if (k === 'print') { if (typeof w === 'string' && Object.hasOwn(prints, w) && prints[w]) out[w] = prints[w]; } else look(w);
  };
  trees.forEach(look);
  return out;
}
