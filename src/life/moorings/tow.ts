/** A tow from first toot to last rope. The save changes once, by one command, as the house bumps home. */
import type { Game } from '@/core/game';
import type { Id } from '@/core/types';
import { clamp } from '@/core/util';
import { navOf } from '@/sim/nav';
import { BERTHS } from '@/world/berths';
import { DEFAULT_YAW } from '@/world/rig';
import { TowShow, type Hauled } from '@/world/tug';
import type { Pose, Towing } from './contracts';
import { bollards, DIP, moment, offing, planVoyage, TIMES, type Moment, type Trip, type Voyage } from './voyage';

const ease = (t: number): number => { const k = clamp(t); return k * k * (3 - 2 * k); };
const OUT = TIMES.off, IN = OUT + TIMES.out, TIED = IN + TIMES.in, END = TIED + TIMES.tied;
/** Longest we wait for somebody half way across the gangway. */
const PATIENCE = 3;
/** Clear of the jetty until the very last, then over with a bump. */
const STAND_OFF = 0.32;

export class Tow {
  private t = 0; private waited = 0; private moored = false; private done!: (ok: boolean) => void;
  readonly promise = new Promise<boolean>((r) => { this.done = r; });
  private v: Voyage; private cues = new Set<string>(); private waving: Id | null = null; private aim: { x: number; z: number } | null = null; private over = false;

  constructor(private game: Game, private show: TowShow | null, readonly house: Id, readonly to: Id, private ended: () => void) {
    this.v = planVoyage(game.store.state, house, to);
    show?.ready(this.v.other ? 2 : 1);
    game.bus.emit('tow.start', { house, from: this.v.main.from, to });
    const rig = this.world?.rig;
    this.world?.focus(null, 'closed');
    if (rig) { rig.free = false; this.look('out', 0, 1.5); }
    this.wave();
  }
  private get world() { return this.game.services.find('world'); }
  get state(): Towing {
    const { main, other } = this.v, gap = Math.abs(this.t - IN);
    return { house: this.house, from: main.from, to: this.to, swap: other?.house ?? null, part: clamp(this.t / END), veil: ease(1 - gap / DIP), stage: this.t < OUT ? 'off' : this.t < IN ? 'out' : this.t < TIED ? 'in' : 'tied' };
  }

  update(dt: number): void {
    // Whoever is on the planks when we start gets to finish crossing.
    if (this.t < 1.4 && this.t + dt >= 1.4 && this.waited < PATIENCE && this.crossing()) this.waited += dt; else this.t += dt;
    const t = this.t;
    this.cue('toot', 0.25, () => this.play('horn', 0.4, 1.7));
    this.cue('ropes', 1.1, () => this.play('cast-off', 0.9));
    this.cue('planks', 1.5, () => this.play('creak', 0.7));
    for (let i = 0; i < 2; i++) { this.cue(`pull${i}`, OUT - 0.3 + i * 2.3, () => this.play('tow', 0.85)); this.cue(`push${i}`, IN + 0.6 + i * 2.2, () => this.play('tow', 0.75, 0.94)); }
    this.cue('rest', OUT + 1.6, () => this.letGo());
    if (t >= TIED && !this.moored && !this.moor()) return;
    this.cue('bump', TIED, () => { this.play('place', 0.9, 0.62); this.play('creak', 0.6, 0.85); this.wave('cheer'); });
    this.cue('down', TIED + 1.25, () => this.play('crane-drop', 0.35, 1.2));
    this.cue('bye', TIED + 1.5, () => this.play('horn', 0.35, 1.9));
    if (t >= END) return this.finish();
    this.draw(dt);
  }
  private cue(id: string, at: number, run: () => void): void { if (this.t >= at && !this.cues.has(id)) { this.cues.add(id); run(); } }
  private play(id: 'horn' | 'cast-off' | 'creak' | 'tow' | 'place' | 'crane-drop', volume: number, pitch = 1): void { this.game.services.find('audio')?.play(id, { volume, pitch }); }

