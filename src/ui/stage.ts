import { Vector3 } from 'three';
import { signal } from '@preact/signals';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { DEFAULT_PITCH } from '@/world/rig';
import { roomFloorY, roomRect } from '@/build/layout';
import type { Id } from '@/core/types';
import { game } from './ctx';
import { gift } from './gift';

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

/** How the player had turned the view before a talk brought it down to eye height. */
let resting: { yaw: number; pitch: number } | null = null;
export function lookAtTalk(me: Id, other: Id): () => void {
  const rig = game.services.find('world')?.rig, was = rig && { ...rig.shot };
  if (!rig || !was) return () => {};
  resting ??= { yaw: was.yaw, pitch: Math.max(was.pitch, 0.42) };
  const from = viewing.value, where = game.actors.get(other)?.house;
  // Hurried along, a talk can start before the camera has got there. A house nobody is looking at is taken out of the way, with everyone on it.
  if (where && where !== from) { viewing.value = where; shown = 'open'; game.services.find('world')?.focus(where, 'open'); }
  const a = whereIs(me), b = whereIs(other), turn = Math.PI * 2;
  // Side on, so both faces show, but never round behind the tall walls at the back and left.
  let yaw = 0.3;
  if (a && b) { const across = Math.atan2(b.z - a.z, a.x - b.x), near = [across, across + Math.PI].map((y) => ((y - 0.3 + Math.PI * 5) % turn) - Math.PI + 0.3).sort((p, q) => Math.abs(p - 0.3) - Math.abs(q - 0.3))[0]; yaw = Math.max(-0.45, Math.min(0.95, near)); }
  framePeople([me, other], { pitch: 0.17, room: layout.value === 'upright' ? 0.7 : 1.2, yaw });
  // Indoors, the walls have to come away again.
  const h = a && viewing.value ? game.store.state.houses[viewing.value] : null, spot = game.actors.get(other), inside = h && spot?.house === h.id && Object.values(h.rooms).find((r) => { const q = roomRect(r); return spot.x > q.x && spot.x < q.x + q.w && spot.z > q.z && spot.z < q.z + q.d && Math.abs(spot.y - roomFloorY(r)) < 1; });
  if (inside && shown === 'closed') { shown = 'open'; game.services.find('world')?.focus(h!.id, 'open', inside.level); }
  return () => {
    // The talk ended somewhere else, or with a present: show the whole place rather than wherever the camera was.
    if (viewing.value && (viewing.value !== from || gift.value)) { frameHouse(viewing.value, shown); resting = null; return; }
    const back = resting; void rig.go({ ...was, ...back }, seconds() && 0.8).then(() => { if (resting === back) resting = null; });
  };
}

