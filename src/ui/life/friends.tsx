import { Btn } from '../bits';
import { openFriends } from '../screens/friends';
import { harbourEntries } from './entries';

/** Mooring with friends starts from the map as well as from home. */
harbourEntries.add({ id: 'friends', view: () => <Btn class="card hb-friends" icon="friends" size={22} onClick={() => openFriends()}>Friends</Btn> });
