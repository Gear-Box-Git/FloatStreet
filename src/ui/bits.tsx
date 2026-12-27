import { signal } from '@preact/signals';
import type { ComponentChildren, JSX } from 'preact';
import { createPortal } from 'preact/compat';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { House, Look, Resident } from '@/core/types';
import { stamped } from '@/art/prints';
import { emblemOf, LINE } from '@/data/emblems';
import { hexOf } from '@/data/palette';
import { game, pushBack, tap } from './ctx';
import { Icon } from './icons';
import { FLAGS } from './lib/words';
import type { FlagId } from '@/core/types';

type BtnProps = Omit<JSX.IntrinsicElements['button'], 'icon' | 'label' | 'onClick'> & { icon?: string; label?: string; sound?: 'button' | 'select' | 'back' | 'confirm'; onClick?: (e: MouseEvent) => void; size?: number; children?: ComponentChildren };
/** Every button in the game. `label` is what screen readers say when there is only an icon. */
export function Btn({ icon, label, sound = 'button', onClick, size, children, class: c, ...rest }: BtnProps) {
  return <button type="button" aria-label={label} title={label} class={`btn ${c ?? ''}`} onClick={(e) => { tap(sound); onClick?.(e as unknown as MouseEvent); }} {...rest}>
    {icon && <Icon name={icon} size={size} />}{children}
  </button>;
}

export function Tabs<T extends string>({ tabs, value, onPick, label }: { tabs: { id: T; name: string }[]; value: T; onPick: (id: T) => void; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }, [value]);
  const move = (e: KeyboardEvent) => {
    const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!by) return;
    const i = (tabs.findIndex((t) => t.id === value) + by + tabs.length) % tabs.length;
    onPick(tabs[i].id); (ref.current?.children[i] as HTMLElement)?.focus();
  };
  return <div class="tabs" role="tablist" aria-label={label} ref={ref} onKeyDown={move}>
    {tabs.map((t) => <button type="button" role="tab" key={t.id} aria-selected={t.id === value} tabIndex={t.id === value ? 0 : -1} class="chip tab" onClick={() => { tap('select'); onPick(t.id); }}>{t.name}</button>)}
  </div>;
}

export function Slider({ name, value, onInput, low, high, ground }: { name: string; value: number; onInput: (v: number) => void; low?: string; high?: string; /** A CSS background for the groove, for colour mixing. */ ground?: string }) {
  return <label class={`slider ${ground ? 'mix' : ''}`}><span class="name">{name}</span>
    <input type="range" min="0" max="1" step="0.01" value={value} style={{ '--p': `${value * 100}%`, ...(ground ? { '--groove': ground } : {}) }}
      aria-valuetext={low && high ? (value < 0.34 ? low : value > 0.66 ? high : 'In between') : `${Math.round(value * 100)}%`} onInput={(e) => onInput(Number(e.currentTarget.value))} />
  </label>;
}
export function Switch({ name, note, on, onChange }: { name: string; note?: string; on: boolean; onChange: (on: boolean) => void }) {
  return <button type="button" role="switch" aria-checked={on} class="switch" onClick={() => { tap('select'); onChange(!on); }}><span class="grow"><b>{name}</b>{note && <small>{note}</small>}</span><i /></button>;
}
export function Segments<T extends string | number>({ label, options, value, onPick }: { label: string; options: { id: T; name: string; icon?: string }[]; value: T; onPick: (v: T) => void }) {
  return <div class="segments" role="radiogroup" aria-label={label}>
    {options.map((o) => <button type="button" key={o.id} role="radio" aria-checked={o.id === value} aria-label={o.name} onClick={() => { tap('select'); onPick(o.id); }}>{o.icon ? <Icon name={o.icon} size={22} /> : o.name}</button>)}
  </div>;
}

