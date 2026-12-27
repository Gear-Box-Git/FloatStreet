import { Vector3 } from 'three';
import type { Actor, Game } from '@/core/game';
import type { Id, Resident } from '@/core/types';
import { PLINTH, STOREY } from '@/build/contracts';
import { roomRect } from '@/build/layout';
import { items } from '@/data/defs';
import '@/life/weather/contracts';
import { glide } from '@/core/glide';
import { turnGap } from '@/sim/mind';
import { EYE_ONLY, MIRROR_ONLY, SHADOW_ONLY } from '@/world/layers';
import type { CharacterService } from './contracts';
import { Person, sameLooks } from './view';
import { prepare, ready } from './workshop';

/** `to` is where the sim had them last frame, `rootY` how high they were drawn, `look` who they are looking at and until when. */
interface Live { person: Person; house: Id | null | undefined; x: number; y: number; z: number; heading: number; to: Spot; rootY: number; look: { at: Id | null; until: number }; looks: Resident }
interface Spot { x: number; y: number; z: number; heading: number }
const spotOf = (a: Spot): Spot => ({ x: a.x, y: a.y, z: a.z, heading: a.heading });
const eye = new Vector3();

/** What leaves the eyes free, for a glance or for the whole of it. */
const LOOKS: Record<string, 'always' | 'glance' | undefined> = { talk: 'always', 'talk-big': 'always', listen: 'always', laugh: 'always', argue: 'always', idle: 'glance', walk: 'glance', sit: 'glance', 'sit-relax': 'glance', drink: 'glance', eat: 'glance', wave: 'glance' };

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
      if (!l) { if (!ready(r) || budget-- <= 0) { this.waiting = true; continue; } l = { person: this.create(r), house: undefined, ...spotOf(a), to: spotOf(a), rootY: NaN, look: { at: null, until: 0 }, looks: r }; l.person.standIn({ eye: EYE_ONLY, others: [MIRROR_ONLY, SHADOW_ONLY] }); this.live.set(id, l); }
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
      p.root.removeFromParent(); if (parent) parent.add(p.root); else world.add(p.root); p.root.visible = true; l.house = a.house; Object.assign(l, spotOf(a), { to: spotOf(a), rootY: NaN });
    }
    // Small steps glide; big ones are a change of place, so jump.
    const jump = Math.hypot(a.x - l.to.x, a.z - l.to.z) > 1.5 || Math.abs(a.y - l.to.y) > 1.2, was = { x: l.x, z: l.z, heading: l.heading };
    if (jump) { Object.assign(l, spotOf(a), { rootY: NaN }); was.x = l.x; was.z = l.z; was.heading = l.heading; }
    else if (dt > 0) { l.x = glide(l.x, l.to.x, a.x, 16, dt); l.y = glide(l.y, l.to.y, a.y, 16, dt); l.z = glide(l.z, l.to.z, a.z, 16, dt); const h = l.to.heading; l.heading = h + glide(turnGap(h, l.heading), 0, turnGap(h, a.heading), 11, dt); }
    l.to = spotOf(a);
    const use = this.seatOf(a), y = use.y ?? l.y; p.root.position.set(l.x, y, l.z); p.root.rotation.y = l.heading; p.setSeated(use.seated, use.height); p.play(a.speed > 0.05 && !['carry', 'walk', 'lantern', 'swim'].includes(a.anim) ? 'walk' : a.anim);
    // From floor to seat, only what the body is measured from has moved.
    if (Math.abs(y - l.rootY) > 0.1) p.hop(y - l.rootY); l.rootY = y;
    // Legs go by the ground they cover on screen, so they match at any speed of the clock.
    if (dt > 0) { const c = Math.cos(l.heading), s = Math.sin(l.heading), dx = (l.x - was.x) / dt, dz = (l.z - was.z) / dt, on = dx * s + dz * c, side = dx * c - dz * s; p.setSpeed(Math.abs(on) > 0.6 * Math.abs(side) ? on : Math.abs(side) * 0.8, turnGap(was.heading, l.heading) / dt); }
    this.glance(l, a);
    p.setRain(this.raining && this.inOpen(a)); p.setTalking((this.talkUntil.get(a.id) ?? 0) > this.clock); const active = game.store.state.player.house, near = a.house === null || a.house === active || a.house === game.mode.args.house;
    const cam = world.rig?.camera, distance = cam ? p.root.getWorldPosition(p.root.userData.at ??= p.root.position.clone()).distanceTo(cam.position) : 0; p.setDetail(near && distance < 45 ? 0 : distance < 22 ? 0 : 1); p.update(dt);
  }
  /** People look at whoever they are talking to, and now and then at whoever is about. */
  private glance(l: Live, a: Actor): void {
    const { look } = l, busy = LOOKS[a.anim], { actors } = this.game;
    if (a.house === null || !busy) { if (look.at) { look.at = null; l.person.lookAt(null); } look.until = Math.min(look.until, this.clock + 1); return; }
    if (this.clock > look.until || (look.at && actors.get(look.at)?.house !== a.house)) {
      const talking = busy === 'always', reach = talking ? 2.6 : 3.4; let best: Actor | null = null, least = reach;
      for (const o of actors.values()) if (o !== a && o.house === a.house && Math.abs(o.y - a.y) < 1.2) { const d = Math.hypot(o.x - a.x, o.z - a.z) + Math.abs(turnGap(a.heading, Math.atan2(o.x - a.x, o.z - a.z))) * 0.6; if (d < least) { least = d; best = o; } }
      const rest = !talking && (look.at !== null || !best); look.at = rest ? null : best?.id ?? null; look.until = this.clock + (talking ? 0.8 : rest ? 3 + Math.random() * 6 : 1.4 + Math.random() * 2.2);
    }
    const o = look.at ? this.live.get(look.at) : undefined, up = o?.person.root.parent === l.person.root.parent ? o : undefined;
    l.person.lookAt(up ? up.person.root.localToWorld(eye.set(0, up.person.eyes, 0)) : null);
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
