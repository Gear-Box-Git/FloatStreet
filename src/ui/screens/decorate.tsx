import { signal } from '@preact/signals';
import { useEffect } from 'preact/hooks';
import type { Selection } from '@/build/contracts';
import { roomFloorY, roomRect } from '@/build/layout';
import type { House, Id } from '@/core/types';
import { items, rooms, type ItemCategory } from '@/data/defs';
import { Btn, Menu, Tabs, Thumb } from '../bits';
import { buildTick, game, mergeKey, mode, pushBack, state, toast } from '../ctx';
import { Customiser, Surprise } from '../customiser';
import { Icon } from '../icons';
import { variants } from '../lib/customise';
import { targetOf, type Target } from '../lib/targets';
import { frameHouse, frameRoom, layout, useCover } from '../stage';
import { CATEGORIES, DragCard, EditBar, FavourNote, ItemTiles, MenuRow, place, Scroll, SelectionFrame, Tile, workRoom, type Tool } from '../tray';
import { isSite } from '@/build/rules';
import { dockEdge, leave, roomName, StyleTile, subject, useFreshHistory } from './build';

type Shelf = ItemCategory | 'chest';
const shelf = signal<Shelf>('seating');
/** The brush: on shows colours for the selected piece, off shows the shelves. */
const painting = signal(true);

const roomOf = (h: House, sel: Selection | null): Id | null => {
  if (!sel) return null;
  if (sel.kind === 'item') { let it = h.items[sel.id]; while (it?.on && h.items[it.on]) it = h.items[it.on]; return it?.at.kind === 'room' ? it.at.id : null; }
  return sel.kind === 'wall' || sel.kind === 'floor' || sel.kind === 'room' ? sel.id : sel.kind === 'opening' ? sel.room : null;
};

/** The room asked for, the one the person in charge is standing in, or the living room. */
function startRoom(h: House, asked?: Id): Id | null {
  if (asked && h.rooms[asked]) return asked;
  const spot = game.actors.get(state.value.player.active), all = Object.values(h.rooms);
  const inside = spot?.house === h.id ? all.find((r) => { const q = roomRect(r); return spot.x > q.x && spot.x < q.x + q.w && spot.z > q.z && spot.z < q.z + q.d && Math.abs(spot.y - roomFloorY(r)) < 1; }) : undefined;
  return (inside ?? all.find((r) => rooms.get(r.def).kind === 'living') ?? all[0])?.id ?? null;
}

export function Decorate() {
  void buildTick.value;
  const s = state.value, args = mode.value.args, hid = args.house ?? s.player.house, h = s.houses[hid], b = game.services.find('build'), sel = b?.selection() ?? null, target = targetOf(s, sel);
  useFreshHistory();
  // Start close, in one room, because this is work for the hands. The whole house is one tap away.
  useEffect(() => { const start = h && startRoom(h, args.room); workRoom.value = start ?? null; if (start) frameRoom(hid, start); else frameHouse(hid); }, [hid, args.room]);
  // Touching something in another room steps over to it, unless the player is looking at the whole house.
  const touched = h ? roomOf(h, sel) : null;
  useEffect(() => { if (touched && workRoom.value && touched !== workRoom.value) { workRoom.value = touched; frameRoom(hid, touched); } }, [touched]);
  // Back lets go of the piece first, and leaves the room second.
  useEffect(() => (sel ? pushBack(() => b?.select(null)) : undefined), [!!sel]);
  useEffect(() => { painting.value = true; }, [target?.key]);
  if (!h) return null;
  const here = roomOf(h, sel) ?? workRoom.value, at = here ? h.rooms[here] : null, title = at ? rooms.get(at.def).name : sel?.kind === 'exterior' || (sel?.kind === 'item' && !at) ? 'On deck' : h.name;
  const go = (id: Id | null) => { b?.select(null); workRoom.value = id; if (id) frameRoom(hid, id); else frameHouse(hid); };
  const tools: Tool[] = !sel || !b ? [] : sel.kind === 'item' ? [
    { icon: 'rotate', label: 'Turn', run: () => b.rotate() }, { icon: 'brush', label: 'Colours', on: painting.value, run: () => { painting.value = !painting.value; } },
    { icon: 'copy', label: 'Make another', run: () => b.duplicate() }, { icon: 'box', label: 'Pack away', run: () => b.store() },
  ] : [];
  return <>
    <EditBar icon="armchair" title={title} onDone={leave} menu={(close) => <><MenuRow name="Whole house" on={!here} onClick={() => { go(null); close(); }} />{Object.values(h.rooms).map((r) => <MenuRow key={r.id} name={roomName(h, r)} on={here === r.id} onClick={() => { go(r.id); close(); }} />)}</>} />
    <FavourNote />
    <SelectionFrame tools={tools} />
    {target && painting.value ? <Paint t={target} /> : <Shelves house={h} here={here} />}
    <DragCard />
  </>;
}

