/** Pools of lamplight for the harbour map after dark. Real lamps only reach the nearest few poles, and from up here you see them all. */
import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Mesh, MeshBasicMaterial } from 'three';
import type { House, Id } from '@/core/types';
import { BERTHS, berthOrigin, JETTY_Y, WALKWAYS } from './berths';

function softRound(): CanvasTexture {
  const el = document.createElement('canvas'); el.width = el.height = 64;
  const c = el.getContext('2d')!, g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,.5)'); g.addColorStop(0.62, 'rgba(255,255,255,.13)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  return new CanvasTexture(el);
}
export class MapGlow {
  readonly mesh = new Mesh(new BufferGeometry(), new MeshBasicMaterial({ map: softRound(), color: '#ff9d4a', transparent: true, blending: AdditiveBlending, depthWrite: false, opacity: 0 }));
  constructor(houses: Readonly<Record<Id, House>>) {
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.raycast = () => {}; this.mesh.matrixAutoUpdate = false;
    const pools: [number, number, number][] = [];
    for (const w of WALKWAYS) {
      const wide = w.x1 - w.x0 > w.z1 - w.z0, from = wide ? w.x0 : w.z0, len = wide ? w.x1 - w.x0 : w.z1 - w.z0, n = Math.round(len / (w.id === 'quiet' ? 13 : 7));
      for (let i = 0; i < n; i++) { const t = from + ((i + 0.5) / n) * len; pools.push([wide ? t : (w.x0 + w.x1) / 2, wide ? (w.z0 + w.z1) / 2 : t, wide ? 9 : 7]); }
    }
    // And whatever spills from the front windows.
    for (const h of Object.values(houses)) { const b = BERTHS[h.berth]; if (b) { const o = berthOrigin(b, h.raft); pools.push([o.x + h.raft.w / 2, o.z + h.raft.d * 0.8, 7]); } }
    const at: number[] = [], uv: number[] = [], index: number[] = [];
    pools.forEach(([x, z, r], i) => { for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { at.push(x + (u * 2 - 1) * r, JETTY_Y + 0.12, z + (v * 2 - 1) * r); uv.push(u, v); } index.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4, i * 4 + 3, i * 4 + 2); });
    const g = this.mesh.geometry;
    g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(index);
  }
  set(night: number): void { this.mesh.material.opacity = Math.min(1, Math.max(0, (night - 0.4) / 0.4)) * 0.36; this.mesh.visible = this.mesh.material.opacity > 0.01; }
  dispose(): void { this.mesh.geometry.dispose(); this.mesh.material.map?.dispose(); this.mesh.material.dispose(); }
}
