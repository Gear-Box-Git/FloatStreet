import { signal } from '@preact/signals';
import { game } from './ctx';
import { Icon } from './icons';

const list = signal<{ id: number; text: string; icon?: string }[]>([]);
let n = 0;
export function listenForToasts(): () => void {
  return game.bus.on('toast', ({ text, icon }) => {
    const id = ++n;
    // The same words twice would only push the first out of the way.
    list.value = [...list.value.filter((t) => t.text !== text), { id, text, icon }].slice(-3);
    setTimeout(() => { list.value = list.value.filter((t) => t.id !== id); }, 2400 + text.length * 45);
  });
}
export const Toasts = () => <div class="toasts" role="status" aria-live="polite">{list.value.map((t) => <div class="toast card" key={t.id}>{t.icon && <Icon name={t.icon} size={22} />}<span>{t.text}</span></div>)}</div>;
