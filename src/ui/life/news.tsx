import { signal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import type { Id, Look } from '@/core/types';
import { items } from '@/data/defs';
import { inWords, voyageOf, voyageProblem } from '@/life/ages/rules';
import { Btn, Modal, Portrait, Thumb } from '../bits';
import { act, game, slowTick, state, tap } from '../ctx';
import { hudParts, openPanel, panel, panels } from '../extend';
import { Icon } from '../icons';
import { Badge, hobbyDef, jobDef } from './bits';

/** Small news from the household, one piece at a time. It goes by itself, and nothing is lost if nobody reads it. */
interface News { id: number; who: Id | null; title: string; text: string; shells?: number; icon: string; item?: { def: string; look: Look }; quote?: boolean; long?: boolean }
const queue = signal<News[]>([]);
let n = 0;
const tell = (x: Omit<News, 'id'>): void => { queue.value = [...queue.value, { ...x, id: ++n }].slice(-4); };
const nameOf = (id: Id) => game.store.state.residents[id]?.name ?? 'Someone', ours = (id: Id) => game.store.state.residents[id]?.home === game.store.state.player.house;
const GREW: Record<string, string> = { teen: 'has shot up overnight, and is a teenager now. Nobody’s to mention the voice.', adult: 'is a grown-up as of this morning. There was no letter about it.', elder: 'is an elder of the harbour now, and may sit where they like.' };

function listen(): void {
  const b = game.bus;
  b.on('work.home', (e) => { const j = jobDef(e.job); tell({ who: e.resident, title: `${nameOf(e.resident)}’s ${j?.where === 'home' ? 'finished for the day' : `back from ${j?.place ?? 'work'}`}`, text: e.tale, quote: true, shells: e.pay || undefined, icon: j?.icon ?? 'home' }); });
  b.on('craft.rank', (e) => {
    const h = hobbyDef(e.id), j = jobDef(e.id), gift = h?.gifts[h.ranks.indexOf(e.title) - 1], def = gift?.item ? items.find(gift.item) : undefined;
    tell({ who: e.resident, title: `${nameOf(e.resident)}: ${e.title.charAt(0).toLowerCase()}${e.title.slice(1)}`, text: e.gift ?? '', icon: (h ?? j)?.icon ?? 'star', item: def ? { def: def.id, look: gift!.look ?? def.look } : undefined, long: true });
  });
  b.on('birthday', (e) => { if (ours(e.resident)) tell({ who: e.resident, title: `It’s ${nameOf(e.resident)}’s birthday`, text: e.grew ? `${nameOf(e.resident)} ${GREW[e.grew]}` : `${inWords(e.years).replace(/^./, (c) => c.toUpperCase())}, or thereabouts. There’s cake, and it’s leaning.`, icon: 'cake', long: true }); else if (e.grew) tell({ who: e.resident, title: 'News from the jetty', text: `${nameOf(e.resident)} ${GREW[e.grew]}`, icon: 'person' }); });
  b.on('lemon.grew', (e) => { const done = e.stage === 4, def = items.find(done ? 'first-lemon' : 'theo-lemon-tree'); tell({ who: 'theo', title: done ? 'The harbour’s first lemon' : 'News of the lemon', text: done ? `${e.text} You get the first slice, as promised. The rest of it is in your chest, under glass, and there’s a queue.` : e.text, icon: 'lemon', long: true, item: def && { def: def.id, look: done ? def.look : { ...def.look, shape: { ...def.look.shape, growth: e.stage / 4 } } } }); });
  b.on('postcard', (e) => tell({ who: e.resident, title: `A postcard from ${e.place}`, text: `${e.text} ${nameOf(e.resident)}`, icon: 'letter', long: true }));
  b.on('voyage.left', (e) => tell({ who: e.resident, title: `Bon voyage, ${nameOf(e.resident)}`, text: 'They waved until they were a dot, and then the dot waved. There’s a bell in the chest for the mantelpiece, and they’ve promised to write.', icon: 'suitcase', long: true }));
  b.on('voyage.back', (e) => { const def = items.find('made-parrot'); tell({ who: e.resident, title: `${nameOf(e.resident)} is coming home`, text: 'That’s the launch now, with somebody standing up in it. They’ve brought you a parrot. It’s wood, and it still looks as if it cheats at cards.', icon: 'suitcase', long: true, item: def && { def: def.id, look: def.look } }); });
  b.on('voyage.asks', (e) => { if (game.mode.id === 'live' && !panel.value && !game.services.find('quests')?.talk()) openPanel('voyage', { resident: e.resident }); });
  b.on('game.loaded', () => { queue.value = []; });
}

/** Runs from the first frame whatever screen is up, so news that lands while building is there afterwards. */
let started = false;
function start(): void { if (!started && game) { started = true; listen(); } }

function Hud() {
  start(); void slowTick.value;
  const s = state.value, x = queue.value[0], work = game.services.find('work'), out = (work?.atWork() ?? []).filter((w) => s.residents[w.resident]?.home === s.player.house && w.where !== 'home');
  const asks = s.settings.ageing ? Object.values(s.residents).find((r) => r.home === s.player.house && voyageOf(s, r.id) === 'asks') : undefined;
  return <div class="fk-hud">
    {x && <Note key={x.id} x={x} />}
    {(out.length > 0 || asks) && <div class="fk-out">
      {asks && <button type="button" class="fk-pill card" onClick={() => { tap(); openPanel('voyage', { resident: asks.id }); }}><Icon name="suitcase" size={20} class="coral" /><span><b>{asks.name}</b> would like a word</span></button>}
      {out.map((w) => <button type="button" key={w.resident} class="fk-pill card" onClick={() => { tap(); openPanel('person', { resident: w.resident }); }}><Icon name={jobDef(w.job)?.icon ?? 'suitcase'} size={20} class="coral" /><span><b>{nameOf(w.resident)}</b> {w.doing.charAt(0).toLowerCase()}{w.doing.slice(1)}<small>{w.back.charAt(0).toUpperCase()}{w.back.slice(1)}</small></span></button>)}
    </div>}
  </div>;
}
function Note({ x }: { x: News }) {
  const who = x.who ? state.value.residents[x.who] : undefined, ref = useRef<HTMLElement>(null), gone = () => { queue.value = queue.value.filter((q) => q.id !== x.id); };
  // Longer things stay longer. A finger resting on it keeps it there.
  useEffect(() => { let left = 4 + x.text.length * (x.long ? 0.075 : 0.06), held = false; const el = ref.current!, hold = (e: PointerEvent) => { held = e.type === 'pointerdown' || e.type === 'pointerenter'; }, t = setInterval(() => { if (!held && !document.hidden && (left -= 0.25) <= 0) gone(); }, 250); const kinds = ['pointerdown', 'pointerup', 'pointerenter', 'pointerleave', 'pointercancel'] as const; kinds.forEach((k) => el.addEventListener(k, hold)); return () => { clearInterval(t); kinds.forEach((k) => el.removeEventListener(k, hold)); }; }, []);
  return <section class="fk-note card" ref={ref} role="status">
    <div class="fk-pic">{who ? <Portrait r={who} /> : <Badge icon={x.icon} />}{who && <span class="fk-mark"><Icon name={x.icon} size={17} /></span>}</div>
    <div class="grow"><h2>{x.title}</h2><p>{x.quote ? `“${x.text}”` : x.text}</p>{x.shells ? <span class="fk-pay"><Icon name="shell" size={18} class="coral" />{x.shells} shells</span> : null}</div>
    {x.item && <span class="fk-made"><Thumb kind="item" def={x.item.def} look={x.item.look} /></span>}
    <Btn icon="close" label="Put it away" class="round" size={18} sound="back" onClick={gone} />
  </section>;
}

/** The one question growing older ever asks. Staying is offered first, and it is for good. */
function Voyage({ args, close }: { args: Record<string, string>; close: () => void }) {
  const s = state.value, r = s.residents[args.resident];
  useEffect(() => { if (!r || voyageOf(s, r.id) !== 'asks') close(); }, []);
  if (!r || voyageOf(s, r.id) !== 'asks') return null;
  const no = voyageProblem(s, r.id), say = (go: boolean) => { if (act('voyage.answer', { resident: r.id, go })) { tap('confirm'); close(); if (!go) game.bus.emit('resident.says', { resident: r.id, text: 'I’ll put the kettle on, then.', mood: 'happy' }); } };
  return <Modal title={`${r.name} has been looking at charts`} onClose={close} class="folk voyage">
    <div class="fk-voyage"><Portrait r={r} /><div class="grow">
      <p class="fk-said">“There’s a boat going a long way round, and they’ve a berth with a window. I’d like to see it all once. But I like it here as well. What do you think?”</p>
      <p class="note">If {r.name} stays, that’s settled, and it won’t come up again. If they go, there’ll be a proper send-off, a keepsake, and postcards. They’ll be home again in about six weeks.</p></div></div>
    {no && <p class="fk-why"><Icon name="home" size={20} /><span>{no}</span></p>}
    <div class="fk-choice"><Btn class="chip coral" icon="home" size={20} onClick={() => say(false)}>Stay with us</Btn><Btn class="chip" icon="suitcase" size={20} disabled={!!no} onClick={() => say(true)}>Bon voyage</Btn></div>
    <Btn class="link" onClick={close}>Let me think about it</Btn>
  </Modal>;
}
panels.add({ id: 'voyage', view: Voyage });
hudParts.add({ id: 'folk', low: 0, view: Hud });
