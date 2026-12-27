import type { QuestEntry } from '@/quests/contracts';
import { Btn, Modal, Portrait } from '../bits';
import { game, overlay, questTick, state, tap } from '../ctx';
import { Icon } from '../icons';

const log = () => { void questTick.value; return game.services.find('quests')?.log() ?? { open: [], done: [] }; };
const close = () => { overlay.value = null; };

/** The way in, under the card. It says how many other things are waiting, and keeps out of the way while the card says it all. */
export function JournalButton() {
  const { open, done } = log(), more = open.length - 1;
  if (more < 1 && !done.length) return null;
  return <Btn class="chip card journal-open" icon="book" size={20} onClick={() => { overlay.value = 'journal'; }}>{more > 0 ? `${more} more waiting` : 'Favours'}</Btn>;
}

const KIND = { favour: 'Favour', story: 'Life story', project: 'Harbour project' } as const;
function Row({ e }: { e: QuestEntry }) {
  const who = state.value.residents[e.giver], part = e.series ? `${e.series.title}, part ${e.series.part} of ${e.series.of}` : KIND[e.kind];
  return <>{who ? <Portrait r={who} /> : <Icon name={e.kind === 'project' ? 'hammer' : 'heart'} size={26} />}<span class="grow"><b>{e.title}</b><small class="which">{part}{e.answer ? `. You chose: ${e.answer}` : ''}</small>{e.text && <small>{e.text}</small>}</span></>;
}

/** Everything going on in the harbour, and everything that has. A tap puts one on the card. */
export function JournalCard() {
  const { open, done } = log();
  return <Modal title="Favours and stories" onClose={close} class="journal">
    {open.length > 0 && <><h3>Going on now</h3><ul>{open.map((e) => <li key={e.id}><button type="button" class="journal-row" aria-pressed={e.pinned} onClick={() => { tap('select'); game.services.get('quests').pin(e.id); close(); }}><Row e={e} />{e.pinned && <Icon name="tick" size={22} />}</button></li>)}</ul>
      {open.length > 1 && <p class="note">Tap one to follow it. The others will wait for you.</p>}</>}
    {!open.length && <p class="note">Nobody needs anything just now. Somebody will before long.</p>}
    {done.length > 0 && <><h3>Finished</h3><ul>{done.map((e) => <li key={e.id}><div class="journal-row"><Row e={e} /></div></li>)}</ul></>}
  </Modal>;
}