/** Closes on a touch anywhere else, on Escape and on Android's back button. */
export function useDismiss(close: () => void, open = true, /** Touches on these belong to the card too. */ except?: string) {
  const ref = useRef<HTMLDivElement>(null), latest = useRef(close);
  latest.current = close;
  useEffect(() => {
    if (!open) return;
    const off = pushBack(() => latest.current());
    const outside = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node) && !(except && (e.target as Element).closest?.(except))) latest.current(); };
    addEventListener('pointerdown', outside, true);
    return () => { off(); removeEventListener('pointerdown', outside, true); };
  }, [open]);
  return ref;
}

/** A button with a small card of choices. */
export function Menu({ class: c, label, trigger, children, align = 'start', expandable = true }: { class?: string; label: string; trigger: ComponentChildren; children: (close: () => void) => ComponentChildren; align?: 'start' | 'centre' | 'end'; expandable?: boolean }) {
  const [open, setOpen] = useState(false), ref = useDismiss(() => setOpen(false), open);
  if (!expandable) return <h1 class={c}>{trigger}</h1>;
  return <div class="menu" ref={ref}>
    <button type="button" class={c} aria-expanded={open} aria-label={label} onClick={() => { tap(); setOpen(!open); }}>{trigger}</button>
    {open && <div class={`pop card ${align}`}>{children(() => setOpen(false))}</div>}
  </div>;
}
export const MenuRow = ({ icon, name, note, on, onClick }: { icon?: ComponentChildren; name: string; note?: string; on?: boolean; onClick: () => void }) =>
  <button type="button" class={`row ${on ? 'on' : ''}`} aria-current={on ? 'true' : undefined} onClick={() => { tap('select'); onClick(); }}>{typeof icon === 'string' ? <Icon name={icon} /> : icon}<span class="grow">{name}{note && <small>{note}</small>}</span>{on && <Icon name="tick" size={20} />}</button>;

/** The cards open now, the one in front last. */
export const openCards = signal<HTMLDialogElement[]>([]);
/** A centred card over everything. The dialog element brings the focus trap and Escape. */
export function Modal({ title, onClose, children, class: c }: { title: string; onClose: () => void; children: ComponentChildren; class?: string }) {
  const ref = useRef<HTMLDialogElement>(null), latest = useRef(onClose);
  latest.current = onClose;
  useLayoutEffect(() => {
    const d = ref.current!;
    if (!d.open) { d.showModal(); d.focus(); }
    openCards.value = [...openCards.value, d];
    const off = pushBack(() => latest.current());
    return () => { off(); openCards.value = openCards.value.filter((c) => c !== d); };
  }, []);
  // Portalled so a dialog opened from inside a panel is not clipped or faded with it.
  return createPortal(<dialog ref={ref} tabIndex={-1} class={`modal card ${c ?? ''}`} aria-label={title} onCancel={(e) => { e.preventDefault(); latest.current(); }} onClick={(e) => { if (e.target === ref.current) latest.current(); }}>
    <div class="modal-in"><header><h2>{title}</h2><Btn icon="close" label="Close" class="round wash" sound="back" onClick={() => latest.current()} /></header><div class="modal-body">{children}</div></div>
  </dialog>, document.getElementById('ui-root')!);
}

/* ---------- Pictures ---------- */
/**
 * Keeps the old picture up until the new one is ready, so recolouring never flickers. Only pictures in
 * view are asked for, and one that scrolls away or changes again before its turn is never drawn.
 */
