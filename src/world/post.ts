import { DepthTexture, HalfFloatType, LinearFilter, Matrix4, Mesh, OrthographicCamera, PlaneGeometry, RedFormat, Scene, ShaderMaterial, UnsignedIntType, Vector2, WebGLRenderTarget, type PerspectiveCamera, type WebGLRenderer } from 'three';

const VERTEX = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const DEPTH = /* glsl */`
uniform sampler2D uDepth; uniform mat4 uUnproject; uniform vec2 uTexel; varying vec2 vUv;
vec3 place(vec2 uv) { vec4 p = uUnproject * vec4(vec3(uv, texture2D(uDepth, uv).r) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }`;

/**
 * Soft darkening where surfaces meet, for the high setting only. The frame is drawn to a picture
 * with depth, corners are found at half size, blurred, and multiplied in as the picture is toned.
 */
export class Occlusion {
  private frame: WebGLRenderTarget; private half: WebGLRenderTarget; private soft: WebGLRenderTarget;
  private scene = new Scene(); private eye = new OrthographicCamera(-1, 1, 1, -1, 0, 1); private quad = new Mesh(new PlaneGeometry(2, 2));
  private find: ShaderMaterial; private blur: ShaderMaterial; private merge: ShaderMaterial;

  constructor() {
    this.frame = new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: 4, depthTexture: new DepthTexture(4, 4, UnsignedIntType) });
    const small = () => new WebGLRenderTarget(2, 2, { format: RedFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false });
    this.half = small(); this.soft = small();
    const shared = { uDepth: { value: this.frame.depthTexture }, uUnproject: { value: new Matrix4() }, uTexel: { value: new Vector2() } }, flat = { depthTest: false, depthWrite: false };
    this.find = new ShaderMaterial({ ...flat, uniforms: { ...shared, uScale: { value: 1 } }, vertexShader: VERTEX, fragmentShader: `${DEPTH} uniform float uScale;
      void main() {
        if (texture2D(uDepth, vUv).r > 0.9999) { gl_FragColor = vec4(1.0); return; }
        vec3 p = place(vUv), px = place(vUv + vec2(uTexel.x, 0.0)), nx = place(vUv - vec2(uTexel.x, 0.0)), py = place(vUv + vec2(0.0, uTexel.y)), ny = place(vUv - vec2(0.0, uTexel.y));
        // Take the closer neighbour on each axis so edges do not bend the normal.
        vec3 dx = abs(px.z - p.z) < abs(p.z - nx.z) ? px - p : p - nx, dy = abs(py.z - p.z) < abs(p.z - ny.z) ? py - p : p - ny, n = normalize(cross(dx, dy));
        float spin = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832, sum = 0.0;
        const float REACH = 0.55; const int COUNT = 12;
        vec2 aspect = vec2(uTexel.x / uTexel.y, 1.0);
        for (int i = 0; i < COUNT; i++) {
          float t = (float(i) + 0.5) / float(COUNT), a = spin + float(i) * 2.39996;
          vec3 q = place(vUv + vec2(cos(a), sin(a)) * aspect * sqrt(t) * uScale * REACH / -p.z) - p;
          float d2 = dot(q, q);
          sum += max(dot(q, n) - 0.012 - 0.0006 * -p.z, 0.0) / (d2 + 0.02) * max(1.0 - d2 / (REACH * REACH), 0.0);
        }
        gl_FragColor = vec4(clamp(1.0 - sum * 0.36, 0.0, 1.0));
      }` });
    this.blur = new ShaderMaterial({ ...flat, uniforms: { ...shared, uMap: { value: this.half.texture } }, vertexShader: VERTEX, fragmentShader: `${DEPTH} uniform sampler2D uMap;
      void main() {
        float z = place(vUv).z, sum = 0.0, weight = 0.0;
        for (int y = -2; y <= 1; y++) for (int x = -2; x <= 1; x++) {
          vec2 uv = vUv + (vec2(x, y) + 0.5) * uTexel; float w = exp(-abs(place(uv).z - z) * 6.0) + 1e-4;
          sum += texture2D(uMap, uv).r * w; weight += w;
        }
        gl_FragColor = vec4(sum / weight);
      }` });
    this.merge = new ShaderMaterial({ ...flat, uniforms: { uMap: { value: this.frame.texture }, uShade: { value: this.soft.texture } }, vertexShader: VERTEX, fragmentShader: `uniform sampler2D uMap, uShade; varying vec2 vUv;
      void main() {
        vec3 c = texture2D(uMap, vUv).rgb; float s = texture2D(uShade, vUv).r;
        // Bright, sunlit places keep more of their light, as they would if only the sky were blocked.
        gl_FragColor = vec4(c * mix(s, 1.0, min(0.45, dot(c, vec3(0.3333)) * 0.4)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
    this.scene.add(this.quad); this.quad.frustumCulled = false;
  }

  render(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, width: number, height: number): void {
    if (this.frame.width !== width || this.frame.height !== height) { const w = Math.ceil(width / 2), h = Math.ceil(height / 2); this.frame.setSize(width, height); this.half.setSize(w, h); this.soft.setSize(w, h); }
    const u = this.find.uniforms;
    u.uUnproject.value.copy(camera.projectionMatrixInverse); u.uTexel.value.set(2 / width, 2 / height); u.uScale.value = camera.projectionMatrix.elements[5] / 2;
    renderer.setRenderTarget(this.frame); renderer.clear(); renderer.render(scene, camera);
    const shadows = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
    for (const [material, target] of [[this.find, this.half], [this.blur, this.soft], [this.merge, null]] as const) { this.quad.material = material; renderer.setRenderTarget(target); renderer.render(this.scene, this.eye); }
    renderer.shadowMap.autoUpdate = shadows;
  }
  dispose(): void { this.frame.depthTexture?.dispose(); for (const t of [this.frame, this.half, this.soft]) t.dispose(); for (const m of [this.find, this.blur, this.merge]) m.dispose(); this.quad.geometry.dispose(); }
}
