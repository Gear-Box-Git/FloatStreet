import { signal } from '@preact/signals';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Group } from 'three';
import { bend, fold } from '@/life/lantern/paperwork';
import { lanternShapes, type EveningService } from '@/life/lantern/contracts';
import { WISH_MAX, WISHES } from '@/life/lantern/rules';
import { cloneLook } from '@/data/defs';
import { thumbStyles } from '@/world/contracts';
import { Btn, Menu, Modal, Portrait, Slider, Thumb, useDismiss } from '../bits';
import { game, mode, onFrame, pushBack, state, tap } from '../ctx';
import { Customiser, type Subject } from '../customiser';
import { screens, hudParts } from '../extend';
import { Icon } from '../icons';
import { isLocked, possessive } from '../lib/words';
import { Bubbles } from '../screens/live';
import { dockEdge } from '../screens/build';
import { layout } from '../stage';
import { EditBar, MenuRow, Scroll, Tile } from '../tray';
import './lantern.css';

/** Redraw whenever the evening changes. Each part asks for itself: the service is always the same object, so a parent's redraw does not reach it. */
function useEvening(): EveningService | undefined {
  const ev = game.services.find('evening'), [, turn] = useState(0);
  useLayoutEffect(() => ev?.onChange(() => turn((n) => n + 1)), [ev]);
  return ev;
}

/* ---------- The invitation, over the ordinary view ---------- */
/** Which invitation has been folded away. It stays as a small lantern beside the menu, for later. */
const folded = signal(''), opened = signal('');
function Invitation() {
  const ev = useEvening(), i = ev?.invite();
  void state.value.clock.minute;
  if (!ev || !i) return null;
  // Once we have been, it is only a way back, so it keeps to a corner.
  if (folded.value === i.key || (i.kind === 'on' && opened.value !== i.key)) return <Btn class="ln-later card" icon="lantern" size={26} label={`${i.title}. ${i.text}`} onClick={() => { folded.value = ''; opened.value = i.key; }} />;
  return <section class="ln-invite card" aria-label={i.title}>
    <span class="ln-mark"><Icon name="lantern" size={30} /></span>
    <div class="grow"><h2>{i.title}</h2><p>{i.text}</p></div>
    <Btn class="chip coral" sound="confirm" onClick={() => ev.go()}>{i.go}</Btn>
    <Btn class="round" icon="close" size={20} label="Not now" sound="back" onClick={() => { folded.value = i.key; opened.value = ''; }} />
  </section>;
}
hudParts.add({ id: 'lantern-invite', low: 2, view: Invitation });

/* ---------- On the quay ---------- */
const leaving = signal(false);
function Evening() {
  const ev = useEvening();
  // Android's back button and Escape: put down what is open, then go home.
  useEffect(() => (ev ? pushBack(() => { if (ev.phase === 'making') ev.putDown(); else if (ev.asked) ev.ask(null); else if (ev.act || ev.phase === 'goal') ev.skip(); else home(ev); }) : undefined), [ev]);
  useEffect(() => () => { leaving.value = false; }, []);
  if (!ev) return null;
  if (ev.phase === 'making' && ev.draft) return <Workshop ev={ev} />;
  return <Quay ev={ev} />;
}
const home = (ev: EveningService): void => { if (ev.endsForOthers()) leaving.value = true; else ev.leave(); };