  /* ---------- People ---------- */
  /** Is anybody between a jetty and one of the rafts? */
  private crossing(): boolean {
    const gates = [this.v.main.from, ...(this.v.other ? [this.to] : [])].map((b) => BERTHS[b]);
    return [...this.game.actors.values()].some((a) => a.house === null && a.speed > 0.05 && gates.some((b) => { const x0 = Math.min(b.x, b.jetty.x) - 0.7, x1 = Math.max(b.x, b.jetty.x) + 0.7, z0 = Math.min(b.z, b.jetty.z) - 0.7, z1 = Math.max(b.z, b.jetty.z) + 0.7; return a.x > x0 && a.x < x1 && a.z > z0 && a.z < z1; }));
  }
  /** Somebody on deck waves the old view goodbye, or cheers the new one. If they are all indoors, one of them comes out for it. */
  private wave(anim: 'wave' | 'cheer' = 'wave'): void {
    const s = this.game.store.state, sim = this.game.services.find('sim'), h = s.houses[this.house];
    if (!sim || !h) return;
    const about = [...this.game.actors.values()].filter((a) => a.house === this.house && s.residents[a.id]?.home === this.house && !a.held && !a.using && a.anim !== 'sleep'), nav = navOf(h);
    const hail = (id: Id) => { const a = this.game.actors.get(id); if (!a || a.held || this.over) return; this.letGo(); sim.hold(id, 'tow'); a.heading = 0.35; a.anim = anim; a.doing = anim === 'wave' ? 'Waving the old view goodbye' : 'Admiring the new view'; this.waving = id; };
    const out = about.filter((a) => a.y < 0.1 && !nav.roomAt(a.x, a.z)).sort((a, b) => b.z - a.z)[0];
    if (out) return hail(out.id);
    const next = about[0];
    if (next && anim === 'wave') void sim.goTo(next.id, this.house, { x: h.raft.w * 0.55, z: h.raft.d - 0.8, y: 0 }).then((ok) => { if (ok && this.t < IN) hail(next.id); });
  }
  private letGo(): void { if (this.waving) this.game.services.find('sim')?.hold(this.waving, null); this.waving = null; }

  /* ---------- The save ---------- */
  /** False when the harbour changed its mind while we were out, and everything went back where it was. */
  private moor(): boolean {
    if (this.moored) return true;
    this.moored = true;
    const r = this.game.store.dispatch('house.moor', { house: this.house, berth: this.to });
    if (r.ok) return true;
    this.game.bus.emit('toast', { text: r.reason });
    this.close(false);
    return false;
  }
  /** Straight to the end, however far along we are. */
  finish(): void { if (!this.over && this.moor()) this.close(true); }
  /** Give up without touching the save, for when it has been swapped for another. */
  drop(): void { if (!this.over) this.close(false); }
  private close(ok: boolean): void {
    if (this.over) return;
    this.over = true;
    this.letGo();
    const w = this.world, s = this.game.store.state;
    for (const id of [this.house, this.v.other?.house]) if (id) w?.adrift(id, null);
    this.show?.clear(new Set(Object.values(s.houses).map((h) => h.berth)));
    this.show?.rest(s.houses);
    if (w) w.rig.free = true;
    this.ended();
    if (ok) this.game.bus.emit('tow.end', { house: this.house, to: this.to });
    this.done(ok);
  }

