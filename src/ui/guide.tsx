import { useEffect } from 'preact/hooks';
import type { Id } from '@/core/types';
import { Btn, Portrait } from './bits';
import { game, questTick, state } from './ctx';
import { gift } from './gift';
import { frameHouse, frameFlag } from './stage';

/**
 * A newcomer's first few minutes, told by the two people they live with. The save holds the step in
 * the fact `guide`, which only a game begun from the title screen has. Any of it can be skipped.
 */
interface Tip { who: Id; text: (name: string) => string; next: string; ring?: 'quest' | 'main' }
const FIRST = 'oda-front-step';
const TIPS: Tip[] = [
  { who: 'mara', text: (n) => `Morning${n ? `, ${n}` : ''}. I’m Mara. That’s Ellis, with the tea. Slide a finger to look about, and use two to come closer.`, next: 'Go on' },
  { who: 'ellis', text: () => 'Tap the floor and Mara goes there. Tap a chair, the kettle or one of us to see what’s on offer. Most of it involves tea.', next: 'Go on' },
  { who: 'mara', text: () => 'See the blue flag next door? Waves means somebody’s in a pickle. That’s Oda’s house. Shall I go and ask?', next: 'Go and see Oda', ring: 'quest' },
  { who: 'ellis', text: () => 'She’s home. Our place is yours to change too: Build for rooms, Decorate for what’s in them, Dress for us. Nobody’s in a hurry.', next: 'Right you are', ring: 'main' },
];
export const startGuide = <T extends { facts: Record<string, string | number | boolean> }>(s: T): T => ({ ...s, facts: { ...s.facts, guide: 0 } });
const setGuide = (step: number) => void game.store.dispatch('sim.write', { apply: (s) => { if (step < TIPS.length) s.facts.guide = step; else delete s.facts.guide; } });

/** Which tip is up now. The favour moves things along by itself for anyone who gets there first. */
export function guideTip(): number | null {
  const s = state.value, at = s.facts.guide, oda = s.quests[FIRST]?.status;
  if (typeof at !== 'number' || at >= TIPS.length) return null;
  if (gift.value) return null;
  if (oda === 'done') return 3;
  if (oda === 'active' || at > 2) return null;
  return at === 2 && !oda ? null : at;
}
const onTheWay = () => game.services.find('quests')?.pinned()?.action?.icon === 'fast';
export const guideRing = (): Tip['ring'] | null => { const at = guideTip(); return at === null || onTheWay() ? null : TIPS[at].ring ?? null; };

export function Guide() {
  void questTick.value;
  const at = guideTip(), s = state.value, tip = at === null ? null : TIPS[at], quests = game.services.find('quests');
  // Turn to the flag being talked about, and back again if they would rather not.
  useEffect(() => { if (at === 2) frameFlag('oda-house'); }, [at]);
  if (!tip || at === null || onTheWay() || !s.residents[tip.who]) return null;
  const onward = () => { if (at === 2) quests?.follow(); else setGuide(at === 3 ? TIPS.length : at + 1); if (at === 3) frameHouse(s.player.house); };
  const skip = () => { setGuide(TIPS.length); if (at === 2) frameHouse(s.player.house); };
  return <section class="guide card" aria-label="Getting started" aria-live="polite">
    <Portrait r={s.residents[tip.who]} />
    <div class="grow"><p key={at}>{tip.text(s.player.name === 'Neighbour' ? '' : s.player.name)}</p>
      <div class="line">{at < 3 && <Btn class="skip" sound="back" onClick={skip}>I’ll find my own way</Btn>}<span class="grow" /><Btn class="chip coral" sound="confirm" onClick={onward}>{tip.next}</Btn></div></div>
  </section>;
}
