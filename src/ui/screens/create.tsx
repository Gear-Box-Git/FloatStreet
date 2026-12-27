import { signal } from '@preact/signals';
import { useEffect, useRef, useState } from 'preact/hooks';
import { covering, HOUSEFUL } from '@/characters/contracts';
import { FACE_HANDLES } from '@/characters/geom/head';
import { WALKS } from '@/content/people/voices';
import type { Body, ClothingLayer, Resident } from '@/core/types';
import { newId } from '@/core/util';
import { aids, quirks, voices } from '@/data/defs';
import { EYES, PALETTE, SKINS, type Swatch } from '@/data/palette';
import { Btn, Modal, Segments, Slider, Tabs } from '../bits';
import { act, game, mergeKey, mode, onFrame, pushBack, state, tap } from '../ctx';
import { Customiser, pickSlot, Surprise } from '../customiser';
import { anyBeard, anyBody, anyFace, anyHair, anyOutfit, anyQuirks, someone, TINTS } from '../lib/someone';
import { LAYER_NAMES, LAYERS, outfitOf } from '../lib/wardrobe';
import { framePerson, useCover } from '../stage';
import { EditBar, Scroll } from '../tray';
import { dockEdge, useFreshHistory } from './build';
import { OccasionMenu, Pieces, useDayClothes, worn, type Sort } from './dress';

type Tab = 'about' | 'body' | 'face' | 'hair' | 'clothes' | 'aids' | 'quirks';
const TABS: { id: Tab; name: string }[] = [{ id: 'about', name: 'About' }, { id: 'body', name: 'Body' }, { id: 'face', name: 'Face' }, { id: 'hair', name: 'Hair' }, { id: 'clothes', name: 'Clothes' }, { id: 'aids', name: 'Aids' }, { id: 'quirks', name: 'Quirks' }];
const FOCUS = { about: 'scale', body: 'scale', face: 'close', hair: 'face', clothes: 'whole', aids: 'whole', quirks: 'whole' } as const;
const tab = signal<Tab>('about'), hairSort = signal<'hair' | 'beard'>('hair'), layer = signal<ClothingLayer>('top');
/** The part of the face in hand, or last touched. */
const pulling = signal<string | null>(null);

/** People made here can move out again. The ones the story knows by name stay. */
const MADE = 'person', made = (r: Resident) => r.id.startsWith(`${MADE}_`);
/** Someone new moves in as a surprise, and is then made your own. Leaving the screen keeps them. */
export function makeSomeone(): void {
  const s = state.value, r = someone(s, s.player.house, newId(MADE), Math.random), before = s.player.active;
  if (!act('resident.add', { resident: r })) return;
  act('player.active', { resident: r.id }); tab.value = 'about'; game.setMode('create', { resident: r.id, fresh: before });
}
const housemates = (r: Resident) => Object.values(state.value.residents).filter((p) => p.home === r.home).length;
export const roomForMore = (): boolean => Object.values(state.value.residents).filter((r) => r.home === state.value.player.house).length < HOUSEFUL;

