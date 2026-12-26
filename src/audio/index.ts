import type { EventMap } from '@/core/events';
import type { Game, System } from '@/core/game';
import type { Resident } from '@/core/types';
import { Bank } from './bank';
import type { AudioService, SoundId, Track } from './contracts';
import { Director, trackFor } from './director';
import { Harbour } from './harbour';
import { Mixer } from './mixer';
import { EFFECTS } from './synth/effects';
import { planSpeech } from './synth/speech';

const TAPS: Record<EventMap['ui.tap']['kind'], SoundId> = { button: 'tap', select: 'select', back: 'back', confirm: 'confirm', error: 'error' };
/** Ready before anything else, because they answer a finger. */
const FIRST: SoundId[] = ['tap', 'select', 'back', 'confirm', 'error', 'pickup', 'place', 'rotate', 'paint', 'step-wood'];

/**
 * Sounds for changes that no hands-on tool makes a noise for. The build tools play pickup, place,
 * rotate, crane and crane-drop themselves, because only they know when the thing lands.
 */
export function soundOf(type: string, args: unknown): SoundId | null {
  const a = (args ?? {}) as { patch?: object; style?: string; furnished?: boolean };
  switch (type) {
    case 'item.look': return 'paint';
    case 'room.style': return a.style ? 'hammer' : 'paint';
    case 'exterior.set': return Object.keys(a.patch ?? {}).every((k) => k.endsWith('Look')) ? 'paint' : 'hammer';
    case 'opening.set': case 'access.set': return 'hammer';
    case 'item.store': case 'item.remove': case 'room.remove': case 'access.remove': return 'pack';
    case 'resident.wear': case 'resident.occasion': return 'cloth';
    case 'resident.hair': return 'snip';
    case 'recipe.save': return 'chime';
    default: return null;
  }
}

export class GameAudio implements AudioService {
  private bank: Bank | null = null;
  private ctx: AudioContext | null = null;
  private mixer: Mixer | null = null;
  private director: Director | null = null;
  private harbour: Harbour | null = null;
  private asked: Track | null = null;
  private saying: { stop(fade: number): void } | null = null;
  private line = 0;
  private spoken = { text: '', at: -1e9, seconds: 0 };
  private commandAt = new Map<SoundId, number>();
  private off: (() => void)[] = [];

  constructor(private game: Game) {
    this.listen();
    if (typeof window === 'undefined' || typeof AudioContext === 'undefined') return;
    const wake = (): void => this.unlock();
    for (const e of ['pointerup', 'touchend', 'click', 'keydown'] as const) { window.addEventListener(e, wake, { capture: true, passive: true }); this.off.push(() => window.removeEventListener(e, wake, { capture: true })); }
    // Silent the moment the game is put away, and back where it left off.
    const look = (): void => { if (!this.ctx) return; if (document.hidden) void this.ctx.suspend(); else void this.ctx.resume().catch(() => undefined); };
    document.addEventListener('visibilitychange', look); this.off.push(() => document.removeEventListener('visibilitychange', look));
  }

  play(id: SoundId, opts: { volume?: number; pitch?: number; pan?: number } = {}): void {
    if (this.ctx?.state !== 'running') return;
    this.mixer?.play(id, opts);
    if (id === 'quest-done') this.mixer?.duck(2.6, 0.3); else if (id === 'quest-start') this.mixer?.duck(1.2, 0.5);
  }
  speak(voice: string, pitch: number, text: string, mood?: string): number {
    if (!text.trim()) { this.hush(); return 0; }
    // A line announced on the bus and then drawn by the interface is still one line.
    const now = Date.now(); if (text === this.spoken.text && now - this.spoken.at < 1500) return this.spoken.seconds;
    const line = planSpeech(voice, pitch, text, mood); this.spoken = { text, at: now, seconds: line.seconds };
    if (this.mixer && this.ctx?.state === 'running') {
      this.hush(); const mine = this.line, { mixer } = this;
      mixer.duck(line.seconds, 0.55);
      void mixer.buffer({ kind: 'speech', line }).then((b) => { if (mine === this.line) this.saying = mixer.start(b, { bus: 'voice', volume: 1, room: 0.07 }); }).catch(() => undefined);
    }
    return line.seconds;
  }
  music(track: Track | null): void { this.asked = track; this.choose(); }
  unlock(): void {
    if (typeof AudioContext === 'undefined') return;
    if (!this.ctx) this.open();
    if (this.ctx!.state !== 'running' && !document.hidden) void this.ctx!.resume().catch(() => undefined);
  }
  update(dt: number): void { if (this.ctx?.state === 'running') this.harbour?.update(dt); }
  dispose(): void { for (const f of this.off) f(); this.director?.dispose(); this.bank?.dispose(); void this.ctx?.close(); this.ctx = null; this.mixer = null; }
  /** For tests and the curious. */
  status(): { state: string; piece: string | null } { return { state: this.ctx?.state ?? 'locked', piece: this.director?.playing ?? null }; }

