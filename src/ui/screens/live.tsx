import { forecast, weatherAt } from '@/sim/weather';
import { signal } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Hit } from '@/world/contracts';
import type { Id } from '@/core/types';
import type { QuestService } from '@/quests/contracts';
import { mayEdit } from '@/build/rules';
import { items } from '@/data/defs';
import { Btn, FlagTag, MenuRow, Portrait, Segments, useDismiss } from '../bits';
import { act, game, keys, onFrame, overlay, questTick, slowTick, state, tap, toast } from '../ctx';
import { openPanel, tapRows } from '../extend';
import { Gift, gift } from '../gift';
import { Guide, guideRing, guideTip } from '../guide';
import { Icon } from '../icons';
import { FLAGS, moodFlag, needWords, NEED_IDS, possessive, quirkOf, shells, tide } from '../lib/words';
import { makeSomeone, roomForMore } from './create';
import { frameHouse, framePerson, layout, useCover, viewing, whereIs } from '../stage';
import { JournalButton } from './journal';

const card = signal<Id | null>(null);
/** The little menu beside a finger. */
const spot = signal<{ hit: Hit; x: number; y: number } | null>(null);

export function Live() {
  void questTick.value;
  const s = state.value, h = s.houses[s.player.house], up = layout.value === 'upright', bottom = useCover<HTMLElement>(up ? 'bottom' : null), top = useCover<HTMLElement>(up ? 'top' : null);
  useEffect(() => { if (!viewing.value) viewing.value = s.player.house; }, []);
  useEffect(() => game.services.find('world')?.addGestures({ priority: 5, tap: (p, hit) => {
    const known = (hit.kind === 'actor' && hit.id) || (hit.kind === 'item' && usesOf(hit).length) || (['floor', 'deck', 'item', 'jetty'].includes(hit.kind) && (hit.local || hit.kind === 'jetty')) || (hit.kind === 'flag' && hit.house) || tapRows.all().some((t) => t.knows?.(hit));
    spot.value = known ? { hit, x: p.x, y: p.y } : null;
    if (known) tap('select');
    return !!known;
  } }), []);
  useEffect(() => () => { spot.value = null; card.value = null; }, []);
  const quest = game.services.find('quests')?.pinned(), family = Object.values(s.residents).filter((r) => r.home === s.player.house);
  const acting = !!quest?.acting, away = !acting && viewing.value && viewing.value !== s.player.house;
  // The tools open wherever they are looking, if they may change things there.
  const at: Record<string, string> = viewing.value && mayEdit(s, viewing.value) ? { house: viewing.value } : {};
  const pick = (id: Id) => { if (s.player.active === id) { card.value = card.value === id ? null : id; return; } act('player.active', { resident: id }); if (card.value) card.value = id; framePerson(id); };
  return <>
    <header class="hud-top" ref={top}>
      <Clock />
      <div class="pill card" role="img" aria-label={`${shells(s.shells)} shells`}><Icon name="shell" size={26} class="coral" /><span>{shells(s.shells)}</span></div>
    </header>
    <Btn class="hud-gear card" icon="gear" label="Settings and saves" size={26} onClick={() => { overlay.value = 'settings'; }} />
    <div class="hud-side">
      <div class="crew" role="group" aria-label={`People at ${h.name}`}>{family.map((r) => { const f = moodFlag(r), on = r.id === s.player.active; return <button type="button" key={r.id} class="who" aria-pressed={on} aria-label={`${r.name}, ${FLAGS[f].label}${on ? '. Tap again for more' : ''}`} onClick={() => { tap('select'); pick(r.id); }}><Portrait r={r} /><FlagTag flag={f} /></button>; })}
        {roomForMore() && <button type="button" class="who more" aria-label="Someone new" title="Someone new" onClick={() => { tap(); makeSomeone(); }}><Icon name="plus" size={26} /></button>}</div>
      {card.value && s.residents[card.value] ? <PersonCard id={card.value} /> : quest && <QuestCard quest={quest} />}
      {!card.value && !acting && guideTip() === null && <JournalButton />}
    </div>
    {away && guideTip() === null && !gift.value && <Btn class="go-home card" icon="home" size={22} onClick={() => frameHouse(s.player.house)}>Back home</Btn>}
    {gift.value ? <Gift /> : <Guide />}
    <nav class={`hud-main ${acting ? 'aside' : ''} ${guideRing() === 'main' ? 'ring' : ''}`} ref={bottom} aria-label="Main">
      <Btn class="main card" icon="hammer" size={32} onClick={() => game.setMode('build', at)}>Build</Btn>
      <Btn class="main card" icon="armchair" size={32} onClick={() => game.setMode('decorate', at)}>Decorate</Btn>
      <Btn class="main card" icon="tee" size={32} onClick={() => game.setMode('dress', { resident: s.player.active })}>Dress</Btn>
      <Btn class="main teal" icon="map" size={32} onClick={() => game.setMode('harbour')}>Harbour</Btn>
    </nav>
    {spot.value && <TapMenu key={`${spot.value.x},${spot.value.y}`} {...spot.value} />}
  </>;
}

