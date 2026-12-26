import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { pack, REPEAT, Sheet, SIDE, smooth, type Ink, type Mirror } from '@/art/drawn/bitmap';
import { STAMPS, stampPath } from '@/art/drawn/stamps';
import { dotsOf, repeatOf, setDrawn } from '@/art/prints';
import type { Look } from '@/core/types';
import { newId } from '@/core/util';
import { clothing, floorStyles, items, printColours, prints, sidings, wallStyles, type Customisable } from '@/data/defs';
import { hexOf } from '@/data/palette';
import { Btn, Modal, Segments, Slider, Thumb } from '../bits';
import { act, game, pushBack, state, tap, toast } from '../ctx';
import { Colours, Parts, type Subject } from '../customiser';
import { Icon } from '../icons';
import { withPrint } from '../lib/customise';
import { isLocked } from '../lib/words';
import { layout } from '../stage';
import { ownPrints, studio, type Job } from './state';
import './studio.css';

type Tool = 'brush' | 'stamp' | 'pour';
const TOOLS: { id: Tool; name: string; icon: string }[] = [{ id: 'brush', name: 'Brush', icon: 'brush' }, { id: 'stamp', name: 'Stamp', icon: 'stamp' }, { id: 'pour', name: 'Fill', icon: 'pour' }];
/** Dots across half the brush, and half the stamp. */
const BRUSH = [1.4, 3, 6, 11], STAMP = [8, 13, 21, 34];
/** What the print is seen on while it is being drawn. Never saved. */
const DRAFT = '~draft';
/** The board shows one whole repeat and a quarter of each neighbour. */
const MARGIN = 0.25, SPAN = 1 + MARGIN * 2;

const pictureOf = (def: Customisable): string | null => (items.has(def.id) ? 'item' : clothing.find(def.id)?.layer ?? (wallStyles.has(def.id) ? 'wall' : floorStyles.has(def.id) ? 'floor' : sidings.has(def.id) ? 'siding' : null));
const light = (c: string) => { const h = hexOf(c); return [1, 3, 5].reduce((s, i, k) => s + parseInt(h.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][k], 0); };
/** Drawing in the colour of the cloth would show nothing, so begin with one that stands out. */
function readable(def: Customisable, l: Look): Look {
  const { ground, ink } = printColours(def, l), slot = def.printSlot ?? 1;
  if (Math.abs(light(ground) - light(ink)) > 34) return l;
  const c = [...l.c] as Look['c']; c[slot] = light(ground) > 120 ? 'navy' : 'cream';
  return { ...l, c };
}
const nextName = (): string => { const had = new Set(Object.values(state.value.prints).map((p) => p.name)); let n = 1; while (had.has(`Print no. ${n}`)) n++; return `Print no. ${n}`; };

