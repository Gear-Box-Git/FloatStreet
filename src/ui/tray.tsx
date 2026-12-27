import { signal } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { TrayPiece } from '@/build/contracts';
import { isSite } from '@/build/rules';
import type { Id } from '@/core/types';
import { items, type ItemCategory } from '@/data/defs';
import { Btn, Menu, MenuRow, Thumb } from './bits';
import { buildTick, game, mode, onFrame, questTick, state, tap, toast } from './ctx';
import { Icon } from './icons';
import { tileDown, tileMove, tileUp } from './pull';
import { layout, useCover } from './stage';
import { isLocked, shells } from './lib/words';

/* ---------- The bar along the top of every editing screen ---------- */
export function EditBar({ icon, title, menu, onDone, done = 'Done', later, history = true }: { icon: string; title: string; menu?: (close: () => void) => ComponentChildren; onDone: () => void; done?: string; /** Not finished yet, so the way out says so instead of cheering. */ later?: boolean; history?: boolean }) {
  void state.value;
  const st = game.store, wide = layout.value === 'tablet', ref = useCover<HTMLElement>('top');
  const undo = history && <Btn class="bar-btn" icon="undo" label="Undo" size={wide ? 38 : 26} disabled={!st.canUndo} sound="back" onClick={() => st.undo()} />;
  const redo = history && (wide || st.canRedo) && <Btn class="bar-btn" icon="redo" label="Redo" size={wide ? 38 : 26} disabled={!st.canRedo} onClick={() => st.redo()} />;
  const pill = <Menu class="title-pill card" label={`${title}. Change`} align={wide ? 'start' : 'centre'} expandable={!!menu} trigger={<>{wide && <Icon name={icon} size={38} />}<span>{title}</span>{menu && <Icon name="down" size={20} class="caret" />}</>}>{menu ?? (() => null)}</Menu>;
  const tick = <Btn class={`bar-done ${later ? 'later' : ''}`} icon={wide ? undefined : later ? 'close' : 'tick'} label={wide ? undefined : done} size={28} sound={later ? 'back' : 'confirm'} onClick={onDone}>{wide && done}</Btn>;
  return wide ? <header class="bar" ref={ref}>{pill}<span class="grow" />{undo}{redo}{tick}</header> : <header class="bar small" ref={ref}><span class="bar-side">{undo}{redo}</span>{pill}<span class="bar-side end">{tick}</span></header>;
}

/** What the favour in hand still needs, kept in sight while they work on it. `low` leaves room for a chip under the bar. */
export function FavourNote({ low }: { low?: boolean }) {
  void questTick.value;
  const q = game.services.find('quests')?.pinned(), done = !!q?.met;
  return q && q.tool === mode.value.id ? <p class={`favour card ${low ? 'low' : ''} ${done ? 'met' : ''}`} role="status"><Icon name={done ? 'tick' : 'flag'} size={22} /><span>{q.hint ?? q.task}</span></p> : null;
}

/** Things you can have now come first, so a shelf never opens on something you can't pick. */
export const lockedLast = <T,>(list: T[], locked: (d: T) => boolean): T[] => [...list.filter((d) => !locked(d)), ...list.filter(locked)];

/* ---------- Tiles ---------- */
/**
 * A picture tile. Tap it to place or choose. Pull it out of the tray and the building tool takes
 * over the same finger.
 */
