import { useEffect, useRef, useState } from 'preact/hooks';
import type { Resident } from '@/core/types';
import { hobbies, items, jobs, type HobbyDef, type JobDef } from '@/data/defs';
import { daysText, hoursText, HOBBY_STEPS, itemNames, JOB_STEPS, rankAt, xpOf } from '@/life/work/rules';
import { Btn, Modal, Tabs } from '../bits';
import { act, game, pushBack, state, tap } from '../ctx';
import { openPanel, panels } from '../extend';
import { Icon } from '../icons';
import { layout } from '../stage';
import { Badge } from './bits';

type Tab = 'job' | 'hobby';
const isJob = (d: JobDef | HobbyDef): d is JobDef => 'from' in d;

/** What somebody might do with their days. Nothing here is forever, and it says so. */
function Work({ args, close }: { args: Record<string, string>; close: () => void }) {
  const s = state.value, r = s.residents[args.resident], now = (t: Tab) => (t === 'job' ? r?.job : r?.hobby);
  const [tab, setTab] = useState<Tab>(args.tab === 'hobby' ? 'hobby' : 'job'), wide = layout.value !== 'upright', [seen, setSeen] = useState<Record<Tab, string | null>>({ job: null, hobby: null }), detail = useRef<HTMLDivElement>(null);
  const one = seen[tab], back = !wide && !!one;
  useEffect(() => (back ? pushBack(() => setSeen({ ...seen, [tab]: null })) : undefined), [back, tab]);
  useEffect(() => { detail.current?.scrollTo?.(0, 0); }, [one, tab]);
  useEffect(() => { if (!r || r.home !== s.player.house) close(); }, []);
  if (!r || r.home !== s.player.house) return null;
  const service = game.services.find('work'), blocked = new Map((tab === 'job' ? service?.openings(r.id) : service?.pastimes(r.id))?.map((o) => [o.id, o.why])), suits = (id: string) => service?.suits(r.id, tab, id) ?? null;
  // What they do now, then what would suit them, then the rest, then what is out of reach.
  const order = (d: { id: string }) => (d.id === now(tab) ? 0 : blocked.get(d.id) ? 3 : suits(d.id) ? 1 : 2);
  const all = (tab === 'job' ? jobs.all() : hobbies.all()) as (JobDef | HobbyDef)[], list = [...all].sort((a, b) => order(a) - order(b)), def = list.find((d) => d.id === one) ?? (wide ? list[0] : undefined);
  const leave = () => openPanel('person', { resident: r.id });
  return <Modal title={tab === 'job' ? `Work for ${r.name}` : `A hobby for ${r.name}`} onClose={() => (back ? setSeen({ ...seen, [tab]: null }) : leave())} class="folk work">
    {!back && <Tabs label="Job or hobby" tabs={[{ id: 'job', name: 'Jobs' }, { id: 'hobby', name: 'Hobbies' }]} value={tab} onPick={setTab} />}
    <div class="fk-pick">
      {!back && <ul class="fk-list" aria-label={tab === 'job' ? 'Jobs' : 'Hobbies'}>{list.map((d) => { const why = blocked.get(d.id), like = suits(d.id), mine = d.id === now(tab); return <li key={d.id}>
        <button type="button" class={`fk-row ${why ? 'shut' : ''}`} aria-pressed={wide ? def?.id === d.id : undefined} onClick={() => { tap('select'); setSeen({ ...seen, [tab]: d.id }); }}>
          <Badge icon={d.icon} tone={why ? 'wash' : tab === 'job' ? 'teal' : 'coral'} size={24} /><span class="grow"><b>{d.name}</b><small>{mine ? `What ${r.name} does now` : why ? 'Not just yet' : like ? `Would suit ${r.name}` : isJob(d) ? hoursText(d) : 'Never tried it'}</small></span>
          {mine ? <Icon name="tick" size={20} /> : why ? <Icon name="lock" size={18} /> : like ? <Icon name="heart" size={20} class="coral" /> : null}
        </button></li>; })}</ul>}
      {def && (wide || back) && <div class="fk-detail" ref={detail}><Detail key={def.id} d={def} r={r} why={blocked.get(def.id)} like={suits(def.id)} mine={def.id === now(tab)} done={leave} back={back ? () => setSeen({ ...seen, [tab]: null }) : undefined} /></div>}
    </div>
  </Modal>;
}