function usePicture(key: string, make: (wanted: () => boolean) => Promise<string> | undefined) {
  const [url, setUrl] = useState<string | null>(null), [near, setNear] = useState(false), ref = useRef<HTMLSpanElement>(null), shown = useRef('');
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') { setNear(true); return; }
    const io = new IntersectionObserver((e) => setNear(e[e.length - 1].isIntersecting), { rootMargin: '120px', scrollMargin: '120px' } as IntersectionObserverInit);
    io.observe(ref.current!); return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!near || shown.current === key) return;
    let live = true;
    const ask = () => make(() => live)?.then((u) => { if (live) { shown.current = key; setUrl(u); } }, () => { /* the drawn stand-in stays */ });
    // A tile that already has a picture can wait for the finger to settle on a colour.
    const wait = setTimeout(ask, shown.current ? 180 : 0);
    return () => { live = false; clearTimeout(wait); };
  }, [key, near]);
  return { url, ref };
}
const STAND_IN: Record<string, string> = { item: 'armchair', room: 'home', roof: 'roof', porch: 'roof', siding: 'wall', wall: 'wall', floor: 'floor', deck: 'floor', hull: 'ball', railing: 'fence', flag: 'flag', window: 'window', door: 'door', access: 'ramp', hair: 'hair', beard: 'hair', hat: 'hat', top: 'tee', legs: 'hanger', dress: 'hanger', coat: 'tee', shoes: 'shoe', glasses: 'glasses', scarf: 'scarf', wheelchair: 'wheelchair', cane: 'walk', hearing: 'person' };
export function Thumb({ kind, def, look }: { kind: string; def: string; look: Look }) {
  const { url, ref } = usePicture(stamped(`${kind}:${def}:${JSON.stringify(look)}`), (wanted) => {
    const t = game.services.find('thumbs');
    return kind === 'item' ? t?.item(def, look, wanted) : kind === 'room' ? t?.room(def, wanted) : t?.style(kind, def, look, wanted);
  });
  return <span class="thumb-box" ref={ref}>{url ? <img class="thumb" src={url} alt="" draggable={false} /> : <span class="thumb stand-in" style={{ '--a': hexOf(look.c[0]), '--b': hexOf(look.c[1]) }}><Icon name={STAND_IN[kind] ?? 'box'} size={34} /></span>}</span>;
}

export function Portrait({ r }: { r: Resident }) {
  const { spot: _s, needs: _n, bonds: _b, ...looks } = r;
  const { url, ref } = usePicture(stamped(JSON.stringify(looks)), (wanted) => game.services.find('thumbs')?.portrait(r, wanted));
  return <span class="portrait" ref={ref} style={{ background: hexOf(r.tint) }}>{url ? <img src={url} alt="" draggable={false} /> : <Face r={r} />}</span>;
}
/** A simple drawn head for the moment before the real picture arrives. */
function Face({ r }: { r: Resident }) {
  const o = r.outfits[r.wearing] ?? r.outfits.everyday ?? {}, skin = hexOf(r.body.skin), hair = hexOf(r.hair.look.c[0]);
  const cloth = hexOf((o.coat ?? o.dress ?? o.top)?.look.c[0] ?? 'mist'), big = /afro|curl/.test(r.hair.def), long = /bob|long/.test(r.hair.def), veil = o.hat?.def.includes('hijab') ? hexOf(o.hat.look.c[0]) : null;
  return <svg viewBox="0 0 100 100" aria-hidden="true">
    {big && <circle cx="50" cy="44" r="29" fill={hair} />}{long && <path d="M24 74V44a26 26 0 0 1 52 0v30z" fill={hair} />}{veil && <path d="M20 96V46a30 32 0 0 1 60 0v50z" fill={veil} />}
    <path d="M10 104c0-20 16-28 40-28s40 8 40 28z" fill={cloth} /><path d="M41 62h18v16a9 9 0 0 1-18 0z" fill={skin} /><path d="M31 45a19 21 0 0 1 38 0v7a19 21 0 0 1-38 0z" fill={skin} />
    {!veil && <path d={big ? 'M29 46c2-14 10-19 21-19s19 5 21 19c-6-6-12-9-21-9s-15 3-21 9z' : 'M29 48c-3-20 8-28 21-28s24 8 21 28c-3-8-7-12-10-13-8 3-20 3-24 0-3 2-6 6-8 13z'} fill={hair} />}
    {r.beard && <path d="M31 52c0 20 8 27 19 27s19-7 19-27c-4 8-12 8-19 8s-15 0-19-8z" fill={hexOf(r.beard.look.c[0])} />}
    <g fill="#1d2a2e"><circle cx="42" cy="49" r="2.4" /><circle cx="58" cy="49" r="2.4" /></g><path d="M44 62q6 4 12 0" stroke="#7d3b34" stroke-width="2.4" fill="none" stroke-linecap="round" />
    {o.glasses && <g fill="none" stroke={hexOf(o.glasses.look.c[0])} stroke-width="2"><circle cx="42" cy="49" r="7" /><circle cx="58" cy="49" r="7" /><path d="M49 48h2" /></g>}
  </svg>;
}

