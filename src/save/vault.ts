/** Where save text is kept. IndexedDB on a device, a Map in tests and when the browser refuses. */
import { SaveError } from './format';

export interface Vault {
  /** False when nothing outlives the page, so the player can be told. */
  readonly lasting: boolean;
  read(key: string): Promise<string | null>;
  /** Resolves once the text is safely written. */
  write(key: string, text: string): Promise<void>;
  remove(keys: string[]): Promise<void>;
  keys(): Promise<string[]>;
}

export class MemoryVault implements Vault {
  readonly lasting = false;
  readonly map = new Map<string, string>();
  async read(key: string): Promise<string | null> { return this.map.get(key) ?? null; }
  async write(key: string, text: string): Promise<void> { this.map.set(key, text); }
  async remove(keys: string[]): Promise<void> { for (const k of keys) this.map.delete(k); }
  async keys(): Promise<string[]> { return [...this.map.keys()]; }
}

const STORE = 'saves';
const troubled = (e: unknown): SaveError => new SaveError('storage', (e as DOMException | null)?.name === 'QuotaExceededError'
  ? 'This device is full, so the game can’t save. Free some space, then carry on.' : 'This device wouldn’t let the game save.');

export class DeviceVault implements Vault {
  readonly lasting = true;
  private db: Promise<IDBDatabase> | null = null;

  private open(): Promise<IDBDatabase> {
    return this.db ??= new Promise<IDBDatabase>((done, fail) => {
      const ask = indexedDB.open('float-street', 1);
      ask.onupgradeneeded = () => void ask.result.createObjectStore(STORE);
      ask.onsuccess = () => {
        // The system may close it under us when space runs low. Reopen on the next call.
        ask.result.onclose = () => { this.db = null; };
        ask.result.onversionchange = () => { ask.result.close(); this.db = null; };
        done(ask.result);
      };
      ask.onerror = () => { this.db = null; fail(troubled(ask.error)); };
    });
  }
  private async run<T>(mode: IDBTransactionMode, act: (s: IDBObjectStore) => IDBRequest<T> | void, again = true): Promise<T | undefined> {
    const db = await this.open();
    let tx: IDBTransaction;
    try { tx = db.transaction(STORE, mode, { durability: 'strict' }); }
    catch (e) { this.db = null; if (again) return this.run(mode, act, false); throw troubled(e); }
    return new Promise<T | undefined>((done, fail) => {
      const ask = act(tx.objectStore(STORE));
      // Wait for the transaction, not the request: only then is it on disk.
      tx.oncomplete = () => done(ask ? ask.result : undefined);
      tx.onabort = tx.onerror = () => fail(troubled(tx.error));
    });
  }
  async read(key: string): Promise<string | null> { const v = await this.run<unknown>('readonly', (s) => s.get(key)); return typeof v === 'string' ? v : null; }
  async write(key: string, text: string): Promise<void> { await this.run('readwrite', (s) => s.put(text, key)); }
  async remove(keys: string[]): Promise<void> { await this.run('readwrite', (s) => { for (const k of keys) s.delete(k); }); }
  async keys(): Promise<string[]> { return ((await this.run('readonly', (s) => s.getAllKeys())) ?? []).map(String); }
}

/** One key that can be written at once, while the page is being closed. localStorage on a device. */
export interface Note { get(): string | null; set(text: string): void; clear(): void }
export const deviceNote: Note = {
  get() { try { return localStorage.getItem('floatstreet.note'); } catch { return null; } },
  set(text) { try { localStorage.setItem('floatstreet.note', text); } catch { /* the slower write is on its way */ } },
  clear() { try { localStorage.removeItem('floatstreet.note'); } catch { /* nothing was kept */ } },
};
export const noNote: Note = { get: () => null, set() {}, clear() {} };

let shared: Vault | null = null;
/** The device's vault, or memory if this browser has none (some private windows). */
export async function deviceVault(): Promise<Vault> {
  if (shared) return shared;
  if (typeof indexedDB === 'undefined') return shared = new MemoryVault();
  const v = new DeviceVault();
  try { await v.keys(); shared = v; } catch (e) { console.warn('No lasting storage here', e); shared = new MemoryVault(); }
  return shared;
}
