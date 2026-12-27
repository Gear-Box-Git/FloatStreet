import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Vector3 } from 'three';
import type { House, Id } from '@/core/types';
import type { Mooring } from '@/life/contracts';
import { NAME_MAX } from '@/life/moorings/commands';
import { mooringsOf } from '@/life/moorings/contracts';
import { nearTo } from '@/life/moorings/plan';
import { EFFECT, glad, household, listed, neighbours, QUIET } from '@/life/moorings/words';
import { BERTHS, berthRect } from '@/world/berths';
import { MapGlow } from '@/world/glow';
import { middleOf } from '@/world/tug';
import { Btn, FlagTag, MiniHouse, Modal, Portrait, Segments } from '../bits';
import { act, game, mode, onFrame, pushBack, slowTick, state, tap, toast } from '../ctx';
import { screens } from '../extend';
import { Icon } from '../icons';
import { FLAGS, moodFlag, tide } from '../lib/words';
import { layout, useCover, viewing } from '../stage';
import { EditBar, Scroll } from '../tray';
import { CHART, Chart, type Fit } from './chart';
import { friendAt } from '../screens/friends';
import { harbourEntries } from './entries';
import './harbour.css';

type View = 'picture' | 'chart';
const RAD = Math.PI / 180, DUSK = 1200, office = () => mooringsOf(game.services);
const flagOf = (h: House) => game.services.find('sim')?.flagOf(h.id) ?? household(state.value, h.id).map(moodFlag).find((f) => f !== 'sun') ?? 'sun';
const upper = (t: string) => t.replace(/^./, (c) => c.toUpperCase());

/** Redraws whenever a house or a mooring changes, or a tow starts or ends. */
function useOffice() {
  const [, bump] = useState(0);
  useEffect(() => office()?.onChange(() => bump((n) => n + 1)), []);
  return office();
}

function HarbourMap() {
  const s = state.value, o = useOffice(), spots = o?.all() ?? [], home = s.houses[s.player.house]?.berth;
  const [at, setAt] = useState<Id>(() => (viewing.value && s.houses[viewing.value]?.berth) || home), [view, setView] = useState<View>('picture'), [changing, setChanging] = useState(false);
  const towing = !!o?.towing(), kind = layout.value, upright = kind === 'upright', side = s.settings.leftHanded ? 'left' : 'right';
  const spot = spots.find((m) => m.id === at) ?? spots.find((m) => m.id === home) ?? spots[0];
  const pick = (id: Id) => { tap('select'); setChanging(false); setAt(id); };
  const picking = useRef(pick); picking.current = pick;

  // High over the water, with everything in the frame. A tow has its own camera and gives this one back.
  useEffect(() => {
    const w = game.services.find('world');
    if (!w || towing) return;
    w.rig.limits.maxDistance = 520; w.focus(null, 'closed');
    void w.rig.frame([-31, 0, upright ? -38 : -31], [101, 2, upright ? 94 : 80], { yaw: 6 * RAD, pitch: 58 * RAD, seconds: s.settings.reduceMotion ? 0 : 1.3 });
  }, [towing]);
  useEffect(() => {
    const w = game.services.find('world'), was = w?.rig.shot;
    const off = w?.addGestures({ priority: 10, tap: (_p, hit) => { const id = hit.house ? game.store.state.houses[hit.house]?.berth : hit.kind === 'jetty' && hit.id && BERTHS[hit.id] ? hit.id : berthAt(hit.point); if (!id) return false; picking.current(id); return true; } });
    return () => {
      off?.();
      if (!w) return;
      w.rig.limits.maxDistance = 95;
      // By whichever road you leave, somebody's house opens up again.
      const to = viewing.value ?? game.store.state.player.house;
      w.focus(to, 'open');
      const h = game.store.state.houses[to];
      if (mode.value.id !== 'live' || !h) return;
      // Seen from where you were looking before, not from up here.
      viewing.value = to;
      const c = w.toWorld(to, h.raft.w / 2, 0.8, h.raft.d / 2); void w.rig.frame([c.x, c.y, c.z], [h.raft.w, 2.6, h.raft.d], { yaw: was!.yaw, pitch: was!.pitch, seconds: game.store.state.settings.reduceMotion ? 0 : 1.1 });
    };
  }, []);

  // Deep night hides a map, so after dusk it stays dusk here, with a pool of light under every lamp.
  const late = s.clock.minute >= DUSK || s.clock.minute < 320;
  useEffect(() => {
    const w = game.services.find('world');
    w?.lightAs(late ? DUSK : null);
    return () => w?.lightAs(null);
  }, [late]);
  useEffect(() => {
    const w = game.services.find('world');
    if (!w || towing) return;
    const glow = new MapGlow(game.store.state.houses), follow = () => glow.set(w.night);
    w.add(glow.mesh); onFrame.add(follow); follow();
    return () => { onFrame.delete(follow); w.remove(glow.mesh); glow.dispose(); };
  }, [towing]);

  const visit = (h: Id) => { viewing.value = h; game.setMode('live'); };
  const tow = (to: Id) => {
    setChanging(false);
    void o?.tow(to).then((ok) => { if (!ok) return; viewing.value = game.store.state.player.house; setAt(to); const m = office()?.at(to); if (m) toast(`Moored at ${m.name.replace(/^The /, 'the ')}.`, 'anchor'); });
  };
  const step = (by: number) => pick(spots[(spots.indexOf(spot) + by + spots.length) % spots.length].id);

  const foot = useCover<HTMLDivElement>(upright && !towing ? 'bottom' : null), card = useCover<HTMLElement>(towing || upright ? null : side), fit = useFit(card, foot, `${kind} ${side} ${s.settings.bigText} ${towing}`);
  if (towing) return <Towing />;
  if (!spot) return <EditBar icon="map" title="Harbour" history={false} onDone={() => game.setMode('live')} />;
  return <>
    {view === 'chart' && <Chart fit={fit} spots={spots} at={spot.id} />}
    <Pins spots={spots} at={spot.id} view={view} fit={fit} onPick={pick} />
    <EditBar icon="map" title="Harbour" done="Done" history={false} onDone={() => game.setMode('live')} />
    <div class="hb-foot" ref={foot}>
      <div class="hb-view card"><Segments<View> label="How to see the harbour" options={[{ id: 'picture', name: 'Picture' }, { id: 'chart', name: 'Chart' }]} value={view} onPick={setView} /></div>
      {kind === 'tablet' && <div class="hb-view card"><Steps step={step} /></div>}
      {harbourEntries.all().map((e) => <e.view key={e.id} />)}
    </div>
    <section class="dock hb-card" ref={card} aria-label={spot.name}>
      {changing && spot.house ? <Swap m={spot} back={() => setChanging(false)} go={() => tow(spot.id)} /> : <Spot m={spot} step={step} visit={visit} tow={() => tow(spot.id)} swap={() => { tap(); setChanging(true); }} />}
    </section>
  </>;
}

