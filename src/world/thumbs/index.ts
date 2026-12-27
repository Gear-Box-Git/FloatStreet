import { AmbientLight, Box3, Color, DirectionalLight, HemisphereLight, Mesh, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, PMREMGenerator, Scene, Vector3, WebGLRenderer, type Object3D } from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { ArtService } from '@/art/contracts';
import { stamped } from '@/art/prints';
import type { CharacterService } from '@/characters/contracts';
import type { Outfit, Resident } from '@/core/types';
import { aids, clothing, hairs } from '@/data/defs';
import { hexOf } from '@/data/palette';
import { thumbStyles, type ThumbService } from '../contracts';
import { itemSet, roomSet, styleSet } from './scenes';

interface Frame { w: number; h: number; yaw: number; pitch: number; /** Look only at this part of it. */ crop?: Box3; ground?: string; margin?: number }
interface Drawing { object: Object3D; frame: Frame; tidy?(): void }
interface Job { key: string; wanted: (() => boolean)[]; make(): Drawing | string | Promise<Drawing>; done(url: string): void; fail(e: unknown): void }

/**
 * Draws pictures for tiles and portraits. It has a small renderer of its own: the tiles are a
 * different size, sky and mood from the harbour, and the harbour's renderer never has to stop
 * mid-frame. One picture per animation frame, shaders compiled in the background first.
 */