/** The favour in hand. A tap does the next thing: walk over and talk, or open the right tool. */
function QuestCard({ quest }: { quest: NonNullable<ReturnType<QuestService['pinned']>> }) {
  const q = game.services.get('quests'), go = quest.action, ring = guideRing() === 'quest';
  const inside = <><h2>{quest.title}</h2><p>{quest.task}</p>{quest.hint && <p class="hint">{quest.hint}</p>}
    <div class="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(quest.progress * 100)} aria-label="How far along"><i style={{ width: `${Math.max(4, quest.progress * 100)}%` }} /></div>
    {go && <span class="quest-go"><Icon name={go.icon} size={20} />{go.text}<Icon name="next" size={18} /></span>}</>;
  return go ? <button type="button" class={`quest card ${ring ? 'ring' : ''}`} onClick={() => { tap('confirm'); q.follow(); }}>{inside}</button> : <section class="quest card" aria-label="Your favour">{inside}</section>;
}

const SPEEDS = [{ id: 0, name: 'Pause', icon: 'pause' }, { id: 1, name: 'Normal pace', icon: 'play' }, { id: 2, name: 'Quicker', icon: 'fast' }, { id: 3, name: 'Quickest', icon: 'faster' }] as const;
function Clock() {
  const [open, setOpen] = useState(false), ref = useDismiss(() => setOpen(false), open), c = state.value.clock, t = tide(c), still = c.speed === 0, now = weatherAt(state.value), sky = forecast(state.value), wet = now.rain > 0.05 && now.kind !== 'dry' ? now.kind : null;
  return <div class="menu" ref={ref}>
    <button type="button" class="pill card clock" aria-expanded={open} aria-label={`${t.text}. ${sky.text}. ${SPEEDS[c.speed].name}. Change the pace`} onClick={() => { tap(); setOpen(!open); }}><Icon name={still ? 'pause' : wet ?? t.icon} size={28} class="coral" /><span>{t.text}</span></button>
    {open && <div class="pop card centre pace"><p class="forecast"><Icon name={sky.icon} size={22} class="coral" />{sky.text}</p><Segments label="Pace of the day" options={[...SPEEDS]} value={c.speed} onPick={(v) => void act('clock.speed', { speed: v })} /></div>}
  </div>;
}

function PersonCard({ id }: { id: Id }) {
  void slowTick.value;
  const r = state.value.residents[id], f = moodFlag(r), doing = game.actors.get(id)?.doing ?? game.services.find('sim')?.absent(id)?.doing, ref = useDismiss(() => { card.value = null; }, true, '.crew');
  return <section class="person card" ref={ref} aria-label={`About ${r.name}`}>
    <h2>{r.name}<FlagTag flag={f} /></h2><p>{doing || FLAGS[f].label.replace(/^./, (c) => c.toUpperCase())}</p>
    {NEED_IDS.map((n) => { const v = r.needs[n], w = needWords(n, v); return <div class="need" key={n}><span><b>{w.name}</b>{w.word}</span><div class={`progress ${v < 35 ? 'low' : ''}`} role="img" aria-label={`${w.name}: ${w.word}`}><i style={{ width: `${Math.max(4, v)}%` }} /></div></div>; })}
    {r.quirks.length > 0 && <div class="quirks">{r.quirks.map((q) => { const k = quirkOf(q); return <span key={q} title={k.text}>{k.name}</span>; })}</div>}
    <Btn class="chip" icon="tee" size={20} onClick={() => game.setMode('dress', { resident: id })}>Change clothes</Btn>
    <Btn class="chip" icon="person" size={20} onClick={() => game.setMode('create', { resident: id })}>Face, body and quirks</Btn>
    <Btn class="chip more" icon="person" size={20} onClick={() => { card.value = null; openPanel('person', { resident: id }); }}>More about {r.name}</Btn>
  </section>;
}

