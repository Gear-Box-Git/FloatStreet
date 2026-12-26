import { addLabView } from '@/app/labViews';
import type { Side } from '@/core/types';
import { rooms } from '@/data/defs';
import { makeRoom } from './rooms';
import { roomModel } from './tools/roomModel';

/** /lab.html?block=bathroom,bedroom shows rooms as the crane carries them; block=all shows the lot. */
addLabView('block', (into, q, { art }) => {
  const want = q.get('block')!, ids = want === 'all' ? rooms.all().map((r) => r.id) : want.split(',');
  const low = new Set<Side>(['s', 'e']);
  ids.forEach((id, i) => {
    const made = makeRoom(id, { x: 0, z: 0 }), { group } = roomModel(art, made.room, made.items, low);
    group.position.set((i % 4) * 6, 0.25, Math.floor(i / 4) * 5.5);
    into.add(group);
  });
});
