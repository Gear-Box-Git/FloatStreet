import { useState } from 'preact/hooks';
import type { Settings } from '@/core/types';
import { Btn, Modal, Segments, Slider, Switch } from '../bits';
import { act, game, mergeKey, mode, overlay, state } from '../ctx';

const WEATHER = { all: 'Some rain most weeks, and one good storm. Less movement turns off the flashes.', calm: 'Rain, but no thunder or lightning.', fine: 'Not a drop, all year round.' };
export function SettingsCard() {
  const s = state.value.settings, set = (patch: Partial<Settings>) => void act('settings.set', { patch }, mergeKey('settings')), save = game.services.find('save'), [note, setNote] = useState(''), title = mode.value.id === 'title', [credits, setCredits] = useState<string | null>(null);
  if (credits !== null) return <Modal title="Thanks to" onClose={() => setCredits(null)} class="settings"><p class="note">Float Street is built with the work of these generous people.</p><pre class="licences">{credits}</pre></Modal>;
  return <Modal title="Settings" onClose={() => { overlay.value = null; }} class="settings">
    <div class="cols">
      <section><h3>Sound</h3><div class="sliders">
        <Slider name="Music" value={s.music} onInput={(music) => set({ music })} /><Slider name="Effects" value={s.sound} onInput={(sound) => set({ sound })} /><Slider name="Voices" value={s.voices} onInput={(voices) => set({ voices })} /></div>
        <h3>Picture</h3><Segments label="Picture quality" options={[{ id: 'auto', name: 'Auto' }, { id: 'low', name: 'Low' }, { id: 'medium', name: 'Medium' }, { id: 'high', name: 'High' }]} value={s.quality} onPick={(quality) => set({ quality: quality as Settings['quality'] })} />
        <p class="note">Auto picks what your device can manage smoothly.</p></section>
      <section><h3>Weather</h3><Segments label="Weather" options={[{ id: 'all', name: 'As it comes' }, { id: 'calm', name: 'No storms' }, { id: 'fine', name: 'Always dry' }]} value={s.weather ?? 'all'} onPick={(weather) => set({ weather })} />
        <p class="note">{WEATHER[s.weather ?? 'all']}</p>
        <h3>Comfort</h3>
        <Switch name="Bigger text" on={s.bigText} onChange={(bigText) => set({ bigText })} />
        <Switch name="Left-handed" note="Buttons and panels move to the left" on={s.leftHanded} onChange={(leftHanded) => set({ leftHanded })} />
        <Switch name="Less movement" note="Still panels, no camera glides, no lightning" on={s.reduceMotion} onChange={(reduceMotion) => set({ reduceMotion })} />
        <Switch name="Snap furniture to walls" on={s.snap} onChange={(snap) => set({ snap })} />
        <Switch name="Growing older" note={s.ageing ? 'Birthdays, grey hairs, and nobody leaves unless you say so' : 'Everyone stays just as they are'} on={s.ageing} onChange={(ageing) => set({ ageing })} /></section>
    </div>
    <div class="line wrap foot">
      {!title && save && <Btn class="chip" icon="save" size={20} onClick={() => void save.save().then(() => setNote('Saved.'), () => setNote('That would not save. Is the device full?'))}>Save now</Btn>}
      <Btn class="chip" icon="book" size={20} onClick={() => { overlay.value = 'saves'; }}>Saved games</Btn>
      {!title && <Btn class="chip" icon="home" size={20} onClick={() => { void save?.save().catch(console.error); overlay.value = null; game.setMode('title'); }}>Title screen</Btn>}
      <Btn class="chip" icon="book" size={20} onClick={() => void fetch('licences.txt').then((r) => r.text()).then(setCredits, () => setNote('The licences would not open.'))}>Licences</Btn>
      <span class="note" role="status">{note}</span>
    </div>
  </Modal>;
}