export function Create() {
  const s = state.value, r = s.residents[mode.value.args.resident ?? s.player.active] ?? s.residents[s.player.active], fresh = !!mode.value.args.fresh, t = tab.value, ref = useCover<HTMLElement>(dockEdge()), [sure, setSure] = useState(false);
  useFreshHistory(); useDayClothes(r.id);
  useEffect(() => { game.services.find('dressing')?.focus(FOCUS[t]); pulling.value = null; }, [t]);
  // Nothing in the way of the part in hand. A head covering frames the face without hiding it, so it stays on there.
  const veiled = covering(outfitOf(r).hat?.def);
  useEffect(() => { game.services.find('dressing')?.bare(t === 'hair' ? ['hat'] : t === 'face' ? ['glasses', 'scarf', ...(veiled ? [] : ['hat' as const])] : []); }, [t, veiled, r.id]);
  // Going back from somebody half made asks first, so nobody moves in by accident.
  useEffect(() => (fresh ? pushBack(() => setSure(true)) : undefined), [fresh]);
  useFacePull(r);
  const leave = () => { game.store.clearHistory(); game.setMode('live'); framePerson(r.id); };
  const never = () => {
    const before = mode.value.args.fresh; game.setMode('live'); if (!act('resident.remove', { resident: r.id })) return;
    if (state.value.residents[before]) act('player.active', { resident: before }); game.store.clearHistory();
  };
  return <>
    <EditBar icon="person" title={r.name} onDone={leave} done={fresh ? 'Move in' : 'Done'} />
    {t === 'face' && <FaceSpots />}
    <section class="dock panel wardrobe create card" ref={ref} aria-label={`Making ${r.name}`}>
      <div class="line"><Tabs label="What to change" tabs={TABS} value={t} onPick={(id) => { tab.value = id; }} /></div>
      {t === 'clothes' && <div class="when"><OccasionMenu r={r} align="start" /></div>}
      <Scroll reset={`${t}:${t === 'hair' ? hairSort.value : t === 'clothes' ? layer.value : ''}`}>
        {t === 'about' ? <About r={r} fresh={fresh} onGoodbye={fresh || (made(r) && housemates(r) > 1) ? () => setSure(true) : undefined} /> : t === 'body' ? <BodyTab r={r} /> : t === 'face' ? <FaceTab r={r} /> : t === 'hair' ? <HairTab r={r} /> : t === 'clothes' ? <ClothesTab r={r} /> : t === 'aids' ? <AidsTab r={r} /> : <QuirksTab r={r} />}
      </Scroll>
    </section>
    {sure && <Modal title={`Say goodbye to ${r.name}?`} onClose={() => setSure(false)}><p>{fresh ? 'They won’t move in, and what you made here is not kept.' : 'They’ll pack a bag and leave the harbour for good. This can’t be undone.'}</p><div class="line"><Btn class="chip" onClick={() => setSure(false)}>{fresh ? 'Keep making them' : 'Keep them here'}</Btn><Btn class="chip coral" onClick={never}>Say goodbye</Btn></div></Modal>}
  </>;
}
const about = (r: Resident, patch: Parameters<typeof act<'resident.about'>>[1]['patch'], what: string) => act('resident.about', { resident: r.id, patch }, mergeKey(`about:${what}`));
const body = (r: Resident, patch: Partial<Body>, what: string) => act('resident.body', { resident: r.id, patch }, mergeKey(`body:${what}`));

/** One row of colours. The Customiser's own row is for things with three parts. */
function Row({ label, of, now, onPick }: { label: string; of: Swatch[]; now: string; onPick: (id: string) => void }) {
  return <div class="field"><h3>{label}</h3><div class="swatches" role="radiogroup" aria-label={label}>{of.map((c) => <button type="button" key={c.id} role="radio" class="swatch" aria-checked={c.id === now} aria-label={c.name} title={c.name} onClick={() => { tap('select'); onPick(c.id); }}><i style={{ background: c.hex }} /></button>)}</div></div>;
}
const Dice = ({ onClick, name = 'Surprise me' }: { onClick: () => void; name?: string }) => <Btn icon="dice" class="chip wash" onClick={onClick}>{name}</Btn>;