export function Tile({ name, price, picture, on, locked, drag, onPick, caption = true }: { name: string; price?: number | null; picture: ComponentChildren; on?: boolean; locked?: string; drag?: TrayPiece; onPick: () => void; caption?: boolean }) {
  // The street pays for what goes into its own buildings.
  if (isSite(state.value, mode.value.args.house ?? '')) price = null;
  const dragged = useRef(false);
  const move = (e: PointerEvent) => {
    const b = game.services.find('build'), what = tileMove(e, !!drag && !locked && !!b);
    if (!what) return;
    dragged.current = true;
    if (what === 'scroll') return;
    const el = e.currentTarget as Element;
    el.releasePointerCapture?.(e.pointerId);
    // Ringed while the piece it came from is in the air.
    document.querySelector('.tile.held')?.classList.remove('held'); el.classList.add('held');
    b!.dragFromTray(drag!, e.clientX, e.clientY, e.pointerId);
  };
  return <button type="button" class={`tile ${drag ? 'pull' : ''}`} aria-pressed={!!on} aria-label={`${name}${locked ? `. Locked. ${locked}` : price ? `, ${price} shells` : ''}`}
    onPointerDown={(e) => { dragged.current = false; if (drag) tileDown(e); }} onPointerMove={drag && move} onPointerUp={drag && tileUp} onPointerCancel={drag && tileUp}
    onClick={() => { if (dragged.current) return; if (locked) { tap('error'); toast(locked, 'lock'); } else { tap('select'); onPick(); } }}>
    <span class="pic">{picture}{locked ? <span class="tag"><Icon name="lock" size={14} /></span> : price != null && price > 0 && <span class="tag"><Icon name="shell" size={14} />{shells(price)}</span>}</span>
    {caption && <span class="cap">{name}</span>}
  </button>;
}

export const CATEGORIES: { id: ItemCategory; name: string }[] = [
  { id: 'seating', name: 'Seating' }, { id: 'tables', name: 'Tables' }, { id: 'beds', name: 'Beds' }, { id: 'storage', name: 'Storage' }, { id: 'kitchen', name: 'Kitchen' }, { id: 'bathroom', name: 'Bathroom' },
  { id: 'lights', name: 'Lights' }, { id: 'rugs', name: 'Rugs' }, { id: 'plants', name: 'Plants' }, { id: 'walls', name: 'On the wall' }, { id: 'clutter', name: 'Bits and bobs' }, { id: 'fun', name: 'Fun' }, { id: 'outdoor', name: 'Outdoors' },
];
export function ItemTiles({ of, caption }: { of: ItemCategory[]; caption?: boolean }) {
  const s = state.value;
  return <>{lockedLast(items.all().filter((d) => of.includes(d.category)), (d) => isLocked(s, 'item', d)).map((d) => <Tile key={d.id} name={d.name} price={d.price} caption={caption} locked={isLocked(s, 'item', d) ? d.locked : undefined} drag={{ kind: 'item', def: d.id }}
    picture={<Thumb kind="item" def={d.id} look={d.look} />} onPick={() => place({ kind: 'item', def: d.id })} />)}</>;
}
/** The room being decorated. Tapped furniture stays in it, because a rug that lands in the next room looks lost. */
export const workRoom = signal<Id | null>(null);
export function place(p: TrayPiece): void {
  const outside = p.kind === 'item' && items.find(p.def)?.category === 'outdoor', here = game.mode.id === 'decorate' && !outside ? workRoom.value ?? undefined : undefined;
  if (game.services.find('build')?.placeForMe(p, here) === false) toast(`No clear spot for that${here ? ' in this room' : ''}. Try dragging it in.`);
}

/** Lets the end of a scrolling panel fade while there is more below, so nothing hides unnoticed. */
export function Scroll({ children, class: c, reset }: { children: ComponentChildren; class?: string; reset?: string }) {
  const ref = useRef<HTMLDivElement>(null), [more, setMore] = useState(false);
  useEffect(() => {
    const el = ref.current!, check = () => setMore(el.scrollHeight - el.clientHeight - el.scrollTop > 6), ro = new ResizeObserver(check);
    ro.observe(el); for (const k of el.children) ro.observe(k);
    el.addEventListener('scroll', check, { passive: true }); check();
    return () => { ro.disconnect(); el.removeEventListener('scroll', check); };
  });
  useEffect(() => { const el = ref.current!; el.scrollTop = 0; 
    // Shelves are long, so each opens at the piece in use.
    for (const s of el.querySelectorAll<HTMLElement>('.tiles.strip')) { const on = s.querySelector<HTMLElement>('[aria-pressed=true]'); s.scrollLeft = on ? on.offsetLeft - s.offsetLeft - (s.clientWidth - on.offsetWidth) / 2 : 0; }
  }, [reset]);
  return <div ref={ref} class={`scroll ${more ? 'has-more' : ''} ${c ?? ''}`}>{children}</div>;
}