function Paint({ t }: { t: Target }) {
  const ref = useCover<HTMLElement>(dockEdge()), s = subject(t), cat = t.kind === 'item' ? items.get(t.def.id).category : null;
  return <section class="dock panel card" ref={ref} aria-label={t.title}>
    <div class="panel-head"><Btn icon="back" label="Back to furniture" class="round wash" sound="back" onClick={() => game.services.find('build')?.select(null)} /><h2>{t.title}</h2><Surprise s={s} />{t.kind === 'item' && t.owned && <span class="owned">Owned</span>}</div>
    <Scroll reset={t.key}>
      <Customiser of={s} order={['parts', 'colours', 'tiles', 'prints', 'shape', 'recipes']} slots={{ tiles: <div class="tiles four strip">
        {cat ? <>
          <Tile name={`${t.title}, as it is`} caption={false} on picture={<Thumb kind="item" def={t.def.id} look={t.look} />} onPick={() => {}} />
          {variants(t.look, 1).map((l) => <Tile key={l.c[0]} name="Try these colours" caption={false} picture={<Thumb kind="item" def={t.def.id} look={l} />} onPick={() => s.onLook(l, mergeKey(`${t.key}:v`))} />)}
          {items.all().filter((d) => d.category === cat && d.id !== t.def.id).map((d) => <Tile key={d.id} name={d.name} caption={false} price={d.price} drag={{ kind: 'item', def: d.id }} picture={<Thumb kind="item" def={d.id} look={d.look} />} onPick={() => place({ kind: 'item', def: d.id })} />)}
        </> : t.styles.map((d) => <StyleTile key={d.id} target={t} d={d} />)}
      </div> }} />
    </Scroll>
  </section>;
}

function Shelves({ house, here }: { house: House; here: Id | null }) {
  const s = state.value, ref = useCover<HTMLElement>(dockEdge()), b = game.services.find('build'), chest = Object.entries(s.storage), on = shelf.value === 'chest' && isSite(s, house.id) ? 'seating' : shelf.value;
  const stocked = CATEGORIES.filter((c) => items.all().some((d) => d.category === c.id)), tabs: { id: Shelf; name: string }[] = [...stocked, ...(isSite(s, house.id) ? [] : [{ id: 'chest' as const, name: chest.length ? `Chest (${chest.length})` : 'Chest' }])];
  const surface = (kind: 'wall' | 'floor', id: Id) => { b?.select({ kind, house: house.id, id }); if (!b) toast('The paint is still drying. Try again in a moment.'); };
  const target = here && house.rooms[here] ? here : null;
  return <section class="dock panel shelves card" ref={ref} aria-label="Furniture">
    <div class="panel-head"><h2>Furniture</h2>
      {target ? <><Btn class="chip" icon="wall" size={20} onClick={() => surface('wall', target)}>Walls</Btn><Btn class="chip" icon="floor" size={20} onClick={() => surface('floor', target)}>Floor</Btn></>
        : <Menu class="chip" label="Paint walls and floors" align="end" trigger={<><Icon name="brush" size={20} />Walls and floors</>}>{(close) => Object.values(house.rooms).map((r) => <div class="pair" key={r.id}><span class="grow">{rooms.get(r.def).name}</span><Btn class="chip" onClick={() => { surface('wall', r.id); close(); }}>Walls</Btn><Btn class="chip" onClick={() => { surface('floor', r.id); close(); }}>Floor</Btn></div>)}</Menu>}
    </div>
    <Tabs label="Shelves" tabs={tabs} value={on} onPick={(id) => { shelf.value = id; }} />
    <Scroll reset={on}><div class={`tiles ${layout.value === 'upright' ? 'strip' : 'grid'}`}>
      {on !== 'chest' ? <ItemTiles of={[on]} /> : chest.length ? chest.map(([id, it]) => { const d = items.find(it.def); return d && <Tile key={id} name={d.name} drag={{ kind: 'item', def: it.def, look: it.look, stored: id }} picture={<Thumb kind="item" def={it.def} look={it.look} />} onPick={() => place({ kind: 'item', def: it.def, look: it.look, stored: id })} />; })
        : <p class="note">The chest is empty. Pack a piece away and it waits here, free to put back.</p>}
    </div></Scroll>
  </section>;
}
