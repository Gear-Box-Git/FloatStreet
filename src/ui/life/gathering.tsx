/** Having people round: what, when and who, and how it went. */
import { useEffect, useState } from 'preact/hooks';
import type { Id } from '@/core/types';
import { among, LASTS, NAMES, STARTS } from '@/life/company';
import type { Company, Plan } from '@/life/company/contracts';
import type { Occasion } from '@/life/contracts';
import { isForeign } from '@/net/doc';
import { dayName, tideName } from '@/sim/clock';
import { Btn, MenuRow, Modal, Portrait } from '../bits';
import { game, slowTick, state, tap } from '../ctx';
import { hudParts, openPanel, panel, panels, tapRows } from '../extend';
import { Icon } from '../icons';
import { viewing } from '../stage';
import './company.css';

const company = (): Company | undefined => game.services.find('company') as Company | undefined;
const KINDS = ['tea', 'supper', 'party', 'story', 'music'] as Occasion[];
export const ICON: Record<Occasion, string> = { tea: 'mug', supper: 'pot', party: 'bunting', story: 'book', music: 'music' };
const SHORT: Record<Occasion, string> = { tea: 'Tea', supper: 'Supper', party: 'Party', story: 'Stories', music: 'Music' };
const up = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
/** "Tomorrow at dusk". */
const when = (day: number, from: number): string => { const by = day - state.value.clock.day; return `${by === 0 ? 'Today' : by === 1 ? 'Tomorrow' : dayName(day)} at ${tideName(from)}`; };
const nameOf = (id: Id): string => state.value.residents[id]?.name ?? 'Someone';

function Planned({ g }: { g: Plan }) {
  const [sure, setSure] = useState(false), s = state.value, no = Object.entries(g.no), on = g.state === 'on';
  return <li class="planned">
    <span class="badge"><Icon name={ICON[g.kind]} size={26} /></span>
    <div class="grow"><b>{NAMES[g.kind].name}</b><small>{on ? 'Going on now' : when(g.day, g.from)}</small>
      <span class="faces">{g.coming.map((id) => s.residents[id] && <span class={`little ${on && !g.came.includes(id) ? 'late' : ''}`} key={id} title={nameOf(id)}><Portrait r={s.residents[id]} /></span>)}<small>{among(g.coming.map(nameOf))}</small></span>
      {no.map(([id, says]) => <small class="cannot" key={id}>{nameOf(id)}: “{says}”</small>)}</div>
    {!on && <Btn class={`chip ${sure ? 'coral' : ''}`} onClick={() => { if (sure) company()?.cancel(g.id); else setSure(true); }}>{sure ? 'Yes, another time' : 'Call it off'}</Btn>}
  </li>;
}