/* ---------- The tabs ---------- */
const PRONOUNS: { id: Resident['pronouns']; name: string }[] = [{ id: 'she', name: 'She' }, { id: 'he', name: 'He' }, { id: 'they', name: 'They' }];
function About({ r, fresh, onGoodbye }: { r: Resident; fresh: boolean; onGoodbye?: () => void }) {
  // One undo for the whole name, however many letters it took.
  const [name, setName] = useState(r.name), spoken = useRef(0), typing = useRef('name');
  useEffect(() => { if (name.trim() !== r.name) setName(r.name); }, [r.name]);
  const say = (voice = r.voice, pitch = r.voicePitch) => { if (performance.now() - spoken.current < 450) return; spoken.current = performance.now(); game.services.find('audio')?.speak(voice, pitch, `Hello. I’m ${r.name}.`, 'happy'); };
  const all = () => {
    const n = someone(state.value, r.home, r.id, Math.random), m = mergeKey('someone'), it = { resident: r.id };
    act('resident.body', { ...it, patch: n.body }, m); act('resident.hair', { ...it, hair: n.hair, beard: n.beard ?? null }, m); act('resident.aid', { ...it, aids: n.aids }, m); act('resident.outfits', { ...it, outfits: n.outfits }, m);
    act('resident.about', { ...it, patch: { name: n.name, pronouns: n.pronouns, voice: n.voice, voicePitch: n.voicePitch, walk: n.walk, quirks: n.quirks, tint: n.tint } }, m);
  };
  return <>
    <label class="field name"><h3>Name</h3><input value={name} maxLength={24} autocomplete="off" spellcheck={false} enterkeyhint="done" onFocus={() => { typing.current = `name:${performance.now()}`; }} onInput={(e) => { const v = e.currentTarget.value; setName(v); if (v.trim()) act('resident.about', { resident: r.id, patch: { name: v } }, typing.current); }} onBlur={() => setName(r.name)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} /></label>
    {(fresh || onGoodbye) && <div class="line">{fresh && <Dice name="Try somebody else" onClick={all} />}{onGoodbye && <Btn class="chip" onClick={onGoodbye}>{fresh ? 'Never mind' : 'Move out'}</Btn>}</div>}
    <Segments label="Pronouns" value={r.pronouns} options={PRONOUNS} onPick={(pronouns) => about(r, { pronouns }, 'pronouns')} />
    <div class="field"><h3>Voice</h3><div class="choices" role="radiogroup" aria-label="Voice">{voices.all().map((v) => <button type="button" key={v.id} role="radio" class="chip" aria-checked={v.id === r.voice} onClick={() => { about(r, { voice: v.id }, 'voice'); say(v.id); }}>{v.name}</button>)}</div></div>
    <Slider name="Pitch" low="Low" high="High" value={r.voicePitch} onInput={(v) => { about(r, { voicePitch: v }, 'pitch'); say(r.voice, v); }} />
    <div class="field"><h3>Walk</h3><Segments label="Walk" value={r.walk} options={WALKS} onPick={(walk) => { about(r, { walk }, 'walk'); game.services.find('dressing')?.stroll(3.2); }} /></div>
    <Row label="Portrait colour" of={PALETTE.filter((p) => TINTS.includes(p.id))} now={r.tint} onPick={(tint) => about(r, { tint }, 'tint')} />
  </>;
}

const AGES: { id: Body['age']; name: string }[] = [{ id: 'child', name: 'Child' }, { id: 'teen', name: 'Teen' }, { id: 'adult', name: 'Adult' }, { id: 'elder', name: 'Elder' }];
const SHAPE: [keyof Body & ('height' | 'weight' | 'muscle' | 'shoulders' | 'chest' | 'hips'), string, string, string][] = [['height', 'Height', 'Shorter', 'Taller'], ['weight', 'Build', 'Slighter', 'Fuller'], ['muscle', 'Muscle', 'Softer', 'Stronger'], ['shoulders', 'Shoulders', 'Narrower', 'Broader'], ['chest', 'Chest', 'Flatter', 'Fuller'], ['hips', 'Hips', 'Narrower', 'Wider']];
function BodyTab({ r }: { r: Resident }) {
  const b = r.body;
  return <>
    <Segments label="Age" value={b.age} options={AGES} onPick={(age) => body(r, { age }, 'age')} />
    <Row label="Skin" of={SKINS} now={b.skin} onPick={(skin) => body(r, { skin }, 'skin')} />
    <div class="sliders">{SHAPE.map(([id, name, low, high]) => <Slider key={id} name={name} low={low} high={high} value={b[id]} onInput={(v) => body(r, { [id]: v }, id)} />)}</div>
    <Dice onClick={() => { const { eyes: _e, freckles: _f, ...rest } = anyBody(Math.random); body(r, rest, 'surprise'); }} />
  </>;
}

const PARTS: { name: string; ids: string[] }[] = [
  { name: 'Eyes and brows', ids: ['eyeSize', 'eyeGap', 'eyeTilt', 'brow', 'browWeight'] }, { name: 'Nose', ids: ['noseLength', 'noseWidth', 'noseBridge'] },
  { name: 'Mouth and chin', ids: ['lips', 'mouth', 'chin', 'chinDepth'] }, { name: 'Shape', ids: ['jaw', 'cheeks', 'ears'] },
];
function FaceTab({ r }: { r: Resident }) {
  return <>
    <p class="note">Pull the face with a finger, or use the sliders. Drag beside it to turn them, and pull the nose and chin forward from the side.</p>
    <Row label="Eyes" of={EYES} now={r.body.eyes} onPick={(eyes) => body(r, { eyes }, 'eyes')} />
    <Slider name="Freckles" low="None" high="Lots" value={r.body.freckles} onInput={(freckles) => body(r, { freckles }, 'freckles')} />
    {PARTS.map((p) => <div class="field" key={p.name}><h3>{p.name}</h3><div class="sliders">{p.ids.map((id) => <Slider key={id} name={FACE_HANDLES.find((h) => h.id === id)!.name} value={r.body.face[id] ?? 0.5} onInput={(v) => { pulling.value = id; body(r, { face: { [id]: v } }, id); }} />)}</div></div>)}
    <Dice onClick={() => body(r, { face: anyFace(Math.random) }, 'surprise')} />
  </>;
}