export function createThumbs(art: ArtService, characters: () => CharacterService | undefined): ThumbService {
  const cache = new Map<string, Promise<string>>(), queue: Job[] = [], always = () => true;
  let studio: Studio | null = null, busy = false;

  const next = (): void => {
    let job = queue.shift();
    // Tiles that have scrolled away, or changed colour since, lose their place.
    while (job && !job.wanted.some((w) => w())) { cache.delete(job.key); job.fail(new Error('No longer wanted')); job = queue.shift(); }
    if (!job) { busy = false; return; }
    busy = true;
    const now = job; requestAnimationFrame(() => void run(now).finally(next));
  };
  const run = async (job: Job): Promise<void> => {
    try {
      const made = await job.make();
      if (typeof made === 'string') return job.done(made);
      studio ??= new Studio();
      job.done(await studio.shoot(made.object, made.frame)); made.tidy?.();
    } catch (e) { cache.delete(job.key); job.fail(e); }
  };
  const ask = (key: string, make: Job['make'], wanted: () => boolean = always): Promise<string> => {
    const hit = cache.get(key);
    if (hit) { queue.find((j) => j.key === key)?.wanted.push(wanted); cache.delete(key); cache.set(key, hit); return hit; }
    const p = new Promise<string>((done, fail) => { queue.push({ key, wanted: [wanted], make, done, fail }); if (!busy) next(); });
    cache.set(key, p);
    if (cache.size > 700) { const [old, was] = cache.entries().next().value!; cache.delete(old); was.then((u) => { if (u.startsWith('blob:')) URL.revokeObjectURL(u); }, () => {}); }
    return p;
  };

  const person = async (r: Resident, frame: (crown: number) => Frame): Promise<Drawing> => {
    const service = characters();
    // The interface has its own drawn face for this moment, so say no and let it try again later.
    if (!service) throw new Error('Nobody to draw yet');
    await service.prepare(r);
    const view = service.create(r);
    view.play('idle', 0); view.setMood('happy'); for (let i = 0; i < 4; i++) view.update(0.1);
    return { object: view.root, frame: frame(view.headHeight), tidy: () => view.dispose() };
  };
  const box = (x: number, y0: number, y1: number, z = 0.12) => new Box3(new Vector3(-x, y0, -z), new Vector3(x, y1, z));

  return {
    item: (def, look, wanted) => ask(stamped(`i|${def}|${JSON.stringify(look)}`), () => ({ object: itemSet(art, def, look), frame: { w: 320, h: 320, yaw: 28, pitch: 24 } }), wanted),
    room: (def, wanted) => ask(`r|${def}`, () => ({ object: roomSet(art, def), frame: { w: 400, h: 300, yaw: 38, pitch: 33, margin: 0.97 } }), wanted),
    portrait: (r, wanted) => ask(stamped(`p|${r.id}|${JSON.stringify([r.body, r.hair, r.beard, r.outfits[r.wearing] ?? r.outfits.everyday, r.tint])}`),
      () => person({ ...r, aids: r.aids.filter((a) => aids.find(a.def)?.kind === 'hearing') }, (crown) => ({ w: 256, h: 256, yaw: 10, pitch: 3, ground: hexOf(r.tint), crop: box(0.23, crown - 0.42, crown + 0.06), margin: 1 })), wanted),
    style: (kind, def, look, wanted) => ask(stamped(`s|${kind}|${def}|${JSON.stringify(look)}`), () => {
      if (kind === 'print') return art.printImage(def, look.c[0], look.c[1], 160);
      const own = thumbStyles.get(kind)?.(def, look, art);
      if (own) return { object: own, frame: { w: 320, h: 320, yaw: 28, pitch: 20 } };
      const cloth = clothing.find(def), hair = hairs.find(def), aid = aids.find(def);
      if (cloth || hair || aid) {
        const plain = (id: string) => ({ def: id, look: clothing.get(id).look }), outfit: Outfit = cloth ? { [cloth.layer]: { def, look } } : aid ? { top: plain('top-tee'), legs: plain('legs-jeans'), shoes: plain('shoes-trainers') } : {};
        const r: Resident = { ...MODEL, hair: hair?.kind === 'hair' ? { def, look } : { def: hairs.all().find((h) => h.kind === 'hair' && /crop|short/.test(h.id))?.id ?? def, look: { c: ['hairdark', 'hairdark', 'hairdark'], print: null, shape: {} } }, ...(hair?.kind === 'beard' ? { beard: { def, look } } : {}), aids: aid ? [{ def, look }] : [], outfits: { everyday: outfit } };
        return person(r, (H) => {
          const part = cloth?.layer ?? (aid ? 'dress' : 'hat');
          const [x, a, b] = part === 'hat' || part === 'glasses' || part === 'scarf' ? [0.22, H - 0.36, H + 0.08] : part === 'top' || part === 'coat' ? [0.34, H * 0.42, H * 0.92] : part === 'legs' ? [0.28, 0, H * 0.62] : part === 'shoes' ? [0.18, 0, H * 0.16] : [0.42, 0, H + 0.1];
          if (aid?.kind === 'hearing') return { w: 320, h: 320, yaw: 68, pitch: 4, crop: box(0.1, H - 0.23, H - 0.03) };
          return { w: 320, h: 320, yaw: 18, pitch: part === 'shoes' ? 28 : 6, crop: box(x, a, b) };
        });
      }
      if (/window|door|opening/.test(kind)) return { object: art.toObject(art.drawOpening(def, look, 0.12, 0).parts), frame: { w: 320, h: 320, yaw: 22, pitch: 10 } };
      return { object: styleSet(art, kind, def, look), frame: { w: 320, h: 320, yaw: 28, pitch: /floor|deck/.test(kind) ? 34 : 20 } };
    }, wanted),
  };
}

const MODEL: Resident = {
  id: 'thumb-model', name: '', pronouns: 'they', hair: { def: '', look: { c: ['hairdark', 'hairdark', 'hairdark'], print: null, shape: {} } }, aids: [], voice: '', voicePitch: 0.5, walk: '', quirks: [], outfits: {}, wearing: 'everyday',
  body: { height: 0.5, weight: 0.5, muscle: 0.5, shoulders: 0.5, hips: 0.5, chest: 0.5, age: 'adult', skin: 'skin4', eyes: 'eyebrown', face: {}, freckles: 0 },
  needs: { rest: 80, company: 80, purpose: 80 }, bonds: {}, home: '', ageDays: 0, tint: 'chalk', spot: { house: '', x: 0, z: 0, y: 0, heading: 0 },
};

