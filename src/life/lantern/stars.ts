import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, LineBasicMaterial, LineSegments } from 'three';
import type { Stage } from './rules';

/**
 * What the harbour makes together: forty sparks, one from each lantern, that climb over the roofs
 * and settle into a houseboat of stars. Units are half its width; the waterline is at 0.
 */
const DOTS: [number, number][] = [
  // roof, chimney and flag
  [0, 1.18], [-0.2, 1.03], [0.2, 1.03], [-0.41, 0.88], [0.41, 0.88], [-0.63, 0.72], [0.63, 0.72], [0.3, 1.2], [0.3, 1.36], [-0.86, 0.95], [-0.86, 1.22], [-0.62, 1.12],
  // walls
  [-0.5, 0.74], [0.5, 0.74], [-0.5, 0.52], [0.5, 0.52], [-0.5, 0.3], [0.5, 0.3],
  // door and window
  [-0.25, 0.3], [-0.25, 0.6], [-0.04, 0.6], [-0.04, 0.3], [0.14, 0.42], [0.14, 0.62], [0.34, 0.62], [0.34, 0.42],
  // raft
  [-1, 0.27], [1, 0.27], [-0.9, 0.06], [0.9, 0.06], [-0.45, 0.03], [0, 0.02], [0.45, 0.03],
  // the water it sits on
  [-1.24, -0.12], [-0.83, -0.2], [-0.42, -0.12], [0, -0.2], [0.42, -0.12], [0.83, -0.2], [1.24, -0.12],
];
const LINES: [number, number][] = [[0, 1], [0, 2], [1, 3], [2, 4], [3, 5], [4, 6], [7, 8], [7, 2], [26, 9], [9, 10], [10, 11], [11, 9], [12, 14], [14, 16], [13, 15], [15, 17], [5, 12], [6, 13], [18, 19], [19, 20], [20, 21], [22, 23], [23, 24], [24, 25], [25, 22], [26, 16], [16, 18], [18, 21], [21, 17], [17, 27], [26, 28], [27, 29], [28, 30], [30, 31], [31, 32], [32, 29], [33, 34], [34, 35], [35, 36], [36, 37], [37, 38], [38, 39]];
export const STARS = DOTS.length, SKY = { z: -46, y: 11.4, size: 5.8 };
export const starAt = (st: Stage, i: number, out: { x: number; y: number; z: number }): void => { const [x, y] = DOTS[i % STARS]; out.x = st.x + x * SKY.size; out.y = SKY.y + y * SKY.size; out.z = st.back + SKY.z; };

export class Lines {
  readonly mesh: LineSegments<BufferGeometry, LineBasicMaterial>;
  constructor(st: Stage) {
    const p = { x: 0, y: 0, z: 0 }, at: number[] = []; for (const pair of LINES) for (const i of pair) { starAt(st, i, p); at.push(p.x, p.y, p.z); }
    this.mesh = new LineSegments(new BufferGeometry().setAttribute('position', new Float32BufferAttribute(at, 3)), new LineBasicMaterial({ color: '#ffd8a8', transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false }));
    this.mesh.raycast = () => {}; this.mesh.visible = false;
  }
  set(k: number): void { this.mesh.material.opacity = k; this.mesh.visible = k > 0.005; }
  dispose(): void { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.removeFromParent(); }
}
