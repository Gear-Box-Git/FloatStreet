/** Coming in out of the wet. Anybody who has somewhere to be goes anyway, under an umbrella. */
import { placeFor } from '@/sim/acts';
import { goHome } from '@/sim/brain';
import { habits } from '@/sim/habits';
import { navFor, resident, type Ctx, type Mind, type Script } from '@/sim/mind';
import { PACE, wait, walkTo } from '@/sim/moves';
import { isWet, weatherAt } from '@/sim/weather';

const DASH = ['Inside, inside, inside.', 'I felt a spot. That was not a spot.', 'Mind out, coming through.', 'It’s only water. A lot of it.', 'I’ve just done my hair.'];
const THUNDER = ['One elephant. Two eleph— oh.', 'That was a big one.', 'Everything tied down? Everything’s tied down.', 'I love this. From in here.', 'Is that the house, or me?'];
/** Out on the jetty for the sake of being out. Everybody else has a reason. */
const IDLING = /^jetty|-(stroll|fish|evening|rehearse|early|late)$/;
const oneOf = <T,>(c: Ctx, l: readonly T[]): T => l[Math.floor(c.rand() * l.length)];
const inOpen = (c: Ctx, m: Mind): boolean => { const nav = navFor(c, m); return !!nav && !nav.roomAt(m.actor.x, m.actor.z, nav.levelOf(m.actor.y)); };

function* comeIn(c: Ctx, m: Mind): Script {
  const at = placeFor(c, m, 'room');
  // Nowhere to go, or no way up to it: an umbrella will have to do.
  if (!at || !navFor(c, m)?.roomAt(at.p.x, at.p.z)) { m.recent.set('come-in', c.now()); return false; }
  m.actor.doing = 'Coming in out of the rain';
  if (c.rand() < 0.4) c.says(m.id, oneOf(c, DASH));
  if (!(yield* walkTo(c, m, at.p, PACE.brisk))) { m.recent.set('come-in', c.now()); return false; }
  m.actor.doing = 'Drying off';
  yield* wait(4 + c.rand() * 4);
  return true;
}
const canCome = (c: Ctx, m: Mind): boolean => m.kind === 'auto' && !m.actor.held && !m.chat && !m.asleep && m.actor.house !== null && resident(c, m.id)?.home === m.actor.house
  && !m.visit && c.now() - (m.recent.get('come-in') ?? -1e6) > 60 && c.now() - (m.recent.get('order') ?? -1e6) > 20 && inOpen(c, m);

let heard = -1e6;
/** Somebody indoors has a remark to make about that one. */
export function remark(c: Ctx): void {
  if (Math.abs(c.now() - heard) < 45 || c.game.mode.id !== 'live') return;
  const home = c.game.store.state.player.house, near = [...c.minds.values()].filter((m) => m.actor.house === home && !m.asleep && !m.chat && !m.actor.held && !inOpen(c, m));
  if (!near.length || c.rand() < 0.4) return;
  heard = c.now();
  c.says(oneOf(c, near).id, oneOf(c, THUNDER), 'surprised');
}

if (!habits.has('weather')) habits.add({
  id: 'weather', order: 20,
  must: (c, m) => (isWet(c.game.store.state) && canCome(c, m) ? comeIn(c, m) : null),
  minute(c) {
    const s = c.game.store.state;
    if (weatherAt(s).rain < 0.12) return;
    for (const m of c.minds.values()) {
      if (m.actor.house === null) {
        if (m.kind === 'auto' && !m.actor.held && !m.aside && m.visit?.act && IDLING.test(m.visit.act) && m.actor.doing !== 'Heading home') c.start(m, goHome(c, m));
      } else if (canCome(c, m) && !m.aside && m.light && !m.moving && c.rand() < 0.5) c.start(m, comeIn(c, m));
    }
  },
});
