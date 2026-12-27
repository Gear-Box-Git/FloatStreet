import { signal } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import { useEffect } from 'preact/hooks';
import type { Id, House, Room } from '@/core/types';
import { newId } from '@/core/util';
import { cloneLook, items, openings, rooms, type Customisable } from '@/data/defs';
import { Btn, Menu, Segments, Tabs, Thumb } from '../bits';
import { act, buildTick, game, mergeKey, mode, send, state, tap, toast } from '../ctx';
import { Customiser, Surprise, type Subject } from '../customiser';
import { Icon } from '../icons';
import { openingSpots } from '../lib/openings';
import { accessTarget, exteriorTarget, targetOf, type Target } from '../lib/targets';
import { isLocked, possessive } from '../lib/words';
import { frameDeck, frameHouse, layout, useCover, viewing } from '../stage';
import { DragCard, EditBar, ItemTiles, MenuRow, place, Scroll, SelectionFrame, Tile, type Tool } from '../tray';

export const subject = (t: Target): Subject => ({ key: t.key, def: t.def, look: t.look, onLook: (l, m) => void send(t.paint(l), m) });
export const dockEdge = () => (layout.value === 'upright' ? 'bottom' as const : state.value.settings.leftHanded ? 'left' as const : 'right' as const);
const trayEdge = () => (layout.value === 'short' ? dockEdge() : 'bottom');
/** Back to living, looking at the whole of the house that was being worked on. */
export const leave = () => { game.services.find('build')?.select(null); game.store.clearHistory(); game.setMode('live'); frameHouse(viewing.value ?? state.value.player.house); };
/** Undo should only ever reach back to the moment this screen opened. */
export function useFreshHistory(): void { useEffect(() => { game.store.clearHistory(); }, []); }

/** The rooms everybody needs come first. */
const FIRST = ['bathroom', 'bedroom', 'kitchen', 'living', 'study'];
const roomTiles = () => [...rooms.all()].sort((a, b) => (FIRST.indexOf(a.id) + 1 || 99) - (FIRST.indexOf(b.id) + 1 || 99));

type Tab = 'rooms' | 'roofs' | 'walls' | 'openings' | 'deck' | 'garden';
const TABS: { id: Tab; name: string }[] = [{ id: 'rooms', name: 'Rooms' }, { id: 'roofs', name: 'Roofs' }, { id: 'walls', name: 'Walls' }, { id: 'openings', name: 'Windows and doors' }, { id: 'deck', name: 'Deck and hull' }, { id: 'garden', name: 'Garden' }];
const tab = signal<Tab>('rooms');
const furnished = signal(true);
/** Which wall the Walls tab paints: the outside, or one room. */
const where = signal<Id | 'outside'>('outside');
type ExteriorPart = Parameters<typeof exteriorTarget>[1];
const exteriorPart = signal<ExteriorPart>('roof');

export function Build() {
  const { task, house } = mode.value.args, id = house ?? state.value.player.house;
  useFreshHistory();
  useEffect(() => { if (task === 'ramp' || task === 'hoist') frameDeck(id); else if (task === 'move') frameHouse(id); }, [id, task]);
  if (!state.value.houses[id]) return null;
  return <>{task === 'ramp' || task === 'hoist' ? <Access house={id} kind={task} /> : task === 'move' ? <Move house={id} /> : <Tray house={id} />}<DragCard /></>;
}

