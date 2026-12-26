import { CustomBlending, InstancedBufferAttribute, InstancedMesh, Matrix4, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, type Color } from 'three';

/**
 * Soft light that is not worth a real lamp: pools on planks and water, long broken streaks, rings
 * where something touched the water, halos, and the shade under people's feet. One draw for the lot.
 */
export const KIND = { pool: 0, ring: 1, halo: 2, shade: 3, streak: 4 } as const;
const MOST = 420;
const VERTEX = /* glsl */`
attribute vec3 iAt; attribute vec2 iSize; attribute vec4 iInk; attribute vec2 iKind;
varying vec2 vP; varying vec4 vInk; varying vec2 vKind; varying vec3 vW;
void main() {
  vP = position.xy * 2.0; vInk = iInk; vKind = iKind; vec3 w = iAt;
  if (iKind.x > 1.5 && iKind.x < 2.5) { vec4 v = viewMatrix * vec4(w, 1.0); v.xy += position.xy * iSize; v.z -= iKind.y; gl_Position = projectionMatrix * v; vW = w; return; }
  vec2 along = iKind.x > 3.5 ? normalize(cameraPosition.xz - w.xz) : vec2(0.0, 1.0), side = vec2(along.y, -along.x), d = side * position.x * iSize.x + along * position.y * iSize.y;
  w.xz += d; vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;
const FRAGMENT = /* glsl */`
uniform float uTime; varying vec2 vP; varying vec4 vInk; varying vec2 vKind; varying vec3 vW;
void main() {
  float r = length(vP), a = 0.0;
  if (vKind.x > 3.5) {
    // Light on small waves: bright scraps strung out towards whoever is looking.
    float wave = sin(vW.z * 9.0 + sin(vW.x * 5.0 + uTime * 0.9) * 1.6 - uTime * 1.5) * 0.5 + sin(vW.z * 21.0 + sin(vW.x * 11.0 - uTime * 0.7) * 2.2 + uTime * 1.1) * 0.5;
    a = smoothstep(0.15, 0.8, wave) * exp(-vP.x * vP.x * 5.0) * pow(max(1.0 - abs(vP.y), 0.0), 0.8);
  } else if (vKind.x > 2.5) { gl_FragColor = vec4(0.0, 0.0, 0.0, vInk.a * pow(max(1.0 - r, 0.0), 1.4)); return; }
  else if (vKind.x > 1.5) { float k = max(1.0 - r, 0.0); a = k * k * k * 0.8 + exp(-r * r * 26.0) * 0.4 * k; }
  else if (vKind.x > 0.5) { float w = 0.05 + 0.05 * vKind.y, d = abs(r - 0.9 * vKind.y); a = smoothstep(w, 0.0, d) * (1.0 - vKind.y); }
  else { float k = max(1.0 - r, 0.0); a = k * k * (3.0 - 2.0 * k); a *= a; }
  gl_FragColor = vec4(vInk.rgb * vInk.a * a, 0.0);
  #include <colorspace_fragment>
}`;
export class Shine {
  readonly mesh: InstancedMesh<PlaneGeometry, ShaderMaterial>;
  private at = attr(3); private size = attr(2); private ink = attr(4); private kind = attr(2);
  constructor() {
    const g = new PlaneGeometry(1, 1); g.setAttribute('iAt', this.at); g.setAttribute('iSize', this.size); g.setAttribute('iInk', this.ink); g.setAttribute('iKind', this.kind);
    // Colour adds, alpha darkens, so light and shade fit in one pass.
    const m = new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { uTime: { value: 0 } }, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, side: 2 });
    this.mesh = new InstancedMesh(g, m, MOST); const one = new Matrix4(); for (let i = 0; i < MOST; i++) this.mesh.setMatrixAt(i, one);
    this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; this.mesh.raycast = () => {}; this.mesh.name = 'shine';
  }
  begin(time: number): void { this.mesh.count = 0; this.mesh.material.uniforms.uTime.value = time; }
  put(kind: number, x: number, y: number, z: number, w: number, d: number, c: Color | null, a: number, t = 0): void {
    const i = this.mesh.count; if (i >= MOST || a <= 0.003) return; this.mesh.count = i + 1;
    this.at.setXYZ(i, x, y, z); this.size.setXY(i, w, d); this.ink.setXYZW(i, c?.r ?? 0, c?.g ?? 0, c?.b ?? 0, a); this.kind.setXY(i, kind, t);
  }
  end(): void { this.mesh.visible = this.mesh.count > 0; for (const a of [this.at, this.size, this.ink, this.kind]) a.needsUpdate = true; }
  dispose(): void { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.dispose(); this.mesh.removeFromParent(); }
}
const attr = (n: number) => new InstancedBufferAttribute(new Float32Array(MOST * n), n);
