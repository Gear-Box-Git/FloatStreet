import { Color, ShaderChunk } from 'three';

/**
 * Plain AgX keeps bright things from burning out, but it also greys them: marigold turns to straw
 * and white walls to putty. This adds a little contrast and a good deal of colour in the middle of
 * the curve, for everything that is drawn. Import this file before anything compiles a shader.
 */
const PUNCH = 1.12, COLOUR = 1.25, LUMA = [0.2126, 0.7152, 0.0722];
const HOOK = 'color = AgXOutsetMatrix * color;';
if (!ShaderChunk.tonemapping_pars_fragment.includes(HOOK)) throw new Error('three changed its AgX curve; tone.ts needs another look');
ShaderChunk.tonemapping_pars_fragment = ShaderChunk.tonemapping_pars_fragment.replace(HOOK, `color = pow( max( color, vec3( 0.0 ) ), vec3( ${PUNCH} ) );
	color = max( vec3( 0.0 ), mix( vec3( dot( color, vec3( ${LUMA.join(', ')} ) ) ), color, ${COLOUR} ) );
	${HOOK}`);
const unpunched = (v: number[]): number[] => {
  const l = v[0] * LUMA[0] + v[1] * LUMA[1] + v[2] * LUMA[2];
  return v.map((x) => Math.max(0, l + (x - l) / COLOUR) ** (1 / PUNCH));
};

/**
 * AgX backwards: the scene colour that ends up on screen as `hex`. Skies and seas are chosen by
 * eye as finished colours, but the renderer tones everything it draws, so they are untoned first.
 * Strong teals come back with a little negative red, which the tone curve's wider gamut accepts.
 */
export function untoned(hex: string, exposure: number): Color {
  const c = new Color(hex);
  let v = times(TO_REC2020, [c.r, c.g, c.b]).map((x) => Math.max(0, x) ** (1 / 2.2));
  v = unpunched(times(OUTSET_INVERSE, v)).map((y) => 2 ** (unsigmoid(y) * 16.5 - 12.47393));
  v = times(TO_SRGB, times(INSET_INVERSE, v));
  return c.setRGB(...(v.map((x) => x / exposure) as [number, number, number]));
}
type M = [number, number, number][];
const times = (m: M, v: number[]): number[] => m.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
const invert = (m: M): M => {
  const [[a, b, c], [d, e, f], [g, h, i]] = m, A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, k = 1 / (a * A + b * B + c * C);
  return [[A * k, (c * h - b * i) * k, (b * f - c * e) * k], [B * k, (a * i - c * g) * k, (c * d - a * f) * k], [C * k, (b * g - a * h) * k, (a * e - b * d) * k]];
};
// Same constants as three's AgXToneMapping, written by rows.
const TO_REC2020: M = [[0.6274, 0.3293, 0.0433], [0.0691, 0.9195, 0.0113], [0.0164, 0.088, 0.8956]];
const TO_SRGB: M = [[1.6605, -0.5876, -0.0728], [-0.1246, 1.1329, -0.0083], [-0.0182, -0.1006, 1.1187]];
const INSET_INVERSE = invert([[0.856627153315983, 0.0951212405381588, 0.0482516061458583], [0.137318972929847, 0.761241990602591, 0.101439036467562], [0.11189821299995, 0.0767994186031903, 0.811302368396859]]);
const OUTSET_INVERSE = invert([[1.1271005818144368, -0.11060664309660323, -0.016493938717834573], [-0.1413297634984383, 1.157823702216272, -0.016493938717834257], [-0.14132976349843826, -0.11060664309660294, 1.2519364065950405]]);
const sigmoid = (x: number) => ((((15.5 * x - 40.14) * x + 31.96) * x - 6.868) * x + 0.4298) * x * x + 0.1191 * x - 0.00232;
function unsigmoid(y: number): number {
  let lo = 0, hi = 1;
  for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (sigmoid(mid) < y) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}
