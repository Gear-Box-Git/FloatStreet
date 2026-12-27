import { signal } from '@preact/signals';
import { useEffect } from 'preact/hooks';
import type { ClothingLayer, Look, Occasion, Resident, WornPiece } from '@/core/types';
import { aids, clothing, cloneLook, hairs, type Customisable } from '@/data/defs';
import { Menu, Segments, Tabs, Thumb } from '../bits';
import { act, game, mergeKey, mode, state } from '../ctx';
import { Customiser, pickSlot, Surprise, type Subject } from '../customiser';
import { Icon } from '../icons';
import { isLocked } from '../lib/words';
import { dye, LAYER_NAMES, LAYERS, newCut, OPTIONAL, outfitOf, shelf, startOutfit, wearSteps, type DressTab } from '../lib/wardrobe';
import { useCover } from '../stage';
import { EditBar, FavourNote, MenuRow, Scroll, Tile } from '../tray';
import { dockEdge, useFreshHistory } from './build';

const TABS: { id: DressTab; name: string }[] = [{ id: 'hair', name: 'Hair' }, { id: 'hat', name: 'Hat' }, { id: 'outfit', name: 'Outfit' }, { id: 'shoes', name: 'Shoes' }, { id: 'extras', name: 'Extras' }];
const FOCUS: Record<DressTab, 'whole' | 'face' | 'top' | 'feet'> = { hair: 'face', hat: 'face', outfit: 'whole', shoes: 'feet', extras: 'face' };
export type Sort = ClothingLayer | 'hair' | 'beard' | 'aid';
const SORT_NAMES: Record<'hair' | 'beard' | 'aid', string> = { hair: 'Hair', beard: 'Beard', aid: 'Aids' };
export const OCCASIONS: Record<Occasion, { name: string; icon: string; /** When they put it on by themselves. */ when: string }> = { everyday: { name: 'Everyday', icon: 'sun', when: 'Most days' }, work: { name: 'Work', icon: 'hammer', when: 'On a shift' }, party: { name: 'Party', icon: 'star', when: 'Lantern Night' }, swim: { name: 'Swim', icon: 'shell', when: 'For a dip, or when you choose' }, sleep: { name: 'Sleep', icon: 'moon', when: 'In bed' }, cold: { name: 'Cold days', icon: 'scarf', when: 'When you choose' } };

const tab = signal<DressTab>('outfit');
/** The sort of piece in view on each tab, for example dresses on the outfit tab. */
const sort = signal<Partial<Record<DressTab, Sort>>>({});

