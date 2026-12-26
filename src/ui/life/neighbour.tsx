/** Everything there is to know about somebody next door, and what to do about it. */
import { useEffect, useState } from 'preact/hooks';
import type { Id, Resident } from '@/core/types';
import { hobbies, jobs } from '@/data/defs';
import type { Company } from '@/life/company/contracts';
import { isForeign } from '@/net/doc';
import { Btn, FlagTag, MenuRow, Portrait, useDismiss } from '../bits';
import { game, slowTick, state, toast } from '../ctx';
import { openPanel, panels, tapRows } from '../extend';
import { moodFlag, FLAGS, quirkOf } from '../lib/words';
import { framePerson, layout, useCover } from '../stage';
import { Scroll } from '../tray';
import './company.css';

const company = (): Company | undefined => game.services.find('company') as Company | undefined;
const family = (): Resident[] => { const s = state.value; return Object.values(s.residents).filter((r) => r.home === s.player.house && !isForeign(r.id)); };

/** What fills their days. A job they have worked at has a proper title by now. */
function daysOf(r: Resident): { icon: string; label: string; text: string }[] {
  const work = game.services.find('work'), young = r.body.age === 'child', job = work?.job(r.id)?.title ?? (r.job && (jobs.find(r.job)?.name ?? r.job)), hobby = work?.hobby(r.id)?.title ?? (r.hobby && (hobbies.find(r.hobby)?.name ?? r.hobby)), up = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  return [{ icon: 'hammer', label: 'Work', text: job ? up(job) : young ? 'Too young for one, and glad of it' : r.body.age === 'elder' ? 'Done with all that' : 'Nothing regular' }, { icon: 'star', label: 'Loves', text: hobby ? up(hobby) : 'Hasn’t settled on a thing yet' }];
}
/** Who should go and say sorry to them, and about what. */
function quarrel(id: Id): { from: Resident; to: Id; own: boolean; text: string } | null {
  const c = company(), s = state.value, row = c?.row(id), ours = family();
  if (!c || !row) return null;
  const mine = ours.find((r) => r.id === row.with), me = s.residents[s.player.active], from = mine ?? (me && me.id !== id ? me : ours.find((r) => r.id !== id));
  return from ? { from, to: id, own: !!mine, text: `Not speaking to ${s.residents[row.with]?.name ?? 'somebody'}. ${row.why.replace(/[^.!?…]$/, '$&.')}` } : null;
}
function makeUp(q: { from: Resident; to: Id; own: boolean }): void {
  const s = state.value, them = s.residents[q.to]?.name ?? 'them';
  toast(q.own ? `${q.from.name} is off to say sorry to ${them}.` : `${q.from.name} is off to have a quiet word with ${them}.`, 'heart');
  void company()?.mend(q.from.id, q.to).then((ok) => { if (!ok) toast(`${q.from.name} didn’t find the moment. It’ll keep.`); else if (!q.own) toast(`${them} is thinking it over. That’s most of the work.`, 'heart'); });
}
const sorryLabel = (q: { from: Resident; own: boolean }) => (q.own ? `Send ${q.from.name} to say sorry` : `Send ${q.from.name} for a quiet word`);