export function Studio({ job }: { job: Job }) {
  const { s, redraw } = job, was = redraw ? state.value.prints[redraw] : undefined;
  const sheet = useMemo(() => { const n = new Sheet(redraw ? dotsOf(redraw) : undefined); n.drop = !!was?.drop; return n; }, []);
  const [tool, setTool] = useState<Tool>('brush'), [ink, setInk] = useState<Ink>(1), [size, setSize] = useState(1), [stamp, setStamp] = useState('flower'), [turn, setTurn] = useState(0);
  const [mirror, setMirror] = useState<Mirror>('none'), [drop, setDrop] = useState(sheet.drop), [repeat, setRepeat] = useState(was?.repeat ?? REPEAT.usual), [name, setName] = useState(was?.name ?? nextName());
  const [look, setLook] = useState(() => readable(s.def, s.look)), [ask, setAsk] = useState(false), [copying, setCopying] = useState(false), [marks, setMarks] = useState(0);
  const past = useRef<Uint8Array[]>([]), future = useRef<Uint8Array[]>([]), touched = useRef(false), wide = layout.value !== 'upright';
  sheet.mirror = mirror; if (sheet.drop !== drop) { sheet.drop = drop; sheet.dirty = true; }

  const remember = () => { past.current.push(sheet.px.slice()); if (past.current.length > 60) past.current.shift(); future.current = []; touched.current = true; };
  const travel = (from: Uint8Array[], to: Uint8Array[]) => { const px = from.pop(); if (!px) return; to.push(sheet.px.slice()); sheet.px = px; sheet.dirty = true; setMarks((n) => n + 1); };
  const close = () => { studio.value = null; };
  const leave = () => { if (touched.current && !sheet.blank) setAsk(true); else close(); };
  useEffect(() => pushBack(() => leave()), []);
  useEffect(() => () => setDrawn(DRAFT, null), []);

  const picture = (p: { drop: boolean; repeat: number }) => ({ size: SIDE, data: pack(sheet.px), repeat: p.repeat, drop: p.drop ? 1 : 0 });
  // The picture of the piece costs a proper render, so it follows a moment after the finger lifts.
  const [seen, setSeen] = useState(0);
  useEffect(() => { const t = setTimeout(() => { setDrawn(DRAFT, picture({ drop, repeat })); setSeen((n) => n + 1); }, seen ? 280 : 0); return () => clearTimeout(t); }, [marks, drop, repeat]);

  const keep = () => {
    if (sheet.blank) { tap('error'); toast('There is nothing on it yet. Draw something first.', 'pencil'); setAsk(false); return; }
    // Redrawing a print a friend gave us makes our own version, and leaves theirs be.
    const me = state.value.player.name, ours = redraw && (!was?.by || was.by === me), id = ours ? redraw : newId('drawn').replace('_', '-'), merge = `studio:${newId()}`;
    if (!act('print.save', { id, print: { ...picture({ drop, repeat }), name, by: me } }, merge)) { setAsk(false); return; }
    s.onLook(withPrint(look, id), merge);
    toast(`“${name.trim() || 'My print'}” is in your print drawer. Use it on anything.`, 'pencil');
    close();
  };
  const local: Subject = { key: 'studio', def: s.def, look, onLook: (l) => { touched.current = true; setLook(l); } }, kind = pictureOf(s.def), { ground, ink: colour } = printColours(s.def, look);
  const inks: { id: Ink; name: string }[] = [{ id: 1, name: 'Print' }, { id: 2, name: 'Pale' }, { id: 0, name: 'Rub out' }], pale = paleOf(ground);

  const size4 = <div class="sizes" role="radiogroup" aria-label="Size">{BRUSH.map((_, i) => <button type="button" key={i} role="radio" aria-checked={size === i} aria-label={['Fine', 'Small', 'Medium', 'Large'][i]} onClick={() => { tap('select'); setSize(i); }}><i style={{ width: `${7 + i * 7}px`, height: `${7 + i * 7}px` }} /></button>)}</div>;
  const toolRow = <div class="tools" role="radiogroup" aria-label="Tool">{TOOLS.map((t) => <button type="button" key={t.id} role="radio" aria-checked={tool === t.id} onClick={() => { tap('select'); setTool(t.id); }}><Icon name={t.icon} size={24} />{t.name}</button>)}</div>;
  const inkRow = <div class="tools inks" role="radiogroup" aria-label="Ink">{inks.map((k) => <button type="button" key={k.id} role="radio" aria-checked={ink === k.id} onClick={() => { tap('select'); setInk(k.id); }}>{k.id ? <span class="dot" style={{ background: k.id === 1 ? hexOf(colour) : pale }} /> : <Icon name="rubber" size={24} />}{k.name}</button>)}</div>;
  const stampRow = tool === 'stamp' && <div class="stamps strip" role="radiogroup" aria-label="Stamps">
    <Btn class="wash turn" icon="rotate" label="Turn the stamp" onClick={() => setTurn((turn + 1) % 8)} />
    {STAMPS.map((p) => <button type="button" key={p.id} role="radio" aria-checked={stamp === p.id} aria-label={p.name} title={p.name} onClick={() => { tap('select'); setStamp(p.id); }}><svg viewBox="-1.2 -1.2 2.4 2.4" aria-hidden="true"><path d={stampPath(p)} fill-rule="evenodd" fill="currentColor" transform={`rotate(${turn * 45})`} /></svg></button>)}
  </div>;

  return <div class={`studio ${layout.value}`} role="dialog" aria-label="Draw a print">
    <header class={`bar ${layout.value === 'tablet' ? '' : 'small'}`}>
      <Btn class="bar-btn" icon="close" label="Leave without keeping" size={26} sound="back" onClick={leave} />
      <label class="title-pill card"><Icon name="pencil" size={22} /><input value={name} maxLength={24} aria-label="Name of this print" onInput={(e) => { setName(e.currentTarget.value); touched.current = true; }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} /></label>
      <span class="grow" />
      <Btn class="bar-btn" icon="undo" label="Undo" size={28} sound="back" disabled={!past.current.length} onClick={() => travel(past.current, future.current)} />
      <Btn class="bar-btn" icon="redo" label="Redo" size={28} disabled={!future.current.length} onClick={() => travel(future.current, past.current)} />
      <Btn class="bar-done" icon={wide && layout.value === 'tablet' ? undefined : 'tick'} label={layout.value === 'tablet' ? undefined : 'Keep it'} size={28} sound="confirm" onClick={keep}>{layout.value === 'tablet' && 'Keep it'}</Btn>
    </header>
    <div class="studio-in">
      <div class="desk">
        <Board sheet={sheet} ground={hexOf(ground)} ink={hexOf(colour)} tool={tool} paint={ink} size={size} stamp={stamp} turn={(turn * Math.PI) / 4} version={marks} before={remember} after={() => setMarks((n) => n + 1)} />
      </div>
      <div class="side">
        <section class="card box">{toolRow}{inkRow}<div class="line">{tool !== 'pour' ? size4 : <span class="note grow">Touch a shape to fill it.</span>}</div>{stampRow}</section>
        <section class="card box">
          <div class="shown">
            <div class="on">{kind && seen > 0 ? <Thumb kind={kind} def={s.def.id} look={{ ...look, print: DRAFT }} /> : null}</div>
            <Swatch version={seen} ground={ground} ink={colour} />
          </div>
          <Parts s={local} /><Colours s={local} />
        </section>
        <section class="card box">
          <div class="field"><h3>Mirror</h3><Segments label="Mirror" value={mirror} onPick={setMirror} options={[{ id: 'none', name: 'Off' }, { id: 'sides', name: 'Two' }, { id: 'four', name: 'Four' }, { id: 'spin', name: 'Spin' }]} /></div>
          <div class="field"><h3>Repeat</h3><Segments label="Repeat" value={drop ? 1 : 0} onPick={(v) => { touched.current = true; setDrop(!!v); }} options={[{ id: 0, name: 'In rows' }, { id: 1, name: 'Staggered' }]} /></div>
          <Slider name="Size" low="Tiny" high="Huge" value={Math.log(repeat / REPEAT.min) / Math.log(REPEAT.max / REPEAT.min)} onInput={(v) => { touched.current = true; setRepeat(Math.round(REPEAT.min * (REPEAT.max / REPEAT.min) ** v * 1000) / 1000); }} />
          <div class="line wrap"><Btn class="chip" icon="copy" size={20} onClick={() => setCopying(true)}>Start from a print</Btn><Btn class="chip" icon="bin" size={20} disabled={sheet.blank} onClick={() => { remember(); sheet.clear(); setMarks((n) => n + 1); }}>Clear</Btn></div>
        </section>
      </div>
    </div>
    {ask && <Modal title="Keep this print?" onClose={() => setAsk(false)}><p class="note">It goes in your print drawer, ready for clothes, walls and furniture.</p><div class="line wrap"><Btn class="chip" onClick={close}>Throw it away</Btn><Btn class="chip coral" sound="confirm" onClick={keep}>Keep it</Btn></div></Modal>}
    {copying && <Modal title="Start from a print" onClose={() => setCopying(false)} class="copying"><div class="copies">{[...ownPrints(state.value).reverse(), ...prints.all().filter((p) => !isLocked(state.value, 'print', p))].map((p) => <button type="button" key={p.id} onClick={() => {
      tap('select'); remember(); sheet.px = dotsOf(p.id); sheet.dirty = true; setDrop(!!state.value.prints[p.id]?.drop); setRepeat(Math.min(REPEAT.max, repeatOf(p.id))); setMarks((n) => n + 1); setCopying(false);
    }}><img src={game.services.find('art')?.printImage(p.id, ground, colour, 160)} alt="" /><span>{p.name}</span></button>)}</div></Modal>}
  </div>;
}