export function Dress() {
  const s = state.value, r = s.residents[mode.value.args.resident ?? s.player.active] ?? s.residents[s.player.active], stage = game.services.find('dressing'), t = tab.value, ref = useCover<HTMLElement>(dockEdge());
  useFreshHistory(); useDayClothes(r.id);
  useEffect(() => { stage?.focus(FOCUS[t]); stage?.bare(t === 'hair' ? ['hat'] : []); }, [t, r.id]);
  useEffect(() => { sort.value = {}; tab.value = TABS.find((q) => q.id === mode.value.args.tab)?.id ?? 'outfit'; }, [r.id]);
  // Drag the picture to turn them; tap a piece to open its colours.
  useEffect(() => {
    let x = 0;
    return game.services.find('world')?.addGestures({
      priority: 10, down: (p) => { x = p.x; return true; }, move: (p) => { game.services.find('dressing')?.turn((p.x - x) * 0.011); x = p.x; },
      tap: (p) => {
        const hit = game.services.find('dressing')?.pick(p.x, p.y);
        if (!hit || hit.layer === 'skin') return true;
        const to = hit.layer === 'hair' || hit.layer === 'beard' ? 'hair' : TABS.find((q) => q.id !== 'hair' && LAYERS[q.id as 'hat'].includes(hit.layer as ClothingLayer))!.id;
        tab.value = to; sort.value = { ...sort.value, [to]: hit.layer }; pickSlot(`${r.id}:${hit.layer}`, hit.slot);
        return true;
      },
    });
  }, [r.id]);
  const o = outfitOf(r), sorts: Sort[] = t === 'hair' ? ['hair', ...(hairs.all().some((h) => h.kind === 'beard') ? ['beard' as const] : [])] : [...LAYERS[t].filter((l) => clothing.all().some((c) => c.layer === l)), ...(t === 'extras' && aids.all().length ? ['aid' as const] : [])];
  const now = sorts.includes(sort.value[t]!) ? sort.value[t]! : sorts.find((l) => l in o) ?? sorts[0], subject = now && worn(r, now);
  const leave = () => { game.store.clearHistory(); game.setMode('live'); };
  return <>
    <EditBar icon="tee" title={r.name} onDone={leave} menu={(close) => Object.values(s.residents).filter((p) => p.home === s.player.house).map((p) => <MenuRow key={p.id} name={p.name} on={p.id === r.id} onClick={() => { game.setMode('dress', { resident: p.id }); close(); }} />)} />
    <FavourNote low />
    <div class="occasion"><OccasionMenu r={r} /></div>
    <section class="dock panel wardrobe card" ref={ref} aria-label="Wardrobe">
      <div class="line"><Tabs label="Wardrobe" tabs={TABS} value={t} onPick={(id) => { tab.value = id; }} /></div>
      <Scroll reset={`${r.id}:${t}:${now}:${r.wearing}`}>
        {sorts.length > 1 && <div class="line">
          <Segments label="Sort of piece" value={now} onPick={(v) => { sort.value = { ...sort.value, [t]: v }; }} options={sorts.map((l) => ({ id: l, name: l in SORT_NAMES ? SORT_NAMES[l as 'hair'] : LAYER_NAMES[l as ClothingLayer] }))} />
        </div>}
        {now ? <div class="tiles strip small"><Pieces r={r} sort={now} /></div> : <p class="note">Nothing on this shelf yet.</p>}
        {subject && <><Customiser of={subject} order={['shape', 'prints', 'parts', 'colours', 'recipes']} /><Surprise s={subject} wide /></>}
      </Scroll>
    </section>
  </>;
}

/** Pyjamas can be designed at noon, but nobody at home stays in them. However the screen is left, they put back on what they usually wear. */
export function useDayClothes(id: string): void {
  useEffect(() => () => { const s = state.value, r = s.residents[id]; if (r?.wearing === 'sleep' && s.houses[r.home]?.owner === 'player' && game.actors.get(id)?.anim !== 'sleep') act('resident.occasion', { resident: id, occasion: 'everyday' }); }, [id]);
}
/** Which outfit is being put together, and when they wear it. */
export function OccasionMenu({ r, align = 'centre' }: { r: Resident; align?: 'start' | 'centre' }) {
  return <Menu class="chip card" label={`Dressed for ${OCCASIONS[r.wearing].name.toLowerCase()}. Change`} align={align} trigger={<><Icon name={OCCASIONS[r.wearing].icon} size={18} />{OCCASIONS[r.wearing].name}<Icon name="down" size={16} /></>}>
      {(close) => (Object.keys(OCCASIONS) as Occasion[]).map((k) => <MenuRow key={k} icon={OCCASIONS[k].icon} name={OCCASIONS[k].name} note={OCCASIONS[k].when} on={k === r.wearing} onClick={() => { changeOccasion(r, k); close(); }} />)}</Menu>;
}

