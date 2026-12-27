import type { Actor, Game, ModeId } from '@/core/game';
import type { Resident } from '@/core/types';
import type { SoundId } from './contracts';
import type { Mixer } from './mixer';
import type { BedId } from './synth/ambience';
import { DRY, type Weather } from '@/sim/weather';
import '@/life/weather/contracts';

/** How much of each bed belongs to this time of day and this sky. Fades across dawn and dusk. `close` is how near the camera is to a roof. */
export function bedLevels(minute: number, sky: Readonly<Weather> = DRY, close = 0): Record<BedId, number> {
  const ramp = (from: number, to: number): number => Math.min(1, Math.max(0, (minute - from) / (to - from)));
  const night = Math.max(ramp(1080, 1230), 1 - ramp(290, 390));
  // Crickets have the sense to stop.
  return { water: 0.62 * (1 - night) + 0.12 + 0.25 * sky.wind, 'night-water': 0.6 * night, wind: (0.15 - 0.06 * night) + 0.5 * sky.wind, crickets: 0.075 * night * Math.max(0, 1 - sky.rain * 4), rain: 0.62 * sky.rain ** 0.7 * (1 - 0.35 * close), 'rain-roof': 0.5 * sky.rain ** 0.7 * close };
}
/** Far-off things, with the seconds to wait between them. */
const DISTANT: { id: SoundId; day: [number, number] | null; night: [number, number] | null; volume: [number, number]; room: number }[] = [
  { id: 'gull', day: [9, 30], night: null, volume: [0.2, 0.68], room: 0.7 }, { id: 'rigging', day: [10, 34], night: [16, 50], volume: [0.51, 1.5], room: 0.6 },
  { id: 'creak', day: [14, 40], night: [12, 36], volume: [0.51, 1.4], room: 0.3 }, { id: 'buoy', day: [40, 110], night: [28, 80], volume: [0.42, 1], room: 0.9 },
  { id: 'fish', day: [25, 70], night: [30, 90], volume: [0.51, 1.5], room: 0.5 }, { id: 'horn', day: [150, 340], night: [260, 600], volume: [0.51, 1], room: 1 },
];
/** What a person's activity sounds like: sound, seconds between, how loud. */
const DOING: Partial<Record<string, [SoundId, number, number, number]>> = {
  cook: ['sizzle', 1.5, 2.6, 0.8], wash: ['tap-water', 1.6, 2.4, 0.8], type: ['keys', 0.6, 2, 0.8], read: ['page', 5, 12, 0.8], eat: ['cup', 2.5, 6, 0.7], drink: ['cup', 3, 7, 0.8],
  garden: ['dig', 1.6, 3.6, 0.8], fish: ['fish', 7, 18, 0.9], 'pet-cat': ['purr', 1.8, 2.6, 1], 'work-hands': ['hammer', 2.2, 5, 0.6],
};
/** How open to the harbour each mode is. */
const INSIDE: Partial<Record<ModeId, number>> = { dress: 1, create: 1, title: 0.15, decorate: 0.25 };
const STRIDE = 0.7;
const between = ([a, b]: readonly [number, number]): number => a + Math.random() * (b - a);

/** Water, weather, footsteps and pottering about. Everything here follows from where people are and what they do. */
export class Harbour {
  private beds = new Map<BedId, GainNode>();
  private due = new Map<string, number>();
  private walked = new Map<string, number>();
  private clock = 0;
  private tick = 0;
  constructor(private game: Game, private mixer: Mixer, /** Returns how long it lasts. */ private murmur: (r: Resident, volume: number, pan: number, laugh: boolean) => number) {}

  async start(): Promise<void> {
    const levels = bedLevels(this.game.store.state.clock.minute);
    await Promise.all((Object.keys(levels) as BedId[]).map(async (id) => {
      const buffer = await this.mixer.buffer({ kind: 'bed', id }), { gain } = this.mixer.start(buffer, { bus: 'ambience', volume: 0, loop: true });
      this.beds.set(id, gain);
    }));
    for (const d of DISTANT) this.due.set(d.id, this.clock + 3 + Math.random() * (d.day ?? d.night)![1] * 0.6);
  }