function Gathering({ args, close }: { args: Record<string, string>; close: () => void }) {
  void slowTick.value;
  const c = company(), s = state.value, now = s.clock, plans = (c?.plans() ?? []).filter((g) => g.state !== 'over');
  const [kind, setKind] = useState<Occasion>(KINDS.includes(args.kind as Occasion) ? args.kind as Occasion : 'supper'), [who, setWho] = useState<Id[]>(args.guest ? [args.guest] : []), [last, setLast] = useState<Id | null>(args.guest ?? null), [said, setSaid] = useState<{ ok: boolean; says: string } | null>(null);
  // The note is read by being shown. It stays up until the card is closed.
  const [note] = useState(() => { const n = c?.note() ?? null; return n && !n.seen ? n : null; });
  const [asking, setAsking] = useState(!!args.guest || (!plans.length && !note));
  useEffect(() => { c?.read(); }, []);
  const taken = (d: number) => plans.some((g) => g.day === d), times = (k: Occasion, d: number) => STARTS[k].filter((t) => d * 1440 + t >= now.day * 1440 + now.minute + 20), days = Array.from({ length: 7 }, (_, i) => now.day + i), free = (k: Occasion, d: number) => !taken(d) && times(k, d).length > 0;
  const [day, setDay] = useState(() => days.find((d) => free(kind, d)) ?? now.day + 1), [from, setFrom] = useState(0);
  if (!c) return null;
  // What was chosen may have slipped by while the card was open, or not suit the new kind.
  const d = free(kind, day) ? day : days.find((x) => free(kind, x)) ?? day, open = times(kind, d), t = open.includes(from) ? from : open.find((x) => x >= from) ?? open[0] ?? STARTS[kind][0];
  const guests = Object.values(s.residents).filter((r) => r.home !== s.player.house && !isForeign(r.id)).sort((a, b) => (a.name < b.name ? -1 : 1)), answers = new Map(guests.map((r) => [r.id, c.answer(r.id, kind, { day: d, from: t })]));
  const coming = who.filter((id) => answers.get(id)?.ok), heard = last && who.includes(last) ? answers.get(last) : null;
  const ask = () => { const r = c.host(kind, who, { day: d, from: t }); tap(r.ok ? 'confirm' : 'error'); setSaid(r); if (r.ok) { setWho([]); setLast(null); setAsking(false); } };
  return <Modal title={note && !asking ? 'How it went' : 'Have people round'} onClose={close} class="gathering">
    {note && <article class="after"><span class="badge"><Icon name={ICON[note.kind]} size={26} /></span><div><h3>{note.title}</h3><p>{note.text}</p></div></article>}
    {said && <p class={said.ok ? 'sr' : 'says'} role="status">{said.says}</p>}
    {plans.length > 0 && <ul class="plans">{plans.map((g) => <Planned key={g.id} g={g} />)}</ul>}
    {!asking ? <div class="line more"><Btn class="chip coral" icon="guests" size={20} onClick={() => { setAsking(true); setSaid(null); }}>{note && !plans.length ? 'Have people round again' : 'Plan something else'}</Btn></div>
      : <div class="ask">
        <div class="what">
          <div class="kinds" role="radiogroup" aria-label="What sort of thing">{KINDS.map((k) => <button type="button" key={k} role="radio" aria-checked={k === kind} onClick={() => { tap('select'); setKind(k); setSaid(null); }}><Icon name={ICON[k]} size={28} />{SHORT[k]}</button>)}</div>
          <p class="note">{NAMES[kind].about}</p>
          <h3 id="g-day">Which day</h3>
          <div class="chips days" role="radiogroup" aria-labelledby="g-day">{days.map((x) => <button type="button" role="radio" key={x} class="chip" disabled={!free(kind, x)} aria-checked={x === d} onClick={() => { tap('select'); setDay(x); setSaid(null); }}>{x === now.day ? 'Today' : x === now.day + 1 ? 'Tomorrow' : dayName(x)}</button>)}</div>
          <h3 id="g-tide">What time</h3>
          <div class="chips" role="radiogroup" aria-labelledby="g-tide">{STARTS[kind].map((x) => <button type="button" role="radio" key={x} class="chip" disabled={!open.includes(x)} aria-checked={x === t} onClick={() => { tap('select'); setFrom(x); setSaid(null); }}>{up(tideName(x))}</button>)}</div>
        </div>
        <div class="whom">
          <h3>Who to ask</h3>
          {guests.length ? <div class="guests" role="group" aria-label="Guests">{guests.map((r) => { const on = who.includes(r.id), can = answers.get(r.id)!.ok; return <button type="button" key={r.id} class="guest" aria-pressed={on} aria-label={`${r.name}${on && !can ? ', can’t make it' : ''}`} onClick={() => { tap('select'); setWho(on ? who.filter((x) => x !== r.id) : [...who, r.id]); setLast(on ? null : r.id); setSaid(null); }}>
            <span class={`face ${on && !can ? 'cannot' : ''}`}><Portrait r={r} />{on && <i><Icon name={can ? 'tick' : 'close'} size={17} /></i>}</span>{r.name}</button>; })}</div> : <p class="note">Nobody lives close by yet. Give it a tide or two.</p>}
          <p class={`says ${heard ? '' : 'quiet'}`} role="status">{heard ? <><b>{nameOf(last!)}</b> “{heard.says}”</> : who.length ? c.hint(kind, coming) : 'Tap a face to ask them.'}</p>
          {heard && <p class="note">{c.hint(kind, coming)}</p>}
        </div>
      </div>}
    {asking && <footer class="line wrap"><p class="grow note">{coming.length ? `${NAMES[kind].name}, ${when(d, t).replace(/^(Today|Tomorrow)/, (w) => w.toLowerCase())}, with ${among(coming.map(nameOf))}. About ${LASTS[kind] < 100 ? 'an hour and a bit' : 'two hours'}.` : ''}</p>
      <Btn class="big coral" icon={ICON[kind]} size={24} disabled={!coming.length} onClick={ask}>{NAMES[kind].ask}</Btn></footer>}
  </Modal>;
}
panels.add({ id: 'gathering', view: Gathering });

/* ---------- Beside a finger ---------- */
tapRows.add({
  id: 'gathering',
  view: ({ hit, close }) => {
    const s = state.value, h = hit.house === s.player.house ? s.houses[s.player.house] : undefined;
    if (!h || !company() || !(hit.kind === 'deck' || (hit.kind === 'item' && hit.id && /table|dining|teapot|kettle/.test(h.items[hit.id]?.def ?? '')))) return null;
    return <MenuRow icon="guests" name="Have people round" onClick={() => { close(); openPanel('gathering'); }} />;
  },
});

/* ---------- Over the picture ---------- */
/** Only when something is about to start, is going on, or has just been. */
function Soon() {
  void slowTick.value;
  const c = company(), s = state.value;
  if (!c || panel.value) return null;
  const g = c.plans().find((p) => p.state !== 'over'), n = c.note(), to = g ? (g.day - s.clock.day) * 1440 + g.from - s.clock.minute : 1e6, lift = viewing.value && viewing.value !== s.player.house ? 'lift' : '';
  if (g && to < 75) {
    const here = g.coming.filter((id) => g.came.includes(id)), late = g.coming.filter((id) => !g.came.includes(id));
    const text = g.state !== 'on' ? `${among(g.coming.map(nameOf))} ${to < 25 ? 'will be here any minute' : 'will be round soon'}` : !here.length ? `Any minute now: ${among(late.map(nameOf))}` : late.length ? `${among(here.map(nameOf))} ${here.length > 1 ? 'are' : 'is'} here. ${among(late.map(nameOf))} to come` : `${among(here.map(nameOf))} ${here.length > 1 ? 'are' : 'is'} here`;
    return <Btn class={`gather-pill card ${lift}`} onClick={() => openPanel('gathering')}><span class="badge"><Icon name={ICON[g.kind]} size={24} /></span><span class="grow"><b>{SHORT[g.kind]}</b><small>{text}</small></span></Btn>;
  }
  if (n && !n.seen) return <Btn class={`gather-pill card ${lift}`} onClick={() => openPanel('gathering')}><span class="badge"><Icon name={ICON[n.kind]} size={24} /></span><span class="grow"><b>How it went</b><small>{up(NAMES[n.kind].of)}, in a few words</small></span></Btn>;
  return null;
}
hudParts.add({ id: 'gathering', view: Soon });
hudParts.add({ id: 'have-round', view: () => (company() && !viewing.value?.includes('~') ? <Btn class="hud-round card" icon="bunting" label="Have people round" size={26} onClick={() => openPanel('gathering')} /> : null) });
