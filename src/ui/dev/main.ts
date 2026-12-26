/**
 * The interface on its own, with pretend services and the concept pictures' data.
 *   /ui.html?screen=live|build|decorate|dress|talk|harbour|title
 *   &sel={"kind":"item","house":"home","id":"sofa"} &tab=... &task=ramp &ok &drag &big &left &overlay=settings|saves &say=x,y
 */
import '@fontsource-variable/outfit';
import '@fontsource-variable/nunito-sans';
import { artSystem } from '@/art';
import { createGame } from '@/app/createGame';
import { newGame } from '@/app/newGame';
import type { ModeId } from '@/core/game';
import { goBack, uiSystem } from '..';
import { overlay } from '../ctx';
import { bodyColour, conceptState, fakeCommands, fakeContent, fakeServices } from './fakes';

const q = new URLSearchParams(location.search), screen = q.get('screen') ?? 'live';
fakeContent(); fakeCommands();
document.body.style.background = bodyColour(screen);
const s = conceptState(newGame(), { talk: screen === 'talk' });
Object.assign(s.settings, { bigText: q.has('big'), leftHanded: q.has('left'), reduceMotion: true });
const game = await createGame(s, [artSystem, fakeServices(q), uiSystem]);
const args: Record<string, string> = {};
if (q.has('task')) { args.task = q.get('task')!; args.house = 'oda-house'; }
if (screen === 'decorate') args.room = 'home.living';
if (screen !== 'live') game.setMode((screen === 'talk' ? 'live' : screen) as ModeId, args);
if (q.has('overlay')) overlay.value = q.get('overlay') as 'settings';
if (screen === 'live' && !q.has('quiet')) game.bus.emit('resident.says', { resident: 'mara', text: 'Ahoy! Got the kettle on?' });
Object.assign(window, { game, goBack });
// &click=Text|Label,... presses things in turn once the screen is up, so any state can be photographed.
const press = async () => { for (const what of (q.get('click') ?? '').split(',').filter(Boolean)) { [...document.querySelectorAll<HTMLElement>('#ui button')].find((b) => b.textContent === what || b.getAttribute('aria-label')?.startsWith(what))?.click(); await new Promise((r) => setTimeout(r, 120)); } if (q.has('at')) { const [x, y] = q.get('at')!.split(',').map(Number); document.getElementById('view')!.dispatchEvent(new MouseEvent('click', { clientX: x * innerWidth, clientY: y * innerHeight })); } };
const frame = () => { game.tick(1 / 60); requestAnimationFrame(frame); };
frame();
await document.fonts.load('600 20px "Outfit Variable"'); await document.fonts.load('700 20px "Nunito Sans Variable"');
await press();
setTimeout(() => { document.documentElement.dataset.ready = 'true'; }, 700);
