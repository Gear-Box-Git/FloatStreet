import { Color, Group, HemisphereLight, Mesh, PerspectiveCamera, PlaneGeometry, PointLight, Scene as Three, ShaderMaterial, Vector3 } from 'three';
import type { Game } from '@/core/game';
import { clamp } from '@/core/util';
import type { WorldService } from '@/world/contracts';
import type { Evening } from './evening';
import { untoned } from '@/world/tone';
import { Fleet, shineOf } from './fleet';
import { measure } from './paperwork';
import { lanternShapes } from './contracts';
import { clutter, table } from './set';
import { KIND, Shine } from './shine';

/** The end of the long table, close to: one lantern, lit, turning slowly while you decide. */
export class Workshop {
  private scene: Three | null = null; private camera = new PerspectiveCamera(30, 1.6, 0.05, 60); private fleet = new Fleet('#6a5a72', 1.15); private shine = new Shine(); private glow = new PointLight('#ffb870', 0.55, 5, 1.7); private lamp = new PointLight('#ffc890', 1.5, 9, 1.5);
  private turn = 0.5; private spin = 0; private held = false; private last = 0; private time = 0; private jump = 0; private seen: unknown = null; private look = 0; private up = 0; private inset = { right: 0, left: 0, top: 0, bottom: 0 }; private shown = false; private off: (() => void) | null = null;
  constructor(private game: Game, private ev: Evening) {}
  private build(): Three {
    const s = new Three(), art = this.game.services.get('art'), k = art.kit({ c: ['oak', 'white', 'navy'], print: null, shape: {} }); table(k, 0.2, -0.76, 0.5, 4.4, 2.4); clutter(k, 0.05, 0, -0.42);
    const o = art.toObject(k.finish().parts); s.add(o, new HemisphereLight('#7a6ca8', '#4a3040', 0.6), this.glow, this.lamp, this.fleet.group, this.shine.mesh); this.lamp.position.set(-0.9, 1.7, 1.1);
    // Behind it, the quay out of focus: dusk above, dark below.
    const back = new Mesh(new PlaneGeometry(24, 14), new ShaderMaterial({ depthWrite: false, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', uniforms: { uC: { value: ['#0d1024', '#1b1838', '#b07a86', '#5b4a82'].map((c) => untoned(c, 1.28)) } }, fragmentShader: `varying vec2 vUv; uniform vec3 uC[4]; void main() {
      float y = vUv.y; vec3 c = mix(uC[0], uC[1], smoothstep(0.30, 0.47, y)); c = mix(c, uC[2], smoothstep(0.47, 0.62, y)); c = mix(c, uC[3], smoothstep(0.60, 0.86, y));
      gl_FragColor = vec4(c, 1.0); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }` })); back.position.set(0, -0.75, -6); back.renderOrder = -1; const g = new Group(); g.add(back); s.add(g);
    return s;
  }
  open(world: WorldService): void {
    this.scene ??= this.build(); this.seen = this.ev.draft?.look ?? null; this.jump = 0; this.shown = true; this.measureInset();
    world.showStage({ scene: this.scene, camera: this.camera }); this.off?.();
    this.off = world.addGestures({ priority: 14, down: (p) => { this.held = true; this.last = p.x; this.spin = 0; return true; }, move: (p) => { const d = (p.x - this.last) * 0.012; this.turn += d; this.spin = d * 60; this.last = p.x; }, up: () => { this.held = false; }, cancel: () => { this.held = false; } });
  }
  close(world: WorldService): void { if (!this.shown) return; this.shown = false; this.off?.(); this.off = null; world.showStage(null); world.rig.free = false; }
  dispose(): void { this.off?.(); this.fleet.dispose(); this.shine.dispose(); this.scene?.traverse((o) => (o as Mesh).geometry?.dispose()); }
  reprint(id: string): void { this.fleet.reprint(id); }
  /** Keep the lantern in the middle of what the panel leaves. */
  private measureInset(): void {
    const r = document.querySelector('.dock')?.getBoundingClientRect(), w = innerWidth, h = innerHeight, i = this.inset; i.left = i.right = i.top = i.bottom = 0; if (!r) return;
    if (r.width > w * 0.7) i.bottom = h - r.top; else if (r.left > w / 2 - r.width / 2 - 1 && r.right > w * 0.7) i.right = w - r.left; else i.left = r.right; i.top = 70;
  }
  update(dt: number): void {
    const d = this.ev.draft; if (!d || !this.shown) return; const calm = this.game.store.state.settings.reduceMotion; this.time += dt;
    if (Math.floor(this.time * 3) !== Math.floor((this.time - dt) * 3)) this.measureInset();
    if (this.seen !== d.look) { this.seen = d.look; this.jump = calm ? 0 : 1; } this.jump = Math.max(0, this.jump - dt * 3.2);
    if (!this.held) { this.spin *= Math.exp(-dt * 2.5); this.turn += (this.spin + (calm ? 0 : 0.26)) * dt; }
    const { h, w } = measure(d.look), tall = (lanternShapes.find(d.style)?.tall ?? 0.45) * h, size = 1 + 0.045 * Math.sin(this.jump * Math.PI), c = shineOf(d.style, d.look);
    this.fleet.begin(calm ? 0 : this.time); this.fleet.put(d.style, d.look, { x: 0, y: 0.012, z: 0.12, turn: this.turn, scale: size, lit: 1 }); this.fleet.end();
    this.shine.begin(calm ? 0 : this.time); this.shine.put(KIND.shade, 0, 0.004, 0.12, 0.62 * w, 0.62 * w, null, 0.75); this.shine.put(KIND.pool, 0, 0.007, 0.14, 1.5, 1.2, c, 0.12); this.shine.put(KIND.halo, 0, tall * 0.42, 0.1, 1.9, 1.9, c, 0.16, 0.5);
    for (let i = 0; i < 26; i++) { const t = i / 25, x = -5.4 + t * 10.8, row = i % 2, y = (row ? 0.12 : 0.5) - Math.sin(((t * 3) % 1) * Math.PI) * 0.42; this.shine.put(KIND.halo, x, y, -5.4 + row, 0.34, 0.34, BULB, 1.5 + 0.1 * Math.sin(this.time * 0.7 + i)); }
    for (const [x, y, q] of WINDOWS) this.shine.put(KIND.halo, x, y, -5.7, 0.62 * q, 0.8 * q, BULB, 0.8);
    this.shine.end(); this.glow.position.set(0, tall * 0.5, 0.46); this.glow.color.copy(c);
    this.view(dt, tall);
  }
  private view(dt: number, tall: number): void {
    const i = this.inset, W = innerWidth, H = innerHeight, fw = Math.max(120, W - i.left - i.right), fh = Math.max(120, H - i.top - i.bottom), cam = this.camera, tan = Math.tan((cam.fov * Math.PI) / 360);
    // As large as will fit, whatever the panel leaves.
    const need = Math.max((0.47 * H) / fh / tan, (0.5 * H) / fw / tan), k = this.look ? 1 - Math.exp(-dt * 5) : 1; this.look += (clamp(need, 0.9, 4) - this.look) * k; this.up += (tall * 0.5 - this.up) * k;
    cam.position.set(0, this.up + this.look * 0.3, 0.12 + this.look); cam.lookAt(at.set(0, this.up + 0.02, 0.12)); cam.aspect = W / H; cam.setViewOffset(W, H, (i.right - i.left) / 2, (i.bottom - i.top) / 2, W, H); cam.updateMatrixWorld();
  }
}
const at = new Vector3(), BULB = new Color('#ffbe7a'), WINDOWS: [number, number, number][] = [[-3.5, -0.75, 1], [-2.7, -0.75, 1], [-1.0, -0.7, 1.1], [-0.1, -0.7, 1.1], [1.7, -0.78, 1], [2.6, -0.78, 1]];