  update(dt: number): void {
    this.clock += dt; const { game, mixer } = this, { state } = game.store, inside = INSIDE[game.mode.id] ?? 0;
    this.people(dt, inside); this.thunder(dt, inside);
    if ((this.tick -= dt) > 0) return; this.tick = 0.5;
    const t = mixer.ctx.currentTime, rig = game.services.find('world')?.rig, near = rig ? Math.min(1, Math.max(0.6, 0.45 + rig.shot.distance / 55)) : 1;
    mixer.setIndoors(inside);
    const sky = game.services.find('weather')?.now() ?? DRY, levels = bedLevels(state.clock.minute, sky, rig ? Math.min(1, Math.max(0, (46 - rig.shot.distance) / 26)) : 0.5);
    for (const [id, gain] of this.beds) gain.gain.setTargetAtTime(levels[id] * near * (1 - 0.5 * inside), t, 1.2);
    const { minute } = state.clock, night = minute < 330 || minute > 1170;
    for (const d of DISTANT) {
      const wait = night ? d.night : d.day; if (!wait || this.clock < (this.due.get(d.id) ?? 0)) continue;
      // Gulls sit it out. Everything that creaks has more to say.
      const blown = d.id === 'rigging' || d.id === 'creak' ? 1 - 0.65 * sky.wind : 1;
      if (inside < 0.5 && this.beds.size && !(d.id === 'gull' && sky.rain > 0.2)) mixer.play(d.id, { bus: 'ambience', volume: between(d.volume), pan: Math.random() * 1.6 - 0.8, room: d.room });
      this.due.set(d.id, this.clock + between(wait) * blown);
    }
  }
  private rolls: { in: number; far: number }[] = [];
  /** Light first, then sound, by as long as it takes to get here. */
  lightning(far: number): void { this.rolls.push({ in: far / 340, far }); }
  private thunder(dt: number, inside: number): void {
    for (const r of this.rolls) if ((r.in -= dt) <= 0) this.mixer.play(r.far < 900 ? 'thunder-near' : 'thunder', { bus: 'ambience', volume: Math.min(1.3, 1.25 - r.far / 5200) * (1 - 0.4 * inside), pan: Math.random() * 1.2 - 0.6, pitch: 1.04 - Math.min(0.16, r.far / 25000) });
    this.rolls = this.rolls.filter((r) => r.in > 0);
  }

  private people(dt: number, inside: number): void {
    if (inside >= 1) return;
    const { game, mixer } = this;
    for (const a of game.actors.values()) {
      if (a.house && !game.store.state.houses[a.house]) continue;
      const moving = a.speed > 0.15, act = moving ? undefined : DOING[a.anim], chat = !moving && game.mode.id !== 'talk' && (a.anim === 'talk' || a.anim === 'talk-big' || a.anim === 'argue' || a.anim === 'laugh');
      if (!moving && !act && !chat) continue;
      if (moving) {
        const d = (this.walked.get(a.id) ?? 0) + a.speed * dt, r = game.store.state.residents[a.id], wheels = r?.aids.some((x) => x.def.includes('wheelchair')) ?? false, stride = wheels ? 0.85 : r?.body.age === 'child' ? STRIDE * 0.75 : STRIDE;
        this.walked.set(a.id, d % stride);
        if (d >= stride) { const p = this.place(a); mixer.play(wheels ? 'wheel' : 'step-wood', { volume: p.volume * 0.55, pan: p.pan, pitch: r?.body.age === 'child' ? 1.25 : 1 }); }
        continue;
      }
      const key = `${a.id}:${chat ? 'chat' : a.anim}`, due = this.due.get(key);
      if (due === undefined) { this.due.set(key, this.clock + Math.random() * 0.8); continue; }
      if (this.clock < due) continue;
      const p = this.place(a), r = game.store.state.residents[a.id];
      if (act) { mixer.play(act[0], { volume: p.volume * act[3], pan: p.pan }); this.due.set(key, this.clock + between([act[1], act[2]])); }
      else if (r) { const said = p.volume > 0.12 ? this.murmur(r, p.volume * 0.4, p.pan, a.anim === 'laugh') : 0; this.due.set(key, this.clock + said + between([1.4, 4.5])); }
    }
  }
  /** Loud and centred when the camera is close, faint at the edge of the screen. */
  place(a: Actor): { volume: number; pan: number } {
    const world = this.game.services.find('world'); if (!world) return { volume: 0.6, pan: 0 };
    const at = a.house ? world.toWorld(a.house, a.x, a.y, a.z) : world.toWorld(this.game.store.state.player.house, 0, 0, 0).set(a.x, a.y, a.z), s = world.toScreen(at), w = globalThis.innerWidth || 1, x = (s.x / w) * 2 - 1;
    const far = at.distanceTo(world.rig.camera.position), off = s.visible && Math.abs(x) < 1.15 ? 1 : 0.35;
    return { volume: Math.min(1, (13 / Math.max(4, far)) ** 1.1) * off, pan: Math.max(-0.8, Math.min(0.8, x * 0.7)) };
  }
}
