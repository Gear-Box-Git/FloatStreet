import type { Actor, Game } from '@/core/game';
import type { Id, Resident } from '@/core/types';
import { PLINTH, STOREY } from '@/build/contracts';
import { roomRect } from '@/build/layout';
import { items } from '@/data/defs';
import '@/life/weather/contracts';
import { EYE_ONLY, MIRROR_ONLY, SHADOW_ONLY } from '@/world/layers';
import type { CharacterService } from './contracts';
import { Person, sameLooks } from './view';
import { prepare, ready } from './workshop';

interface Live { person: Person; house: Id | null | undefined; x: number; y: number; z: number; heading: number; looks: Resident }
const turnTo = (a: number, b: number, k: number) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * k; };

/** Puts everyone who is out and about on screen and keeps them moving with the sim. */
export class Cast implements CharacterService {
  private live = new Map<Id, Live>(); private talkUntil = new Map<Id, number>(); private clock = 0; private stop: (() => void)[] = [];
  constructor(private game: Game) {
    // People move their lips while a line of theirs is on screen.
    this.stop.push(game.bus.on('resident.says', (e) => { this.talkUntil.set(e.resident, this.clock + Math.min(6, 0.8 + e.text.length * 0.055)); const v = this.live.get(e.resident)?.person; if (v && e.mood) v.setMood(e.mood as Parameters<Person['setMood']>[0]); }));
  }
  waiting = false;
  prepare = prepare;
  create(r: Parameters<CharacterService['create']>[0]): Person { return new Person(this.game.services.get('art'), r); }
  view(id: string): Person | undefined { return this.live.get(id)?.person; }

  update(dt: number): void {
    const { game } = this, world = game.services.find('world'), art = game.services.find('art'); this.clock += dt; if (!world || !art) return;
    const residents = game.store.state.residents; let budget = 1; this.waiting = false; this.raining = (game.services.find('weather')?.now().rain ?? 0) > 0.12;
    for (const [id, l] of this.live) if (!game.actors.has(id) || !residents[id]) { l.person.dispose(); this.live.delete(id); }
    for (const [id, a] of game.actors) {
      const r = residents[id]; if (!r) continue; let l = this.live.get(id);
      // Building someone takes a few frames' worth of work, so newcomers arrive one at a time.
      if (!l) { if (!ready(r) || budget-- <= 0) { this.waiting = true; continue; } l = { person: this.create(r), house: undefined, x: a.x, y: a.y, z: a.z, heading: a.heading, looks: r }; l.person.standIn({ eye: EYE_ONLY, others: [MIRROR_ONLY, SHADOW_ONLY] }); this.live.set(id, l); }
      this.follow(l, a, dt);
      // New clothes go on once they are sewn; until then the old ones stay.
      if (l.looks !== r && (sameLooks(l.looks, r) || ready(r))) { l.person.setResident(r); l.looks = r; }
    }
  }
  private raining = false;
  /** On the jetties or out on somebody's deck, with no room overhead. */
  private inOpen(a: Actor): boolean {
    const house = a.house ? this.game.store.state.houses[a.house] : undefined; if (!house) return a.y > 0.3;
    return !Object.values(house.rooms).some((q) => { const r = roomRect(q); return a.x > r.x && a.x < r.x + r.w && a.z > r.z && a.z < r.z + r.d; });
  }
  private follow(l: Live, a: Actor, dt: number): void {
    const { game } = this, world = game.services.get('world'), p = l.person, view = a.house ? world.house(a.house) : undefined, parent = view?.group ?? null;
    if (l.house !== a.house || (parent ? p.root.parent !== parent : !p.root.parent)) {
      if (a.house && !parent) { p.root.visible = false; return; } // the house is not on screen yet
      p.root.removeFromParent(); if (parent) parent.add(p.root); else world.add(p.root); p.root.visible = true; l.house = a.house; l.x = a.x; l.y = a.y; l.z = a.z; l.heading = a.heading;
    }
    // Small steps glide; big ones are a change of place, so jump.
    const far = Math.hypot(a.x - l.x, a.z - l.z) > 1.2, k = far ? 1 : 1 - Math.exp(-dt * 16), kh = far ? 1 : 1 - Math.exp(-dt * 9);
    l.x += (a.x - l.x) * k; l.z += (a.z - l.z) * k; l.y += (a.y - l.y) * k; l.heading = turnTo(l.heading, a.heading, kh); 
    const use = this.seatOf(a); p.root.position.set(l.x, use.y ?? l.y, l.z); p.root.rotation.y = l.heading; p.setSeated(use.seated, use.height); p.play(a.speed > 0.05 && !['carry', 'walk', 'lantern'].includes(a.anim) ? 'walk' : a.anim); p.setSpeed(a.speed);
    p.setRain(this.raining && this.inOpen(a)); p.setTalking((this.talkUntil.get(a.id) ?? 0) > this.clock); const active = game.store.state.player.house, near = a.house === null || a.house === active || a.house === game.mode.args.house;
    const cam = world.rig?.camera, distance = cam ? p.root.getWorldPosition(p.root.userData.at ??= p.root.position.clone()).distanceTo(cam.position) : 0; p.setDetail(near && distance < 45 ? 0 : distance < 22 ? 0 : 1); p.update(dt);
  }
  /**
   * Eating or typing on a chair looks different from doing it at a counter, and only the item knows which it is.
   * The sim may give the height of the floor or of the seat, so work it out from the room: root goes to the seat top.
   */
  private seatOf(a: Actor): { seated: boolean; height: number; y?: number } {
    const house = a.house ? this.game.store.state.houses[a.house] : undefined, it = a.using && house?.items[a.using.item], up = it && items.find(it.def)?.uses?.find((u) => u.id === a.using!.use)?.spot.y;
    const wheels = this.game.store.state.residents[a.id]?.aids.some((x) => x.def === 'aid-wheelchair');
    if (!wheels && it && up && up > 0.1 && a.speed < 0.05) { const room = it.at.kind === 'room' ? house!.rooms[it.at.id] : undefined, floor = (room?.raised ? PLINTH : 0) + (room?.level ?? 0) * STOREY + it.y; return { seated: a.anim !== 'sleep', height: up, y: floor + up }; }
    // Up on a quay bench: the only seats that are not in anybody's house.
    if (!a.house && !wheels && a.y > 0.92 && a.anim !== 'walk') return { seated: true, height: 0.46, y: a.y };
    // The bench across the stern of the launch, which floats a little lower than any deck.
    if (!wheels && !a.house && a.y > 0.1 && a.y < 0.25) return { seated: true, height: 0.46, y: a.y + 0.46 };
    // Sitting with nothing underneath means on the deck itself.
    return { seated: false, height: a.anim.startsWith('sit') ? 0 : 0.45 };
  }
  dispose(): void { this.stop.forEach((f) => f()); for (const l of this.live.values()) l.person.dispose(); this.live.clear(); }
}