function Tray({ house: hid }: { house: Id }) {
  void buildTick.value;
  const s = state.value, h = s.houses[hid], b = game.services.find('build'), sel = b?.selection() ?? null, t = tab.value, ref = useCover<HTMLElement>(trayEdge());
  // Touching a part of the house brings up its page of the tray.
  const selKey = JSON.stringify(sel);
  useEffect(() => {
    if (sel?.kind === 'opening') tab.value = 'openings';
    if (sel?.kind === 'wall') { tab.value = 'walls'; where.value = sel.id; }
    if (sel?.kind === 'exterior') { const p = sel.part.replace('Look', '') as ExteriorPart; exteriorPart.value = p; tab.value = p === 'roof' || p === 'porch' ? 'roofs' : p === 'siding' ? 'walls' : 'deck'; if (p === 'siding') where.value = 'outside'; }
  }, [selKey]);
  // Roofs and the outside walls are chosen with the lid on, so what you pick is what you see. Work on a room opens its floor.
  const outside = t === 'roofs' || (t === 'walls' && !h.rooms[where.value]), floor = h.rooms[sel && 'room' in sel ? sel.room : sel?.kind === 'room' ? sel.id : where.value]?.level ?? 0;
  useEffect(() => { frameHouse(hid, outside ? 'closed' : 'open', layout.value === 'tablet' ? 0.84 : 0.95); }, [hid, outside]);
  useEffect(() => { if (!outside) game.services.find('world')?.focus(hid, 'open', floor); }, [floor, outside, hid]);
  useEffect(() => () => game.services.find('world')?.focus(hid, 'open'), [hid]);
  const { tiles, target, corner } = page(t, h, sel);
  return <>
    <EditBar icon="hammer" title="Build" onDone={leave} />
    <SelectionFrame tools={buildTools(h, sel, target)} />
    <section class={`dock tray card ${target ? 'split' : ''}`} ref={ref} aria-label="Building pieces">
      <div class="tray-top"><Tabs label="Kinds of piece" tabs={TABS} value={t} onPick={(id) => { tab.value = id; b?.select(null); if (id === 'roofs') exteriorPart.value = 'roof'; if (id === 'deck') exteriorPart.value = 'deck'; }} />{corner}</div>
      <div class="tray-body">
        <div class={`tiles ${layout.value === 'short' ? 'grid' : 'strip'}`}>{tiles}</div>
        {target && <Scroll class="paint" reset={target.key}><div class="paint-head"><b>{target.title}</b><Surprise s={subject(target)} /></div><Customiser of={subject(target)} order={['parts', 'colours', 'prints', 'shape', 'recipes']} /></Scroll>}
      </div>
    </section>
  </>;
}

