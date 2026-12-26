import type { Mood } from '../contracts';
import { EXPRESSIONS, type Expression } from '../geom/head';
import { step } from '../geom/vec';

type Mix = Partial<Record<Expression, number>>;
export const MOODS: Record<Mood, Mix & { jaw?: number }> = {
  neutral: { smile: 0.28, browUp: 0.08 }, happy: { smile: 0.8, squint: 0.32, browUp: 0.3, grin: 0.2 }, sad: { frown: 0.75, browSad: 0.95, blinkL: 0.16, blinkR: 0.16 }, cross: { browCross: 1, frown: 0.5, squint: 0.4 },
  surprised: { browUp: 1, wide: 1, oo: 0.45, jaw: 0.2 }, love: { smile: 0.75, browUp: 0.4, browSad: 0.2, squint: 0.38, blinkL: 0.1, blinkR: 0.1 }, tired: { blinkL: 0.42, blinkR: 0.42, frown: 0.12, browSad: 0.3 },
};
/** Moves the face: moods ease in, eyes blink, dart and follow, and mouths shape words while talking. */
export class Face {
  readonly weights = new Float32Array(EXPRESSIONS.length); jaw = 0;
  mood: Mood = 'neutral'; talking = false; asleep = false; laugh = false;
  private next = 1; private blink = 0; private t = 0; dart: [number, number] = [0, 0]; private dartAt = 0; private open = 0;
  constructor(private seed: number) { this.next = 0.6 + seed * 2.5; }
  update(dt: number): void {
    this.t += dt; const t = this.t, goal: Mix & { jaw?: number } = { ...MOODS[this.mood] };
    if (t > this.next) { this.blink = 0.17; this.next = t + (Math.sin(t * 91.7 + this.seed * 50) > 0.72 ? 0.28 : 2 + 3 * Math.abs(Math.sin(t * 13.1 + this.seed * 9))); }
    if (t > this.dartAt) { this.dartAt = t + 0.7 + 2.2 * Math.abs(Math.sin(t * 7.7 + this.seed * 4)); const r = Math.sin(t * 57.3 + this.seed * 31); this.dart = [r * 0.11, Math.cos(t * 33.1) * 0.05]; }
    if (this.laugh) { goal.grin = 0.95; goal.squint = 0.75; goal.browUp = 0.3; goal.jaw = 0.5 + 0.16 * Math.sin(t * 17); }
    let jaw = goal.jaw ?? 0;
    this.open += ((this.talking ? 1 : 0) - this.open) * Math.min(1, dt * 12);
    if (this.open > 0.01) { // Syllables: uneven beats with rests between phrases.
      const beat = Math.max(0, Math.sin(t * 13.2 + 1.6 * Math.sin(t * 3.7 + this.seed * 9))), rest = step(-0.75, -0.35, Math.sin(t * 1.9 + this.seed * 6) + 0.35 * Math.sin(t * 5.3)); jaw += this.open * rest * (0.1 + 0.42 * beat); goal.oo = (goal.oo ?? 0) + this.open * rest * 0.45 * Math.max(0, Math.sin(t * 6.1 + 2)); goal.grin = Math.max(goal.grin ?? 0, 0.3 * this.open * rest * Math.max(0, Math.sin(t * 4.3)));
    }
    const lids = this.asleep ? 1 : this.blink > 0 ? Math.sin((1 - this.blink / 0.17) * Math.PI) ** 0.6 : 0; this.blink -= dt;
    EXPRESSIONS.forEach((e, i) => {
      let g = this.asleep && e !== 'smile' ? 0 : goal[e] ?? 0; const lid = e === 'blinkL' || e === 'blinkR'; if (lid) { g = Math.max(g, lids); this.weights[i] = lids > 0 ? Math.max(this.weights[i] * 0.6, g) : this.weights[i] + (g - this.weights[i]) * Math.min(1, dt * 14); return; }
      this.weights[i] += (g - this.weights[i]) * Math.min(1, dt * (e === 'oo' || e === 'grin' ? 18 : 7));
    });
    this.jaw += ((this.asleep ? 0.05 : jaw) - this.jaw) * Math.min(1, dt * 22);
  }
}
