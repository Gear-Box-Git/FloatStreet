import { defineCommand, reject } from '@/core/store';

defineCommand('clock.speed', {}, (s, a) => { s.clock.speed = a.speed; });
defineCommand('player.active', {}, (s, a) => {
  const r = s.residents[a.resident];
  if (!r || r.home !== s.player.house) return reject('They don’t live here.');
  s.player.active = a.resident;
});
defineCommand('settings.set', {}, (s, a) => { Object.assign(s.settings, a.patch); });
