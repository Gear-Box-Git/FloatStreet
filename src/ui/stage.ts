import { Vector3 } from 'three';
import { signal } from '@preact/signals';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { DEFAULT_PITCH } from '@/world/rig';
import { roomFloorY, roomRect } from '@/build/layout';
import type { Id } from '@/core/types';
import { game } from './ctx';

/* ---------- Which layout ---------- */
/** tablet: sideways and roomy. upright: phones and tall windows. short: a phone on its side, or half a split screen. */
export type Layout = 'tablet' | 'upright' | 'short';
export function layoutFor(w: number, h: number): Layout {
  if (h < 540 && w > h * 1.15) return 'short';
  return w < 760 || w < h * 0.85 ? 'upright' : 'tablet';
}
export const layout = signal<Layout>('tablet');

/* ---------- Which part of the screen is free ---------- */
type Edge = 'top' | 'right' | 'bottom' | 'left';
const covers = new Map<object, { edge: Edge; px: number }>();
let sent = '';
function sendInsets(): void {
  const i = { top: 0, right: 0, bottom: 0, left: 0 };
  for (const { edge, px } of covers.values()) i[edge] = Math.max(i[edge], px);
  const key = Object.values(i).join();
  if (key === sent) return;
  sent = key;
  game.services.find('world')?.rig.setInsets(i);
}
/** Put the returned ref on a docked panel: the camera rig then re-frames to keep its subject clear of it. */
export function useCover<T extends HTMLElement>(edge: Edge | null) {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !edge) return;
    const me = {};
    // offset* ignores the slide-in animation, so the camera moves once rather than chasing the panel.
    const measure = () => {
      const w = innerWidth, h = innerHeight, r = { l: el.offsetLeft, t: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight };
      covers.set(me, { edge, px: edge === 'bottom' ? h - r.t : edge === 'top' ? r.t + r.h : edge === 'right' ? w - r.l : r.l + r.w });
      sendInsets();
    };
    const ro = new ResizeObserver(measure); ro.observe(el); addEventListener('resize', measure); measure();
    return () => { ro.disconnect(); removeEventListener('resize', measure); covers.delete(me); queueMicrotask(sendInsets); };
  }, [edge]);
  return ref;
}

/* ---------- Camera moves the interface asks for ---------- */
const seconds = () => (game.store.state.settings.reduceMotion ? 0 : 0.9);

export const viewing = signal<Id | null>(null);
export function frameHouse(id: Id, cut: 'open' | 'closed' = 'open', /** Below 1 comes closer, and lets the edges of the deck slip out of view. */ near = 1): void {
  const w = game.services.find('world'), h = game.store.state.houses[id];
  if (!w || !h) return;
  viewing.value = id;
  w.focus(id, cut);
  const c = w.toWorld(id, h.raft.w / 2, 0.8, h.raft.d / 2); void w.rig.frame([c.x, c.y, c.z], [h.raft.w * near, (cut === 'closed' ? 6 : 2.6) * near, h.raft.d * near], { seconds: seconds(), pitch: cut === 'closed' ? 0.4 : DEFAULT_PITCH });
}
export function frameRoom(house: Id, room: Id): void {
  const w = game.services.find('world'), r = game.store.state.houses[house]?.rooms[room];
  if (!w || !r) return;
  viewing.value = house;
  w.focus(house, 'open', r.level);
  const q = roomRect(r);
  // Close enough to work on a cushion. A narrow screen lets the far corners slip past its edges rather than step back.
  const near = layout.value === 'upright' ? 0.88 : 0.96;
  const c = w.toWorld(house, q.x + q.w / 2, roomFloorY(r) + 0.9, q.z + q.d / 2); void w.rig.frame([c.x, c.y, c.z], [q.w * near, 2.2 * near, q.d * near], { seconds: seconds() });
}

/** Feet of a resident in world space. */
export function whereIs(id: Id, lift = 0): Vector3 | null {
  const w = game.services.find('world'), a = game.actors.get(id), spot = game.store.state.residents[id]?.spot;
  if (!w) return null;
  if (a) return a.house ? w.toWorld(a.house, a.x, a.y + lift, a.z) : new Vector3(a.x, a.y + lift, a.z);
  return spot && game.store.state.houses[spot.house] ? w.toWorld(spot.house, spot.x, spot.y + lift, spot.z) : null;
}
export function framePeople(ids: Id[], opts: { pitch?: number; room?: number } = {}): void {
  const w = game.services.find('world');
  if (!w) return;
  const at = ids.map((id) => whereIs(id, 0.9)).filter((p) => !!p);
  if (!at.length) return;
  const c = at.reduce((sum, p) => sum.add(p), new Vector3()).divideScalar(at.length), room = opts.room ?? 3;
  const spread = Math.max(...at.map((p) => p.distanceTo(c))) * 2;
  void w.rig.frame([c.x, c.y, c.z], [spread + room, 2, spread + room], { seconds: seconds(), ...(opts.pitch !== undefined ? { pitch: opts.pitch } : {}) });
}
export function framePerson(id: Id): void {
  const house = game.actors.get(id)?.house ?? game.store.state.residents[id]?.spot.house;
  if (house && house !== viewing.value) { viewing.value = house; game.services.find('world')?.focus(house, 'open'); }
  framePeople([id], { room: 5 });
}
