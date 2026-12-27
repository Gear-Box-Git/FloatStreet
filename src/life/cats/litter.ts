/** Puts the cats on the screen: follows what each is doing, and only bothers with the ones that can be seen. */
import { Group, LatheGeometry, Mesh, MeshStandardMaterial, SphereGeometry, Vector2, Vector3, type Camera, type Object3D } from 'three';
import { look as makeLook } from '@/data/palette';
import type { Game } from '@/core/game';
import type { Cat, Id } from '@/core/types';
import { glide } from '@/core/glide';
import { turnGap } from '@/sim/mind';
import { navOf } from '@/sim/nav';
import { thumbStyles, type WorldService } from '@/world/contracts';
import type { Herd } from './herd';
import type { Puss } from './puss';
import { CatView } from './view';

interface Live { view: CatView; house: Id | null | undefined; x: number; y: number; z: number; heading: number; /** Where it was last frame. */ to: { x: number; y: number; z: number; heading: number }; look: number; target: Vector3 | null; coat: string; collar: unknown; fish: Mesh | null }
/** Beyond this a cat is drawn simply, and further still not at all. */
const NEAR = 24, FAR = 85;
const at = new Vector3(), eye = new Vector3(), screen = new Vector3();

/** A very small fish. */
let fishShape: { g: LatheGeometry; tail: SphereGeometry; m: MeshStandardMaterial } | null = null;
function fishMesh(): Mesh {
  fishShape ??= { g: new LatheGeometry([[0, -0.062], [0.007, -0.055], [0.011, -0.04], [0.019, -0.012], [0.02, 0.012], [0.013, 0.04], [0, 0.056]].map(([x, y]) => new Vector2(x, y)), 10), tail: new SphereGeometry(0.02, 8, 6), m: new MeshStandardMaterial({ color: '#8fb4c4', roughness: 0.32, metalness: 0.15 }) };
  const { g, tail, m } = fishShape, body = new Mesh(g, m), t = new Mesh(tail, m);
  body.rotation.set(Math.PI / 2, 0, Math.PI / 2, 'YXZ'); body.scale.set(1, 1, 0.75); t.scale.set(1.1, 0.7, 0.35); t.position.y = -0.068; body.add(t); body.castShadow = true; body.raycast = t.raycast = () => {};
  return body;
}

/** Sitting for its picture, looking at whoever is holding the camera. */
export function sitting(coat: string, collar: Cat['look'] | null): Object3D {
  const v = new CatView('portrait', coat, collar), g = new Group();
  v.calm = true; v.setSide(1); v.play('sit', 0); v.root.rotation.y = -0.32; v.lookAt(eye.set(2.2, 0.9, 4).clone()); for (let i = 0; i < 12; i++) v.update(0.1);
  const o = v.still(); o.rotation.y = -0.32; v.dispose(); g.add(o);
  return g;
}

export class Litter {
  private live = new Map<Id, Live>();
  constructor(private game: Game, private herd: Herd) {
    herd.onSound = (p, id, volume) => this.sound(p, id, volume);
    herd.portraits = (cat) => { const t = game.services.find('thumbs'); return t ? t.style('cat', cat.chose ? `${cat.coat}+collar` : cat.coat, cat.chose ? cat.look : makeLook('white')) : Promise.reject(new Error('Nothing to draw with')); };
    thumbStyles.set('cat', (def, look) => { const [coat, collar] = def.split('+'); return sitting(coat, collar ? look : null); });
  }
  dispose(): void { for (const l of this.live.values()) this.drop(l); this.live.clear(); this.herd.onSound = null; this.herd.portraits = null; }
  private drop(l: Live): void { l.view.dispose(); l.fish?.removeFromParent(); }