/** The working day laid along the tide, dawn on the left. */
function Hours({ from, to }: { from: number; to: number }) {
  const at = (m: number) => `${(m / 1440) * 100}%`;
  return <div class="fk-day" aria-hidden="true"><i style={{ left: at(from), width: at(to - from) }} /><span style={{ left: at(330) }}><Icon name="dusk" size={16} /></span><span style={{ left: at(720) }}><Icon name="sun" size={16} /></span><span style={{ left: at(1140) }}><Icon name="dusk" size={16} /></span><span style={{ left: at(1390) }}><Icon name="moon" size={16} /></span></div>;
}
const WHERE = (d: JobDef) => (d.where === 'home' ? `At home, with ${d.needs}` : d.where === 'quay' ? 'Out on the jetty and the quay, in plain sight' : d.by === 'foot' ? 'On foot along the quay, and out of sight' : 'Out on the launch, from the end of the jetty');

function Detail({ d, r, why, like, mine, done, back }: { d: JobDef | HobbyDef; r: Resident; why?: string; like: string | null; mine: boolean; done: () => void; back?: () => void }) {
  const job = isJob(d), s = state.value, xp = xpOf(s, r.id, d.id), rank = Math.min(d.ranks.length - 1, rankAt(xp, job ? JOB_STEPS : HOBBY_STEPS)), known = xp > 0 || mine;
  const give = (id: string | null) => { if (job ? act('resident.job', { resident: r.id, job: id }) : act('resident.hobby', { resident: r.id, hobby: id })) { tap('confirm'); done(); } };
  const tools = !job && d.items?.length ? d.items.filter((i) => !items.find(i)?.locked).slice(0, 3) : [];
  return <>
    <div class="fk-head">{back && <Btn icon="back" label="Back to the list" class="round wash" sound="back" onClick={back} />}<Badge icon={d.icon} tone={job ? 'teal' : 'coral'} size={34} /><div class="grow"><h2>{d.name}</h2><p>{d.text}</p></div></div>
    {job && <Hours from={d.from} to={d.to} />}
    <dl class="fk-facts">
      {job ? <><div><dt><Icon name="sun" size={20} /><span class="sr">When</span></dt><dd>{daysText(d)}<small>{hoursText(d)}</small></dd></div><div><dt><Icon name={d.where === 'home' ? 'home' : d.where === 'quay' ? 'map' : 'boat'} size={20} /><span class="sr">Where</span></dt><dd>{WHERE(d)}</dd></div></>
        : <div><dt><Icon name="home" size={20} /><span class="sr">Where</span></dt><dd>{tools.length ? `At home, with a ${itemNames(tools)}` : 'Anywhere with a bit of room'}<small>{d.pastimes?.length ? (tools.length ? 'Or without, if there isn’t one' : 'No furniture needed') : ''}</small></dd></div>}
      <div class={like ? 'fk-like' : ''}><dt><Icon name="heart" size={20} class={like ? 'coral' : ''} /><span class="sr">Suits them</span></dt><dd>{like ?? `No particular reason it would suit ${r.name}. People surprise you.`}{like && <small>{r.name} {mine ? 'picks' : 'would pick'} it up quicker than most.</small>}</dd></div>
    </dl>
    <ol class="fk-ladder" aria-label="From beginner to best">{d.ranks.map((k, i) => { const name = typeof k === 'string' ? k : k.title, at = known && i === rank; return <li key={i} class={at ? 'on' : known && i < rank ? 'past' : ''} aria-current={at ? 'step' : undefined}><span class="grow">{name}</span>{typeof k !== 'string' && <b><Icon name="shell" size={16} class="coral" />{k.pay}</b>}</li>; })}</ol>
    {!job && <p class="note fk-keep">Every step up makes something to keep.</p>}
    <div class="fk-foot">
      {why ? <p class="fk-why"><Icon name="lock" size={20} /><span>{why}</span></p> : mine ? <><p class="note grow">{r.name} keeps whatever they have learned.</p><Btn class="chip" onClick={() => give(null)}>{job ? 'Have a rest from it' : 'Give it a rest'}</Btn></>
        : <><p class="note grow">{job ? 'Days off are never missed, and nobody gets the sack.' : 'They’ll find the time by themselves.'}</p><Btn class="chip coral" sound="select" onClick={() => give(d.id)}>{job ? 'Take the job' : 'Take it up'}</Btn></>}
    </div>
  </>;
}
panels.add({ id: 'work', view: Work });