/** Tiles for one tab, what the paint box beside them is working on, and any switch in the corner. */
function page(t: Tab, h: House, sel: ReturnType<NonNullable<ReturnType<typeof game.services.find<'build'>>>['selection']>): { tiles: ComponentChildren; target: Target | null; corner?: ComponentChildren } {
  const s = state.value, styles = (target: Target) => target.styles.map((d) => <StyleTile key={d.id} target={target} d={d} />);
  switch (t) {
    case 'rooms': return {
      tiles: roomTiles().map((d) => <Tile key={d.id} name={d.name} price={d.price} locked={isLocked(s, 'room', d) ? d.locked : undefined} drag={{ kind: 'room', def: d.id, furnished: furnished.value }} picture={<Thumb kind="room" def={d.id} look={d.wall} />}
        on={sel?.kind === 'room' && h.rooms[sel.id]?.def === d.id} onPick={() => place({ kind: 'room', def: d.id, furnished: furnished.value })} />),
      target: null,
      corner: <Segments label="How rooms arrive" options={[{ id: 'full', name: 'Furnished' }, { id: 'bare', name: 'Empty' }]} value={furnished.value ? 'full' : 'bare'} onPick={(v) => { furnished.value = v === 'full'; }} />,
    };
    case 'roofs': {
      const part = exteriorPart.value === 'porch' ? 'porch' : 'roof', target = exteriorTarget(h, part);
      return { tiles: styles(target), target, corner: <Segments label="Which part" options={[{ id: 'roof', name: 'Roof' }, { id: 'porch', name: 'Porch' }]} value={part} onPick={(v) => { exteriorPart.value = v as ExteriorPart; }} /> };
    }
    case 'walls': {
      const room = where.value === 'outside' ? null : h.rooms[where.value], target = room ? targetOf(s, { kind: 'wall', house: h.id, id: room.id })! : exteriorTarget(h, 'siding');
      return { tiles: styles(target), target, corner: <RoomPicker h={h} value={room?.id ?? 'outside'} outside onPick={(id) => { where.value = id; }} /> };
    }
    case 'openings': {
      const target = sel?.kind === 'opening' ? targetOf(s, sel) : null;
      if (target) return { tiles: styles(target), target };
      const fallback = Object.keys(h.rooms)[0], room = h.rooms[where.value] ? where.value : sel && 'room' in sel && h.rooms[sel.room] ? sel.room : fallback;
      return {
        tiles: openings.all().map((d) => <Tile key={d.id} name={d.name} price={d.price} locked={isLocked(s, 'opening', d) ? d.locked : undefined} drag={{ kind: 'opening', def: d.id }} picture={<Thumb kind={d.kind} def={d.id} look={d.look} />} onPick={() => addOpening(h, room, d)} />),
        target: null, corner: room && <RoomPicker h={h} value={room} onPick={(id) => { where.value = id; }} />,
      };
    }
    case 'deck': {
      const parts: ExteriorPart[] = ['deck', 'hull', 'railing', 'flag'], part = parts.includes(exteriorPart.value) ? exteriorPart.value : 'deck', target = exteriorTarget(h, part);
      return {
        tiles: target.styles.length ? styles(target) : <Tile name={target.title} picture={<Thumb kind={part} def={target.def.id} look={target.look} />} on onPick={() => {}} />, target,
        corner: <Segments label="Which part" options={[{ id: 'deck', name: 'Deck' }, { id: 'hull', name: 'Hull' }, { id: 'railing', name: 'Rail' }, { id: 'flag', name: 'Flag' }]} value={part} onPick={(v) => { exteriorPart.value = v as ExteriorPart; }} />,
      };
    }
    case 'garden': {
      const it = sel?.kind === 'item' ? targetOf(s, sel) : null, mine = sel?.kind === 'item' && ['outdoor', 'plants'].includes(items.find(h.items[sel.id]?.def)?.category ?? '');
      return { tiles: <ItemTiles of={['outdoor', 'plants']} />, target: mine ? it : null };
    }
  }
}
export function StyleTile({ target, d }: { target: Target; d: Customisable }) {
  const locked = isLocked(state.value, target.kind, d) ? d.locked : undefined, on = target.def.id === d.id;
  return <Tile name={d.name} price={on ? null : d.price} locked={locked} on={on} picture={<Thumb kind={target.kind} def={d.id} look={target.look} />} onPick={() => { if (!on && target.restyle) send(target.restyle(d.id)); }} />;
}
/** Two of a kind are told apart by the stairs. */
export const roomName = (h: House, r: Room): string => { const n = rooms.get(r.def).name; return r.level > 0 && Object.values(h.rooms).some((o) => o.id !== r.id && o.def === r.def) ? `${n}, upstairs` : n; };
function RoomPicker({ h, value, outside, onPick }: { h: House; value: Id; outside?: boolean; onPick: (id: Id) => void }) {
  const name = (r?: Room) => (r ? roomName(h, r) : 'Outside');
  return <Menu class="chip where" label="Which wall" align="end" trigger={<><Icon name={value === 'outside' ? 'home' : 'wall'} size={20} />{name(h.rooms[value])}<Icon name="down" size={16} /></>}>
    {(close) => <>{outside && <MenuRow name="Outside" on={value === 'outside'} onClick={() => { onPick('outside'); close(); }} />}{Object.values(h.rooms).map((r) => <MenuRow key={r.id} name={name(r)} on={value === r.id} onClick={() => { onPick(r.id); close(); }} />)}</>}
  </Menu>;
}
function addOpening(h: House, room: Id, d: (ReturnType<typeof openings.all>)[number]): void {
  const id = newId('open'), look = cloneLook(d.look);
  let why = 'No clear outside wall for that. Try dragging it to one.';
  // The room in hand first, then any other. The command knows about furniture in the way, so ask it.
  for (const r of [room, ...Object.keys(h.rooms).filter((q) => q !== room)]) for (const spot of openingSpots(h, r, d.id)) {
    const done = game.store.dispatch('opening.set', { house: h.id, room: r, id, opening: { ...spot, def: d.id, look } });
    if (done.ok) { where.value = r; game.services.find('build')?.select({ kind: 'opening', house: h.id, room: r, id }); return; }
    why = done.reason;
  }
  tap('error'); toast(why);
}