function Quay({ ev }: { ev: EveningService }) {
  useEvening();
  const s = state.value, net = game.services.get('lantern'), { made, goal } = net.tally(), who = ev.visiting().filter((id) => s.residents[id]), hand = ev.inHand().length, left = ev.left(), mine = net.mine().length, busy = !!ev.act || ev.phase === 'goal', up = layout.value !== 'tablet';
  const shown = Math.min(made, goal), faces = who.slice(0, up ? 2 : 3);
  // Nearly there, and only paper of ours will finish it.
  const last = mine > 0 && !hand && left > 0 && made < goal && goal - made <= 3 && made - Object.keys(net.night()?.lanterns ?? {}).length >= (net.night()?.neighbours ?? 0);
  return <>
    <header class={`ln-banner card ${ev.phase === 'goal' ? 'away' : ''}`}>
      <h1>Lantern Night</h1>
      <p role="status">{ev.lit ? <>The whole harbour made {made}. Look up.</> : <>The whole harbour has made <b>{shown} of {goal}</b></>}</p>
      <div class="progress" role="progressbar" aria-label="Lanterns made" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={shown}><i style={{ width: `${(shown / goal) * 100}%` }} /></div>
    </header>
    {who.length > 0 && <div class={`ln-visiting ${ev.phase === 'goal' ? 'away' : ''}`} role="group" aria-label={`Visiting: ${who.map((id) => s.residents[id].name).join(', ')}`}>{faces.map((id) => <Portrait key={id} r={s.residents[id]} />)}<span class="card">{who.length} visiting</span></div>}
    <div class="ln-talk"><Bubbles /></div>
    <footer class="ln-foot">
      {!busy && <Btn class="ln-home card" icon="home" size={24} sound="back" onClick={() => home(ev)}>Go home</Btn>}
      <span class="grow" />
      {!busy && <div class="ln-main">
        {mine === 0 && <p class="ln-hint card">Fold one, light it, and set it on the water with everyone else’s.</p>}
        {last && <p class="ln-hint card">{goal - made === 1 ? 'One more would do it.' : `${goal - made} more would do it.`}</p>}
        {hand > 0 ? <Btn class="ln-float" icon="lantern" size={up ? 28 : 34} sound="confirm" onClick={() => ev.float()}>{hand > 1 ? 'Float the next one' : 'Float your lantern'}</Btn>
          : left > 0 ? <Btn class={`ln-float ${mine && !last ? 'quiet' : ''}`} icon="lantern" size={up ? 28 : 34} onClick={() => ev.make()}>{mine ? 'Make another' : 'Make a lantern'}</Btn>
          : <p class="ln-hint card">That was the last of your paper. The view is free.</p>}
      </div>}
    </footer>
    {busy && <button type="button" class="ln-skip" aria-label="Skip ahead" onClick={() => ev.skip()} />}
    {ev.asked && <LabelCard key={ev.asked.id} ev={ev} />}
    {ev.gift && ev.phase === 'quay' && !ev.act && <GiftCard ev={ev} />}
    {leaving.value && <Modal title="Go home?" onClose={() => { leaving.value = false; }} class="ln-ask"><p>You lit the lamps, so the evening ends for your friends too. Everything on the water stays there until morning.</p>
      <div class="line"><Btn class="chip" onClick={() => { leaving.value = false; }}>Stay a while</Btn><Btn class="chip coral" onClick={() => { leaving.value = false; ev.leave(); net.close(); }}>Put the lamps out</Btn></div></Modal>}
  </>;
}
/** Written on a little tag beside the lantern, and follows it as it drifts. */
function LabelCard({ ev }: { ev: EveningService }) {
  const a = ev.asked!, ref = useDismiss(() => ev.ask(null), true), def = lanternShapes.find(lookOf(a.id)?.style ?? '');
  useEffect(() => {
    const follow = () => {
      const el = ref.current, at = game.services.find('eveningView')?.whereIs(a.id), p = at && game.services.find('world')?.toScreen(at);
      if (!el) return;
      const x = p?.x ?? innerWidth / 2, y = p?.y ?? innerHeight / 2;
      el.style.transform = `translate(${Math.max(12, Math.min(innerWidth - el.offsetWidth - 12, x - el.offsetWidth / 2))}px,${Math.max(12, Math.min(innerHeight - el.offsetHeight - 12, y - el.offsetHeight - 14))}px)`;
    };
    onFrame.add(follow); follow();
    return () => void onFrame.delete(follow);
  }, [a.id]);
  return <div class="ln-label card" ref={ref} role="status"><h2>{a.title}</h2><p>{a.text}</p>{a.wish ? <p class="wish">“{a.wish}”<small>Only you can read this.</small></p> : def && <small>{def.about}.</small>}</div>;
}
const lookOf = (id: string) => { const n = game.services.find('lantern')?.night()?.lanterns[id]; return n ? { style: n.style } : null; };

function GiftCard({ ev }: { ev: EveningService }) {
  const g = ev.gift!, kept = g.kind === 'keepsake', shape = lanternShapes.find(g.id), item = kept ? Object.values(state.value.storage).reverse().find((q) => q.def === g.id) : undefined;
  return <Modal title={kept ? 'One to take home' : g.kind === 'shape' ? 'A new shape' : 'A new paper'} onClose={() => ev.tookGift()} class="ln-gift">
    <div class="ln-gift-pic">{item ? <Thumb kind="item" def={item.def} look={item.look} /> : shape ? <Thumb kind="lantern" def={shape.id} look={shape.look} /> : <Thumb kind="print" def={g.id} look={{ c: ['cream', 'navy', 'bark'], print: g.id, shape: {} }} />}</div>
    <h3>{g.name}</h3>
    <p>{kept ? 'You made two and nobody noticed. It is in your chest, under Decorate, ready to hang indoors.' : g.kind === 'shape' ? 'Somebody showed you the fold. It is on the table from now on, and there is one to hang at home.' : 'Somebody brought a roll of it. Use it on lanterns, or on anything else that takes a print.'}</p>
    <Btn class="chip coral" sound="confirm" onClick={() => ev.tookGift()}>Lovely</Btn>
  </Modal>;
}

