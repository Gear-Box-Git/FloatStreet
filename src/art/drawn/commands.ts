import { current, isDraft } from 'immer';
import { defineCommand, reject } from '@/core/store';
import type { GameState, Id } from '@/core/types';
import { SIDE, REPEAT, type DrawnPrint } from './bitmap';

declare module '@/core/store' {
  interface CommandMap {
    /** Keep a print the player drew, new or redrawn. */
    'print.save': { id: Id; print: DrawnPrint };
    /** Throw one away. Whatever wore it goes plain. */
    'print.remove': { id: Id };
  }
}
/** Enough for years of drawing, and still a small save. */
export const MOST = 80;
export const isDrawnId = (id: string): boolean => id.startsWith('drawn-');

defineCommand('print.save', { undo: true }, (s, { id, print: p }) => {
  if (!isDrawnId(id) || p.size !== SIDE || typeof p.data !== 'string' || p.data.length > SIDE * SIDE) return reject('That print did not take. Try saving it again.');
  if (!s.prints[id] && Object.keys(s.prints).filter(isDrawnId).length >= MOST) return reject('The print drawer is full. Throw one away first.');
  const name = (p.name ?? '').trim().slice(0, 24) || 'My print';
  s.prints[id] = { size: p.size, data: p.data, name, repeat: Math.min(REPEAT.max, Math.max(REPEAT.min, p.repeat ?? REPEAT.usual)), drop: p.drop ? 1 : 0, by: (p.by ?? '').slice(0, 40) };
});

defineCommand('print.remove', { undo: true }, (s, { id }) => {
  if (!s.prints[id]) return reject('That print is not here any more.');
  // Friends' houses are theirs. If one of them wears it too, the picture has to stay while they are here.
  const now = isDraft(s) ? (current(s) as GameState) : s, theirs = [...Object.values(now.houses).filter((h) => h.owner === 'guest')];
  if (theirs.some((h) => JSON.stringify(h).includes(`"print":"${id}"`))) return reject('A friend has used this one. Try again when they have gone home.');
  const wipe = (v: unknown): void => {
    if (!v || typeof v !== 'object') return;
    const o = v as Record<string, unknown>;
    if (o.print === id) o.print = null;
    for (const w of Object.values(o)) wipe(w);
  };
  const worn = `"print":"${id}"`;
  for (const part of ['houses', 'residents', 'storage', 'recipes'] as const) for (const [k, v] of Object.entries(now[part])) if (JSON.stringify(v).includes(worn)) wipe(s[part][k]);
  delete s.prints[id];
});
