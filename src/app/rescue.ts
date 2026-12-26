/**
 * What the player sees when the game cannot start or cannot carry on: a way to keep their save, and
 * ways back in. It reads the saves by itself, so it works when no part of the game does.
 */
import { dayNumber, fileName, SaveError } from '@/save/format';
import { Slots, type Found } from '@/save/slots';
import { deviceNote, deviceVault } from '@/save/vault';
import { platform } from './platform';

/** An error whose message is written for the player. */
export class PlainError extends Error {}

const css = `#rescue{position:fixed;inset:0;z-index:1001;overflow:auto;display:flex;pointer-events:auto;box-sizing:border-box;padding:max(20px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) max(20px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left));background:radial-gradient(120% 90% at 50% 38%,#3aa3bd 0,#1b7f9e 46%,#14657f 100%);color:#1d3439;font:500 17px/1.45 'Nunito Sans Variable',system-ui,sans-serif}
#rescue main{margin:auto;width:min(100%,520px);box-sizing:border-box;padding:26px 28px 24px;border-radius:28px;background:#fffffff0;box-shadow:0 10px 40px #0d304033}
#rescue h1{margin:0 0 8px;font:600 30px/1.15 'Outfit Variable',system-ui,sans-serif}#rescue p{margin:0 0 14px}
#rescue button{display:block;width:100%;min-height:54px;margin-top:10px;padding:8px 18px;border:0;border-radius:18px;background:#e2eeee;color:#1d3439;font:700 17px/1.2 'Nunito Sans Variable',system-ui,sans-serif;touch-action:manipulation}
#rescue button.main{background:#e2613f;color:#fff}#rescue button:active{transform:scale(.985)}#rescue button:focus-visible,#rescue summary:focus-visible{outline:3px solid #17545c;outline-offset:2px}
#rescue details{margin-top:16px;font-size:14px}#rescue summary{padding:14px 0;cursor:pointer}#rescue pre{margin:0;max-height:180px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;user-select:text;-webkit-user-select:text}`;

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = ''): HTMLElementTagNameMap[K] => Object.assign(document.createElement(tag), { textContent: text });
const go = (search: string) => () => { const u = new URL(location.href); u.search = search; location.replace(u); };

export async function showRescue(error: unknown): Promise<void> {
  if (document.getElementById('rescue')) return;
  console.error(error);
  let copies: (Found & { intact: boolean })[] = [];
  try { copies = await new Slots(await deviceVault(), deviceNote).copies(); } catch (e) { console.error(e); }
  const best = copies[0], plain = error instanceof PlainError || error instanceof SaveError, box = el('div'), card = el('main'), note = el('p');
  box.id = 'rescue'; box.setAttribute('role', 'alertdialog'); box.setAttribute('aria-label', 'The game has stopped');
  card.append(el('h1', 'We’ve run aground'));
  card.append(el('p', plain ? error.message : 'Something went wrong and the game has stopped.'));
  if (best) card.append(el('p', best.intact ? `${best.header.name}, day ${dayNumber(best.header)}, is safe on this device. Keep a copy before you try anything else.` : 'Your save has some damage. Keep a copy, in case it can be mended.'));
  const button = (text: string, act: () => unknown, main = false) => { const b = el('button', text); b.type = 'button'; if (main) b.className = 'main'; b.onclick = act; card.append(b); };
  if (best) {
    button('Keep a copy of my save', async () => {
      try { note.textContent = (await platform.give(fileName(best.header), best.text, 'file')) ? 'Copy kept.' : ''; } catch { note.textContent = 'The copy couldn’t be written. Try somewhere else.'; }
    }, true);
  }
  button('Try again', go(''), !best);
  if (best && copies.some((c) => c.intact && c !== best && c.header.slot === best.header.slot)) button('Go back to an earlier save', go('?earlier'));
  if (best) button('Start a new house, and keep this one', go('?new'));
  note.setAttribute('role', 'status'); note.style.margin = '12px 0 0'; card.append(note);
  const more = el('details'), why = el('pre', String((error as Error)?.stack ?? error));
  more.append(el('summary', 'What went wrong, for a bug report'), why); card.append(more);
  const style = el('style', css); box.append(style, card);
  document.getElementById('boot')?.remove(); document.body.append(box);
  document.documentElement.dataset.rescue = 'true';
}
