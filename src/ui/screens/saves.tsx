import { signal } from '@preact/signals';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { SaveSlot } from '@/save/contracts';
import type { GameState } from '@/core/types';
import { Btn, Modal } from '../bits';
import { game, overlay, toast } from '../ctx';
import { Icon } from '../icons';
import { dayName } from '../lib/words';
import { viewing } from '../stage';

export const slots = signal<SaveSlot[] | null>(null);
export async function refreshSaves(): Promise<void> { try { slots.value = (await game.services.find('save')?.list()) ?? []; } catch (err) { console.error(err); slots.value = []; } }
/** Swap in another harbour and start it from the live view. */
export function enter(s: GameState, fresh: boolean): void {
  game.store.replace(s); viewing.value = null; overlay.value = null;
  game.bus.emit('game.loaded', { fresh }); game.setMode('live');
}
export async function open(slot: SaveSlot): Promise<void> {
  const s = await game.services.find('save')?.load(slot.id).catch(() => null);
  if (s) enter(s, false); else toast('That save would not open.');
}
export const ago = (then: number, now = Date.now()): string => {
  const m = Math.round((now - then) / 60000);
  return m < 2 ? 'just now' : m < 60 ? `${m} minutes ago` : m < 120 ? 'an hour ago' : m < 1440 ? `${Math.round(m / 60)} hours ago` : m < 2880 ? 'yesterday' : `${Math.round(m / 1440)} days ago`;
};

export function SavesCard() {
  const save = game.services.find('save'), [sure, setSure] = useState<string | null>(null), [note, setNote] = useState(''), file = useRef<HTMLInputElement>(null), list = slots.value ?? [];
  useEffect(() => { void refreshSaves(); }, []);
  const tell = (what: Promise<string>) => void what.then(setNote, (err) => { console.error(err); setNote('That did not work. Your game is untouched.'); });
  const exportIt = async () => {
    const url = URL.createObjectURL(await save!.exportFile()), a = document.createElement('a');
    a.href = url; a.download = `float-street-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
    return 'A copy is in your downloads.';
  };
  return <Modal title="Saved games" onClose={() => { overlay.value = null; }} class="saves">
    {list.length ? <ul>{list.map((x) => <li key={x.id}>
      <button type="button" class="save-row" onClick={() => void open(x)}><Icon name="home" size={26} /><span class="grow"><b>{x.name}</b><small>Day {x.day + 1}, a {dayName(x.day)}. Saved {ago(x.savedAt)}.</small></span></button>
      {sure === x.id ? <Btn class="chip coral" onClick={() => { setSure(null); tell(save!.remove(x.id).then(refreshSaves).then(() => 'Removed.')); }}>Really remove</Btn> : <Btn icon="bin" label={`Remove ${x.name}`} class="round wash" onClick={() => setSure(x.id)} />}
    </li>)}</ul> : <p class="note">{save ? 'Nothing saved yet. The game saves itself as you play.' : 'Saving is not available here.'}</p>}
    {save && <div class="line wrap"><Btn class="chip" icon="save" size={20} onClick={() => tell(exportIt())}>Keep a copy</Btn><Btn class="chip" icon="load" size={20} onClick={() => file.current?.click()}>Bring one in</Btn>
      <input ref={file} type="file" accept=".json,application/json" hidden onChange={(e) => { const f = e.currentTarget.files?.[0]; if (f) tell(save.importFile(f).then((s) => { enter(s, false); return ''; })); }} /></div>}
    <p class="note" role="status">{note}</p>
  </Modal>;
}
