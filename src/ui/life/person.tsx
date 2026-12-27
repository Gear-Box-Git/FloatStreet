import { useEffect } from 'preact/hooks';
import type { Resident } from '@/core/types';
import { voyageOf, yearsAt, YEAR, inWords } from '@/life/ages/rules';
import { isForeign } from '@/net/doc';
import { Btn, FlagTag, Modal, Portrait } from '../bits';
import { game, slowTick, state } from '../ctx';
import { openPanel, panels } from '../extend';
import { Icon } from '../icons';
import { FLAGS, moodFlag, needWords, NEED_IDS, quirkOf } from '../lib/words';
import { Badge, bondWords, doingOf, hobbyDef, jobDef, Rungs } from './bits';

const upper = (t: string) => t.replace(/^./, (c) => c.toUpperCase());

/** Everything about somebody who lives here: how they are, what they do, and who they like. */
function Person({ args, close }: { args: Record<string, string>; close: () => void }) {
  void slowTick.value;
  const s = state.value, r = s.residents[args.resident];
  useEffect(() => { if (!r || r.home !== s.player.house) close(); }, []);
  if (!r || r.home !== s.player.house) return null;
  const f = moodFlag(r), work = game.services.find('work');
  const friends = Object.keys(r.bonds).map((id) => s.residents[id]).filter((o): o is Resident => !!o && !isForeign(o.id) && voyageOf(s, o.id) !== 'gone').sort((a, b) => r.bonds[b.id].like - r.bonds[a.id].like).slice(0, 3);
  const days = YEAR - (r.ageDays % YEAR), age = s.settings.ageing && r.ageDays > 0 ? `${upper(inWords(yearsAt(r.ageDays)))}, or thereabouts. ${days === 1 ? 'Birthday tomorrow.' : days === YEAR ? 'Birthday today.' : `Birthday in ${inWords(days)} days.`}` : null;
  return <Modal title={r.name} onClose={close} class="folk">
    <div class="fk-two">
      <section class="fk-who">
        <div class="fk-face"><Portrait r={r} /><FlagTag flag={f} /></div>
        <div class="fk-now"><p class="fk-doing" aria-live="polite">{doingOf(r)}</p><p class="note">{upper(FLAGS[f].label)}{age ? `. ${age}` : '.'}</p></div>
        <div class="fk-needs">{NEED_IDS.map((n) => { const v = r.needs[n], w = needWords(n, v); return <div class="need" key={n}><span><b>{w.name}</b>{w.word}</span><div class={`progress ${v < 35 ? 'low' : ''}`} role="img" aria-label={`${w.name}: ${w.word}`}><i style={{ width: `${Math.max(4, v)}%` }} /></div></div>; })}</div>
        <Btn class="chip" icon="tee" size={20} onClick={() => { close(); game.setMode('dress', { resident: r.id }); }}>Change clothes</Btn>
      </section>
      <section class="fk-life">
        <Doing r={r} kind="job" at={work?.job(r.id) ?? null} />
        <Doing r={r} kind="hobby" at={work?.hobby(r.id) ?? null} />
        {voyageOf(s, r.id) === 'asks' && s.settings.ageing && <button type="button" class="fk-ask" onClick={() => openPanel('voyage', { resident: r.id })}><Badge icon="suitcase" tone="sun" /><span class="grow"><b>{r.name} would like a word</b><small>About a long voyage. There’s no hurry.</small></span><Icon name="next" /></button>}
        {r.quirks.length > 0 && <div><h3>Quirks</h3><ul class="fk-quirks">{r.quirks.map((q) => { const k = quirkOf(q); return <li key={q}><b>{k.name}</b><small>{k.text}</small></li>; })}</ul></div>}
        {friends.length > 0 && <div><h3>Close to</h3><ul class="fk-friends">{friends.map((o) => <li key={o.id}><Portrait r={o} /><span class="grow"><b>{o.name}</b><small>{bondWords(r, o.id)}</small></span></li>)}</ul></div>}
      </section>
    </div>
  </Modal>;
}

function Doing({ r, kind, at }: { r: Resident; kind: 'job' | 'hobby'; at: import('@/life/contracts').Standing | null }) {
  const job = kind === 'job', def = job ? jobDef(at?.id) : hobbyDef(at?.id), words = job ? r.job : r.hobby, school = at?.id === 'school', top = at && at.rank >= at.ranks - 1;
  const pay = job && def && at && !school ? jobDef(at.id)!.ranks[at.rank].pay : 0;
  return <div class="fk-craft">
    <Badge icon={def?.icon ?? (job ? 'suitcase' : 'star')} tone={def ? (job ? 'teal' : 'coral') : 'wash'} />
    <div class="grow">
      <h3>{school ? 'Weekdays' : job ? 'Job' : 'Hobby'}</h3>
      <p class="fk-name">{def?.name ?? words ?? (job ? 'Between things' : 'Nothing in particular')}</p>
      {at && !school && <><p class="fk-rank">{at.title}{pay ? `, ${pay} shells a day` : ''}</p><Rungs at={at} />{top && <small>As good as it gets round here.</small>}</>}
      {school && <small>{def!.text}</small>}
      {!at && !words && <small>{job ? 'Perfectly happy to be asked.' : 'There’s a gap where a hobby could go.'}</small>}
    </div>
    {!school && <Btn class="chip" onClick={() => openPanel('work', { resident: r.id, tab: kind })} label={`Change ${r.name}’s ${kind}`}>{at ? 'Change' : 'Choose'}</Btn>}
  </div>;
}
panels.add({ id: 'person', view: Person });