export const viewing = signal<Id | null>(null);
/** Whether that house was last shown whole, or with its walls away. */
let shown: 'open' | 'closed' = 'open';
export function frameHouse(id: Id, cut: 'open' | 'closed' = 'open', /** Below 1 comes closer, and lets the edges of the deck slip out of view. */ near = 1): void {
  const w = game.services.find('world'), h = game.store.state.houses[id];
  if (!w || !h) return;
  viewing.value = id; shown = cut;
  w.focus(id, cut);
  const c = w.toWorld(id, h.raft.w / 2, 0.8, h.raft.d / 2); void w.rig.frame([c.x, c.y, c.z], [h.raft.w * near, (cut === 'closed' ? 6 : 2.6) * near, h.raft.d * near], { seconds: seconds(), pitch: cut === 'closed' ? 0.4 : DEFAULT_PITCH, ...resting });
}
export function frameRoom(house: Id, room: Id): void {
  const w = game.services.find('world'), r = game.store.state.houses[house]?.rooms[room];
  if (!w || !r) return;
  viewing.value = house; shown = 'open';
  w.focus(house, 'open', r.level);
  const q = roomRect(r);
  // Close enough to work on a cushion. A narrow screen lets the far corners slip past its edges rather than step back.
  const near = layout.value === 'upright' ? 0.88 : 0.96;
  const c = w.toWorld(house, q.x + q.w / 2, roomFloorY(r) + 0.9, q.z + q.d / 2); void w.rig.frame([c.x, c.y, c.z], [q.w * near, 2.2 * near, q.d * near], { seconds: seconds(), ...resting });
}
/** The deck in front of the rooms, close enough to draw a ramp on with a finger. */
export function frameDeck(id: Id): void {
  const w = game.services.find('world'), h = game.store.state.houses[id];
  if (!w || !h) return;
  const front = Math.max(0, ...Object.values(h.rooms).map((r) => { const q = roomRect(r); return q.z + q.d; })), z0 = Math.min(front - 1.6, h.raft.d - 4);
  viewing.value = id;
  w.focus(id, 'open');
  const c = w.toWorld(id, h.raft.w / 2, 0.7, (z0 + h.raft.d) / 2); void w.rig.frame([c.x, c.y, c.z], [h.raft.w, 1.4, h.raft.d - z0], { seconds: seconds(), ...resting });
}
/** The near half of a house and the top of its flagpole, without opening it up. */
export function frameFlag(id: Id): void {
  const w = game.services.find('world'), h = game.store.state.houses[id];
  if (!w || !h) return;
  viewing.value = id;
  w.focus(id, 'closed');
  const c = w.toWorld(id, h.raft.w / 2 + 0.7, 2.7, h.raft.d / 2); void w.rig.frame([c.x, c.y, c.z], [h.raft.w + 1.4, 6.4, h.raft.d], { seconds: seconds() * 1.6, pitch: 0.42, yaw: 0.3 });
}

/** Feet of a resident in world space. */
export function whereIs(id: Id, lift = 0): Vector3 | null {
  const w = game.services.find('world'), a = game.actors.get(id), spot = game.store.state.residents[id]?.spot;
  if (!w) return null;
  if (a) return a.house ? w.toWorld(a.house, a.x, a.y + lift, a.z) : new Vector3(a.x, a.y + lift, a.z);
  return spot && game.store.state.houses[spot.house] ? w.toWorld(spot.house, spot.x, spot.y + lift, spot.z) : null;
}
export function framePeople(ids: Id[], opts: { pitch?: number; room?: number; yaw?: number } = {}): void {
  const w = game.services.find('world');
  if (!w) return;
  const at = ids.map((id) => whereIs(id, 0.9)).filter((p) => !!p);
  if (!at.length) return;
  const c = at.reduce((sum, p) => sum.add(p), new Vector3()).divideScalar(at.length), room = opts.room ?? 3;
  const spread = Math.max(...at.map((p) => p.distanceTo(c))) * 2;
  void w.rig.frame([c.x, c.y, c.z], [spread + room, 2, spread + room], { seconds: seconds(), ...(opts.pitch !== undefined ? { pitch: opts.pitch } : {}), ...(opts.yaw !== undefined ? { yaw: opts.yaw } : {}) });
}
export function framePerson(id: Id): void {
  const house = game.actors.get(id)?.house ?? game.store.state.residents[id]?.spot.house;
  if (house && house !== viewing.value) { viewing.value = house; game.services.find('world')?.focus(house, 'open'); }
  framePeople([id], { room: 5 });
}
/** Go along when somebody sets off next door. */
export const followTrips = (): (() => void) => game.bus.on('quest.trip', ({ resident, house, part }) => {
  if (part === 'arriving') { if (viewing.value !== house) frameHouse(house); }
  else if (viewing.value !== house) framePerson(resident);
  else frameHouse(house, shown);
});
/** Step back and look at what was made. In the middle of a talk, the talk simply carries on over there. */
export const followShows = (): (() => void) => game.bus.on('quest.show', ({ house }) => {
  const talk = game.services.find('quests')?.talk();
  if (!talk) return frameHouse(house, 'closed');
  viewing.value = house; shown = 'closed';
  game.services.find('world')?.focus(house, 'closed');
  lookAtTalk(game.store.state.player.active, talk.with);
});