/** The cloth by the length, as it comes off the table. */
function Swatch({ ground, ink, version }: { ground: string; ink: string; version: number }) {
  const art = game.services.find('art');
  return <div class="cloth" aria-hidden="true" style={version && art ? { backgroundImage: `url(${art.printImage(DRAFT, ground, ink, 192)})` } : { background: hexOf(ground) }} />;
}

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const paleOf = (ground: string) => `rgb(${rgb(hexOf(ground)).map((v) => Math.round(v + (255 - v) * 0.45)).join()})`;

interface BoardProps { sheet: Sheet; ground: string; ink: string; tool: Tool; paint: Ink; size: number; stamp: string; turn: number; version: number; before: () => void; after: () => void }
/** The square to draw on, with its neighbours faint around it. Drawing over an edge carries on from the other side. */
function Board(props: BoardProps) {
  const ref = useRef<HTMLCanvasElement>(null), now = useRef(props);
  now.current = props;
  useLayoutEffect(() => { props.sheet.dirty = true; }, [props.ground, props.ink, props.version]);
  useEffect(() => {
    const el = ref.current!, c = el.getContext('2d')!, tile = document.createElement('canvas'), t = tile.getContext('2d')!;
    let raf = 0, pens = false, stroke: { id: number; at: [number, number]; r: number; undo: Uint8Array | null } | null = null;

    const draw = () => {
      raf = requestAnimationFrame(draw);
      const { sheet, ground, ink } = now.current, w = Math.round(el.clientWidth * Math.min(2, devicePixelRatio || 1));
      if (!w || (!sheet.dirty && el.width === w)) return;
      if (el.width !== w) el.width = el.height = w;
      sheet.dirty = false;
      const s = smooth(sheet.px, 3, sheet.drop); tile.width = tile.height = s.size;
      const img = t.createImageData(s.size, s.size), d = img.data, g = rgb(ground), k = rgb(ink);
      for (let i = 0, o = 0; i < s.ink.length; i++, o += 4) { const a = s.ink[i] / 255, p = (s.wash[i] / 255) * 0.45; for (let j = 0; j < 3; j++) { const base = g[j] + (255 - g[j]) * p; d[o + j] = base + (k[j] - base) * a; } d[o + 3] = 255; }
      t.putImageData(img, 0, 0);
      const one = w / SPAN, m = one * MARGIN;
      for (let col = -1; col < 2; col++) for (let row = -2; row < 3; row++) c.drawImage(tile, m + col * one, m + row * one + (sheet.drop ? (col * one) / 2 : 0), one + 0.5, one + 0.5);
      c.fillStyle = '#eef4f4a8'; c.beginPath(); c.rect(0, 0, w, w); c.rect(m, m, one, one); c.fill('evenodd');
      c.strokeStyle = '#1d343966'; c.lineWidth = Math.max(1, w / 500); c.setLineDash([w / 90, w / 90]); c.strokeRect(m, m, one, one);
      if (sheet.mirror !== 'none') { c.beginPath(); c.moveTo(w / 2, m); c.lineTo(w / 2, m + one); if (sheet.mirror !== 'sides') { c.moveTo(m, w / 2); c.lineTo(m + one, w / 2); } c.stroke(); }
      c.setLineDash([]);
    };
    const where = (e: PointerEvent): [number, number] => { const b = el.getBoundingClientRect(); return [(((e.clientX - b.left) / b.width) * SPAN - MARGIN) * SIDE, (((e.clientY - b.top) / b.height) * SPAN - MARGIN) * SIDE]; };
    /** A stylus draws finer when it is light on the cloth. Fingers and mice always press the same. */
    const wide = (e: PointerEvent) => BRUSH[now.current.size] * (e.pointerType === 'pen' && e.pressure ? 0.45 + e.pressure * 1.1 : 1);
    const press = (at: [number, number]) => { const { sheet, stamp, size, turn, paint } = now.current; sheet.px = stroke!.undo!.slice(); sheet.stamp(STAMPS.find((p) => p.id === stamp)!.outlines, at, STAMP[size], turn, paint); };
    const down = (e: PointerEvent) => {
      if (e.pointerType === 'pen') pens = true;
      // Once a stylus has been used, a palm resting on the glass must not draw.
      if (stroke || (pens && e.pointerType === 'touch') || e.button > 0) return;
      e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur?.();
      const p = now.current, at = where(e); p.before();
      try { el.setPointerCapture(e.pointerId); } catch { /* the finger has already gone */ }
      stroke = { id: e.pointerId, at, r: wide(e), undo: null };
      if (p.tool === 'pour') p.sheet.fill(at, p.paint);
      else if (p.tool === 'stamp') { stroke.undo = p.sheet.px.slice(); press(at); }
      else p.sheet.line(at, stroke.r, at, stroke.r, p.paint);
    };
    const move = (e: PointerEvent) => {
      if (!stroke || e.pointerId !== stroke.id) return;
      const p = now.current;
      if (p.tool === 'stamp') return press(where(e));
      if (p.tool !== 'brush') return;
      const all = e.getCoalescedEvents?.() ?? [];
      for (const q of all.length ? all : [e]) { const at = where(q), r = wide(q); p.sheet.line(stroke.at, stroke.r, at, r, p.paint); stroke.at = at; stroke.r = r; }
    };
    const up = (e: PointerEvent) => { if (!stroke || e.pointerId !== stroke.id) return; stroke = null; now.current.after(); };
    const on: [string, (e: PointerEvent) => void][] = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up]];
    for (const [k, f] of on) el.addEventListener(k, f as EventListener);
    draw();
    return () => { cancelAnimationFrame(raf); for (const [k, f] of on) el.removeEventListener(k, f as EventListener); };
  }, []);
  useEffect(() => { props.sheet.dirty = true; });
  return <canvas ref={ref} class="board" aria-label="Drawing cloth. Draw with a finger or a stylus." />;
}
