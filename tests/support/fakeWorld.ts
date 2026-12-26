/** A camera, a scene and a list of handlers: just enough world to test tools with made-up fingers. */
import { Group, PerspectiveCamera, Plane, Raycaster, Scene, Vector2, Vector3 } from 'three';
import type { GestureHandler, Hit, WorldService } from '@/world/contracts';

export const W = 1280, H = 800;
export function fakeWorld() {
  const camera = new PerspectiveCamera(28, W / H, 0.1, 200), scene = new Scene(), handlers: GestureHandler[] = [], groups = new Map<string, Group>(), hidden = new Set<string>();
  camera.position.set(17, 19, 30); camera.lookAt(6, 0, 6); camera.updateMatrixWorld(true);
  const ray = new Raycaster();
  const world = {
    scene, rig: { camera },
    renderer: { domElement: { getBoundingClientRect: () => ({ left: 0, top: 0 }) } },
    house: (id: string) => { if (!groups.has(id)) { const g = new Group(); groups.set(id, g); scene.add(g); } return { id, group: groups.get(id)!, setHidden: (i: string, h: boolean) => { if (h) hidden.add(i); else hidden.delete(i); } }; },
    toWorld: (_h: string, x: number, y: number, z: number) => new Vector3(x, y, z), toHouse: (_h: string, p: Vector3) => ({ x: p.x, y: p.y, z: p.z }),
    planePoint(x: number, y: number, _h: string, at: number) { ray.setFromCamera(new Vector2((x / W) * 2 - 1, 1 - (y / H) * 2), camera); const p = ray.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), -at), new Vector3()); return p && { x: p.x, z: p.z }; },
    toScreen(p: Vector3) { const v = p.clone().project(camera); return { x: ((v.x + 1) / 2) * W, y: ((1 - v.y) / 2) * H, visible: v.z < 1 }; },
    addGestures: (h: GestureHandler) => { handlers.push(h); return () => void handlers.splice(handlers.indexOf(h), 1); },
  } as unknown as WorldService;
  const px = (x: number, z: number, y = 0) => world.toScreen(new Vector3(x, y, z));
  const hit = (h: Partial<Hit>): Hit => ({ kind: 'none', point: new Vector3(), ...h });
  const finger = {
    tap: (h: Partial<Hit>) => handlers.some((q) => q.tap?.({ x: 0, y: 0, fingers: 1, id: 1 }, hit(h))),
    down: (at: [number, number, number?], h: Partial<Hit>) => { const p = px(...at); return handlers.some((q) => q.down?.({ ...p, fingers: 1, id: 1 }, hit(h))); },
    hold: (at: [number, number, number?], h: Partial<Hit>) => { const p = px(...at); return handlers.some((q) => q.hold?.({ ...p, fingers: 1, id: 1 }, hit(h))); },
    move: (at: [number, number, number?], fingers = 1) => { const p = px(...at); handlers.forEach((q) => q.move?.({ ...p, fingers, id: 1 })); },
    up: () => handlers.forEach((q) => q.up?.({ x: 0, y: 0, fingers: 0, id: 1 })),
    cancel: () => handlers.forEach((q) => q.cancel?.()),
  };
  return { world, finger, px, hidden, groups };
}
