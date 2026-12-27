import type { Actor, Game } from '@/core/game';
import type { Id, Look } from '@/core/types';
import { hash, rng } from '@/core/util';
import { isForeign } from '@/net/doc';
import { habits } from '@/sim/habits';
import type { Ctx, Mind, Script as SimScript } from '@/sim/mind';
import { face, travel, wait } from '@/sim/moves';
import { DUSK, floorAt, HANDS, LATE, launchFor, neighbourLantern, SATURDAY, type Stage } from './rules';
import { along, HELD, lengthOf, MOMENT, type Evening } from './evening';
import { AFTER, CHAT, HELLO, HUSH, PRAISE } from './lines';

/** Everyone on the quay: where they stand, what they are up to, and what is in their hands. */
type Pt = { x: number; z: number };
type Script = Generator<void, void, number>;
/** Metres from the middle of the stage and from the front edge, and which way they mostly face. */
interface Spot { x: number; z: number; h: number; with?: Id; beats: string[] }
const SPOTS: Record<Id, Spot> = {
  oda: { x: -7.5, z: -2.3, h: 0.28, with: 'finn', beats: ['wave', 'chat', 'idle', 'laugh', 'chat', 'point', 'idle'] },
  finn: { x: -5.35, z: -3.0, h: -0.12, with: 'oda', beats: ['wave', 'make', 'chat', 'make', 'chat', 'make', 'think'] },
  noor: { x: 2.55, z: -2.5, h: -0.1, with: 'wren', beats: ['idle', 'chat', 'listen', 'chat', 'wave', 'laugh'] },
  wren: { x: 4.05, z: -2.05, h: -0.35, with: 'noor', beats: ['chat', 'wave', 'chat', 'dance', 'idle', 'laugh', 'dance'] },
  theo: { x: 5.7, z: -2.75, h: -0.12, beats: ['talk', 'wave', 'idle', 'laugh', 'dance', 'point'] },
  juno: { x: -8.75, z: -3.1, h: 0.4, with: 'oda', beats: ['idle', 'chat', 'point', 'listen', 'laugh', 'idle'] }, // once Juno has come ashore
  pip: { x: 0.85, z: -1.35, h: 0.05, beats: ['cheer', 'run', 'wave', 'run', 'dance', 'run'] },
};
/** Ours stand left of the middle, as in the picture; a big household spreads into what is left. */
const OURS: [number, number, number][] = [[-1.55, -2.0, 0.05], [-3.15, -2.9, 0.1], [0.95, -3.3, 0], [7.35, -2.1, -0.3], [-4.3, -1.5, 0.2], [1.2, -1.4, 0], [6.6, -3.9, -0.2], [-0.6, -3.9, 0]];
export const TABLE = { x: -6.95, z: -4.45, w: 2.7, d: 0.85, h: 0.76 };
const WORKPLACE = { x: -5.95, z: TABLE.z + 0.72, h: Math.PI + 0.35 };
/** How long before its time each one is in their hands. Pip is not to be trusted with one for long. */
const LEAD: Record<Id, number> = { pip: 60, wren: 45, theo: 130, noor: 90, finn: 70 };
export const KNEEL_AT = 1.35;

interface Player { id: Id; spot: Pt & { h: number }; script: Script; talk: number }
export interface Carried { style: string; look: Look; /** 0 = in the hands, 1 = on the water. */ down: number; to: Pt }

const ANIMS_WAITING: Record<string, string> = { wave: 'wave', chat: 'talk', listen: 'listen', laugh: 'laugh', think: 'think', dance: 'dance', point: 'point', talk: 'talk' };
/** Somebody with a supper to go to goes to supper. */
const engaged = (game: Game, id: Id): boolean => (game.services.find('company')?.gatherings() ?? []).some((g) => g.day === game.store.state.clock.day && g.state !== 'over' && g.coming.includes(id));
const crowds = new WeakMap<Game, People>();
habits.add({ id: 'lantern', order: 30, must: (c, m) => crowds.get(c.game)?.strolls(c, m) ?? null });

export class People {
  private cast = new Map<Id, Player>(); private time = 0; private quiet = 6; private r = rng(1); private used = new Set<string>(); private down = new Set<Id>(); private done = new Set<string>(); private after = 0; private gaps = 0;
  readonly carried = new Map<Id, Carried>();
  /** Where everybody is looking, when there is something to see. */
  gaze: 'none' | 'lantern' | 'sky' = 'none';
  constructor(private game: Game, private ev: Evening) { crowds.set(game, this); }
  private get st(): Stage { return this.ev.stage; }
  private actor(id: Id): Actor | undefined { return this.game.actors.get(id); }

