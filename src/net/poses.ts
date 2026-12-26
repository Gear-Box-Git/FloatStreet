import type { Actor, Game } from '@/core/game';
import type { Id } from '@/core/types';
import * as check from './check';
import { ashore } from './commands';
import { fullId, inward, isForeign, outward, ownerOf } from './doc';

/** Held by nobody's scene: these people are moved by their own device. */
export const HELD = 'friend';
const EVERY = 0.12, REFRESH = 2;
/** Show friends' people this far behind, so there is nearly always a next position to walk towards. */
const LAG = 0.2;

type Pose = [id: Id, house: Id | 0, x: number, y: number, z: number, heading: number, speed: number, anim: string, item: Id | 0, use: string | 0, doing: string];
interface Mark { t: number; p: Pose }
const n2 = (v: number) => Math.round(v * 100) / 100;

/** Sends where our people are, and walks everybody else's about. */
export class Poses {
  private sent = new Map<Id, string>();
  private since = 0; private fresh = 0; private time = 0;
  private tracks = new Map<Id, Mark[]>();
  constructor(private game: Game, /** Is our door open? */ private open: () => boolean) {}

  /** The people who moved, or null when it is not time yet or nobody did. */
  collect(dt: number, me: Id): Pose[] | null {
    this.since += dt; this.fresh += dt;
    if (this.since < EVERY) return null;
    this.since = 0;
    if (this.fresh >= REFRESH) { this.fresh = 0; this.sent.clear(); }
    const s = this.game.store.state, out: Pose[] = [];
    for (const a of this.game.actors.values()) {
      if (isForeign(a.id) || s.residents[a.id]?.home !== s.player.house) continue;
      let house: Id | 0 = 0, at = { x: a.x, y: a.y, z: a.z };
      if (a.house && (a.house === s.player.house || isForeign(a.house))) house = outward(me, a.house);
      // In a neighbour's house, which friends do not have. The harbour is laid out the same for everyone, so say where that is.
      else if (a.house) { const w = this.game.services.find('world')?.toWorld(a.house, a.x, a.y, a.z); if (w) at = { x: w.x, y: w.y, z: w.z }; }
      const p: Pose = [fullId(me, a.id), house, n2(at.x), n2(at.y), n2(at.z), n2(a.heading), n2(a.speed), a.anim, a.using?.item ?? 0, a.using?.use ?? 0, a.doing.slice(0, 80)], key = JSON.stringify(p);
      if (this.sent.get(a.id) === key) continue;
      this.sent.set(a.id, key); out.push(p);
    }
    return out.length ? out : null;
  }
  /** Say everything again next time, for somebody new. */
  repeat(): void { this.sent.clear(); }

  hear(from: Id, list: unknown): void {
    if (!Array.isArray(list) || list.length > 16) return;
    for (const p of list as Pose[]) {
      if (!Array.isArray(p) || p.length !== 11 || !check.id(p[0]) || ownerOf(p[0]) !== from || !this.game.store.state.residents[p[0]] || !(p[1] === 0 || check.id(p[1])) || ![2, 3, 4, 5, 6].every((i) => Number.isFinite(p[i]) && Math.abs(p[i] as number) < 1000)
        || !check.id(p[7]) || !(p[8] === 0 || check.id(p[8])) || !(p[9] === 0 || check.id(p[9])) || !check.text(p[10], 80)) continue;
      const track = this.tracks.get(p[0]) ?? [];
      // After standing still there is a long gap. Start the walk from now, not from when they last moved.
      const last = track.at(-1);
      if (last && this.time - last.t > 0.5) track.push({ t: this.time - EVERY, p: last.p });
      track.push({ t: this.time, p });
      if (track.length > 12) track.shift();
      this.tracks.set(p[0], track);
    }
  }

  /** Runs after the sim, so what we say here is what gets drawn. */
  move(dt: number, me: Id): void {
    this.time += dt;
    const { store, actors, services } = this.game, s = store.state, sim = services.find('sim');
    for (const r of Object.values(s.residents)) {
      if (!isForeign(r.id)) continue;
      let a = actors.get(r.id);
      if (sim && a?.held !== HELD) { sim.hold(r.id, HELD); a = actors.get(r.id); }
      if (!a) {
        const h = s.houses[r.home];
        a = { id: r.id, house: h?.id ?? null, ...(h ? ashore(h) : { x: 0, y: 0, z: 0 }), heading: 0, anim: 'idle', using: null, doing: '', speed: 0, held: HELD };
        actors.set(r.id, a);
      }
      a.held = HELD;
      const track = this.tracks.get(r.id);
      if (track) this.follow(a, track, me);
      // Our door is ours to close, whatever their device says.
      if (!track || (a.house === s.player.house && !this.open())) { const h = s.houses[r.home]; if (h) Object.assign(a, { house: h.id, ...ashore(h), anim: 'idle', speed: 0, using: null }); }
    }
  }
  private follow(a: Actor, track: Mark[], me: Id): void {
    const t = this.time - LAG;
    while (track.length > 2 && track[1].t <= t) track.shift();
    const [p, q] = track, now = q && q.t <= t ? q : p, there = q ?? p, k = q && q.t > p.t ? Math.min(1, Math.max(0, (t - p.t) / (q.t - p.t))) : 1;
    const known = now.p[1] === 0 ? null : inward(me, now.p[1]), house = known && this.game.store.state.houses[known] ? known : null;
    // Stepping between a raft and the jetty changes what the numbers are measured from, so that part is a jump. So is anything too far to walk.
    const glide = q && p.p[1] === q.p[1] && Math.hypot(q.p[2] - p.p[2], q.p[4] - p.p[4]) < 3;
    const mix = (i: 2 | 3 | 4) => (glide ? p.p[i] + (there.p[i] - p.p[i]) * k : now.p[i]);
    let turn = there.p[5] - p.p[5];
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    Object.assign(a, { house, x: mix(2), y: mix(3), z: mix(4), heading: glide ? p.p[5] + turn * k : now.p[5], speed: now.p[6], anim: now.p[7], doing: now.p[10] });
    const item = now.p[8], use = now.p[9];
    a.using = item && use ? (a.using?.item === item && a.using.use === use ? a.using : { item, use }) : null;
  }

  forget(friend: Id | null): void {
    for (const id of [...this.tracks.keys()]) if (friend === null || ownerOf(id) === friend) this.tracks.delete(id);
    for (const id of [...this.game.actors.keys()]) if (isForeign(id) && (friend === null || ownerOf(id) === friend)) this.game.actors.delete(id);
  }
}
