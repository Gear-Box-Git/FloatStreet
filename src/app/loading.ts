/** Drives the loading screen that index.html draws. */
declare module '@/core/events' {
  interface EventMap {
    /** A system with a long `init` can report how far it is, 0..1, and let a frame through with `breathe()`. */
    'boot.progress': { part: number; text?: string };
  }
}
const boot = () => document.getElementById('boot');

export function progress(part: number, text?: string): void {
  const bar = boot()?.querySelector<HTMLElement>('.bar i'), line = boot()?.querySelector('p');
  if (bar) bar.style.transform = `translateX(${Math.round(Math.min(1, part) * 100) - 100}%)`;
  if (line && text) line.textContent = text;
}
/** Lets the browser draw. The timer covers a hidden page, where no frame ever comes. */
export const breathe = (): Promise<void> => new Promise((done) => {
  const t = setTimeout(done, 120);
  requestAnimationFrame(() => setTimeout(() => { clearTimeout(t); done(); }));
});
/** Takes the loading screen away. `now` skips the fade. */
export async function finishLoading(now = false): Promise<void> {
  const el = boot();
  if (!el) return;
  if (!now) { progress(1); el.classList.add('gone'); await new Promise((done) => setTimeout(done, 480)); }
  el.remove();
}
