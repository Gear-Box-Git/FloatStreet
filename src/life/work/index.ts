import '@/content';
import { defineCommand, reject } from '@/core/store';
import type { Game } from '@/core/game';
import { hobbies, jobs } from '@/data/defs';
import { habits } from '@/sim/habits';
import { eat, potter, sleep, wash } from '@/sim/acts';
import { resident, type Ctx } from '@/sim/mind';
import type { LifePart } from '..';
import type { WorkService } from '../contracts';
import './contracts';
import { Crafts } from './crafts';
import { tickLemon } from './lemon';
import { pastimes } from './practice';
import { employable, isChild, jobProblem, needsSettling, settle, standing, suitText } from './rules';
import { Shifts } from './shifts';

declare module '@/core/store' { interface CommandMap { /** Bring people from older saves up to date with work and hobbies. */ 'work.settle': object } }
defineCommand('work.settle', {}, (s) => settle(s));
defineCommand('resident.job', {}, (s, a) => {
  const r = s.residents[a.resident], job = a.job === null ? null : jobs.find(a.job);
  if (!employable(s, r)) return reject('They don’t live here.');
  if (job === undefined) return reject('Nobody here has heard of that job.');
  if (job) { const no = jobProblem(s, r, job); if (no) return reject(no); }
  if (isChild(r)) return reject(`${r.name} has school.`);
  if (job) r.job = job.id; else delete r.job;
  (s.crafts[r.id] ??= { xp: {} });
});
defineCommand('resident.hobby', {}, (s, a) => {
  const r = s.residents[a.resident];
  if (!employable(s, r)) return reject('They don’t live here.');
  if (a.hobby !== null && !hobbies.has(a.hobby)) return reject('Nobody here has heard of that.');
  if (a.hobby) r.hobby = a.hobby; else delete r.hobby;
  (s.crafts[r.id] ??= { xp: {} });
});

let off: (() => void)[] = [];
let live: { game: Game; ctx: Ctx; shifts: Shifts; crafts: Crafts } | null = null;
/** The sim hands its hooks a context; each game has its own, and only the one that is open is listened to. */
const mine = (c: Ctx) => (live && live.game === c.game ? live : null);

/** For the part of life next door to this one. */
export const shiftsOf = (c: Ctx): Shifts | undefined => mine(c)?.shifts;

if (!habits.has('work')) habits.add({
  id: 'work', order: 30,
  must(c, m) {
    const w = mine(c), r = resident(c, m.id);
    if (!w || !r || m.actor.house !== r.home) return null;
    const bed = w.shifts.early(c, m);
    if (bed) return sleep(c, m, () => { const { minute } = c.game.store.state.clock; return minute < 720 && minute >= bed.until; });
    // Up before the kettle: a wash, something hot, and one boot at a time until it is time to go.
    const { day, minute } = c.game.store.state.clock;
    if (w.shifts.up.get(m.id) !== day || minute > 480 || c.game.store.state.crafts[m.id]?.worked === day || c.game.store.state.facts[`work.${m.id}`]) return null;
    if (minute >= 420 && m.done.breakfast === day) return null;
    if (m.done.breakfast !== day) { m.done.breakfast = day; return eat(c, m, 'an early breakfast'); }
    if (m.done.wash !== day) { m.done.wash = day; return wash(c, m); }
    return potter(c, m, { doing: 'Looking for the other boot', anim: 'think', minutes: 8, where: 'room', gives: { purpose: 4 } });
  },
  may(c, m) { const w = mine(c); return w ? [...w.shifts.atHome(c, m), ...pastimes(c, m)] : []; },
  minute(c) {
    const w = mine(c);
    if (!w) return;
    if (needsSettling(c.game.store.state)) c.game.store.dispatch('work.settle', {});
    w.shifts.rouse(c); w.shifts.tick(c); w.shifts.count(c); w.crafts.count(c); tickLemon(c);
  },
});

let scenery: import('./scenery').Scenery | null = null, asked: Game | null = null;
/** Put the hut, the nets and the launch out, once there is a harbour to stand them in. */
function dress(game: Game): void {
  const world = game.services.find('world'), art = game.services.find('art');
  if (asked === game || !world || !art) return;
  asked = game;
  import('./scenery').then((m) => { if (asked === game) scenery = new m.Scenery(world, art); }, (e) => console.error('The quay is missing a few things.', e));
}

export const part: LifePart = {
  id: 'life.work', order: 20,
  init(game) {
    const crafts = new Crafts(), shifts = new Shifts(crafts), me = (live = { game, ctx: game.services.get('sim') as unknown as Ctx, shifts, crafts }), s = () => game.store.state;
    const fresh = () => { if (needsSettling(s())) game.store.dispatch('work.settle', {}); shifts.reset(); shifts.putBack(me.ctx); };
    fresh();
    off = [game.store.subscribe((_, ch) => { if (ch.type === 'replace') fresh(); }), game.bus.on('game.loaded', fresh)];
    const service: WorkService = {
      job: (id) => standing(s(), id, 'job'), hobby: (id) => standing(s(), id, 'hobby'),
      openings: (id) => { const r = s().residents[id]; return r ? jobs.all().map((j) => { const why = jobProblem(s(), r, j); return why ? { id: j.id, why } : { id: j.id }; }) : []; },
      pastimes: (id) => (s().residents[id] ? hobbies.all().map((h) => ({ id: h.id })) : []),
      suits: (id, kind, what) => { const r = s().residents[id]; return r ? suitText(r, kind, what) : null; },
      working: (id) => shifts.working(me.ctx, id),
      atWork: () => Object.keys(s().residents).flatMap((id) => shifts.working(me.ctx, id) ?? []),
      launch: () => (shifts.boat.phase === 'gone' ? null : shifts.boat.at),
    };
    game.services.provide('work', service);
  },
  update(dt, game) {
    if (live?.game !== game) return;
    live.shifts.frame(live.ctx); dress(game);
    scenery?.frame(dt, live.shifts.boat.phase === 'gone' ? null : live.shifts.boat.at);
  },
  dispose() { scenery?.dispose(); scenery = null; asked = null; off.forEach((f) => f()); off = []; live = null; },
};
