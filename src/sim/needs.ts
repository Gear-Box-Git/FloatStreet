import type { NeedId, Resident } from '@/core/types';
import type { Mind } from './mind';
import { factor } from './quirks';

export const NEEDS: NeedId[] = ['rest', 'company', 'purpose'];
/** Points lost per waking hour. */
const DRIFT: Record<NeedId, number> = { rest: 3, company: 2.3, purpose: 2.3 };
/** Where everyone is lifted to, at least, whenever the game is opened. */
export const FLOOR = 55;

/** One game minute of getting tired, lonely or bored, and of whatever they are doing about it. */
export function drift(r: Resident, m: Mind): void {
  for (const n of NEEDS) {
    const v = r.needs[n], fade = factor(m.fx, (f) => f.drift?.[n]);
    // It slows to nothing well before anyone is miserable.
    const loss = m.asleep ? (n === 'rest' ? 0 : 0.35) : DRIFT[n] * fade * Math.max(0, Math.min(1, (v - 12) / 35));
    let gain = (m.gain[n] ?? 0) + (n === 'company' ? m.chatGain : 0);
    if (v > 85) gain *= (100 - v) / 15;
    r.needs[n] = Math.max(5, Math.min(100, Math.round((v + (gain - loss) / 60) * 1000) / 1000));
  }
}
/** Someone who is indoors elsewhere looks after themselves. */
export function driftAway(r: Resident): void { for (const n of NEEDS) if (r.needs[n] < 78) r.needs[n] = Math.min(78, r.needs[n] + 0.12); }
export function recover(r: Resident): void { for (const n of NEEDS) r.needs[n] = Math.max(FLOOR, r.needs[n]); }

/** How much someone wants a thing: small when content, sharply more as it runs low. */
export const want = (v: number): number => ((100 - v) / 50) ** 1.6;
