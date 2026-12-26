/**
 * Small tools for keeping two copies of a plain JSON tree alike. Arrays count as single values,
 * which suits this save: collections are Records, and the arrays left over are short.
 */
export type Json = unknown;
/** A path, and the new value there. No value means the key went away. */
export type Op = [path: string[], value?: Json];

const isTree = (v: Json): v is Record<string, Json> => typeof v === 'object' && v !== null && !Array.isArray(v);
const own = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);
/** Names that would reach into the language rather than the data. */
export const unsafeKey = (k: string): boolean => k === '__proto__' || k === 'constructor' || k === 'prototype';

export function same(a: Json, b: Json): boolean {
  if (Object.is(a, b)) return true;
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((v, i) => same(v, b[i]));
  if (!isTree(a) || !isTree(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((k) => own(b, k) && same(a[k], b[k]));
}

/** What to do to `a` to make it `b`. Parts that are the same object are skipped without looking inside. */
export function diff(a: Json, b: Json, path: string[] = [], out: Op[] = []): Op[] {
  if (a === b) return out;
  if (!isTree(a) || !isTree(b)) { if (!same(a, b)) out.push([path, b]); return out; }
  for (const k of Object.keys(a)) if (!own(b, k) || b[k] === undefined) { if (a[k] !== undefined) out.push([[...path, k]]); }
  for (const k of Object.keys(b)) {
    if (b[k] === undefined) continue;
    if (!own(a, k) || a[k] === undefined) out.push([[...path, k], b[k]]); else diff(a[k], b[k], [...path, k], out);
  }
  return out;
}

/** Returns a new tree that shares everything untouched. Throws if the path leads nowhere. */
export function applyOps<T>(tree: T, ops: Op[]): T {
  let root: Json = tree;
  for (const op of ops) root = put(root, op[0], 0, op);
  return root as T;
}
function put(at: Json, path: string[], i: number, op: Op): Json {
  if (i === path.length) return op[1];
  const k = path[i];
  if (!isTree(at) || unsafeKey(k)) throw new Error(`No such place: ${path.join('/')}`);
  const next = { ...at };
  if (i === path.length - 1 && op.length === 1) { if (!own(at, k)) throw new Error(`Already gone: ${path.join('/')}`); delete next[k]; }
  else { if (i < path.length - 1 && !own(at, k)) throw new Error(`No such place: ${path.join('/')}`); next[k] = put(own(at, k) ? at[k] : undefined, path, i + 1, op); }
  return next;
}

/** `next`, but reusing every part of `now` that is equal, so views redraw only what differs. */
export function graft<T>(now: Json, next: T): T {
  if (Object.is(now, next)) return next;
  if (!isTree(now) || !isTree(next)) return same(now, next) ? now as T : next;
  const keys = Object.keys(next), out: Record<string, Json> = {};
  let alike = keys.length === Object.keys(now).length;
  for (const k of keys) { out[k] = own(now, k) ? graft(now[k], next[k]) : next[k]; if (!own(now, k) || out[k] !== now[k]) alike = false; }
  return (alike ? now : out) as T;
}
