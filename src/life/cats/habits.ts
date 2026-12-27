/** Cats as people see them: something to stroke, and something to stand on deck calling for. */
import { isForeign } from '@/net/doc';
import { placeFor } from '@/sim/acts';
import { habits, type Option } from '@/sim/habits';
import { resident } from '@/sim/mind';
import type { Herd } from './herd';
import { callCat, strokeCat } from './people';

let herd: Herd | null = null;
/** The herd of the harbour that is running. Tests start several, one after another. */
export const useHerd = (h: Herd | null): void => { herd = h; };

habits.add({
  id: 'cats', order: 60,
  may(c, m) {
    const h = herd, out: Option[] = [], r = resident(c, m.id);
    if (!h || h.game !== c.game || !r || isForeign(m.id)) return out;
    const fan = r.quirks.includes('cat-person'), lonely = (100 - r.needs.company) / 12, since = (k: string) => c.now() - (m.recent.get(k) ?? -1e6);
    for (const p of h.all.values()) {
      const cat = h.cat(p.id); if (!cat) continue;
      const trust = cat.trust[m.id] ?? 0, mine = cat.chose === m.id;
      if (p.house === m.actor.house && !p.asleep && !p.busy && !p.waits && p.fuss < 2 && p.speed < 0.05 && since('cat') > (fan ? 150 : 330) && Math.hypot(p.x - m.actor.x, p.z - m.actor.z) < 9) out.push({ score: (fan ? 11 : 3) + trust / 16 + lonely + (mine ? 5 : 0), go: () => strokeCat(c, h, m, p, { own: true }) });
      else if (mine && p.house !== m.actor.house && c.minute() > 1080 && c.minute() < 1290 && since('call-cat') > 700) out.push({ score: 12 + lonely, go: () => { const at = placeFor(c, m, 'edge'); return at && callCat(c, h, m, p, at); } });
    }
    return out;
  },
  minute(c) { if (herd?.game === c.game) herd.minutePassed(); },
});
