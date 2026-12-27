import { useEffect, useState } from 'preact/hooks';
import type { Id } from '@/core/types';
import { Btn, FlagTag, MiniHouse } from '../bits';
import { game, slowTick, state } from '../ctx';
import { FLAGS, moodFlag } from '../lib/words';
import { frameHouse, layout, useCover, viewing } from '../stage';
import { EditBar } from '../tray';
import { friendAt } from './friends';

export function Harbour() {
  void slowTick.value;
  const s = state.value, sim = game.services.find('sim'), [at, setAt] = useState<Id>(viewing.value ?? s.player.house), ref = useCover<HTMLElement>(layout.value === 'short' ? (s.settings.leftHanded ? 'left' : 'right') : 'bottom');
  useEffect(() => { frameHouse(at, 'closed'); document.getElementById(`berth-${at}`)?.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: s.settings.reduceMotion ? 'auto' : 'smooth' }); }, [at]);
  useEffect(() => game.services.find('world')?.addGestures({ priority: 10, tap: (_p, hit) => { if (!hit.house) return false; setAt(hit.house); return true; } }), []);
  const leave = () => { game.setMode('live'); frameHouse(at); };
  // Coming away from the harbour by any other road still opens the house up again.
  useEffect(() => () => { if (viewing.value) game.services.find('world')?.focus(viewing.value, 'open'); }, []);
  const people = (id: Id) => Object.values(s.residents).filter((r) => r.home === id);
  return <>
    <EditBar icon="map" title="Harbour" done="Done" history={false} onDone={leave} />
    <section class="dock harbour card" ref={ref} aria-label="Houses on the street">
      {Object.values(s.houses).map((h) => {
        const who = people(h.id), flag = sim?.flagOf(h.id) ?? (who.map(moodFlag).find((f) => f !== 'sun') ?? 'sun'), mine = h.id === s.player.house;
        return <article key={h.id} id={`berth-${h.id}`} class={`berth ${at === h.id ? 'on' : ''}`}>
          <button type="button" class="berth-pick" aria-pressed={at === h.id} aria-label={`${h.name}, ${FLAGS[flag].label}`} onClick={() => { game.bus.emit('ui.tap', { kind: 'select' }); setAt(h.id); }}>
            <span class="berth-pic"><MiniHouse h={h} /><FlagTag flag={flag} /></span>
            <span class="berth-text"><b>{h.name}</b><small>{mine ? 'Your house' : `${friendAt(h.id) ? `Moored with you: ${friendAt(h.id)}` : who.map((r) => r.name).join(' and ') || 'Nobody home'}`}</small><small class="why">{sim?.flagReason(h.id) || FLAGS[flag].label.replace(/^./, (c) => c.toUpperCase())}</small></span>
          </button>
          {at === h.id && <Btn class="chip coral" icon="walk" size={20} sound="confirm" onClick={leave}>{mine ? 'Go home' : 'Visit'}</Btn>}
        </article>;
      })}
    </section>
  </>;
}