function HairTab({ r }: { r: Resident }) {
  const k = hairSort.value, of = worn(r, k);
  return <>
    <Segments label="Hair or beard" value={k} options={[{ id: 'hair', name: 'Hair' }, { id: 'beard', name: 'Beard' }]} onPick={(v) => { hairSort.value = v; }} />
    <Strip r={r} sort={k} />
    {of && <Customiser of={of} order={['shape', 'parts', 'colours']} />}
    <Dice onClick={() => {
      const s = state.value, m = mergeKey('hair:surprise'); if (k === 'beard') { act('resident.hair', { resident: r.id, beard: anyBeard(s, (r.beard ?? r.hair).look, Math.random) }, m); return; }
      // A beard they have keeps its shape and takes the new colour, or it would look borrowed.
      const { hair } = anyHair(s, r.body.age, Math.random), [a, b] = hair.look.c, beard = r.beard && { ...r.beard, look: { ...r.beard.look, c: [a, b, r.beard.look.c[2]] as typeof hair.look.c } };
      act('resident.hair', { resident: r.id, hair, ...(beard ? { beard } : {}) }, m);
    }} />
  </>;
}

const SHELVES: ClothingLayer[] = [...LAYERS.outfit, ...LAYERS.shoes, ...LAYERS.hat, ...LAYERS.extras];
function ClothesTab({ r }: { r: Resident }) {
  const k = layer.value, of = worn(r, k);
  return <>
    <Tabs label="Sort of clothes" tabs={SHELVES.map((id) => ({ id, name: LAYER_NAMES[id] }))} value={k} onPick={(id) => { layer.value = id; }} />
    <Strip r={r} sort={k} />
    {of && <><Customiser of={of} order={['shape', 'prints', 'parts', 'colours']} /><Surprise s={of} wide /></>}
    <Dice name="A whole new outfit" onClick={() => wearAll(r, anyOutfit(state.value, Math.random), mergeKey('outfit:surprise'))} />
  </>;
}
function wearAll(r: Resident, outfit: NonNullable<Resident['outfits']['everyday']>, m: string): void {
  const it = { resident: r.id, occasion: r.wearing };
  for (const l of SHELVES) if (!outfit[l]) act('resident.wear', { ...it, layer: l, piece: null }, m);
  for (const l of SHELVES) if (outfit[l]) act('resident.wear', { ...it, layer: l, piece: outfit[l]! }, m);
}

function AidsTab({ r }: { r: Resident }) {
  const mine = r.aids.map((a) => ({ a, def: aids.find(a.def) })).filter((x) => x.def);
  return <>
    <Strip r={r} sort="aid" />
    {mine.length === 0 && <p class="note">Wheelchairs, sticks and hearing aids take any colours you like, and go with everything else.</p>}
    {mine.map(({ a, def }) => <div class="field" key={a.def}><h3>{def!.name}</h3><Customiser of={{ key: `${r.id}:${a.def}`, def: def!, look: a.look, onLook: (look, m) => void act('resident.aid', { resident: r.id, aids: r.aids.map((x) => (x === a ? { ...a, look } : x)) }, m) }} order={['parts', 'colours']} /></div>)}
  </>;
}

function QuirksTab({ r }: { r: Resident }) {
  // Always three: a new one takes the place of the one chosen longest ago.
  const pick = (id: string) => { if (!r.quirks.includes(id)) about(r, { quirks: [...r.quirks.slice(-2), id] }, 'quirks'); };
  return <>
    <p class="note">Everyone has three. Choosing another swaps out the oldest.</p>
    <div class="choices" aria-label="Chosen">{r.quirks.map((q) => <span class="chip" key={q}><span class="fit">{quirks.find(q)?.name}</span></span>)}</div>
    <div class="quirk-list" role="group" aria-label="Quirks">{quirks.all().map((q) => <button type="button" key={q.id} aria-pressed={r.quirks.includes(q.id)} onClick={() => { tap('select'); pick(q.id); }}><b>{q.name}</b><small>{q.text}</small></button>)}</div>
    <Dice onClick={() => about(r, { quirks: anyQuirks(Math.random) }, 'quirks')} />
  </>;
}