/* ---------- Tapping people and things ---------- */
const itemOf = (hit: Hit) => (hit.house && hit.id ? state.value.houses[hit.house]?.items[hit.id] : undefined);
function usesOf(hit: Hit) {
  const it = itemOf(hit), me = state.value.residents[state.value.player.active], wheels = me?.aids.some((a) => a.def.includes('wheelchair'));
  return (it && items.find(it.def)?.uses?.filter((u) => !wheels || u.fromChair !== false).filter((u, i, all) => all.findIndex((v) => v.label === u.label) === i)) || [];
}
function TapMenu({ hit, x, y }: { hit: Hit; x: number; y: number }) {
  const s = state.value, me = s.residents[s.player.active], sim = game.services.find('sim'), close = () => { spot.value = null; }, ref = useDismiss(close), at = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = at.current!; el.style.left = `${Math.max(12, Math.min(innerWidth - el.offsetWidth - 12, x - el.offsetWidth / 2))}px`; el.style.top = `${y - el.offsetHeight - 18 > 12 ? y - el.offsetHeight - 18 : Math.min(innerHeight - el.offsetHeight - 12, y + 24)}px`; el.style.visibility = 'visible'; if (keys) el.querySelector('button')?.focus({ preventScroll: true }); }, []);
  const order = (run: Promise<boolean> | undefined) => { close(); void run?.then((ok) => { if (!ok) toast(`${me.name} can’t get there from here.`); }); };
  let title = '', rows: ComponentChildren = null;
  if (hit.kind === 'actor' && hit.id && s.residents[hit.id]) {
    const them = s.residents[hit.id], mine = them.home === s.player.house;
    title = them.name;
    rows = <>
      {them.id !== me.id && <MenuRow icon="chat" name="Chat" onClick={() => { close(); if (!game.services.find('quests')?.startTalk(them.id)) order(sim?.talk(me.id, them.id)); }} />}
      {mine && <MenuRow icon="person" name={`How ${them.name} is doing`} onClick={() => { close(); act('player.active', { resident: them.id }); card.value = them.id; }} />}
      {mine && <MenuRow icon="tee" name="Change clothes" onClick={() => { close(); game.setMode('dress', { resident: them.id }); }} />}
    </>;
  } else if (hit.kind === 'flag' && hit.house) {
    title = s.houses[hit.house]?.name ?? ''; rows = <p class="note">{sim?.flagReason(hit.house) || 'All quiet.'}</p>;
  } else if (!['floor', 'deck', 'item', 'jetty'].includes(hit.kind)) title = tapRows.all().map((t) => t.knows?.(hit)).find((t) => t) ?? '';
  else {
    const it = itemOf(hit), p = hit.local ?? hit.point;
    title = it ? items.find(it.def)?.name ?? '' : '';
    rows = <>{usesOf(hit).map((u) => <MenuRow key={u.id} icon={USE_ICON[u.anim] ?? 'walk'} name={u.label} onClick={() => order(sim?.use(me.id, it!.id, u.id, hit.house))} />)}
      <MenuRow icon="walk" name="Go here" onClick={() => order(sim?.goTo(me.id, hit.local ? hit.house ?? null : null, { x: p.x, y: p.y, z: p.z }))} />
      {it && hit.house && mayEdit(s, hit.house) && <MenuRow icon="brush" name="Decorate" onClick={() => { close(); game.setMode('decorate', { house: hit.house!, ...(it.at.kind === 'room' ? { room: it.at.id } : {}) }); game.services.find('build')?.select({ kind: 'item', house: hit.house!, id: it.id }); }} />}</>;
  }
  return <div class="tap-menu" ref={at}><div class="card" ref={ref} role="group" aria-label={title || 'What to do here'}>{title && <h2>{title}</h2>}{rows}{tapRows.all().map((t) => <t.view key={t.id} hit={hit} me={me.id} close={close} />)}</div></div>;
}
const USE_ICON: Record<string, string> = { sit: 'armchair', 'sit-relax': 'armchair', sleep: 'bed', cook: 'pot', eat: 'pot', drink: 'mug', wash: 'bath', read: 'book', type: 'table', garden: 'plant', dance: 'star', 'work-hands': 'hammer' };