function Neighbour({ args, close }: { args: Record<string, string>; close: () => void }) {
  void slowTick.value;
  const id = args.resident, s = state.value, r = s.residents[id], c = company(), ref = useDismiss(close), cover = useCover<HTMLElement>(layout.value === 'upright' ? 'bottom' : s.settings.leftHanded ? 'left' : 'right'), [says, setSays] = useState<string | null>(null);
  useEffect(() => { if (r && !isForeign(id)) framePerson(id); }, [id]);
  useEffect(() => { if (!r) close(); }, [!r]);
  if (!r) return null;
  const foreign = isForeign(id), own = r.home === s.player.house, me = s.residents[s.player.active], sim = game.services.find('sim'), at = c?.whereabouts(id), f = moodFlag(r), q = foreign ? null : quarrel(id), kin = family().filter((o) => o.id !== id);
  const visit = () => { close(); toast(`${me.name} is off to see ${r.name}.`, 'walk'); void sim?.meet(me.id, id).then((ok) => { if (!ok) toast(`${me.name} couldn’t find a way over just now.`); }); };
  return <div class="neighbour-at" ref={ref}><section class="neighbour panel dock" ref={cover} role="dialog" aria-label={`About ${r.name}`}>
    <header>
      <span class="face"><Portrait r={r} /><FlagTag flag={f} /></span>
      <div class="grow"><h2>{r.name}</h2><p class="where"><span class="sr">{FLAGS[f].label}. </span>{at?.text ?? 'Somewhere along the quay.'}</p></div>
      <Btn icon="close" label="Close" class="round wash" sound="back" onClick={close} />
    </header>
    {says && <p class="says" role="status">{says}</p>}
    <Scroll>
      {q && <p class="row-why"><FlagTag flag="lightning" /><span>{q.text}</span></p>}
      <ul class="ways">{r.quirks.slice(0, 3).map((k) => { const w = quirkOf(k); return <li key={k}><b>{w.name}</b>{w.text && <small>{w.text}</small>}</li>; })}</ul>
      <dl class="days">{daysOf(r).map((d) => <div key={d.label}><dt>{d.label}</dt><dd>{d.text}</dd></div>)}</dl>
      {!foreign && c && kin.length > 0 && <ul class="bonds" aria-label={`${r.name} and your household`}>{kin.map((o) => { const b = r.bonds[o.id], mark = b?.feud ? 'lightning' : (b?.love ?? 0) >= 34 ? 'heart' : null; return <li key={o.id}><span class="little"><Portrait r={o} /></span><span class="grow"><b>{o.name}</b><small>{c.bondWords(id, o.id)}</small></span>{mark && <FlagTag flag={mark} />}</li>; })}</ul>}
    </Scroll>
    {!foreign && (!own || q) && <footer>
      {q && <Btn class="chip sorry" icon="heart" size={20} sound="confirm" onClick={() => { close(); makeUp(q); }}>{sorryLabel(q)}</Btn>}
      {!own && me && <><Btn class="chip coral" icon="home" size={20} sound="confirm" onClick={() => setSays(c?.invite(id).says ?? null)}>Invite over</Btn>
        <Btn class="chip" icon="walk" size={20} onClick={visit}>Go and see</Btn>
        <Btn class="chip plan" icon="guests" label={`Plan something with ${r.name}`} size={22} onClick={() => openPanel('gathering', { guest: id })} /></>}
    </footer>}
  </section></div>;
}
panels.add({ id: 'neighbour', view: Neighbour });

/* ---------- Beside a finger ---------- */
tapRows.add({
  id: 'neighbour',
  knows: (hit) => (hit.kind === 'actor' && hit.id && state.value.residents[hit.id] ? hit.id : null),
  view: ({ hit, me, close }) => {
    const s = state.value, r = hit.kind === 'actor' && hit.id ? s.residents[hit.id] : undefined, c = company();
    // A lightning flag is a question, so answer it with something to do.
    if (hit.kind === 'flag' && hit.house) {
      const q = Object.values(s.residents).filter((o) => o.home === hit.house && !isForeign(o.id)).map((o) => quarrel(o.id)).find((x) => x);
      return q ? <MenuRow icon="heart" name={sorryLabel(q)} onClick={() => { close(); makeUp(q); }} /> : null;
    }
    if (!r || !c) return null;
    const own = r.home === s.player.house, q = isForeign(r.id) ? null : quarrel(r.id);
    return <>
      {!own && !isForeign(r.id) && !c.whereabouts(r.id).here && <MenuRow icon="home" name="Invite over" onClick={() => { close(); const a = c.invite(r.id); if (!a.ok) toast(`${r.name}: “${a.says}”`, 'chat'); }} />}
      {q && q.from.id !== r.id && <MenuRow icon="heart" name={sorryLabel(q)} onClick={() => { close(); makeUp(q); }} />}
      {r.id !== me && <MenuRow icon="person" name={`About ${r.name}`} onClick={() => { close(); openPanel('neighbour', { resident: r.id }); }} />}
    </>;
  },
});