/** Which mooring's water was touched. */
function berthAt(p: Vector3 | undefined): Id | null {
  if (!p) return null;
  return Object.values(BERTHS).find((b) => { const q = berthRect(b, { w: 13, d: 12 }); return p.x > q.x0 && p.x < q.x1 && p.z > q.z0 && p.z < q.z1; })?.id ?? null;
}

/* ---------- Pins ---------- */
const spare = new Vector3();
/** Flags and names over the picture or the chart. They follow it frame by frame and keep off each other. */
function Pins({ spots, at, view, fit, onPick }: { spots: Mooring[]; at: Id; view: View; fit: Fit; onPick: (id: Id) => void }) {
  void slowTick.value;
  const s = state.value, els = useRef(new Map<Id, HTMLButtonElement>()), sizes = useRef(new Map<Id, { w: number; h: number }>()), ghosts = useRef<SVGSVGElement>(null), now = useRef({ spots, at, view, fit });
  now.current = { spots, at, view, fit };
  useLayoutEffect(() => { sizes.current.clear(); for (const [id, el] of els.current) sizes.current.set(id, { w: el.offsetWidth, h: el.offsetHeight }); });
  useLayoutEffect(() => {
    const last = new Map<Id, string>();
    const follow = () => {
      const { spots, at, view, fit } = now.current, w = game.services.find('world'), houses = game.store.state.houses;
      const put = (x: number, y: number, z: number) => (view === 'chart' ? { x: fit.x + x * fit.k, y: fit.y + z * fit.k, visible: true } : w ? w.toScreen(spare.set(x, y, z)) : { x: 0, y: 0, visible: false });
      const laid: { id: Id; x: number; y: number; w: number; h: number; stem: number; lean: number }[] = [];
      for (const m of spots) {
        const h = m.house ? houses[m.house] : null, b = BERTHS[m.id], size = sizes.current.get(m.id);
        if (!size || (!b && !w)) continue;
        const q = b ? (h ? middleOf(h, m.id) : mid(berthRect(b, { w: 10, d: 10 }))) : w!.toWorld(m.house!, 5, 0, 5), flat = view === 'chart', p = put(q.x, h ? 6.4 : 0.3, flat && b && h ? berthRect(b, h.raft).z0 : q.z), sunk = flat && !h;
        // On the chart a label sits just above its house, and in the middle of empty water.
        if (p.visible) laid.push({ id: m.id, x: p.x, y: p.y + (sunk ? size.h / 2 : 0), ...size, stem: sunk ? 0 : flat ? 7 : 10, lean: 0 }); else els.current.get(m.id)!.style.transform = 'translate(-999px,0)';
      }
      // From the front of the picture backwards, and in small layouts the chosen one, with its name out, last. A long name slides along on its stem to
      // find room, and only when that is not enough does it move up.
      // First a row of long names makes room by all sliding a little.
      const slide = laid.map(() => 0), base = laid.map((p) => p.y - p.stem);
      for (let go = 0; go < 24; go++) laid.forEach((p, i) => {
        for (let j = 0; j < i; j++) {
          const o = laid[j];
          if (Math.abs(base[i] - base[j]) > (p.h + o.h) / 2 + 5) continue;
          const gap = p.x + slide[i] - o.x - slide[j], side = Math.sign(p.x - o.x) || 1, over = (p.w + o.w) / 2 + 7 - gap * side, to = (v: number, q: { x: number; w: number }) => { const m = q.w / 2 - 12; return Math.max(-m, Math.min(m, Math.max(fit.from + 6 + q.w / 2 - q.x, Math.min(fit.to - 6 - q.w / 2 - q.x, v)))); };
          if (over > 0) { slide[i] = to(slide[i] + side * over * 0.5, p); slide[j] = to(slide[j] - side * over * 0.5, o); }
        }
      });
      laid.forEach((p, i) => { p.lean = slide[i]; });
      const small = layout.value !== 'tablet';
      laid.sort((a, b) => (small ? Number(a.id === at) - Number(b.id === at) : 0) || b.y - a.y);
      laid.forEach((p, i) => {
        const hits = (j: number, x: number) => { const o = laid[j]; return p.y - p.stem > o.y - o.stem - o.h - 5 && p.y - p.stem - p.h < o.y - o.stem + 5 && Math.abs(x - o.x) < (p.w + o.w) / 2 + 2; };
        const clear = (x: number) => { for (let j = 0; j < i; j++) if (hits(j, x)) return false; return x - p.w / 2 > fit.from + 4 && x + p.w / 2 < fit.to - 4; };
        const roof = layout.value === 'tablet' ? 0 : 68, from = p.x, most = p.w / 2 - 11, first = p.lean;
        if (from < fit.from || from > fit.to) return;
        for (let go = 0; go < 4; go++) {
          for (let d = 0; d <= most * 2; d += 3) { const r = Math.min(most, first + d), l = Math.max(-most, first - d); if (clear(from + r)) { p.x = from + r; break; } if (clear(from + l)) { p.x = from + l; break; } }
          p.lean = from - p.x;
          if (clear(p.x)) break;
          const low = p.stem;
          for (let j = 0; j < i; j++) if (hits(j, from)) p.stem = p.y - (laid[j].y - laid[j].stem - laid[j].h - 5);
          // Never up behind the title: better to stand in front of a neighbour.
          if (p.y - p.stem - p.h < roof) { p.stem = low; break; }
        }
      });
      for (const p of laid) {
        const to = `translate(${(p.x - p.w / 2).toFixed(1)}px,${(p.y - p.stem - p.h).toFixed(1)}px)`, key = `${to}${p.stem.toFixed(1)}${p.id === at}`;
        if (last.get(p.id) === key) continue;
        last.set(p.id, key);
        const el = els.current.get(p.id)!; el.style.transform = to; el.style.setProperty('--stem', `${p.stem}px`); el.style.zIndex = p.stem > 11 ? '1' : p.id === at ? '3' : '2'; el.style.setProperty('--lean', `${p.lean}px`);
      }
      // Dashes on the water where a house could go: our own size, so you can see how it would lie.
      const lines = ghosts.current?.children, raft = houses[game.store.state.player.house]?.raft ?? { w: 11, d: 11 };
      let n = 0;
      if (view === 'picture' && w && lines) for (const m of spots) {
        const b = BERTHS[m.id], line = lines[n];
        if (!line || !b || m.house || (m.state === 'locked' && m.id !== at)) continue;
        const q = berthRect(b, b.site ? { w: 10, d: 10 } : raft), c = [[q.x0, q.z0], [q.x1, q.z0], [q.x1, q.z1], [q.x0, q.z1]].map(([x, z]) => put(x, 0.05, z));
        line.setAttribute('d', c.every((p) => p.visible) ? `M${c.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L')}Z` : ''); line.classList.toggle('on', m.id === at); n++;
      }
      for (; lines && n < lines.length; n++) if (lines[n].getAttribute('d')) lines[n].setAttribute('d', '');
    };
    onFrame.add(follow); follow();
    return () => void onFrame.delete(follow);
  }, [view]);
  return <><svg class="hb-ghost" aria-hidden="true" ref={ghosts}>{spots.map((m) => <path key={m.id} />)}</svg><nav class={`hb-pins ${view}`} aria-label="Moorings">{spots.map((m) => {
    const h = m.house ? s.houses[m.house] : null, site = BERTHS[m.id]?.site, flag = h && flagOf(h), on = m.id === at;
    return <button type="button" key={m.id} ref={(el) => { if (el) els.current.set(m.id, el); else els.current.delete(m.id); }} class={`hb-pin ${m.state} ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => onPick(m.id)}
      aria-label={h ? `${h.name}${m.state === 'mine' ? ', your house' : ''}, ${FLAGS[flag!].label}, at ${m.name}` : `${m.name}, ${site ? 'kept for a harbour project' : m.state === 'locked' ? 'not open yet' : 'free'}`}>
      {flag ? <FlagTag flag={flag} /> : <Icon name={site ? 'hammer' : m.state === 'locked' ? 'lock' : 'anchor'} size={18} />}<span>{h ? h.name : m.name}</span>
    </button>;
  })}</nav></>;
}
const mid = (q: { x0: number; z0: number; x1: number; z1: number }) => ({ x: (q.x0 + q.x1) / 2, z: (q.z0 + q.z1) / 2 });

/** The chart in the part of the screen that nothing covers. */
function useFit(card: { current: HTMLElement | null }, foot: { current: HTMLElement | null }, key: string): Fit {
  const [fit, set] = useState<Fit>({ k: 6, x: 0, y: 0, from: 0, to: innerWidth });
  useLayoutEffect(() => {
    const measure = () => {
      const c = card.current, f = foot.current, up = layout.value === 'upright';
      if (!c || !f) return;
      const top = layout.value === 'tablet' ? 116 : 114, x0 = !up && c.offsetLeft < innerWidth / 3 ? c.offsetLeft + c.offsetWidth : 0, x1 = !up && c.offsetLeft >= innerWidth / 3 ? c.offsetLeft : innerWidth, y1 = f.offsetTop - 4;
      const k = Math.min((x1 - x0 - 16) / (CHART.x1 - CHART.x0), (y1 - top) / (CHART.z1 - CHART.z0));
      set({ k, x: (x0 + x1) / 2 - (k * (CHART.x0 + CHART.x1)) / 2, y: (top + y1) / 2 - (k * (CHART.z0 + CHART.z1)) / 2, from: x0, to: x1 });
    };
    measure(); addEventListener('resize', measure);
    return () => removeEventListener('resize', measure);
  }, [key]);
  return fit;
}

/* ---------- The card ---------- */
/** One mooring along, for thumbs that would rather not aim. Under the free hand on a tablet, on the card where there is no room. */
const Steps = ({ step }: { step: (by: number) => void }) => <span class="hb-steps"><Btn icon="back" label="Mooring before" class="round wash" size={20} sound="select" onClick={() => step(-1)} /><Btn icon="next" label="Next mooring" class="round wash" size={20} sound="select" onClick={() => step(1)} /></span>;
function Spot({ m, step, visit, tow, swap }: { m: Mooring; step: (by: number) => void; visit: (h: Id) => void; tow: () => void; swap: () => void }) {
  void slowTick.value;
  const s = state.value, h = m.house ? s.houses[m.house] : null, mine = m.state === 'mine', me = s.player.house, [naming, setNaming] = useState(false);
  const problem = mine || !s.houses[me] ? null : office()?.problem(m.id) ?? null, near = nearTo(s, m.id).filter((n) => n.house !== me || h);
  const who = h ? household(s, h.id) : [], flag = h && flagOf(h);
  return <>
    <header class="hb-head">{h && <span class="hb-pic"><MiniHouse h={h} /></span>}<div class="grow"><h2>{h ? h.name : m.name}</h2><small>{h ? (mine ? 'Your house' : friendAt(h.id) ? `Moored with you: ${friendAt(h.id)}` : who.length ? listed(who.map((r) => r.name)) : BERTHS[m.id]?.site ? 'Belongs to the whole street' : 'Nobody home') : BERTHS[m.id]?.site ? 'Kept for a harbour project' : m.state === 'locked' ? 'Not open yet' : 'Free mooring'}</small></div>
      {layout.value !== 'tablet' && <Steps step={step} />}</header>
    <Scroll class="hb-body" reset={m.id}>
      {h && flag && !(BERTHS[m.id]?.site && !who.length) && <p class="hb-flag"><FlagTag flag={flag} /><span><b>{upper(FLAGS[flag].label)}</b><small>{game.services.find('sim')?.flagReason(h.id) || (mine ? 'Nothing at home needs you just now.' : 'Nothing they need just now.')}</small></span></p>}
      {h && !!who.length && <ul class="hb-people">{who.map((r) => <li key={r.id}><Portrait r={r} /><span><b>{r.name}</b><small>{upTo(r.id)}</small></span></li>)}</ul>}
      {h && <Extras h={h} />}
      {h ? <h3 class="hb-place"><Icon name="anchor" size={18} />{m.name}</h3> : null}
      {m.about && <p class="hb-about">{m.about}</p>}
      {m.why && <p class="hb-why"><Icon name={BERTHS[m.id]?.site ? 'hammer' : 'lock'} size={20} /><span>{m.why}</span></p>}
      {!BERTHS[m.id]?.site && <Quiet q={m.quiet} here={mine} />}
      {!BERTHS[m.id]?.site && <p class="hb-near"><Icon name="walk" size={20} /><span>{neighbours(s, near)}</span></p>}
    </Scroll>
    {(h || m.state === 'free') && <footer class="hb-acts">
      {problem && m.state === 'free' && <p class="note">{problem}</p>}
      {h ? <Btn class="hb-go coral" icon={mine ? 'home' : 'walk'} sound="confirm" onClick={() => visit(h.id)}>{mine ? 'Go home' : 'Have a look'}</Btn> : <Btn class="hb-go coral" icon="tug" size={26} sound="confirm" disabled={!!problem} onClick={tow}>Tow the house here</Btn>}
      {mine && <Btn class="hb-go wash" icon="pencil" size={20} onClick={() => setNaming(true)}>Rename</Btn>}
      {h && !mine && !problem && <Btn class="hb-go wash" icon="swap" size={22} onClick={swap}>Swap places</Btn>}
    </footer>}
    {naming && h && <Naming h={h} close={() => setNaming(false)} />}
  </>;
}
/** What somebody is doing and where, in words. */
function upTo(id: Id): string {
  const told = game.services.find('company')?.whereabouts(id).text;
  if (told) return told;
  const s = state.value, a = game.actors.get(id), home = s.residents[id]?.home, place = !a || a.house === home ? '' : a.house === null ? 'out on the jetties' : a.house === s.player.house ? 'at your house' : `at ${s.houses[a.house]?.name ?? 'a neighbour’s'}`;
  return a?.doing ? upper(place ? `${a.doing}, ${place}` : a.doing) : upper(place || 'at home');
}
/** Cats and gatherings, when the harbour has them. */
function Extras({ h }: { h: House }) {
  const s = state.value, cats = (game.services.find('cats')?.cats() ?? []).filter((c) => c.house === h.id && s.cats[c.id]), plans = (game.services.find('company')?.gatherings() ?? []).filter((g) => g.house === h.id && g.state !== 'over');
  if (!cats.length && !plans.length) return null;
  return <ul class="hb-extras">
    {plans.map((g) => <li key={g.id}><Icon name={g.kind === 'party' ? 'lantern' : g.kind === 'story' ? 'book' : 'mug'} size={20} /><span>{g.state === 'on' ? `${upper(g.kind)} is on now` : `${upper(g.kind)}, ${tide({ day: g.day, minute: g.from }).text}`}</span></li>)}
    {cats.map((c) => <li key={c.id}><Paw /><span>{s.cats[c.id].name}{c.doing ? `, ${c.doing.replace(/^./, (q) => q.toLowerCase())}` : ''}</span></li>)}
  </ul>;
}
const Paw = () => <svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><ellipse cx="12" cy="16" rx="5" ry="4.2" /><ellipse cx="5.2" cy="11" rx="1.9" ry="2.5" /><ellipse cx="9.7" cy="7.2" rx="2" ry="2.7" /><ellipse cx="14.6" cy="7.2" rx="2" ry="2.7" /><ellipse cx="18.9" cy="11" rx="1.9" ry="2.5" /></svg>;
/** A rail from busy to quiet, with a float on it. */
const Quiet = ({ q, here }: { q: number; here: boolean }) => <div class="hb-quiet"><div class="hb-rail" aria-hidden="true"><Icon name="chat" size={18} /><i><b style={{ left: `${q * 100}%` }} /></i><Icon name="moon" size={18} /></div><p><b>{QUIET(q)}.</b> {here ? EFFECT(q).replace(/^Whoever lives here (\w+)/, (_, v: string) => `Your household ${v}`) : EFFECT(q)}</p></div>;

/** Who goes where, and why the neighbour is happy to. */
function Swap({ m, back, go }: { m: Mooring; back: () => void; go: () => void }) {
  const s = state.value, h = s.houses[m.house!], mine = s.houses[s.player.house], from = office()?.at(mine.berth), says = glad(s, h), r = household(s, h.id).find((q) => q.name === says.who), latest = useRef(back);
  latest.current = back;
  useEffect(() => pushBack(() => latest.current()), []);
  return <>
    <header class="hb-head"><div class="grow"><h2>Swap places?</h2></div></header>
    <Scroll class="hb-body">
      <ul class="hb-moves">{([[mine, m.name], [h, from?.name ?? '']] as const).map(([q, to]) => <li key={q.id}><span class="hb-pic"><MiniHouse h={q} /></span><span><b>{q.name}</b><small>goes to {to.replace(/^The /, 'the ')}</small></span></li>)}</ul>
      <blockquote class="hb-says">{r && <Portrait r={r} />}<p>“{says.says}”{says.who && <small>{says.who}</small>}</p></blockquote>
      <p class="hb-near"><Icon name="walk" size={20} /><span>{neighbours(s, nearTo(s, m.id, { [h.id]: mine.berth, [mine.id]: m.id }).filter((n) => n.house !== mine.id))}</span></p>
      <Quiet q={m.quiet} here={false} />
    </Scroll>
    <footer class="hb-acts"><Btn class="hb-go coral" icon="tug" size={26} sound="confirm" onClick={go}>Tow both houses</Btn><Btn class="hb-go wash" sound="back" onClick={back}>Stay put</Btn></footer>
  </>;
}

function Naming({ h, close }: { h: House; close: () => void }) {
  const [name, set] = useState(h.name);
  return <Modal title="Name your house" onClose={close} class="naming"><form onSubmit={(e) => { e.preventDefault(); if (act('house.name', { house: h.id, name })) { tap('confirm'); close(); } }}>
    <label>The sign by the gangway says<input value={name} maxLength={NAME_MAX} autocomplete="off" onInput={(e) => set(e.currentTarget.value)} /></label>
    <button type="submit" class="btn big coral" disabled={!name.trim()}>Paint it</button></form></Modal>;
}

/* ---------- Under way ---------- */
/** The whole screen is one button while the tug works: a touch anywhere skips to the end. */
function Towing() {
  const veil = useRef<HTMLDivElement>(null), o = office(), t = o?.towing(), s = state.value, name = (id: Id) => s.houses[id]?.name ?? '', skip = () => office()?.skip();
  useEffect(() => {
    const follow = () => { if (veil.current) veil.current.style.opacity = String(office()?.towing()?.veil ?? 0); }, off = pushBack(skip);
    onFrame.add(follow); follow();
    return () => { onFrame.delete(follow); off(); };
  }, []);
  if (!t) return null;
  const to = o!.at(t.to)?.name.replace(/^The /, 'the ') ?? '';
  return <div class="hb-tow"><div class="hb-veil" ref={veil} /><button type="button" class="hb-skip" aria-label={`Towing ${name(t.house)} to ${to}. Skip to the end`} onClick={() => { tap('select'); skip(); }}><span class="card"><Icon name="tug" size={28} /><span><b>{t.swap ? `${name(t.house)} and ${name(t.swap)} swap places` : `Off to ${to}`}</b><small>Tap to skip</small></span></span></button></div>;
}

screens.add({ id: 'harbour', view: HarbourMap });