  update(dt: number): void {
    const world = this.game.services.find('world'); if (!world) return;
    const cats = this.game.store.state.cats, camera = world.rig?.camera; let budget = 1;
    for (const [id, l] of this.live) if (!this.herd.all.has(id)) { this.drop(l); this.live.delete(id); }
    for (const p of this.herd.all.values()) {
      const cat = cats[p.id]; if (!cat) continue;
      const l = this.live.get(p.id), distance = this.away(p, camera, world), seen = distance < FAR && this.seen(p, world);
      if (!seen) { if (l) { l.view.root.visible = false; if (l.fish) l.fish.visible = false; l.house = undefined; } continue; }
      if (!l) { if (budget-- > 0) this.live.set(p.id, { view: new CatView(p.id, cat.coat, cat.chose ? cat.look : null), house: undefined, x: p.x, y: p.y, z: p.z, heading: p.heading, to: { x: p.x, y: p.y, z: p.z, heading: p.heading }, look: 0, target: null, coat: cat.coat, collar: cat.look, fish: null }); continue; }
      this.follow(l, p, cat, distance, dt, world);
    }
  }
  private away(p: Puss, camera: Camera | undefined, world: WorldService): number { if (!camera) return 0; if (p.house) at.copy(world.toWorld(p.house, p.x, p.y, p.z)); else at.set(p.x, p.y, p.z); return camera.getWorldPosition(eye).distanceTo(at); }
  private seen(p: Puss, world: WorldService): boolean {
    if (!p.house) return true;
    const h = this.herd.house(p.house), view = world.house(p.house) as (ReturnType<WorldService['house']> & { shows?(level: 0 | 1): boolean }) | undefined; if (!h || !view) return false;
    const nav = p.nav?.house === h ? p.nav : navOf(h), level = nav.levelOf(p.y);
    return !nav.roomAt(p.x, p.z, level) || (view.shows?.(level) ?? true);
  }
  private follow(l: Live, p: Puss, cat: Cat, distance: number, dt: number, world: WorldService): void {
    const { view } = l, root = view.root, parent = p.house ? world.house(p.house)?.group ?? null : null;
    if (p.house && !parent) { root.visible = false; return; }
    const moved = l.house !== p.house || !root.parent || (parent && root.parent !== parent);
    if (moved) { root.removeFromParent(); if (parent) parent.add(root); else world.add(root); l.house = p.house; Object.assign(l, { x: p.x, y: p.y, z: p.z, heading: p.heading }); }
    root.visible = true;
    if (l.coat !== cat.coat) view.setCoat(l.coat = cat.coat);
    view.setCollar(cat.chose ? cat.look : null);
    const far = moved || Math.hypot(p.x - l.x, p.z - l.z) > 1.4, quick = p.anim === 'jump' ? 40 : 16, h = l.to.heading;
    if (far || dt <= 0) Object.assign(l, { x: p.x, y: p.y, z: p.z, heading: p.heading });
    else { l.x = glide(l.x, l.to.x, p.x, quick, dt); l.y = glide(l.y, l.to.y, p.y, quick, dt); l.z = glide(l.z, l.to.z, p.z, quick, dt); l.heading = h + glide(turnGap(h, l.heading), 0, turnGap(h, p.heading), 10, dt); }
    l.to = { x: p.x, y: p.y, z: p.z, heading: p.heading };
    root.position.set(l.x, l.y, l.z); root.rotation.y = l.heading;
    view.calm = this.game.store.state.settings.reduceMotion; view.setDetail(distance < NEAR ? 0 : 1);
    view.setSide(p.side); view.setManner(p.tailUp, p.place?.draw === 'rail'); view.setSpeed(p.speed); view.setPart(p.part); view.play(p.anim);
    this.gaze(l, p, dt, root.parent!); this.feast(l, p, root.parent!);
    view.update(dt);
  }
  /** Look at what matters: a face, a fish, or somebody going by. */
  private gaze(l: Live, p: Puss, dt: number, space: Object3D): void {
    if (p.look) { l.target = (l.target ?? new Vector3()).set(p.look.x, p.look.y, p.look.z); space.localToWorld(l.target); l.view.lookAt(l.target); l.look = 0.5; return; }
    if ((l.look -= dt) > 0) return;
    l.look = 1.5 + Math.random() * 3; l.target = null;
    if (['sit', 'stand', 'watch', 'loaf', 'greet'].includes(p.anim) && Math.random() < 0.6) {
      let best = 3.2;
      for (const a of this.game.actors.values()) if (a.house === p.house) { const d = Math.hypot(a.x - p.x, a.z - p.z); if (d < best) { best = d; l.target = space.localToWorld(new Vector3(a.x, a.y + 1.35, a.z)); } }
    }
    l.view.lookAt(l.target);
  }
  private feast(l: Live, p: Puss, space: Object3D): void {
    if (!p.fish) { if (l.fish) { l.fish.removeFromParent(); l.fish = null; } return; }
    if (!l.fish) { l.fish = fishMesh(); space.add(l.fish); }
    l.fish.visible = true; l.fish.position.set(p.fish.x, p.fish.y + 0.014, p.fish.z);
  }
  private sound(p: Puss, id: 'meow' | 'purr', volume: number): void {
    const world = this.game.services.find('world'), audio = this.game.services.find('audio'), l = this.live.get(p.id); if (!world || !audio || !l?.view.root.visible || !world.rig) return;
    const d = this.away(p, world.rig.camera, world), loud = volume * Math.max(0, Math.min(1, 1.25 - d / 42)); if (loud < 0.08) return;
    screen.copy(at).project(world.rig.camera);
    audio.play(id, { volume: loud, pitch: p.id === 'cat-pocket' ? 0.85 : p.id === 'cat-wisp' ? 1.15 : 1, pan: Math.max(-0.8, Math.min(0.8, screen.x)) });
  }
}