const MARKS: Record<FlagId, ComponentChildren> = {
  sun: <circle cx="13" cy="12" r="5" />, heart: <path d="M13 18c-5-3.2-6.6-5.5-6.6-8a3.4 3.4 0 0 1 6.6-1 3.4 3.4 0 0 1 6.6 1c0 2.5-1.6 4.8-6.6 8z" />,
  waves: <path d="M6 10.5c2.5-3 4.5 1 7-.5s4-2 7-1M6 16c2.5-3 4.5 1 7-.5s4-2 7-1" fill="none" stroke-width="2.6" stroke-linecap="round" />, lightning: <path d="M15 4.5 8 13h4l-1.5 6.5L18 11h-4z" />,
};
/** The swallow-tailed flag tag. */
export function FlagTag({ flag, class: c, mark = true }: { flag: FlagId; class?: string; mark?: boolean }) {
  const f = FLAGS[flag];
  return <svg class={`flag ${c ?? ''}`} viewBox="0 0 36 24" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0h36l-6.5 12L36 24H0z" fill={f.cloth} />{mark && <g fill={f.mark} stroke={flag === 'waves' ? f.mark : 'none'}>{MARKS[flag]}</g>}</svg>;
}

/** The house's own pennant, for the end of the little house's deck. */
function Pennant({ h }: { h: House }) {
  const l = h.exterior.flagLook, e = emblemOf(h), [cloth, mark, pole] = l.c.map(hexOf);
  return <><path d="M7 6h1.8v60H7z" fill={pole} stroke="#0002" stroke-width=".4" /><path d="M8.8 7 35 11.5v7L8.8 23z" fill={cloth} />
    <g transform="translate(10.5 9.2) scale(.116)"><path d={e.fill} fill={mark} />{e.line && <path d={e.line} fill="none" stroke={mark} stroke-width={LINE} stroke-linecap="round" />}{e.cut && <path d={e.cut} fill={cloth} />}{e.over && <path d={e.over} fill={mark} />}</g></>;
}

/** A house drawn from its own colours, for the harbour list. */
export function MiniHouse({ h }: { h: House }) {
  const e = h.exterior, wall = hexOf(e.sidingLook.c[0]), trim = hexOf(e.sidingLook.c[2]), roof = hexOf(e.roofLook.c[0]);
  const door = hexOf(Object.values(h.rooms).flatMap((r) => Object.values(r.openings)).find((o) => o.def.startsWith('door'))?.look.c[0] ?? 'orange');
  const top = e.roof.includes('flat') ? <path d="M27 25h66v7H27z" fill={trim} /> : e.roof.includes('barrel') || e.roof.includes('round') ? <path d="M24 34a36 24 0 0 1 72 0z" fill={roof} /> : e.roof.includes('hip') ? <path d="M22 34 42 12h36l20 22z" fill={roof} /> : <><path d="M30 34 60 12l30 22z" fill={wall} /><path d="M21 37 60 8l39 29-4 4-35-26-35 26z" fill={roof} /></>;
  return <svg class="mini-house" viewBox="0 0 120 84" aria-hidden="true">
    <path d="M30 32h60v34H30z" fill={wall} />{top}<path d="M30 40h60M30 46h60M30 52h60M30 58h60" stroke="#0001" stroke-width="1" />
    <path d="M40 46h12v20H40z" fill={door} stroke={trim} stroke-width="2" /><path d="M62 44h20v14H62z" fill="#2c4356" stroke={trim} stroke-width="2.4" /><path d="M72 44v14M62 51h20" stroke={trim} stroke-width="1.4" />
    <Pennant h={h} /><path d="M10 66h100v4H10z" fill={hexOf(e.deckLook.c[0])} /><path d="M10 70h100l-3 9H13z" fill={hexOf(e.hullLook.c[0])} /><path d="M10 69.5h100v2.2H10z" fill={hexOf(e.hullLook.c[1])} />
  </svg>;
}
