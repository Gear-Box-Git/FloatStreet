import { useEffect, useState } from 'preact/hooks';
import { newGame } from '@/app/newGame';
import { Btn, Modal } from '../bits';
import { startGuide } from '../guide';
import { game, overlay } from '../ctx';
import { ago, enter, open, refreshSaves, slots } from './saves';

export function Title() {
  const [naming, setNaming] = useState(false), [name, setName] = useState(''), latest = [...(slots.value ?? [])].sort((a, b) => b.savedAt - a.savedAt)[0];
  useEffect(() => { void refreshSaves(); }, []);
  const begin = () => { const was = game.store.state.settings, s = newGame(Date.now() % 2147483647, name.trim() || 'Neighbour'); enter(startGuide({ ...s, settings: was }), true); };
  return <div class="title">
    <div class="title-in">
      <Logo />
      <p class="strap">Every house floats. Bring your own curtains.</p>
      {/* The buttons wait for the list, or “New harbour” would jump out from under a quick finger. */}
      {slots.value && <>
      {latest && <Btn class="big coral" icon="play" onClick={() => void open(latest)}><span>Carry on<small>{latest.name}, {ago(latest.savedAt)}</small></span></Btn>}
      <Btn class={`big ${latest ? 'sunny' : 'coral'}`} icon="plus" onClick={() => setNaming(true)}>New harbour</Btn>
      <div class="line">{!!slots.value?.length && <Btn class="chip card" icon="book" size={20} onClick={() => { overlay.value = 'saves'; }}>Saved games</Btn>}<Btn class="chip card" icon="gear" size={20} onClick={() => { overlay.value = 'settings'; }}>Settings</Btn></div>
      </>}
    </div>
    {naming && <Modal title="Moving in" onClose={() => setNaming(false)} class="naming"><form onSubmit={(e) => { e.preventDefault(); begin(); }}>
      <label>What should the neighbours call you?<input value={name} maxLength={18} autocomplete="off" placeholder="Neighbour" onInput={(e) => setName(e.currentTarget.value)} /></label>
      <p class="note">Mara and Ellis have the kettle on. Your other saved games stay as they are.</p><button type="submit" class="btn big coral">Move in</button></form></Modal>}
  </div>;
}

const Logo = () => <h1 class="logo" aria-label="Float Street"><svg viewBox="0 0 120 70" aria-hidden="true">
  <path d="M34 48V26L52 12l18 14v22z" fill="#e2613f" /><path d="m29 28 23-18 23 18" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" /><path d="M46 48V34h11v14z" fill="#17545c" />
  <path d="M84 48V12" stroke="#fff" stroke-width="3.5" stroke-linecap="round" /><path d="M85.5 13h23l-5 7 5 7h-23z" fill="#e9b93c" /><path d="M20 49h80l-4 11H24z" fill="#1f3a5f" /><path d="M18 49h84" stroke="#fff" stroke-width="4.5" stroke-linecap="round" />
  <path d="M6 65q9-6 18 0t18 0 18 0 18 0 18 0 18 0" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="3" stroke-linecap="round" /></svg><span>Float Street</span></h1>;