/* ---------- The workshop ---------- */
function Workshop({ ev }: { ev: EveningService }) {
  useEvening();
  const s = state.value, d = ev.draft!, who = s.residents[d.maker], def = lanternShapes.get(d.style), [problem, setProblem] = useState('');
  const subject: Subject = { key: `lantern:${d.maker}`, def: { ...def, sliders: def.sliders?.filter((q) => q.id !== 'glow') }, look: d.look, onLook: (look) => ev.change({ look }) };
  const done = () => { const r = ev.finish(); if (!r.ok) setProblem(r.reason); };
  return <>
    <EditBar icon="lantern" title={layout.value === 'upright' ? `By ${who.name}` : `${possessive(who.name)} lantern`} history={false} done="Light it" onDone={done} menu={(close) => <>{ev.makers().map((id) => <MenuRow key={id} name={s.residents[id].name} note={id === d.maker ? 'Making this one' : 'In their own colours'} on={id === d.maker} onClick={() => { ev.change({ maker: id }); close(); }} />)}</>} />
    <Btn class="ln-back card" icon="back" size={22} sound="back" onClick={() => ev.putDown()}>Back to the quay</Btn>
    <section class={`dock panel card ln-panel edge-${dockEdge()}`} aria-label="Lantern table">
      <div class="panel-head"><h2>{def.name}</h2><Btn class="round wash" icon="dice" label="Surprise me" onClick={() => ev.surprise()} /></div>
      <Scroll>
        <Customiser of={subject} order={['tiles', 'parts', 'colours', 'prints', 'shape', 'recipes']} slots={{ tiles: <Shapes ev={ev} /> }} />
        <div class="sliders"><Slider name="Glow" low="Moonlit" high="Amber" value={d.look.shape.glow ?? 0.5} onInput={(v) => { const look = cloneLook(d.look); look.shape.glow = Math.round(v * 100) / 100; ev.change({ look }); }} /></div>
        <Wish ev={ev} />
        {problem && <p class="note" role="alert">{problem}</p>}
      </Scroll>
    </section>
  </>;
}
function Shapes({ ev }: { ev: EveningService }) {
  useEvening();
  const s = state.value, d = ev.draft!, ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, [d.style]);
  return <div class="tiles small strip" role="group" aria-label="Shape" ref={ref}>{lanternShapes.all().map((q) => <Tile key={q.id} name={q.name} on={q.id === d.style} locked={isLocked(s, 'lantern', q) ? q.locked : undefined} picture={<Thumb kind="lantern" def={q.id} look={{ ...q.look, c: d.look.c }} />} onPick={() => ev.change({ style: q.id })} />)}</div>;
}
/** The list opens inside the panel, so bring it up to where it can be read. */
const showAll = (el: HTMLElement | null): void => { el?.closest('.pop')?.scrollIntoView({ block: 'center', behavior: 'instant' }); };
/** A few words tied inside. They stay on this device. */
function Wish({ ev }: { ev: EveningService }) {
  useEvening();
  const d = ev.draft!, [own, setOwn] = useState(false);
  return <div class="ln-wish">
    <div class="line"><h3>A wish, if you like</h3></div>
    <div class="line">
      <Menu class="chip" label={d.wish ? `Wish: ${d.wish}. Change` : 'Choose a wish'} trigger={<><span class="fit">{d.wish || 'Nothing written'}</span><Icon name="down" size={16} /></>}>
        {(close) => <div ref={showAll}>{d.wish && <MenuRow name="Leave it blank" onClick={() => { ev.change({ wish: '' }); setOwn(false); close(); }} />}{WISHES.map((w) => <MenuRow key={w} name={w} on={d.wish === w} onClick={() => { ev.change({ wish: w }); setOwn(false); close(); }} />)}</div>}
      </Menu>
      <Btn class="chip" icon="brush" size={18} aria-pressed={own} onClick={() => setOwn(!own)}>Write one</Btn>
    </div>
    {own && <label class="ln-write"><span class="sr">Your wish</span><input type="text" maxLength={WISH_MAX} value={d.wish} placeholder="A few words" enterKeyHint="done" autocomplete="off" onInput={(e) => ev.change({ wish: e.currentTarget.value })} onKeyDown={(e) => { if (e.key === 'Enter') { tap('confirm'); e.currentTarget.blur(); setOwn(false); } }} /></label>}
    <p class="note">Yours alone. Friends see the lantern, never the words.</p>
  </div>;
}
screens.add({ id: 'lantern', view: () => (mode.value.id === 'lantern' ? <Evening /> : null) });

/** Tile pictures: the shape itself in plain daylight, so the fold is easy to see. */
thumbStyles.set('lantern', (id, look, art) => {
  const def = lanternShapes.find(id); if (!def) return null;
  const kit = art.kit(look), g = new Group();
  for (const { role, geometry } of fold(def)) kit.geometry(bend(geometry, look), role === 'frame' ? { surface: 'paint', colour: 2 } : { surface: 'paper', colour: role === 'paper' ? 0 : 1, print: role === 'paper' });
  g.add(art.toObject(kit.finish().parts)); g.scale.setScalar(2.4);
  return g;
});