class Studio {
  private renderer: WebGLRenderer; private scene = new Scene(); private camera = new PerspectiveCamera(24, 1, 0.1, 100);
  private sun = new DirectionalLight('#fff1dc', 1.85); private out = document.createElement('canvas');
  constructor() {
    this.renderer = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    const r = this.renderer; r.setPixelRatio(1); r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap; r.toneMapping = NeutralToneMapping; r.toneMappingExposure = 0.93;
    const gen = new PMREMGenerator(r); this.scene.environment = gen.fromScene(new RoomEnvironment(), 0.04).texture; this.scene.environmentIntensity = 0.42; gen.dispose();
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(1024, 1024); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.02;
    this.scene.add(this.sun, this.sun.target, new HemisphereLight('#dfeefa', '#cdbfae', 0.95), new AmbientLight('#ffffff', 0.12));
  }

  async shoot(object: Object3D, f: Frame): Promise<string> {
    const { renderer: r, scene, camera: cam, sun } = this;
    scene.add(object); object.updateMatrixWorld(true);
    try {
      const bounds = f.crop ?? visibleBox(object), centre = bounds.getCenter(new Vector3()), radius = bounds.getSize(new Vector3()).length() / 2;
      const yaw = (f.yaw * Math.PI) / 180, pitch = (f.pitch * Math.PI) / 180, dir = new Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
      cam.aspect = f.w / f.h; aim(cam, bounds, centre, dir, radius, f.margin ?? 0.92);
      const reach = f.crop ? Math.max(radius * 1.4, 0.8) : radius * 1.15;
      Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 0.1, far: reach * 4 + 2 }); sun.shadow.camera.updateProjectionMatrix();
      sun.target.position.copy(centre); sun.position.copy(centre).add(new Vector3(-0.42, 0.95, 0.75).normalize().multiplyScalar(reach * 2 + 1));
      scene.background = f.ground ? new Color(f.ground) : null;
      await r.compileAsync(scene, cam);
      r.setSize(f.w, f.h, false); r.setClearColor('#000000', 0); r.render(scene, cam);
      // Copy straight away: the drawing buffer is only good until this task ends.
      this.out.width = f.w; this.out.height = f.h; const c = this.out.getContext('2d')!; c.clearRect(0, 0, f.w, f.h);
      if (f.ground) { c.fillStyle = f.ground; c.fillRect(0, 0, f.w, f.h); }
      c.drawImage(r.domElement, 0, 0);
      return await new Promise<string>((ok) => this.out.toBlob((b) => ok(b ? URL.createObjectURL(b) : this.out.toDataURL()), 'image/webp', 0.92));
    } finally {
      scene.remove(object);
      object.traverse((o) => { if (o instanceof Mesh) o.geometry.dispose(); });
    }
  }
}

/** Bounds from the real vertices, ignoring the cord of a hanging lamp. */
function visibleBox(object: Object3D): Box3 {
  const b = new Box3().setFromObject(object, true);
  object.traverse((o) => { if (o.userData.top !== undefined) b.max.y = Math.min(b.max.y, o.userData.top as number); });
  return b;
}

/** Step the camera back until every corner fits, then centre what it sees. */
function aim(cam: PerspectiveCamera, b: Box3, centre: Vector3, dir: Vector3, radius: number, margin: number): void {
  const target = centre.clone(), corners = Array.from({ length: 8 }, (_, i) => new Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z));
  let dist = (radius / Math.tan((cam.fov * Math.PI) / 360)) * 1.2;
  cam.near = 0.05; cam.far = dist * 4 + radius * 4;
  for (let i = 0; i < 6; i++) {
    cam.position.copy(target).addScaledVector(dir, dist); cam.lookAt(target); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (const c of corners) { const p = c.clone().project(cam); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
    const half = dist * Math.tan((cam.fov * Math.PI) / 360), right = new Vector3().setFromMatrixColumn(cam.matrixWorld, 0), up = new Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
    target.addScaledVector(right, ((x0 + x1) / 2) * half * cam.aspect).addScaledVector(up, ((y0 + y1) / 2) * half);
    dist *= Math.max(x1 - x0, y1 - y0) / 2 / margin;
  }
  cam.position.copy(target).addScaledVector(dir, dist); cam.lookAt(target); cam.updateMatrixWorld();
}
