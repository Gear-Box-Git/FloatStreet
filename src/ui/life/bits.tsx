import type { Id, Resident } from '@/core/types';
import type { Standing } from '@/life/contracts';
import { hobbies, jobs, type HobbyDef, type JobDef } from '@/data/defs';
import { SCHOOL } from '@/life/work/school';
import { game } from '../ctx';
import { Icon } from '../icons';
import './folk.css';

export const jobDef = (id: string | undefined): JobDef | undefined => (id === SCHOOL.id ? SCHOOL : jobs.find(id ?? ''));
export const hobbyDef = (id: string | undefined): HobbyDef | undefined => hobbies.find(id ?? '');
export const Badge = ({ icon, tone = 'teal', size = 28 }: { icon: string; tone?: 'teal' | 'coral' | 'sun' | 'wash'; size?: number }) => <span class={`fk-badge ${tone}`}><Icon name={icon} size={size} /></span>;

/** Five pebbles, filled as far as they have got. */
export function Rungs({ at }: { at: Standing }) {
  const top = at.rank >= at.ranks - 1;
  return <div class="fk-rungs" role="img" aria-label={`Step ${at.rank + 1} of ${at.ranks}${top ? '' : `, ${Math.round(at.part * 100)}% of the way to the next`}`}>
    {Array.from({ length: at.ranks }, (_, i) => <i key={i}><b style={{ width: `${i <= at.rank ? 100 : i === at.rank + 1 ? Math.max(6, at.part * 100) : 0}%` }} class={i <= at.rank ? '' : 'soon'} /></i>)}
  </div>;
}
/** What someone is up to, wherever they are. */
export function doingOf(r: Resident): string {
  const w = game.services.find('work')?.working(r.id), gone = game.services.find('sim')?.absent(r.id);
  return w ? (w.back ? `${w.doing}, ${w.back}` : w.doing) : game.actors.get(r.id)?.doing ?? gone?.doing ?? 'Taking a moment';
}
/** How two people get on, from whoever knows best. */
export function bondWords(a: Resident, b: Id): string {
  const said = game.services.find('company')?.bondWords(a.id, b), k = a.bonds[b];
  if (said) return said;
  if (!k) return 'Nodding terms';
  return k.feud ? 'Not speaking, loudly' : k.love >= 50 ? 'Sweet on each other' : k.like >= 80 ? 'Thick as thieves' : k.like >= 50 ? 'Good friends' : k.like >= 20 ? 'Getting on nicely' : k.like >= 0 ? 'Nodding terms' : 'Best kept at arm’s length';
}