function buildTools(h: House, sel: ReturnType<typeof selection>, target: Target | null): Tool[] {
  const b = game.services.find('build');
  if (!sel || !b) return [];
  const rotate: Tool = { icon: 'rotate', label: 'Turn', run: () => b.rotate() }, copy: Tool = { icon: 'copy', label: 'Make another', run: () => b.duplicate() }, store: Tool = { icon: 'box', label: 'Pack away', run: () => b.store() };
  if (sel.kind === 'room') {
    const r = h.rooms[sel.id];
    return [rotate, { icon: 'brush', label: 'Paint the walls', run: () => { where.value = sel.id; tab.value = 'walls'; } }, copy,
      ...(r?.level === 0 ? [{ icon: 'steps', label: r.raised ? 'Lower to the deck' : 'Raise on three steps', on: r.raised, run: () => void act('room.move', { house: h.id, room: r.id, x: r.x, z: r.z, rot: r.rot, level: r.level, raised: !r.raised }) }] : []), store];
  }
  if (sel.kind === 'item') return [rotate, copy, store];
  if (sel.kind === 'opening') {
    const o = h.rooms[sel.room]?.openings[sel.id];
    // Doorways the house makes for itself can be restyled but not taken away.
    if (!o || !target) return [];
    const nudge = (by: number) => () => void act('opening.set', { house: h.id, room: sel.room, id: sel.id, opening: { ...o, t: o.t + by } }, mergeKey(`${sel.id}:t`));
    return [{ icon: 'back', label: 'Slide left', run: nudge(-0.25) }, { icon: 'next', label: 'Slide right', run: nudge(0.25) }, { icon: 'bin', label: 'Take out', run: () => { if (act('opening.set', { house: h.id, room: sel.room, id: sel.id, opening: null })) b.select(null); } }];
  }
  return [];
}
const selection = () => game.services.find('build')?.selection() ?? null;

/* ---------- Focused helpers for a favour ---------- */
function Helper({ title, icon, house, done, tip, says, children, target }: { tip?: string; /** Said in place of the report while there is work to do. */ says?: string; title: string; icon: string; house: Id; done: string; children: ComponentChildren; target: Target | null }) {
  void buildTick.value;
  const report = game.services.find('build')?.accessReport(house), ref = useCover<HTMLElement>(trayEdge());
  return <>
    <EditBar icon={icon} title={title} done={report?.ok ? done : 'Leave for now'} later={!report?.ok} onDone={() => { leave(); if (!report?.ok) toast('It will keep. Tap the card to carry on.'); }} />
    <section class="dock tray helper card" ref={ref} aria-label={title}>
      <Scroll>
        <p class={`report ${report?.ok ? 'ok' : ''}`} role="status" aria-live="polite"><span class="badge"><Icon name={report?.ok ? 'tick' : 'wheelchair'} size={24} /></span><span class="grow">{(!report?.ok && says) || report?.text || 'Nobody has measured this yet.'}{(report?.ok || tip) && <small>{report?.ok ? `${target ? 'Change the colours' : 'Shuffle the rooms about'} if you like. ${owner(house) ? `${owner(house)} will try it when you’re done.` : 'It’s the street’s, so everyone will have a go.'}` : tip}</small>}</span></p>
        <div class="helper-cols">{children}{target && <div class="paint"><Customiser of={subject(target)} order={['parts', 'colours', 'prints', 'shape']} /><Surprise s={subject(target)} wide /></div>}</div>
      </Scroll>
    </section>
  </>;
}
const owner = (house: Id) => Object.values(state.value.residents).find((r) => r.home === house)?.name;
const placeName = (h: House) => possessive(owner(h.id) ?? h.name);