const Strip = ({ r, sort }: { r: Resident; sort: Sort }) => <div class={`tiles strip small ${sort === 'aid' ? 'aid' : ''}`}><Pieces r={r} sort={sort} /></div>;

/* ---------- Pulling the face ---------- */
/** Drag a part of the face to shape it; drag anywhere else to turn them; tap clothes or hair to change them. */
function useFacePull(r: Resident): void {
  const who = useRef(r); who.current = r;
  useEffect(() => {
    let x = 0, y = 0, near: { id: string; pull: [number, number]; far: number }[] = [], tall = 1, held: { id: string; pull: [number, number]; reach: number; from: number } | null = null, turning = false;
    const stage = () => game.services.find('dressing');
    return game.services.find('world')?.addGestures({
      priority: 10,
      down: (p) => {
        x = p.x; y = p.y; held = null; turning = tab.value !== 'face'; near = [];
        if (turning) return true;
        const f = stage()?.face(); tall = f?.tall || 1;
        near = (f?.spots ?? []).map((q) => ({ ...q, far: Math.hypot(q.x - x, q.y - y) / tall })).filter((q) => q.far < 0.13);
        turning = !near.length; return true;
      },
      move: (p) => {
        const dx = p.x - x, dy = y - p.y;
        if (turning) { stage()?.turn(dx * 0.011); x = p.x; return; }
        if (!held) {
          const l = Math.hypot(dx, dy); if (l < 5) return;
          // Several parts share a spot, such as chin length and chin forward. The way the finger sets off says which.
          // Only the nearest may be a little way off; a neighbour has to be under the finger.
          const close = Math.min(...near.map((q) => q.far)), [best] = near.map((q) => { const reach = Math.hypot(...q.pull), along = Math.abs(q.pull[0] * dx + q.pull[1] * dy) / l / reach; return { q, reach, along, score: along - q.far * 7 }; }).filter((b) => b.along > 0.6 && (b.q.far === close || b.score > 0.35)).sort((a, b) => b.score - a.score);
          // Nothing here goes that way, so they meant to turn the head.
          if (!best) { turning = true; return; }
          const { q, reach } = best; held = { id: q.id, pull: q.pull, reach, from: who.current.body.face[q.id] ?? 0.5 }; pulling.value = q.id; tap('select');
        }
        const v = held.from + (held.pull[0] * dx + held.pull[1] * dy) / (held.reach ** 2 * tall * 0.32);
        body(who.current, { face: { [held.id]: Math.round(Math.max(0, Math.min(1, v)) * 100) / 100 } }, held.id);
      },
      up: () => { held = null; }, cancel: () => { held = null; },
      tap: (p) => {
        if (tab.value === 'face') return true;
        const hit = stage()?.pick(p.x, p.y); if (!hit) return true;
        if (hit.layer === 'skin') tab.value = 'body';
        else if (hit.layer === 'hair' || hit.layer === 'beard') { hairSort.value = hit.layer; tab.value = 'hair'; pickSlot(`${who.current.id}:${hit.layer}`, hit.slot); }
        else { layer.value = hit.layer; tab.value = 'clothes'; pickSlot(`${who.current.id}:${hit.layer}`, hit.slot); }
        return true;
      },
    });
  }, [r.id]);
}
/** A dot on each part that can be pulled, and the name of the one in hand. They follow the head. */
function FaceSpots() {
  const box = useRef<HTMLDivElement>(null), now = pulling.value;
  useEffect(() => {
    const follow = () => {
      const el = box.current, f = game.services.find('dressing')?.face(); if (!el || !f) return;
      const dots = el.querySelectorAll<HTMLElement>('i'), tag = el.querySelector<HTMLElement>('b')!; let named = false;
      dots.forEach((d, i) => { const s = f.spots[i]; d.hidden = !s; if (!s) return; d.style.transform = `translate(${s.x}px,${s.y}px)`; const on = s.id === pulling.value; d.classList.toggle('on', on); if (on && !named) { named = true; tag.style.transform = `translate(${s.x}px,${s.y}px) translate(-50%,-52px)`; } });
      tag.hidden = !named;
    };
    onFrame.add(follow); follow(); return () => void onFrame.delete(follow);
  }, []);
  return <div class="face-spots" ref={box} aria-hidden="true">{Array.from({ length: FACE_HANDLES.length * 2 }, (_, i) => <i key={i} hidden />)}<b class="card" hidden>{FACE_HANDLES.find((h) => h.id === now)?.name}</b></div>;
}