  /** Everybody to their places. */
  arrive(): void {
    const { ev, st, game } = this, sim = game.services.find('sim'); this.r = rng(hash(game.services.find('lantern')?.night()?.id ?? 'dusk')); this.time = 0; this.quiet = 5; this.done.clear();
    this.cast.clear();
    const seat = game.services.find('friends')?.friends().find((f) => f.me)?.seat ?? 0;
    const put = (id: Id, x: number, z: number, h: number, stay = false) => {
      const at = { x: st.x + x, z: st.front + z, h };
      if (stay && this.cast.has(id)) return;
      if (sim) { sim.hold(id, HELD); sim.place(id, null, { x: at.x, z: at.z, y: st.floor }, h); }
      const a = this.actor(id); if (a) { if (!sim) Object.assign(a, { house: null, x: at.x, y: st.floor, z: at.z, heading: h }); a.anim = 'idle'; a.speed = 0; a.using = null; a.doing = 'At Lantern Night'; }
      this.cast.set(id, { id, spot: at, script: this.live(id), talk: 0 });
    };
    // With friends moored each household takes the next few places along, so nobody stands in anybody.
    ev.makers().forEach((id, i) => { const [x, z, h] = OURS[(i + seat * 2) % OURS.length]; put(id, x, z + (i + seat * 2 >= OURS.length ? 0.7 : 0), h); });
    for (const id of ev.neighbours()) { const s = SPOTS[id]; if (s) put(id, s.x, s.z, s.h, true); }
  }
  leave(): void { this.cast.clear(); this.carried.clear(); this.gaze = 'none'; }

  /** From dusk on a Saturday, neighbours with nothing else on wander down to the quay, for anyone who looks. */
  strolls(c: Ctx, m: Mind): SimScript | null {
    const { game, ev } = this, s = game.store.state, spot = SPOTS[m.id], home = s.residents[m.id]?.home, { day, minute } = s.clock;
    const on = () => ev.phase === 'away' && s.clock.day === day && this.dusk() && !!game.services.find('lantern')?.due();
    if (!spot || m.id === 'oda' || home === s.player.house || m.wheels || minute > LATE - 40 || !on() || engaged(game, m.id)) return null;
    const { st, down } = this, quay = { x: st.x + spot.x, y: st.floor, z: st.front + spot.z };
    return (function* (): SimScript {
      m.visit = { house: home ?? '', until: day * 1440 + LATE, act: 'lantern' }; m.actor.doing = 'Going down to see the lanterns'; m.light = false;
      try {
        if (!(yield* travel(c, m, null, quay))) return false;
        yield* face(m, spot.h); down.add(m.id); m.actor.doing = 'Waiting on the quay for Lantern Night';
        for (let n = 0; on() && game.store.state.clock.minute < LATE;) {
          const beat = spot.beats[n++ % spot.beats.length];
          m.actor.anim = ANIMS_WAITING[beat] ?? 'idle'; yield* wait(beat === 'wave' ? 2.4 : 5 + c.rand() * 5);
        }
        return true;
      } finally { down.delete(m.id); m.light = true; m.visit = null; m.actor.anim = 'idle'; }
    })();
  }
  private dusk(): boolean { const { day, minute } = this.game.store.state.clock; return day % 7 === SATURDAY && minute >= DUSK && minute < LATE; }
  /** Is anybody about, evening or not? */
  get waiting(): boolean { return this.down.size > 0; }

  update(dt: number): void {
    const { ev, game } = this; this.time += dt;
    if (ev.phase === 'away') return;
    const sim = game.services.find('sim');
    for (const p of this.cast.values()) {
      const a = this.actor(p.id); if (!a) { if (sim && game.store.state.residents[p.id]) { sim.hold(p.id, HELD); sim.place(p.id, null, { ...p.spot, y: this.st.floor }, p.spot.h); } continue; }
      if (a.held !== HELD) { if (game.mode.id === 'talk' || !sim) { if (sim) continue; } else { sim.hold(p.id, HELD); if (a.house !== null) { sim.place(p.id, null, { ...p.spot, y: this.st.floor }, p.spot.h); p.script = this.live(p.id); } } }
      if (a.house !== null) continue;
      p.script.next(dt); a.y = floorAt(this.st, a.x, a.z);
    }
    this.cues(); this.chatter(dt);
  }

