/** A cat's card, what a tap on a cat offers, and the small note when one has made up its mind. */
import { signal } from '@preact/signals';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Vector3 } from 'three';
import { catDef, WAY_WORDS } from '@/content/cats/cats';
import type { Cat, Id } from '@/core/types';
import { cloneLook } from '@/data/defs';
import { hexOf, PALETTE, QUICK_COLOURS } from '@/data/palette';
import { isForeign } from '@/net/doc';
import { FISH, trustWords } from '@/life/cats/contracts';
import { Btn, MenuRow, Modal, Portrait } from '../bits';
import { act, game, mergeKey, pushBack, slowTick, state, tap, toast } from '../ctx';
import { hudParts, openPanel, panels, tapRows } from '../extend';
import { Icon } from '../icons';
import { shells } from '../lib/words';
import { layout, viewing } from '../stage';
import './cat.css';

const herd = () => game.services.find('cats');
const send = (what: 'pet' | 'feed', who: Id, cat: Id): void => { void herd()?.[what](who, cat); };

/** The picture is drawn from the model, so a new collar shows at once. The old one stays up until then. */
function CatPicture({ cat }: { cat: Cat }) {
  const [url, setUrl] = useState<string | null>(null), key = `${cat.coat} ${cat.chose ? cat.look.c.join() : ''}`;
  useEffect(() => { let live = true; herd()?.portrait(cat).then((u) => { if (live) setUrl(u); }, () => { /* the paw stays */ }); return () => { live = false; }; }, [key]);
  return <span class="cat-picture">{url ? <img src={url} alt="" draggable={false} /> : <Icon name="paw" size={44} />}</span>;
}

/** Look at a cat wherever it is. */
function find(id: Id): void {
  const world = game.services.find('world'), c = herd()?.cats().find((q) => q.id === id), h = c?.house ? state.value.houses[c.house] : undefined; if (!world || !c) return;
  if (h) { viewing.value = h.id; world.focus(h.id, 'open', c.y > 2 ? 1 : 0); }
  const at = c.house ? world.toWorld(c.house, c.x, c.y + 0.3, c.z) : new Vector3(c.x, c.y + 0.3, c.z);
  void world.rig.frame([at.x, at.y, at.z], [3.2, 1.6, 3.2], { seconds: state.value.settings.reduceMotion ? 0.01 : 0.9 });
}

function Band({ cat, slot, name }: { cat: Cat; slot: 0 | 1; name: string }) {
  const now = cat.look.c[slot], pick = (id: string) => { const look = cloneLook(cat.look); look.c[slot] = id; act('cat.look', { cat: cat.id, look }, mergeKey(`cat:${cat.id}`)); };
  // Whatever it is wearing now is always among the choices.
  const [own] = useState(now), known = QUICK_COLOURS.some((c) => c.id === own), choices = known ? QUICK_COLOURS : [...QUICK_COLOURS.slice(0, 7), PALETTE.find((c) => c.id === own) ?? { id: own, name: 'Its own', hex: hexOf(own) }];
  return <div class="cat-band"><h3>{name}</h3><div class="swatches" role="radiogroup" aria-label={name}>
    {choices.map((c) => <button type="button" role="radio" key={c.id} aria-checked={c.id === now} aria-label={c.name} title={c.name} class="swatch" onClick={() => { tap('select'); pick(c.id); }}><i style={{ background: hexOf(c.id) }} /></button>)}
  </div></div>;
}
function Name({ cat }: { cat: Cat }) {
  const [text, setText] = useState(cat.name), latest = useRef(text); latest.current = text;
  const keep = () => { const n = latest.current.replace(/\s+/g, ' ').trim(); if (n && n !== game.store.state.cats[cat.id]?.name) act('cat.name', { cat: cat.id, name: n }); };
  // Closing the card counts as having finished typing.
  useEffect(() => keep, []);
  return <label class="cat-name"><h3>Name</h3><input value={text} maxLength={18} autocomplete="off" enterkeyhint="done" onInput={(e) => setText(e.currentTarget.value)} onBlur={() => { keep(); if (!latest.current.trim()) setText(cat.name); }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} /></label>;
}

