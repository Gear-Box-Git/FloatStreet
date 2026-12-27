/**
 * What a finger on a tray tile means. Fingers head straight for the spot they have in mind, which
 * from one end of a tray is nearly sideways, and the browser would call that a scroll and keep it.
 * So tiles that can be pulled out do their own scrolling, and may still leave the tray part way.
 */
interface Hold { id: number; x: number; y: number; from: number; box: HTMLElement; edge: DOMRect; down: boolean; scrolling: boolean; speed: number; last: number; at: number }

const START = 10, LEAVE = 18;
let hold: Hold | null = null, coasting = 0;

export function tileDown(e: PointerEvent): void {
  cancelAnimationFrame(coasting);
  const el = e.currentTarget as HTMLElement, box = el.closest<HTMLElement>('.strip, .scroll, .tray-body'), dock = el.closest('.dock');
  hold = null;
  if (!box || !dock) return;
  const down = !box.classList.contains('strip'), at = down ? e.clientY : e.clientX;
  hold = { id: e.pointerId, x: e.clientX, y: e.clientY, from: down ? box.scrollTop : box.scrollLeft, box, edge: dock.getBoundingClientRect(), down, scrolling: false, speed: 0, last: at, at: e.timeStamp };
}

/** Returns 'pull' once, when the tile leaves the tray, and 'scroll' while the tray slides. */
export function tileMove(e: PointerEvent, mayPull: boolean): 'pull' | 'scroll' | null {
  const h = hold;
  if (!h || e.pointerId !== h.id) return null;
  const dx = Math.abs(e.clientX - h.x), dy = Math.abs(e.clientY - h.y), [along, across] = h.down ? [dy, dx] : [dx, dy], r = h.edge;
  const out = e.clientX < r.left - LEAVE || e.clientX > r.right + LEAVE || e.clientY < r.top - LEAVE;
  if (mayPull && (out || (!h.scrolling && across > START && across > along * 0.45))) { hold = null; return 'pull'; }
  if (!h.scrolling && along < START) return null;
  // Mice have wheels, and a mouse drag that slides the tray would only surprise.
  if (e.pointerType === 'mouse') return null;
  h.scrolling = true;
  const at = h.down ? e.clientY : e.clientX, to = h.from - (at - (h.down ? h.y : h.x)), dt = Math.max(1, e.timeStamp - h.at);
  if (h.down) h.box.scrollTop = to; else h.box.scrollLeft = to;
  h.speed = h.speed * 0.6 - ((at - h.last) / dt) * 0.4; h.last = at; h.at = e.timeStamp;
  return 'scroll';
}

export function tileUp(e: PointerEvent): void {
  const h = hold;
  hold = null;
  if (!h?.scrolling || e.type === 'pointercancel' || e.timeStamp - h.at > 80) return;
  let v = h.speed, was = performance.now(), pos = h.down ? h.box.scrollTop : h.box.scrollLeft;
  const glide = (now: number) => {
    const dt = Math.min(40, now - was); was = now;
    pos += v * dt; v *= Math.exp(-dt / 325);
    if (h.down) h.box.scrollTop = pos; else h.box.scrollLeft = pos;
    if (Math.abs(v) > 0.03 && h.box.isConnected) coasting = requestAnimationFrame(glide);
  };
  coasting = requestAnimationFrame(glide);
}