/** The piece being worn of this sort, in the Customiser's terms. */
export function worn(r: Resident, sort: Sort): Subject | null {
  const make = (def: Customisable | undefined, look: Look | undefined, onLook: Subject['onLook'], hair?: boolean): Subject | null => (def && look ? { key: `${r.id}:${sort}`, def, look, hair, onLook } : null);
  if (sort === 'hair') return make(hairs.find(r.hair.def), r.hair.look, (look, m) => void act('resident.hair', { resident: r.id, hair: { ...r.hair, look: dye(r.hair.look, look) } }, m), true);
  if (sort === 'beard') return make(r.beard && hairs.find(r.beard.def), r.beard?.look, (look, m) => void act('resident.hair', { resident: r.id, beard: { ...r.beard!, look: dye(r.beard!.look, look) } }, m), true);
  if (sort === 'aid') return make(r.aids[0] && aids.find(r.aids[0].def), r.aids[0]?.look, (look, m) => void act('resident.aid', { resident: r.id, aids: r.aids.map((a, i) => (i ? a : { ...a, look })) }, m));
  const o = outfitOf(r), w = o[sort];
  // What they already have on is offered too, scarf first, so it is easy to make things go together.
  const match = [o.scarf, ...Object.values(o)].filter((p) => p && p !== w).flatMap((p) => p!.look.c);
  const of = make(w && clothing.find(w.def), w?.look, (look, m) => void act('resident.wear', { resident: r.id, occasion: r.wearing, layer: sort, piece: { ...w!, look } }, m));
  return of && { ...of, match };
}

export function Pieces({ r, sort: k }: { r: Resident; sort: Sort }) {
  const s = state.value, none = (on: boolean, clear: () => void) => <Tile name="None" on={on} picture={<span class="none"><Icon name="close" size={26} /></span>} onPick={clear} />;
  if (k === 'hair' || k === 'beard') {
    const mine = k === 'hair' ? r.hair : r.beard;
    return <>{k === 'beard' && none(!mine, () => void act('resident.hair', { resident: r.id, beard: null }))}{hairs.all().filter((h) => h.kind === k).map((h) => {
      const look = newCut(h, (mine ?? r.hair).look);
      return <Tile key={h.id} name={h.name} on={mine?.def === h.id} locked={isLocked(s, k, h) ? h.locked : undefined} picture={<Thumb kind={k} def={h.id} look={mine?.def === h.id ? mine.look : look} />} onPick={() => void act('resident.hair', { resident: r.id, [k]: { def: h.id, look } })} />;
    })}</>;
  }
  if (k === 'aid') return <>{none(!r.aids.length, () => void act('resident.aid', { resident: r.id, aids: [] }))}{aids.all().map((a) => {
    const mine = r.aids.find((x) => x.def === a.id);
    return <Tile key={a.id} name={a.name} on={!!mine} picture={<Thumb kind={a.kind} def={a.id} look={mine?.look ?? a.look} />} onPick={() => void act('resident.aid', { resident: r.id, aids: mine ? r.aids.filter((x) => x !== mine) : [{ def: a.id, look: cloneLook(a.look) }, ...r.aids.filter((x) => aids.find(x.def)?.kind !== a.kind)] })} />;
  })}</>;
  const o = outfitOf(r), mine = o[k];
  return <>{OPTIONAL.includes(k) && none(!mine, () => void act('resident.wear', { resident: r.id, occasion: r.wearing, layer: k, piece: null }))}{shelf(k, r.wearing).map((c) =>
    <Tile key={c.id} name={c.name} on={mine?.def === c.id} locked={isLocked(s, 'clothing', c) ? c.locked : undefined} picture={<Thumb kind={k} def={c.id} look={mine?.def === c.id ? mine.look : c.look} />}
      onPick={() => { if (mine?.def === c.id) return; const m = mergeKey('wear'); for (const step of wearSteps(o, c.id)) act('resident.wear', { resident: r.id, occasion: r.wearing, ...step }, m); }} />)}</>;
}

/** An occasion nobody has dressed for yet starts from something that suits it. */
export function changeOccasion(r: Resident, to: Occasion): void {
  const m = mergeKey('occasion');
  if (!r.outfits[to]) {
    const kit = startOutfit(r, to), wear = (layer: string, piece: WornPiece | null) => act('resident.wear', { resident: r.id, occasion: to, layer: layer as ClothingLayer, piece }, m);
    // A new outfit begins as a copy of the everyday one, so take off what does not belong first.
    for (const l of Object.keys(r.outfits.everyday ?? {})) if (!(l in kit)) wear(l, null);
    for (const [l, piece] of Object.entries(kit)) wear(l, piece);
  }
  act('resident.occasion', { resident: r.id, occasion: to }, m);
}