function Access({ house: hid, kind }: { house: Id; kind: 'ramp' | 'hoist' }) {
  const h = state.value.houses[hid], b = game.services.find('build'), way = Object.values(h.access).find((a) => a.kind === kind);
  void buildTick.value;
  // A stray tap elsewhere should not cost the player their handles.
  const held = b?.selection()?.kind;
  useEffect(() => { if (held !== 'access' && held !== 'item') b?.designAccess(hid, kind); }, [hid, kind, held]);
  const legs = way?.legs?.length ?? 0, target = way ? accessTarget(h, way.id) : null;
  const buttons: { icon: string; name: string; run: () => void; on?: boolean; off?: boolean }[] = [
    { icon: 'longer', name: 'Longer', run: () => b?.ramp('longer') }, { icon: 'shorter', name: 'Shorter', run: () => b?.ramp('shorter') },
    { icon: 'plus', name: 'Add a leg', run: () => b?.ramp('add-leg') }, { icon: 'minus', name: 'Drop a leg', run: () => b?.ramp('drop-leg'), off: legs < 2 },
    { icon: 'corner', name: 'Turn', run: () => b?.ramp('turn') }, { icon: 'wider', name: 'Wider', run: () => b?.ramp('wider') },
    { icon: 'narrower', name: 'Narrower', run: () => b?.ramp('narrower') }, { icon: 'fence', name: 'Handrail', run: () => b?.ramp('rail'), on: way?.rail },
  ];
  return <Helper title={`${placeName(h)} ${kind}`} icon={kind} house={hid} done="Done" target={target} tip={kind === 'ramp' ? 'Pull the round handles, or use the buttons.' : 'Drag it along to the door, or use the buttons.'}>
    {kind === 'ramp' ? <div class="controls">{buttons.map((c) => <Btn key={c.name} icon={c.icon} size={28} class="control" disabled={c.off || !way} aria-pressed={c.on} onClick={c.run}>{c.name}</Btn>)}</div>
      : <div class="controls">{([['back', 'Left', 'left'], ['next', 'Right', 'right'], ['wider', 'Wider', 'wider'], ['narrower', 'Narrower', 'narrower']] as const).map(([icon, name, does]) => <Btn key={name} icon={icon} size={28} class="control" disabled={!way} onClick={() => b?.ramp(does)}>{name}</Btn>)}</div>}
  </Helper>;
}

const stillUp = (n: number) => `${n === 1 ? 'One room is' : `${n === 2 ? 'Two' : n} rooms are`} still up on the steps.`;

/** A floor plan is the third answer: bring the raised rooms down to where the wheels are. */
function Move({ house: hid }: { house: Id }) {
  const h = state.value.houses[hid], raised = Object.values(h.rooms).filter((r) => r.level === 0 && r.raised);
  const set = (r: Room, up: boolean) => act('room.move', { house: hid, room: r.id, x: r.x, z: r.z, rot: r.rot, level: r.level, raised: up }, mergeKey('lower'));
  return <><SelectionFrame tools={buildTools(h, selection(), null)} /><Helper title={`${placeName(h)} rooms`} icon="home" house={hid} says={raised.length ? stillUp(raised.length) : undefined} tip="Bring a room down and the steps in front of it go too." done="Done" target={null}>
    <div class="controls rows">
      {Object.values(h.rooms).filter((r) => r.level === 0).map((r) => <div class="room-row" key={r.id}><Icon name={r.raised ? 'steps' : 'floor'} size={26} /><span class="grow"><b>{rooms.get(r.def).name}</b><small>{r.raised ? 'Up three steps' : 'Down on the deck'}</small></span><Btn class="chip" onClick={() => void set(r, !r.raised)}>{r.raised ? 'Bring down' : 'Raise'}</Btn></div>)}
    </div>
    <div class="paint first">{raised.length > 1 && <Btn class="big coral" icon="down" onClick={() => { for (const r of raised) if (!set(r, false)) break; }}>Bring them all down</Btn>}<p class="note">Drag a room to move it, with everything still inside. Rooms at different heights can’t share a doorway.</p></div>
  </Helper></>;
}