  /* ---------- One person's evening ---------- */
  private *live(id: Id): Script {
    const s = SPOTS[id]; let n = 0; yield;
    // Not everybody starts at once.
    for (let w = this.r() * 1.5; w > 0;) w -= yield;
    for (;;) {
      const a = this.actor(id), p = this.cast.get(id); if (!a || !p) { yield; continue; }
      const { ev } = this;
      if (ev.phase === 'goal') { yield* this.moment(id, a, p); continue; }
      if (ev.act?.maker === id) { yield* this.ours(a, p); continue; }
      const due = this.due(id); if (due) { yield* this.theirs(id, a, p, due.i, due.at); continue; }
      const hold = this.holding(id);
      if (Math.hypot(a.x - p.spot.x, a.z - p.spot.z) > 0.25) { yield* this.walk(a, [p.spot], 1.2, hold ? 'lantern' : 'walk', () => this.called(id)); if (!this.called(id)) this.face(a, p.spot.h); continue; }
      if (hold) { yield* this.act(a, 'lantern', 2.5, p.spot.h, id); continue; }
      const beat = s ? s.beats[n++ % s.beats.length] : ['idle', 'chat', 'wave', 'idle', 'laugh', 'clap', 'chat'][(n++ + (hash(id) % 7)) % 7], long = 3.2 + this.r() * 3.4;
      if (beat === 'run') yield* this.run(a, id);
      else if (beat === 'make') { yield* this.walk(a, [{ x: this.st.x + WORKPLACE.x, z: this.st.front + WORKPLACE.z }], 1.1, 'walk', () => this.called(id)); yield* this.act(a, 'make-lantern', 11 + this.r() * 6, WORKPLACE.h, id); }
      else if (beat === 'chat') yield* this.chat(a, p, id, s?.with ?? this.ev.makers().find((q) => q !== id));
      else yield* this.act(a, beat, beat === 'wave' || beat === 'point' || beat === 'cheer' ? 2.4 : long, p.spot.h + (this.r() - 0.5) * 0.4, id);
    }
  }
  /** Something has come up that will not wait for the end of this beat. */
  private called(id: Id): boolean { return this.ev.phase === 'goal' || this.ev.act?.maker === id || !!this.due(id); }
  private face(a: Actor, h: number): void { a.heading = h; }
  private *act(a: Actor, anim: string, seconds: number, h: number, id: Id): Script { a.speed = 0; a.anim = anim; this.face(a, h); for (let t = 0; t < seconds && !this.called(id);) t += yield; }
  private *chat(a: Actor, p: Player, id: Id, who: Id | undefined): Script {
    const o = who ? this.actor(who) : undefined, first = id < (who ?? ''); a.speed = 0;
    if (!o || Math.hypot(o.x - a.x, o.z - a.z) > 3.4) { yield* this.act(a, 'idle', 2.5, p.spot.h, id); return; }
    const to = Math.atan2(o.x - a.x, o.z - a.z);
    // Half turned to each other, so both can still be seen.
    this.face(a, p.spot.h + (to - p.spot.h) * 0.55);
    for (let t = 0; t < 8 && !this.called(id);) { a.anim = (Math.floor(this.time / 3.7) % 2 === 0) === first ? 'talk' : 'listen'; t += yield; }
  }
  private *walk(a: Actor, points: Pt[], pace: number, anim: string, stop: () => boolean = () => false): Script {
    const path = [{ x: a.x, z: a.z }, ...points], len = lengthOf(path), at = { x: a.x, z: a.z, heading: a.heading }; if (len < 0.05) return;
    for (let d = 0, v = 0; d < len && !stop();) { const dt = yield; v = Math.min(pace, v + dt * 3.5, 0.35 + (len - d) * 2.2); d += v * dt; along(path, d, at); a.x = at.x; a.z = at.z; a.heading = at.heading; a.speed = v; a.anim = anim; }
    a.speed = 0; a.anim = anim === 'lantern' ? 'lantern' : 'idle';
  }
  /** Round and round the grown-ups, in no particular order. */
  private *run(a: Actor, id: Id): Script {
    const { st } = this, laps: [number, number][][] = [[[2.0, -4.6], [6.9, -4.9], [7.9, -3.1], [5.0, -1.1], [0.6, -0.9]], [[-2.2, -4.6], [-4.2, -4.3], [-4.4, -2.1], [-3.6, -0.9], [-1.0, -0.9]], [[1.5, -0.9], [4.8, -0.85], [1.6, -1.2]]];
    const lap = laps[Math.floor(this.r() * laps.length)]; yield* this.walk(a, lap.map(([x, z]) => ({ x: st.x + x, z: st.front + z })), 2.5, 'walk', () => this.called(id));
  }
  private *moment(id: Id, a: Actor, p: Player): Script {
    const { ev } = this, away = Math.sin(hash(id)) > 0 ? 2.5 : -2.5; a.speed = 0; if (a.anim !== 'lantern') a.anim = 'idle';
    let turned = false, slow = this.r() * 0.9;
    while (ev.phase === 'goal') {
      const t = ev.moment - slow;
      if (Math.hypot(a.x - p.spot.x, a.z - p.spot.z) > 1.4 && t < MOMENT.rise) { yield* this.walk(a, [p.spot], 1.3, a.anim === 'lantern' ? 'lantern' : 'walk'); continue; }
      if (t > MOMENT.rise + 1.4 && t < MOMENT.bell && !turned) { turned = true; this.face(a, away); a.anim = this.holding(id) ? 'lantern' : id === 'pip' ? 'point' : 'idle'; }
      if (t > MOMENT.bell + 0.3) { this.face(a, p.spot.h); a.anim = this.holding(id) ? 'lantern' : (['cheer', 'clap', 'cheer', 'laugh', 'wave', 'hug'] as const)[(hash(id) + Math.floor((t - MOMENT.bell) / 4.5)) % 5]; }
      yield;
    }
  }