  /* ---------- The picture ---------- */
  private draw(dt: number): void {
    const t = this.t, w = this.world, houses = this.game.store.state.houses, stage = t < IN ? 'out' : 'in', u = stage === 'out' ? clamp((t - OUT) / TIMES.out) : clamp((t - IN) / TIMES.in);
    if (!w) return;
    const hauled: Hauled[] = [], gangways = new Map<Id, number>();
    for (const who of ['main', 'other'] as const) {
      const trip = who === 'main' ? this.v.main : this.v.other, h = trip && houses[trip.house];
      if (!trip || !h) continue;
      const m = moment(this.v, who, stage, u), late = who === 'other' && this.v.lag[stage] >= 1, tied = this.moored ? 1 : 0;
      const at = this.atSea(trip, m, late), out = clamp((t - 1.0) / 1.1), on = clamp((t - TIED - 0.35) / 0.8);
      w.adrift(trip.house, at);
      hauled.push({ house: h, berth: this.moored ? trip.to : trip.from, at, speed: m.speed, dx: m.dx, dz: m.dz, tug: this.tug(trip, m, stage), tied: tied ? on : 1 - out, line: m.line && t < IN && (t > 1.7 || who === 'other') ? { ...bollards(trip.raft, m.line), sag: 0.55 * (1 - ease((t - 1.7) / (OUT - 1.5))) + 0.05 } : null });
      if (!this.moored) { gangways.set(trip.from, ease((t - 1.5) / 1)); if (!this.v.other) gangways.set(trip.to, 1); } else gangways.set(trip.to, 1 - ease((t - TIED - 0.7) / 0.85));
    }
    this.show?.show({ hauled, gangways, night: w.night, dt }, houses);
    if (t > 1.5) this.look(stage, dt, 0);
  }
  /** Where a house floats, with the last little gap to the jetty, the bump and a slow roll. Null while it is still tied up. */
  private atSea(trip: Trip, m: Moment, late: boolean): Pose | null {
    const t = this.t;
    if (t < OUT || (late && t < IN)) return null;
    const b = BERTHS[trip.to], away = Math.atan2(b.x - b.jetty.x, b.z - b.jetty.z), after = t - TIED;
    // Alongside but not quite touching, then a nudge, a bounce and rest.
    let gap = 0;
    if (t >= IN) gap = after < 0 ? STAND_OFF * ease((TIED - t) / 0.5 + 0.0) : -0.16 * Math.exp(-3.2 * after) * Math.sin(after * 8.5);
    if (after > 1.9) return null;
    const roll = Math.min(1, m.speed / 3) * 0.012 * Math.sin(t * 1.7);
    return { x: m.at.x + Math.sin(away) * gap, z: m.at.z + Math.cos(away) * gap, rot: m.at.rot + roll };
  }
  /** The tug comes up to take the line, works, and backs away at the end. */
  private tug(trip: Trip, m: Moment, stage: 'out' | 'in'): Hauled['tug'] {
    const rig = trip[stage].tug, p = m.tug, t = this.t;
    if (!rig || !p) return null;
    const home = m.at, [x, z] = offing(p, rig, home);
    if (t < OUT) { const far = rig.room * (1 - ease((t + 0.3) / 2.1)); return { x: p.x + x * far, z: p.z + z * far, rot: p.rot, speed: far > 0.2 ? 2.4 : 0.3 }; }
    if (t > TIED + 0.5) { const k = (t - TIED - 0.5) / 1.7, far = Math.min(rig.room, 7) * k * k; return { x: p.x + x * far, z: p.z + z * far, rot: p.rot, speed: 1.6 * k }; }
    return p;
  }
  /** Follow at arm’s length: the house a little off centre, with water ahead of it. */
  private look(stage: 'out' | 'in', dt: number, seconds: number): void {
    const rig = this.world?.rig, t = this.t;
    if (!rig) return;
    const u = stage === 'out' ? clamp((t - OUT) / TIMES.out) : clamp((t - IN) / TIMES.in), m = moment(this.v, 'main', stage, u), { w, d } = this.v.main.raft;
    const tug = m.tug ?? m.at, gx = (tug.x - m.at.x) * 0.36, gz = (tug.z - m.at.z) * 0.36, want = { x: m.at.x + gx, z: m.at.z + gz };
    const cut = !this.aim || Math.hypot(this.aim.x - want.x, this.aim.z - want.z) > 14, k = cut ? 1 : 1 - Math.exp(-dt * 3.2);
    this.aim = cut || !this.aim ? want : { x: this.aim.x + (want.x - this.aim.x) * k, z: this.aim.z + (want.z - this.aim.z) * k };
    const drift = stage === 'out' ? (t / IN) * 0.09 : 0.1 - ((t - IN) / (END - IN)) * 0.1, deg = Math.PI / 180;
    void rig.frame([this.aim.x, 2.6, this.aim.z], [w + 7, 5.5, d + 6], { yaw: DEFAULT_YAW + drift, pitch: (stage === 'out' ? 27 : 33) * deg, seconds });
  }
}
