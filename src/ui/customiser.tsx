import { signal } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import { useRef, useState } from 'preact/hooks';
import type { Look } from '@/core/types';
import { newId } from '@/core/util';
import { prints as printRegistry, shapeOf, type Customisable } from '@/data/defs';
import { HAIR_COLOURS, hexOf, PALETTE, QUICK_COLOURS, type Swatch } from '@/data/palette';
import { Btn, Modal, Slider } from './bits';
import { act, game, mergeKey, state, tap, toast } from './ctx';
import { Icon } from './icons';
import { applyRecipe, hexToHsl, hslToHex, recipeName, sameLook, surprise, withColour, withPrint, withShape } from './lib/customise';
import { isLocked } from './lib/words';

/** What is being customised: enough to draw the controls and send back a new look. */
export interface Subject { key: string; def: Customisable; look: Look; hair?: boolean; onLook: (look: Look, merge: string) => void }
type Slot = 0 | 1 | 2;
/** The chosen part. Falls back to the first when something else is selected. */
const chosen = signal<{ key: string; slot: Slot }>({ key: '', slot: 0 });
export const slotOf = (key: string): Slot => (chosen.value.key === key ? chosen.value.slot : 0);
export const pickSlot = (key: string, slot: Slot): void => { chosen.value = { key, slot }; };

export type Section = 'parts' | 'colours' | 'prints' | 'shape' | 'recipes';
/**
 * The one panel body used for sofas, walls, roofs, ramps, hair and clothes. The order of the
 * sections is up to the screen, because furniture leads with colour and clothing with cut.
 */
export function Customiser({ of: s, order, slots = {} }: { of: Subject; order: (Section | 'tiles')[]; slots?: { tiles?: ComponentChildren } }) {
  const draw: Record<Section | 'tiles', () => ComponentChildren> = {
    parts: () => <Parts s={s} />, colours: () => <Colours s={s} />, prints: () => s.def.printable && <Prints s={s} />,
    shape: () => !!s.def.sliders?.length && <div class="sliders">{s.def.sliders.map((d) => <Slider key={d.id} name={d.name} low={d.low} high={d.high} value={shapeOf(s.def, s.look, d.id)} onInput={(v) => s.onLook(withShape(s.look, d.id, v), mergeKey(`${s.key}:${d.id}`))} />)}</div>,
    recipes: () => <Recipes s={s} />, tiles: () => slots.tiles,
  };
  return <div class="customiser">{order.map((o) => <Part key={o}>{draw[o]()}</Part>)}</div>;
}
const Part = ({ children }: { children: ComponentChildren }) => <>{children}</>;

function Parts({ s }: { s: Subject }) {
  const slot = slotOf(s.key);
  // Some pieces use one colour throughout and name every slot the same.
  const shown = s.def.parts.map((name, i) => ({ name, i: i as Slot })).filter((p, i, all) => all.findIndex((q) => q.name === p.name) === i);
  return <div class="parts" role="radiogroup" aria-label="Which part to colour">
    {shown.map(({ name, i }) => <button type="button" key={i} role="radio" aria-checked={slot === i} class="chip part" onClick={() => { tap('select'); pickSlot(s.key, i); }}>
      <span class="dot" style={{ background: hexOf(s.look.c[i]) }} /><span class="fit">{name}</span></button>)}
  </div>;
}

const Dot = ({ c, on, onPick }: { c: Swatch; on: boolean; onPick: () => void }) =>
  <button type="button" role="radio" aria-checked={on} aria-label={c.name} title={c.name} data-colour={c.id} class="swatch" onClick={(e) => { if (e.detail === 0) onPick(); }}><i style={{ background: c.hex }} /></button>;

/** Swatches answer the moment they are touched, and sliding across them paints as you go. */
function useSwatchDrag(pick: (id: string) => void) {
  const last = useRef('');
  const at = (e: PointerEvent) => {
    const id = (document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-colour]') as HTMLElement | null)?.dataset.colour;
    if (id && id !== last.current) { last.current = id; tap('select'); pick(id); }
  };
  return {
    onPointerDown: (e: PointerEvent) => { last.current = ''; (e.target as Element).releasePointerCapture?.(e.pointerId); at(e); },
    onPointerMove: (e: PointerEvent) => { if (e.buttons || e.pointerType === 'touch') at(e); },
  };
}

function Colours({ s }: { s: Subject }) {
  const [more, setMore] = useState(false), slot = slotOf(s.key), now = s.look.c[slot];
  const quick = s.hair ? [...HAIR_COLOURS, PALETTE.find((p) => p.id === 'plum')!] : QUICK_COLOURS;
  const pick = (id: string) => s.onLook(withColour(s.look, slot, id), mergeKey(`${s.key}:c${slot}`));
  const drag = useSwatchDrag(pick), elsewhere = !quick.some((q) => q.id === now);
  return <>
    <div class="swatches" role="radiogroup" aria-label={`Colour for ${s.def.parts[slot].toLowerCase()}`} {...drag}>
      {quick.map((c) => <Dot key={c.id} c={c} on={c.id === now} onPick={() => pick(c.id)} />)}
      <button type="button" class={`swatch more ${elsewhere ? 'on' : ''}`} aria-label="More colours" title="More colours" onClick={() => { tap(); setMore(true); }}><i style={elsewhere ? { background: hexOf(now) } : {}}><Icon name="plus" size={16} /></i></button>
    </div>
    {more && <MoreColours title={s.def.parts[slot]} now={now} pick={pick} onClose={() => setMore(false)} />}
  </>;
}