  /* ---------- Lanterns in hands ---------- */
  private seconds(): number { return this.game.services.find('lantern')?.elapsed() ?? 0; }
  /** The neighbour's lantern whose time has come, or null. */
  private due(id: Id): { i: number; at: number } | null {
    const n = this.game.services.find('lantern')?.night(), k = HANDS.findIndex((h) => h.who === id); if (!n || k < 0 || this.ev.phase === 'away' || this.ev.phase === 'goal') return null;
    const t = this.seconds();
    for (const [j, at] of HANDS[k].at.entries()) { const i = j * HANDS.length + k; if (!this.done.has(`${n.id} ${i}`) && t > at - 7.5 && t < at + 0.5) return { i, at }; }
    return null;
  }
  private holding(id: Id): boolean { return this.carried.has(id); }
  /** The player's own: led by the evening, so the camera, the water and the hands agree. */
  private *ours(a: Actor, p: Player): Script {
    const { ev } = this, at = { x: a.x, z: a.z, heading: a.heading };
    while (ev.act?.maker === p.id) {
      const q = ev.act, len = lengthOf(q.path), d = len * paced(Math.min(1, q.t / q.edge));
      const was = { x: a.x, z: a.z }, dt = yield; if (!ev.act) break;
      if (q.t < q.edge) { along(q.path, d, at); a.x = at.x; a.z = at.z; a.heading = at.heading; a.speed = dt > 0 ? Math.min(2.2, Math.hypot(a.x - was.x, a.z - was.z) / dt) : 0; a.anim = 'lantern'; }
      else if (q.t < q.edge + 3.7) { const l = q.path[q.path.length - 1]; a.x = l.x; a.z = l.z; a.heading = 0; a.speed = 0; a.anim = 'set-down'; }
      else { a.speed = 0; a.anim = q.t < q.edge + 4.6 ? 'idle' : 'wave'; }
    }
    yield* this.back(a, p);
  }
  private *theirs(id: Id, a: Actor, p: Player, i: number, at: number): Script {
    const n = this.game.services.find('lantern')!.night()!, l = neighbourLantern(n, i), st = this.st, to = launchFor(st, l.lane); this.done.add(`${n.id} ${i}`);
    const way = [{ x: to.x * 0.8 + st.x * 0.2, z: st.front - 0.5 }, { x: to.x, z: st.landing.tip - 0.34 }], len = lengthOf([{ x: a.x, z: a.z }, ...way]), left = at - KNEEL_AT - this.seconds();
    yield* this.walk(a, way, Math.max(1.1, Math.min(2.4, len / Math.max(1, left - 0.7))), 'lantern'); a.heading = 0;
    while (this.seconds() < at - KNEEL_AT) yield;
    a.anim = 'set-down'; for (let t = 0; t < 3.8;) t += yield;
    a.anim = 'idle'; for (let t = 0; t < 1.6;) t += yield;
    yield* this.back(a, p);
  }
  /** Up the other side of the landing, so whoever comes down next has room. */
  private *back(a: Actor, p: Player): Script {
    const { st } = this, x = st.x + (a.x < st.x ? 1.05 : -1.05); yield* this.walk(a, [{ x, z: st.landing.tip - 1.3 }, { x, z: st.front - 0.6 }, p.spot], 1.2, 'walk'); this.face(a, p.spot.h);
  }
  /** Who is holding what, worked out afresh so it is right after coming back too. */
  private cues(): void {
    const { ev, st } = this, net = this.game.services.find('lantern'), n = net?.night(), t = this.seconds(); this.carried.clear(); if (!n) return;
    HANDS.forEach((h, k) => h.at.forEach((at, j) => {
      if (t > at || t < at - (j ? 45 : LEAD[h.who] ?? 60) || !this.cast.has(h.who)) return;
      const l = neighbourLantern(n, j * HANDS.length + k), down = at - t < 0.5 ? 1 - (at - t) / 0.5 : 0; this.carried.set(h.who, { style: l.style, look: l.look, down, to: launchFor(st, l.lane) });
    }));
    for (const id of ev.inHand()) { const l = n.lanterns[id], who = ev.hands.get(id) ?? ev.makers()[0]; if (!who || this.carried.has(who)) continue; const q = ev.act?.lantern === id ? ev.act : null; this.carried.set(who, { style: l.style, look: l.look, down: q ? Math.max(0, 1 - (q.touch - q.t) / 0.5) : 0, to: launchFor(st, l.lane) }); }
    // Friends' people hold theirs as well. Which of them made it is written on it.
    for (const l of Object.values(n.lanterns)) if (l.floated === null && l.by !== 'me' && !ev.inHand().includes(l.id)) { const who = [...this.game.actors.keys()].find((id) => isForeign(id) && !this.carried.has(id) && this.game.store.state.residents[id]?.name === l.maker); if (who) this.carried.set(who, { style: l.style, look: l.look, down: 0, to: launchFor(st, l.lane) }); }
    this.gaze = ev.phase === 'floating' && ev.act && ev.act.t > ev.act.edge * 0.5 ? 'lantern' : ev.phase === 'goal' && ev.moment > MOMENT.rise && ev.moment < MOMENT.bell + 1 ? 'sky' : 'none';
  }

