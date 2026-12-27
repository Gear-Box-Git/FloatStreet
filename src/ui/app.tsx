import { game, mode, overlay, questTick, state } from './ctx';
import { layout } from './stage';
import { Bubbles, Live } from './screens/live';
import { Build } from './screens/build';
import { Decorate } from './screens/decorate';
import { Create } from './screens/create';
import { Dress } from './screens/dress';
import { Talk } from './screens/talk';
import { Harbour } from './screens/harbour';
import { Title } from './screens/title';
import { SettingsCard } from './screens/settings';
import { JournalCard } from './screens/journal';
import { SavesCard } from './screens/saves';
import { FriendsLayer } from './screens/friends';
import { Toasts } from './toasts';
import { studio } from './prints/state';
import { Studio } from './prints/studio';
import './friends.css';

export function App() {
  const s = state.value.settings, m = mode.value.id;
  void questTick.value;
  // A conversation is drawn whenever there is one, whichever mode it was started from.
  const talking = !!game.services.find('quests')?.talk();
  return <div id="ui-root" class={`ui ${layout.value} ${s.bigText ? 'big' : ''} ${s.leftHanded ? 'left' : ''} ${s.reduceMotion ? 'calm' : ''}`}>
    {talking ? <Talk /> : m === 'build' ? <Build /> : m === 'decorate' ? <Decorate /> : m === 'dress' ? <Dress /> : m === 'create' ? <Create /> : m === 'harbour' ? <Harbour /> : m === 'title' ? <Title /> : <Live />}
    {!talking && m === 'live' && <Bubbles />}
    {overlay.value === 'settings' && <SettingsCard />}{overlay.value === 'saves' && <SavesCard />}{overlay.value === 'journal' && <JournalCard />}
    {studio.value && <Studio job={studio.value} />}
    <FriendsLayer quiet={talking} />
    <Toasts />
  </div>;
}
