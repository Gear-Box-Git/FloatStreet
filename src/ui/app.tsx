import { game, mode, overlay, questTick, state } from './ctx';
import { layout } from './stage';
import { Bubbles, Live } from './screens/live';
import { Build } from './screens/build';
import { Decorate } from './screens/decorate';
import { Create } from './screens/create';
import { Dress } from './screens/dress';
import { Talk } from './screens/talk';
import { Title } from './screens/title';
import { SettingsCard } from './screens/settings';
import { JournalCard } from './screens/journal';
import { SavesCard } from './screens/saves';
import { FriendsLayer } from './screens/friends';
import { Toasts } from './toasts';
import { studio } from './prints/state';
import { Studio } from './prints/studio';
import './friends.css';
import { hudParts, panel, panels, screens } from './extend';
import.meta.glob('./life/*.tsx', { eager: true });

export function App() {
  const s = state.value.settings, m = mode.value.id;
  void questTick.value;
  // A conversation is drawn whenever there is one, whichever mode it was started from.
  const talking = !!game.services.find('quests')?.talk();
  const Own = screens.find(m)?.view, card = panel.value, Panel = card && panels.find(card.id)?.view;
  return <div id="ui-root" class={`ui ${layout.value} ${s.bigText ? 'big' : ''} ${s.leftHanded ? 'left' : ''} ${s.reduceMotion ? 'calm' : ''}`}>
    {talking ? <Talk /> : Own ? <Own /> : m === 'build' ? <Build /> : m === 'decorate' ? <Decorate /> : m === 'dress' ? <Dress /> : m === 'create' ? <Create /> : m === 'title' ? <Title /> : <Live />}
    {!talking && m === 'live' && <><Bubbles />{hudParts.all().filter((p) => p.low === undefined).map((p) => <p.view key={p.id} />)}<div class="hud-low">{hudParts.all().filter((p) => p.low !== undefined).sort((a, b) => a.low! - b.low!).map((p) => <p.view key={p.id} />)}</div></>}
    {card && Panel && <Panel key={`${card.id} ${JSON.stringify(card.args)}`} args={card.args} close={() => { panel.value = null; }} />}
    {overlay.value === 'settings' && <SettingsCard />}{overlay.value === 'saves' && <SavesCard />}{overlay.value === 'journal' && <JournalCard />}
    {studio.value && <Studio job={studio.value} />}
    <FriendsLayer quiet={talking} />
    <Toasts />
  </div>;
}