function CatCard({ args, close }: { args: Record<string, string>; close: () => void }) {
  void slowTick.value;
  const s = state.value, cat = s.cats?.[args.cat], me = s.residents[s.player.active];
  // Friends' harbours come and go, and so do their cats.
  useEffect(() => { if (!cat) close(); }, [!cat]);
  if (!cat) return null;
  const live = herd()?.cats().find((c) => c.id === cat.id), way = WAY_WORDS[cat.way as keyof typeof WAY_WORDS], chose = cat.chose ? s.residents[cat.chose] : undefined, mine = chose?.home === s.player.house;
  const where = live ? (live.house ? (live.house === s.player.house ? 'at home with you' : `at ${s.houses[live.house]?.name ?? 'a neighbour’s'}`) : 'out on the jetty') : '';
  const friends = Object.entries(cat.trust).filter(([id, t]) => s.residents[id] && !isForeign(id) && t >= 5).sort((a, b) => Number(b[0] === cat.chose) - Number(a[0] === cat.chose) || b[1] - a[1]).slice(0, 4);
  return <Modal title={cat.name} onClose={close} class="cat-card">
    <div class="cat-top">
      <CatPicture cat={cat} />
      <div class="cat-words">
        {way && <p><span class="cat-way">{way.name}</span> {way.text}</p>}
        <p class="note">{catDef(cat.id)?.about}</p>
        {live && <p class="cat-now"><Icon name="paw" size={20} /><span class="grow"><b>{live.doing}</b><small>{where.replace(/^./, (c) => c.toUpperCase())}</small></span></p>}
        {chose && <p class="cat-chose"><Icon name="heart" size={20} class="coral" /><span class="grow">{mine ? `Has chosen ${chose.name}, and lives with you now.` : `Has chosen ${chose.name}.`}</span></p>}
      </div>
    </div>
    <div class="cat-do">
      {me && <><Btn class="chip coral" icon="heart" size={20} onClick={() => { close(); send('pet', me.id, cat.id); }}>Stroke</Btn>
        <Btn class="chip" icon="fish" size={20} aria-disabled={s.shells < FISH} onClick={() => { if (s.shells < FISH) { toast('You need a few more shells.'); return; } close(); send('feed', me.id, cat.id); }}>Offer a fish<span class="cat-cost"><Icon name="shell" size={16} />{shells(FISH)}</span></Btn></>}
      <Btn class="chip" icon="map" size={20} onClick={() => { close(); find(cat.id); }}>Find</Btn>
    </div>
    <section><h3>Who {cat.name} trusts</h3>
      {friends.length ? <ul class="cat-friends">{friends.map(([id, t]) => <li key={id}><span class="cat-face"><Portrait r={s.residents[id]} /></span><span class="grow"><b>{s.residents[id].name}</b><small>{trustWords(t, id === cat.chose)}</small><span class="progress" aria-hidden="true"><i style={{ width: `${Math.max(5, id === cat.chose ? 100 : t)}%` }} /></span></span></li>)}</ul> : <p class="note">Nobody yet. It is thinking about it.</p>}
      {!cat.chose && <p class="note">Cats choose for themselves. Kindness helps, a little at a time.</p>}
    </section>
    {mine && <section class="cat-yours"><Name cat={cat} key={cat.id} /><Band cat={cat} slot={0} name="Collar" /><Band cat={cat} slot={1} name="Tag" /></section>}
  </Modal>;
}
panels.add({ id: 'cat', view: CatCard });

tapRows.add({
  id: 'cats',
  knows: (hit) => (hit.kind === 'cat' && hit.id ? state.value.cats?.[hit.id]?.name ?? null : null),
  view: ({ hit, me, close }) => {
    const cat = hit.kind === 'cat' && hit.id ? state.value.cats?.[hit.id] : undefined; if (!cat) return null;
    return <>
      <MenuRow icon="heart" name="Stroke" onClick={() => { close(); send('pet', me, cat.id); }} />
      <MenuRow icon="fish" name="Offer a fish" note={`${shells(FISH)} shells`} onClick={() => { close(); send('feed', me, cat.id); }} />
      <MenuRow icon="paw" name={`About ${cat.name}`} onClick={() => { close(); openPanel('cat', { cat: cat.id }); }} />
    </>;
  },
});

/* ---------- It has made up its mind ---------- */
const news = signal<{ cat: Id; resident: Id } | null>(null);
function Note({ cat: id, resident }: { cat: Id; resident: Id }) {
  const cat = state.value.cats[id], who = state.value.residents[resident], shut = () => { news.value = null; };
  useEffect(() => pushBack(shut), []);
  useEffect(() => { const t = setTimeout(shut, 16000); return () => clearTimeout(t); }, []);
  if (!cat || !who) return null;
  return <div class={`cat-news card ${layout.value}`} role="status"><CatPicture cat={cat} /><div class="grow"><h2>{cat.name} has chosen {who.name}</h2><p>It has thought about it for days. It lives with you now, and will still go out.</p>
    <Btn class="chip" icon="paw" size={20} onClick={() => { shut(); openPanel('cat', { cat: id }); }}>About {cat.name}</Btn></div><Btn icon="close" label="Close" class="round wash" sound="back" onClick={shut} /></div>;
}
hudParts.add({
  id: 'cat-news',
  view: () => {
    useEffect(() => game.bus.on('cat.chose', (e) => { const home = state.value.residents[e.resident]?.home; if (home === state.value.player.house) news.value = e; else if (home) toast(`${state.value.cats[e.cat]?.name} has chosen ${state.value.residents[e.resident].name}.`, 'paw'); }), []);
    return news.value ? <Note key={news.value.cat} {...news.value} /> : null;
  },
});
