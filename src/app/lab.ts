/**
 * A bench for looking at one thing at a time, without the rest of the game:
 *   /lab.html?item=sofa-three            one piece
 *   /lab.html?items=sofa-three,armchair  a row
 *   /lab.html?item=sofa-three&c=coral,sun,bark&print=dots&s=width:1,back:0
 *   &yaw=30 &pitch=25 &zoom=1.2, or &at=x,y,z &dist=metres for a close look
 * Other areas add their own views with `addLabView` from src/<area>/lab.ts.
 */
import '@/world/tone';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import '@/content';
import { createArt } from '@/art';
import { items } from '@/data/defs';
import { labViews } from './labViews';
import.meta.glob(['../*/lab.ts', '../*/*/lab.ts', '!./lab.ts'], { eager: true });

const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerHeight); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.25; document.body.append(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color('#dbe6e6');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.55;
const sun = new THREE.DirectionalLight('#fff0d8', 3.2); sun.position.set(-4, 8, 6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 4; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#cfdcdc', roughness: 1 })); floor.receiveShadow = true;

const art = createArt(), subject = new THREE.Group();
const view = [...labViews].find(([k]) => q.has(k));
let tick: ((dt: number) => void) | void = undefined;
if (view) tick = await view[1](subject, q, { art, renderer, scene });
else {
  let x = 0;
  for (const id of (q.get('items') ?? q.get('item') ?? 'sofa-three').split(',')) {
    const def = items.get(id), c = q.get('c')?.split(',');
    const look = { c: (c ?? def.look.c) as [string, string, string], print: q.get('print') ?? def.look.print, shape: { ...def.look.shape, ...Object.fromEntries((q.get('s') ?? '').split(',').filter(Boolean).map((p) => { const [k, v] = p.split(':'); return [k, Number(v)]; })) } };
    const o = art.itemObject(id, look), size = def.sizeFor?.(look.shape) ?? def.size;
    x += size.w / 2; o.position.x = x; x += size.w / 2 + 0.35; subject.add(o);
  }
}
scene.add(subject); if (!q.has('nofloor')) scene.add(floor);
const box = new THREE.Box3().setFromObject(subject), centre = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2;
const cam = new THREE.PerspectiveCamera(28, innerWidth / innerHeight, 0.05, 300), yaw = num('yaw', 30) * Math.PI / 180, pitch = num('pitch', 28) * Math.PI / 180;
const fit = r / Math.sin((14 * Math.PI) / 180) / Math.min(1, innerWidth / innerHeight) / num('zoom', 1.15);
if (q.has('ty')) centre.y = num('ty', 0);
if (q.has('at')) centre.fromArray(q.get('at')!.split(',').map(Number));
cam.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(num('dist', fit)).add(centre); cam.lookAt(centre);
Object.assign(sun.shadow.camera, { left: -r * 1.5, right: r * 1.5, top: r * 1.5, bottom: -r * 1.5, far: 60 + r * 4 }); sun.position.copy(centre).add(new THREE.Vector3(-3, 7, 5).normalize().multiplyScalar(20 + r)); sun.target.position.copy(centre);
for (let t = 0; t < num('t', 0.5); t += 1 / 30) tick?.(1 / 30);
renderer.render(scene, cam);
console.log('calls', renderer.info.render.calls, 'triangles', renderer.info.render.triangles);
document.documentElement.dataset.ready = 'true';
