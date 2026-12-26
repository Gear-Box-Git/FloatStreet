/** The few things that differ between a browser and the Android app. Used by the rescue screen too, so it stays small. */
import { Capacitor, registerPlugin } from '@capacitor/core';
import type { Platform } from '@/save/service';

/** Written in android/app/src/main/java/com/gearboxgit/floatstreet/ShellPlugin.java. */
interface Shell {
  /** Asks where to keep the file, then writes it. */
  saveFile(o: { name: string; text: string }): Promise<{ done: boolean }>;
  shareText(o: { text: string }): Promise<{ done: boolean }>;
  shareFile(o: { name: string; text: string }): Promise<{ done: boolean }>;
}
const shell = registerPlugin<Shell>('Shell');
export const inApp = (): boolean => Capacitor.isNativePlatform();

function download(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/octet-stream' })), a = document.createElement('a');
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Whether there is a share sheet for words. Not every browser has one. */
export const canShareText = (): boolean => inApp() || typeof navigator.share === 'function';
/** False if they backed out. */
export async function shareText(text: string): Promise<boolean> {
  if (inApp()) return (await shell.shareText({ text })).done;
  try { await navigator.share({ text }); return true; } catch { return false; }
}

export const platform: Platform = {
  async give(name, text, how) {
    if (inApp()) return (await (how === 'share' ? shell.shareFile({ name, text }) : shell.saveFile({ name, text }))).done;
    if (how === 'share') {
      const files = [new File([text], name, { type: 'text/plain' })];
      if (navigator.canShare?.({ files })) {
        try { await navigator.share({ files, title: name }); return true; }
        catch (e) { if ((e as DOMException).name === 'AbortError') return false; }
      }
    }
    download(name, text);
    return true;
  },
  pick: () => new Promise((done) => {
    const box = document.createElement('input');
    // No `accept`: Android greys out our files if we name an extension it has never heard of.
    box.type = 'file'; box.style.display = 'none';
    box.onchange = () => { done(box.files?.[0] ?? null); box.remove(); };
    box.addEventListener('cancel', () => { done(null); box.remove(); });
    document.body.append(box); box.click();
  }),
  restart(go) {
    const url = new URL(location.href); url.search = '';
    if ('slot' in go) url.searchParams.set('slot', go.slot); else url.searchParams.set('new', '');
    location.replace(url);
  },
};
