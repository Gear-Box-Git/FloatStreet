import { current, isDraft } from 'immer';
import { defineCommand, reject } from '@/core/store';
import type { GameState, Id } from '@/core/types';
import { SIDE, REPEAT, type DrawnPrint } from './bitmap';

declare module '@/core/store' {
  interface CommandMap {
    /**
     * Keep a print the player drew. A picture never changes once it is saved: a redraw is a new print
     * that takes over from the one it came `from`, so a friend who has the old one is sent the new one.
     */
    'print.save': { id: Id; print: DrawnPrint; from?: Id };
    /** Throw one away. Whatever wore it goes plain. */
    'print.remove': { id: Id };
  }
}
/** Enough for years of drawing, and still a small save. */
export const MOST = 80;
export const isDrawnId = (id: string): boolean => id.startsWith('drawn-');
/** `net.print.<print>` in the facts says which friend's account a print is here on. It goes home with them. */
export const LENT = 'net.print.';
/** Prints in our own drawer. A friend's stay out of it until we have been given one. */
export const ownPrintIds = (s: Pick<GameState, 'prints' | 'facts'>): Id[] => Object.keys(s.prints).filter((id) => isDrawnId(id) && !Object.hasOwn(s.facts, LENT + id));

/** Put `to` (or nothing) in place of a print on everything of ours, and let go of the old picture. */
function swap(s: GameState, id: Id, to: Id | null): void {
  const now = isDraft(s) ? (current(s) as GameState) : s, worn = `"print":"${id}"`;
  const change = (v: unknown): void => {
    if (!v || typeof v !== 'object') return;
    const o = v as Record<string, unknown>;
    if (o.print === id) o.print = to;
    for (const w of Object.values(o)) change(w);
  };
  let friend: Id | null = null;
  for (const part of ['houses', 'residents', 'storage', 'recipes'] as const) for (const [k, v] of Object.entries(now[part])) {
    if (!JSON.stringify(v).includes(worn)) continue;
    // Friends' houses and people carry their owner in front of a wave: `ann~home`. Those are not ours to change.
    if (k.includes('~')) friend = k.slice(0, k.indexOf('~')); else change(s[part][k]);
  }
  // A visitor may be wearing it. Then the picture stays on their account until they go home.
  if (friend) s.facts[LENT + id] = friend; else delete s.prints[id];
}

defineCommand('print.save', { undo: true }, (s, { id, print: p, from }) => {
  if (!isDrawnId(id) || p.size !== SIDE || typeof p.data !== 'string' || p.data.length > SIDE * SIDE) return reject('That print did not take. Try saving it again.');
  const own = ownPrintIds(s), old = from !== undefined && from !== id && own.includes(from) ? from : null;
  if (!old && !s.prints[id] && own.length >= MOST) return reject('The print drawer is full. Throw one away first.');
  const text = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : ''), repeat = Number.isFinite(p.repeat) ? p.repeat! : REPEAT.usual;
  s.prints[id] = { size: p.size, data: p.data, name: text(p.name, 24) || 'My print', repeat: Math.min(REPEAT.max, Math.max(REPEAT.min, repeat)), drop: p.drop ? 1 : 0, by: text(p.by, 40) };
  if (old) swap(s, old, id);
});

defineCommand('print.remove', { undo: true }, (s, { id }) => {
  if (!s.prints[id]) return reject('That print is not here any more.');
  swap(s, id, null);
});