/* ---------- Speech over heads ---------- */
const said = signal<{ id: number; who: Id; text: string }[]>([]);
let n = 0;
export const listenForSpeech = (): (() => void) => game.bus.on('resident.says', ({ resident, text }) => {
  const id = ++n;
  said.value = [...said.value.filter((b) => b.who !== resident), { id, who: resident, text }].slice(-4);
  setTimeout(() => { said.value = said.value.filter((b) => b.id !== id); }, 2600 + text.length * 60);
});
/** Where the cards and buttons are. Asked for a few times a second, since measuring every one of them each frame would cost more than drawing the bubbles. */
let cards: DOMRect[] = [], measured = 0;
function clearOf(x: number, y: number, w: number, h: number): { x: number; y: number } {
  const now = performance.now();
  if (now - measured > 200) { measured = now; cards = [...document.querySelectorAll('.ui .card, .ui .dock, .hud-top .portrait, .ln-visiting .portrait')].map((e) => e.getBoundingClientRect()).filter((r) => r.width && r.height); }
  // Twice, because getting out from under one card can slide it under the next.
  for (let pass = 0; pass < 2; pass++) for (const r of cards) {
    if (x >= r.right + 6 || x + w <= r.left - 6 || y >= r.bottom + 6 || y + h <= r.top - 6) continue;
    const ways = [{ x: r.left - w - 8, y }, { x: r.right + 8, y }, { x, y: r.bottom + 8 }, { x, y: r.top - h - 8 }].filter((p) => p.x >= 8 && p.x + w <= innerWidth - 8 && p.y >= 8 && p.y + h <= innerHeight - 8);
    const best = ways.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
    if (best) ({ x, y } = best);
  }
  return { x, y };
}
export const Bubbles = () => <div class="bubbles">{said.value.map((b) => <Bubble key={b.id} id={b.id} who={b.who} text={b.text} />)}</div>;
interface Box { x: number; y: number; w: number; h: number }
/** Where each bubble has settled, oldest first, so two people talking do not talk over each other. */
const boxes = new Map<number, Box>();
/** Bubbles stay below the clock and the shells. */
const ceiling = () => (document.querySelector('.hud-top')?.getBoundingClientRect().bottom ?? 0) + 8;
const clash = (a: Box, b: Box) => a.x < b.x + b.w + 6 && b.x < a.x + a.w + 6 && a.y < b.y + b.h + 6 && b.y < a.y + a.h + 6;
function settle(box: Box, id: number): void {
  Object.assign(box, clearOf(box.x, box.y, box.w, box.h));
  for (const [other, b] of boxes) if (other < id && clash(box, b)) {
    const above = b.y - box.h - 8, up = above > ceiling() ? clearOf(box.x, above, box.w, box.h) : null;
    Object.assign(box, up && up.y === above && up.x === box.x ? up : clearOf(box.x, b.y + b.h + 8, box.w, box.h));
  }
  boxes.set(id, box);
}
function Bubble({ id, who, text }: { id: number; who: Id; text: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const follow = () => {
      const el = ref.current, w = game.services.find('world'), chair = state.value.residents[who]?.aids.some((a) => a.def.includes('wheelchair'));
      const p = w && whereIs(who, (game.services.find('characters')?.view(who)?.headHeight ?? (chair ? 1.35 : 1.75)) + 0.12), at = p && w.toScreen(p);
      if (!el) return;
      el.style.visibility = at?.visible && at.x > -40 && at.x < innerWidth + 40 && at.y > 0 && at.y < innerHeight + 40 ? 'visible' : 'hidden';
      if (!at) return;
      // The square corner points at the speaker; it swaps sides near the left edge.
      const flip = at.x - el.offsetWidth + 24 < 12, left = flip ? at.x - 24 : at.x - el.offsetWidth + 24;
      el.classList.toggle('flip', flip);
      const box = { x: Math.min(innerWidth - el.offsetWidth - 12, Math.max(12, left)), y: Math.max(ceiling(), at.y - el.offsetHeight - 6), w: el.offsetWidth, h: el.offsetHeight };
      settle(box, id);
      el.style.transform = `translate(${box.x}px,${box.y}px)`;
    };
    onFrame.add(follow); follow();
    return () => { onFrame.delete(follow); boxes.delete(id); };
  }, []);
  return <div class="bubble" ref={ref} role="status"><span class="sr">{possessive(state.value.residents[who]?.name ?? 'Someone')} words: </span>{text}</div>;
}