  /* ---------- Talk ---------- */
  private say(id: Id, text: string): void { this.game.bus.emit('resident.says', { resident: id, text, mood: 'happy' }); }
  private chatter(dt: number): void {
    const { ev } = this;
    if (ev.phase === 'making' || ev.paused) return;
    if (ev.phase === 'goal') { if (ev.moment < 1 && this.after !== 1) { this.after = 1; this.say('oda', HUSH); } this.quiet = 7; return; }
    if (this.after === 1) { this.after = 2; this.gaps = 0; }
    if ((this.quiet -= dt) > 0) return;
    if (ev.phase === 'floating') { this.quiet = 4; if (ev.act && ev.act.t > ev.act.touch + 0.8) { const near = [...this.cast.keys()].filter((id) => id !== ev.act!.maker && CHAT[id]); if (near.length) this.say(near[Math.floor(this.r() * near.length)], PRAISE[Math.floor(this.r() * PRAISE.length)]); this.quiet = 10; } return; }
    this.quiet = 10 + this.r() * 8;
    const all = [...this.cast.keys()].filter((id) => CHAT[id]); if (!all.length) return;
    if (this.after === 2 && this.gaps < AFTER.length && this.r() < 0.7) { this.say(all[Math.floor(this.r() * all.length)], AFTER[this.gaps++]); return; }
    const who = all[Math.floor(this.r() * all.length)], line = CHAT[who].find((l) => !this.used.has(l)); if (!line) { this.used.clear(); return; }
    this.used.add(line); this.say(who, line);
  }
  /** Tapped: they look up and answer. */
  greet(id: Id): void {
    const a = this.actor(id), p = this.cast.get(id); if (!a || !p) return;
    const said = HELLO[id]; this.say(id, said ? said[0] : ['This is nice, isn’t it.', 'Which one’s ours?', 'I could stay out here all night.'][Math.floor(this.r() * 3)]);
    if (!this.called(id) && !this.holding(id) && a.speed < 0.05) { const back = this.live(id); p.script = (function* (this: People): Script { yield* this.act(a, 'wave', 2.2, 0, id); yield* back; }).call(this); }
    this.quiet = Math.max(this.quiet, 6);
  }
}
/** Speed up out of standing still, and slow down at the end. */
const RAMP = 0.12, paced = (k: number): number => (k < RAMP ? (k * k) / (2 * RAMP) : k > 1 - RAMP ? 1 - RAMP - (1 - k) ** 2 / (2 * RAMP) : k - RAMP / 2) / (1 - RAMP);