/* ---------- What sits on the picture itself ---------- */
export interface Tool { icon: string; label: string; on?: boolean; run: () => void }
/** Corner brackets and the floating toolbar. Positions are written straight to the DOM each frame. */
export function SelectionFrame({ tools }: { tools: Tool[] }) {
  const box = useRef<HTMLDivElement>(null), bar = useRef<HTMLDivElement>(null);
  void buildTick.value;
  useEffect(() => {
    const follow = () => {
      const b = game.services.find('build'), r = b?.dragLabel() ? null : b?.selectionBox(), el = box.current, t = bar.current;
      if (!el || !t) return;
      el.hidden = !r; t.hidden = !r || !t.childElementCount;
      if (!r) return;
      const pad = 8;
      el.style.transform = `translate(${r.x - pad}px,${r.y - pad}px)`; el.style.width = `${r.w + pad * 2}px`; el.style.height = `${r.h + pad * 2}px`;
      // Keep the toolbar on the part of the screen nothing else covers, below the piece if there is no room above.
      const panel = document.querySelector('.dock')?.getBoundingClientRect(), side = layout.value !== 'upright' && panel && panel.width < innerWidth * 0.6;
      const right = side && panel.left > 100 ? panel.left : innerWidth, left = side && panel.left < 100 ? panel.right : 0, floor = panel && !side ? panel.top : innerHeight, w = t.offsetWidth, h = t.offsetHeight, top = layout.value === 'tablet' ? 104 : 72;
      const above = r.y - pad - 14 - h, y = above >= top ? above : Math.min(r.y + r.h + pad + 14, floor - h - 10);
      t.style.transform = `translate(${Math.max(left + 10, Math.min(right - w - 10, r.x + r.w / 2 - w / 2))}px,${Math.max(top, y)}px)`;
    };
    onFrame.add(follow); follow();
    return () => void onFrame.delete(follow);
  }, []);
  return <>
    <div class="brackets" ref={box} hidden aria-hidden="true">{[0, 1, 2, 3].map((i) => <svg key={i} viewBox="0 0 32 32"><path d="M2.75 29V10a7.25 7.25 0 0 1 7.25-7.25h19" /></svg>)}</div>
    <div class="toolbar card" role="toolbar" aria-label="Selected piece" ref={bar} hidden>{tools.map((t) => <Btn key={t.label} icon={t.icon} label={t.label} size={28} aria-pressed={t.on} onClick={t.run} />)}</div>
  </>;
}

/** The speech card beside whatever is in hand. */
export function DragCard() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const follow = () => {
      const el = ref.current, l = game.services.find('build')?.dragLabel();
      if (!el) return;
      el.hidden = !l;
      document.getElementById('ui-root')?.classList.toggle('dragging', !!l);
      if (!l) return;
      if (el.children[0].textContent !== l.title) el.children[0].textContent = l.title;
      if (el.children[1].textContent !== l.text) el.children[1].textContent = l.text;
      el.classList.toggle('no', !l.ok);
      el.style.transform = `translate(${Math.max(12, Math.min(innerWidth - el.offsetWidth - 12, l.x))}px,${Math.max(12, Math.min(innerHeight - el.offsetHeight - 12, l.y))}px)`;
    };
    onFrame.add(follow); follow();
    return () => { onFrame.delete(follow); document.getElementById('ui-root')?.classList.remove('dragging'); };
  }, []);
  return <div class="drag-card card" ref={ref} hidden role="status"><b /><span /></div>;
}
export { MenuRow };