  private open(): void {
    const { game } = this;
    this.ctx = new AudioContext({ latencyHint: 'interactive' }); this.bank = new Bank();
    const mixer = (this.mixer = new Mixer(this.ctx, this.bank)); mixer.setVolumes(game.store.state.settings, true);
    for (const id of FIRST) for (let take = 0; take < EFFECTS[id].takes; take++) void mixer.buffer({ kind: 'effect', id, take }).catch(() => undefined);
    void mixer.prepare().catch(() => undefined);
    this.director = new Director(mixer); this.choose();
    this.harbour = new Harbour(game, mixer, (r, volume, pan, laugh) => this.murmur(r, volume, pan, laugh)); void this.harbour.start().catch(() => undefined);
    for (const id of Object.keys(EFFECTS) as SoundId[]) for (let take = 0; take < EFFECTS[id].takes; take++) void mixer.buffer({ kind: 'effect', id, take }).catch(() => undefined);
  }
  private choose(): void { this.director?.request(this.asked ?? trackFor(this.game.mode.id, this.game.store.state.clock.minute)); }
  private hush(): void { this.line++; this.saying?.stop(0.06); this.saying = null; }
  /** Talk overheard from across the deck. */
  private murmur(r: Resident, volume: number, pan: number, laugh: boolean): void {
    const { mixer } = this; if (!mixer) return;
    const words = ['well', 'tide', 'kettle', 'you', 'never', 'lemon', 'harbour', 'so', 'then', 'boat', 'morning', 'did', 'cake', 'always'], n = laugh ? 3 : 3 + Math.floor(Math.random() * 4);
    const text = Array.from({ length: n }, () => words[Math.floor(Math.random() * words.length)]).join(' ') + (Math.random() < 0.3 ? '?' : '.');
    void mixer.buffer({ kind: 'speech', line: planSpeech(r.voice, r.voicePitch, text, laugh ? 'laugh' : 'neutral') }).then((b) => mixer.start(b, { bus: 'voice', volume, pan, room: 0.2 })).catch(() => undefined);
  }

  private listen(): void {
    const { bus, store } = this.game, on = <K extends keyof EventMap>(k: K, fn: (p: EventMap[K]) => void): void => void this.off.push(bus.on(k, fn));
    on('ui.tap', (e) => this.play(TAPS[e.kind]));
    on('mode.changed', (e) => { this.choose(); if (e.from === 'talk') this.hush(); });
    on('command', (e) => {
      const id = soundOf(e.type, e.args), now = Date.now();
      // Dragging a slider sends many changes. Answer a few of them.
      if (id && now - (this.commandAt.get(id) ?? 0) > 420) { this.commandAt.set(id, now); this.play(id); }
    });
    const seen = new Map<string, string>();
    on('quest.changed', (e) => {
      const was = seen.get(e.quest), key = `${e.status}/${e.step}`; if (was === key) return; seen.set(e.quest, key);
      const before = was?.split('/')[0];
      this.play(e.status === 'offered' ? 'knock' : e.status === 'done' ? 'quest-done' : e.status === 'active' && before !== 'active' ? 'quest-start' : 'quest-step');
    });
    on('flag.changed', (e) => { const id = `flag-${e.to}` as SoundId; if (e.from !== e.to && id in EFFECTS) this.play(id, { volume: e.house === store.state.player.house ? 1 : 0.5 }); });
    on('resident.says', (e) => { const r = store.state.residents[e.resident]; if (r) this.speak(r.voice, r.voicePitch, e.text, e.mood); });
    let { shells, settings } = store.state, { minute } = store.state.clock;
    this.off.push(store.subscribe((s, change) => {
      if (s.settings !== settings) { settings = s.settings; this.mixer?.setVolumes(settings); }
      if (s.shells !== shells) { if (s.shells > shells && change.type !== 'replace' && change.type !== 'undo' && change.type !== 'redo') this.play('shells'); shells = s.shells; }
      if (s.clock.minute !== minute) { minute = s.clock.minute; this.choose(); }
      if (change.type === 'undo') this.play('rotate', { pitch: 0.85 }); else if (change.type === 'redo') this.play('rotate', { pitch: 1.12 });
    }));
  }
}

let audio: GameAudio | null = null;
export const audioSystem: System = {
  id: 'audio',
  init(game) { audio = new GameAudio(game); game.services.provide('audio', audio); },
  update(dt) { audio?.update(dt); },
  dispose() { audio?.dispose(); audio = null; },
};
