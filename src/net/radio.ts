import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';

/** What the Android app can do that a web page cannot: find other devices on the same Wi-Fi. */
export interface Radio {
  /** May we reach the local network? `ask` puts Android's question to the player if that is still open. */
  allow(ask: boolean): Promise<boolean>;
  /** Our own address on the Wi-Fi, if we have one. */
  here(): Promise<string | null>;
  /** Show up on other devices' lists, and take calls. */
  open(name: string): Promise<void>;
  close(): Promise<void>;
  look(): Promise<void>;
  stopLooking(): Promise<void>;
  /** Hand a code to one of those found. An empty reply is a no. */
  call(id: string, code: string): Promise<{ reply: string; from: string }>;
  answer(call: string, reply: string): Promise<void>;
  on(e: 'found' | 'gone', fn: (n: { id: string; name: string }) => void): () => void;
  /** Android stopped showing us, or stopped looking. */
  on(e: 'failed', fn: (x: { what: 'open' | 'look' }) => void): () => void;
  on(e: 'call', fn: (c: { call: string; code: string; from: string }) => void): () => void;
}

/** Written in android/app/src/main/java/com/gearboxgit/floatstreet/NearbyPlugin.java. */
interface NearbyPlugin {
  allow(o: { ask: boolean }): Promise<{ allowed: boolean }>;
  here(): Promise<{ address?: string }>;
  open(o: { name: string }): Promise<void>;
  close(): Promise<void>;
  look(): Promise<void>;
  stopLooking(): Promise<void>;
  call(o: { id: string; code: string }): Promise<{ reply: string; from: string }>;
  answer(o: { call: string; reply: string }): Promise<void>;
  addListener(e: string, fn: (x: never) => void): Promise<PluginListenerHandle>;
}

export function appRadio(): Radio | null {
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable('Nearby')) return null;
  const p = registerPlugin<NearbyPlugin>('Nearby');
  return {
    allow: async (ask) => (await p.allow({ ask })).allowed,
    here: async () => (await p.here()).address ?? null,
    open: (name) => p.open({ name }), close: () => p.close(), look: () => p.look(), stopLooking: () => p.stopLooking(),
    call: (id, code) => p.call({ id, code }), answer: (call, reply) => p.answer({ call, reply }),
    on: (e: string, fn: (x: never) => void) => { const h = p.addListener(e, fn); return () => void h.then((l) => l.remove()); },
  };
}