function MoreColours({ title, now, pick, onClose }: { title: string; now: string; pick: (id: string) => void; onClose: () => void }) {
  const [hsl, setHsl] = useState(() => hexToHsl(hexOf(now))), drag = useSwatchDrag((id) => { pick(id); setHsl(hexToHsl(hexOf(id))); });
  const mix = (i: 0 | 1 | 2, v: number) => { const n = [...hsl] as typeof hsl; n[i] = v; setHsl(n); pick(hslToHex(...n)); };
  const [h, st, l] = hsl, hue = Array.from({ length: 7 }, (_, i) => hslToHex(i / 6 % 1, 0.65, 0.55)).join();
  return <Modal title={title} onClose={onClose} class="colours">
    <div class="palette" role="radiogroup" aria-label="All forty colours" {...drag}>{PALETTE.map((c) => <Dot key={c.id} c={c} on={c.id === now} onPick={() => pick(c.id)} />)}</div>
    <div class="mixer"><h3>Mix your own</h3><span class="mixed" style={{ background: hexOf(now) }} />
      <div class="sliders">
        <Slider name="Hue" value={h} onInput={(v) => mix(0, v)} ground={`linear-gradient(90deg,${hue})`} />
        <Slider name="Strength" value={st} onInput={(v) => mix(1, v)} ground={`linear-gradient(90deg,${hslToHex(h, 0, l)},${hslToHex(h, 1, l)})`} />
        <Slider name="Light" value={l} onInput={(v) => mix(2, v)} ground={`linear-gradient(90deg,#111,${hslToHex(h, st, 0.5)},#fff)`} />
      </div></div>
  </Modal>;
}

function Prints({ s }: { s: Subject }) {
  const art = game.services.find('art'), all = [...printRegistry.all().filter((p) => !isLocked(state.value, 'print', p)), ...drawings(state.value.prints)];
  if (!all.length) return null;
  const ink = s.look.c[s.def.printSlot ?? 1], set = (id: string | null) => { tap('select'); s.onLook(withPrint(s.look, id), mergeKey(`${s.key}:print`)); };
  return <div class="prints strip" role="radiogroup" aria-label="Print">
    <button type="button" role="radio" aria-checked={!s.look.print} aria-label="Plain" title="Plain" style={{ background: hexOf(s.look.c[0]) }} onClick={() => set(null)} />
    {all.map((p) => <button type="button" key={p.id} role="radio" aria-checked={s.look.print === p.id} aria-label={p.name} title={p.name} onClick={() => set(p.id)}
      style={art ? { backgroundImage: `url(${art.printImage(p.id, s.look.c[0], ink, 96)})` } : { background: hexOf(ink) }} />)}
  </div>;
}

/** Prints the player drew, after the ones that came with the game. */
const drawings = (own: Readonly<Record<string, unknown>>): { id: string; name: string }[] => Object.keys(own).filter((id) => !printRegistry.has(id)).map((id, i) => ({ id, name: `Drawn by hand, ${i + 1}` }));

function Recipes({ s }: { s: Subject }) {
  const all = Object.values(state.value.recipes), [tidy, setTidy] = useState(false);
  const save = () => {
    const name = recipeName(s.look, all.map((r) => r.name)), st = state.value;
    if (act('recipe.save', { recipe: { id: newId('recipe'), name, look: { ...s.look, shape: {} }, maker: st.player.name, createdDay: st.clock.day } })) toast(`Saved “${name}”. Use it on anything.`, 'recipe');
  };
  return <div class="recipes">
    <div class="line"><h3>Recipes</h3>{all.length > 0 && <Btn class="link" onClick={() => setTidy(!tidy)}>{tidy ? 'Finished' : 'Tidy up'}</Btn>}</div>
    <div class="strip">
      <Btn class="chip recipe" icon="plus" size={18} onClick={save}>Save these colours</Btn>
      {all.map((r) => <Btn key={r.id} class="chip recipe" aria-pressed={sameLook(r.look, s.look)} aria-label={tidy ? `Remove ${r.name}` : r.name} onClick={() => (tidy ? void act('recipe.remove', { id: r.id }) : s.onLook(applyRecipe(s.def, s.look, r), mergeKey(`${s.key}:recipe`)))}>
        <span class="trio">{r.look.c.map((c, i) => <i key={i} style={{ background: hexOf(c) }} />)}</span>{r.name}{tidy && <Icon name="close" size={16} />}</Btn>)}
    </div>
  </div>;
}

/** The dice. Always there, always undoable. */
export const Surprise = ({ s, wide }: { s: Subject; wide?: boolean }) =>
  <Btn icon="dice" class={wide ? 'chip wash' : 'round wash'} label={wide ? undefined : 'Surprise me'} onClick={() => s.onLook(surprise(s.def, s.look, printRegistry.all().filter((p) => !isLocked(state.value, 'print', p)).map((p) => p.id), Math.random), mergeKey(`${s.key}:surprise`))}>{wide && 'Surprise me'}</Btn>;
