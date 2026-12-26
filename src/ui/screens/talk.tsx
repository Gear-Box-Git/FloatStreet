import { useEffect, useRef } from 'preact/hooks';
import { quests } from '@/quests/contracts';
import { Btn, Portrait } from '../bits';
import { game, keys, pushBack, questTick, state } from '../ctx';
import { Icon } from '../icons';
import { framePeople, letGo, useCover } from '../stage';

export function Talk() {
  void questTick.value;
  const q = game.services.find('quests'), t = q?.talk(), s = state.value, ref = useCover<HTMLElement>('bottom'), top = useCover<HTMLElement>('top'), first = useRef<HTMLButtonElement>(null);
  const who = t && (t.line.who === 'player' ? s.player.active : t.line.who), r = who ? s.residents[who] : undefined, waiting = !!t?.choices.length;
  // Look at the two of them from nearly eye height, then put the camera back.
  useEffect(() => {
    if (!t) return;
    const rig = game.services.find('world')?.rig, was = rig && { ...rig.shot };
    framePeople([s.player.active, t.with], { pitch: 0.16, room: 1.6 });
    return () => { letGo(); if (rig && was) void rig.go(was, s.settings.reduceMotion ? 0 : 0.8); };
  }, [t?.with]);
  // Back never throws a choice away. It only moves on when moving on is all there is to do.
  useEffect(() => pushBack(() => { const now = q?.talk(); if (now && !now.choices.length) q?.next(); }), []);
  useEffect(() => { if (keys) first.current?.focus({ preventScroll: true }); }, [t?.line, waiting]);
  if (!t || !q) return null;
  const pinned = q.pinned(), def = t.quest ? quests.find(t.quest) : undefined, dots = pinned && pinned.id === t.quest ? pinned.dots : null;
  return <>
    <button type="button" class="talk-anywhere" tabIndex={-1} aria-hidden="true" onClick={() => { if (!waiting) q.next(); }} />
    <header class="talk-title card" ref={top}><h1>{def?.title ?? s.residents[t.with]?.name}</h1>
      {dots && dots.total > 1 && <span class="dots" role="img" aria-label={`Part ${Math.min(dots.done + 1, dots.total)} of ${dots.total}`}>{Array.from({ length: dots.total }, (_, i) => <i key={i} class={i < dots.done ? 'done' : i === dots.done ? 'now' : ''} />)}</span>}</header>
    <section class={`dock talk card ${waiting ? 'choosing' : ''}`} ref={ref} aria-label="Conversation">
      {r && <Portrait r={r} />}
      <div class="said" onClick={() => { if (!waiting) q.next(); }}>
        <h2>{r?.name ?? s.player.name}</h2>
        <p key={t.line.text} aria-live="polite">{t.line.text}</p>
      </div>
      {waiting ? <div class="choices">{t.choices.map((c, i) => <button type="button" ref={i ? undefined : first} key={c.id} class={`choice ${c.tone ?? 'plain'}`} onClick={() => { game.bus.emit('ui.tap', { kind: 'confirm' }); q.choose(c.id); }}><Icon name={c.icon ?? 'chat'} size={28} /><span>{c.text}</span></button>)}</div>
        : <Btn class="onward" ref={first} onClick={() => q.next()}>{t.more ? 'Go on' : 'Finish'}<Icon name="next" size={20} /></Btn>}
    </section>
  </>;
}
