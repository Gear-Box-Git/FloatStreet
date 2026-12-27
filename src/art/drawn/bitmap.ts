/**
 * A player's own print: a square of 128 by 128 dots, each bare cloth (0), print colour (1) or
 * the pale wash (2). No screen needed here, so the rules and the tests can use it.
 */
export type Ink = 0 | 1 | 2;
/** How a print sits in the save. Everything but the picture itself is optional, so older saves still read. */
export interface DrawnPrint {
  size: number; data: string; name?: string;
  /** Metres from one repeat to the next. */
  repeat?: number;
  /** 1 when each column starts half a repeat lower than its neighbour. */
  drop?: number;
  /** Who drew it. */
  by?: string;
}
export const SIDE = 128, REPEAT = { min: 0.08, max: 0.8, usual: 0.3 };

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', VALUE = new Map([...LETTERS].map((c, i) => [c, i]));
/** Runs of the same dot: two bits say which, four say how many (1 to 14), and longer runs spend one or two more letters. */
export function pack(px: Uint8Array): string {
  let out = '';
  for (let i = 0; i < px.length;) {
    const v = px[i]; let n = 1;
    while (i + n < px.length && px[i + n] === v && n < 78 + 4096) n++;
    i += n;
    if (n <= 14) out += LETTERS[(v << 4) | (n - 1)];
    else if (n <= 78) out += LETTERS[(v << 4) | 14] + LETTERS[n - 15];
    else out += LETTERS[(v << 4) | 15] + LETTERS[(n - 79) >> 6] + LETTERS[(n - 79) & 63];
  }
  return out;
}
/** Always gives a whole square back, whatever it is handed: friends' prints come over the air. */
export function unpack(p: { size: number; data: string }): Uint8Array {
  const n = Math.max(1, Math.min(256, Math.floor(p.size) || 1)), raw = new Uint8Array(n * n), at = (i: number) => VALUE.get(p.data[i]) ?? 0;
  for (let i = 0, o = 0; i < p.data.length && o < raw.length;) {
    const h = at(i++), v = (h >> 4) % 3, k = h & 15, run = k < 14 ? k + 1 : k === 14 ? at(i++) + 15 : (at(i++) << 6) + at(i++) + 79;
    raw.fill(v, o, Math.min(raw.length, o + run)); o += run;
  }
  if (n === SIDE) return raw;
  const px = new Uint8Array(SIDE * SIDE);
  for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) px[y * SIDE + x] = raw[Math.floor((y * n) / SIDE) * n + Math.floor((x * n) / SIDE)];
  return px;
}

export type Mirror = 'none' | 'sides' | 'four' | 'spin';
type P = [number, number];
/** Every place a touch lands once the mirrors have had their say. Positions are in dots. */
const TURNS: Record<Mirror, ((x: number, y: number) => P)[]> = {
  none: [(x, y) => [x, y]],
  sides: [(x, y) => [x, y], (x, y) => [SIDE - x, y]],
  four: [(x, y) => [x, y], (x, y) => [SIDE - x, y], (x, y) => [x, SIDE - y], (x, y) => [SIDE - x, SIDE - y]],
  spin: [(x, y) => [x, y], (x, y) => [SIDE - y, x], (x, y) => [SIDE - x, SIDE - y], (x, y) => [y, SIDE - x]],
};
const mod = (v: number, n: number) => ((v % n) + n) % n;

/** The sheet being drawn on. Whatever goes off one edge comes back on the other, so it always tiles. */
export class Sheet {
  px: Uint8Array;
  drop = false; mirror: Mirror = 'none';
  /** Set by every mark, cleared by whoever shows it. */
  dirty = true;
  constructor(px?: Uint8Array) { this.px = px ? px.slice() : new Uint8Array(SIDE * SIDE); }
  get blank(): boolean { return this.px.every((v) => v === 0); }

  /** Dot index for a place anywhere on the endless cloth. */
  index(x: number, y: number): number {
    const column = Math.floor(x / SIDE);
    return mod(y - (this.drop ? column * (SIDE / 2) : 0), SIDE) * SIDE + mod(x, SIDE);
  }
  /** Colour every dot in a box that `inside` says yes to. */
  private mark(x0: number, y0: number, x1: number, y1: number, ink: Ink, inside: (x: number, y: number) => boolean): void {
    for (let y = Math.floor(y0); y <= y1; y++) for (let x = Math.floor(x0); x <= x1; x++) if (inside(x + 0.5, y + 0.5)) this.px[this.index(x, y)] = ink;
    this.dirty = true;
  }
  /** A line that can swell or thin along its length, as a stylus is pressed. */
  line(a: P, ra: number, b: P, rb: number, ink: Ink): void {
    for (const turn of TURNS[this.mirror]) {
      const [ax, ay] = turn(...a), [bx, by] = turn(...b), dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy, r = Math.max(ra, rb);
      this.mark(Math.min(ax, bx) - r, Math.min(ay, by) - r, Math.max(ax, bx) + r, Math.max(ay, by) + r, ink, (x, y) => {
        const t = len ? Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / len)) : 0, w = ra + (rb - ra) * t;
        return (x - ax - dx * t) ** 2 + (y - ay - dy * t) ** 2 <= w * w;
      });
    }
  }
  /** Press a shape. Outlines are in a box from -1 to 1; a point inside an odd number of them is inked. */
  stamp(outlines: P[][], at: P, size: number, turn: number, ink: Ink): void {
    const x = Math.round(at[0]), y = Math.round(at[1]), spin = this.mirror === 'spin';
    for (const [i, go] of TURNS[this.mirror].entries()) {
      const [x0, y0] = go(x, y);
      // A mirrored stamp faces the other way, and a spun one turns with its place.
      const flipX = !spin && i % 2 === 1, flipY = !spin && i > 1;
      for (const [dx, dy] of dotsIn(outlines, size, turn + (spin ? (i * Math.PI) / 2 : 0))) this.px[this.index(x0 + (flipX ? -1 - dx : dx), y0 + (flipY ? -1 - dy : dy))] = ink;
    }
    this.dirty = true;
  }
  /** Pour colour into a patch, over the seams if it runs that far. */
  fill(at: P, ink: Ink): void {
    for (const go of TURNS[this.mirror]) {
      const [x, y] = go(...at).map((v) => Math.floor(v)), from = this.px[this.index(x, y)];
      if (from === ink) continue;
      // Walks the endless cloth in dots of one square, so the half-drop joins up.
      const seen: number[] = [this.index(x, y)]; this.px[seen[0]] = ink;
      while (seen.length) {
        const i = seen.pop()!, px = i % SIDE, py = (i - px) / SIDE;
        for (const j of [this.index(px + 1, py), this.index(px - 1, py), this.index(px, py + 1), this.index(px, py - 1)]) if (this.px[j] === from) { this.px[j] = ink; seen.push(j); }
      }
    }
    this.dirty = true;
  }
  clear(): void { this.px.fill(0); this.dirty = true; }
}
/** The dots under a stamp, counted from its middle. Kept, because a stamp being dragged about is pressed again every frame. */
const pressed = new WeakMap<P[][], Map<string, P[]>>();
function dotsIn(outlines: P[][], size: number, turn: number): P[] {
  let of = pressed.get(outlines); if (!of) pressed.set(outlines, (of = new Map()));
  const key = `${size}|${turn.toFixed(4)}`, had = of.get(key);
  if (had) return had;
  const c = Math.cos(turn), s = Math.sin(turn), reach = Math.ceil(size * 1.45), dots: P[] = [];
  for (let y = -reach; y < reach; y++) for (let x = -reach; x < reach; x++) { const u = (x + 0.5) / size, v = (y + 0.5) / size; if (within(outlines, u * c + v * s, v * c - u * s)) dots.push([x, y]); }
  if (of.size > 40) of.clear();
  of.set(key, dots);
  return dots;
}
function within(outlines: P[][], x: number, y: number): boolean {
  let odd = false;
  for (const o of outlines) for (let i = 0, j = o.length - 1; i < o.length; j = i++) {
    const [ax, ay] = o[i], [bx, by] = o[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) odd = !odd;
  }
  return odd;
}

/**
 * Turn dots into a smooth picture `scale` times as large: soften, enlarge, then sharpen again,
 * which rounds the corners off the dots. Gives how much ink and wash, 0..255, at each point.
 */
export function smooth(px: Uint8Array, scale: number, drop = false): { size: number; ink: Uint8ClampedArray; wash: Uint8ClampedArray } {
  const size = SIDE * scale, out = [1, 2].map((want) => {
    const soft = new Float32Array(SIDE * SIDE), big = new Uint8ClampedArray(size * size);
    if (!px.includes(want)) return big;
    const on = (x: number, y: number) => (px[near(x, y, drop)] === want ? 1 : 0);
    for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) soft[y * SIDE + x] = (on(x, y) * 4 + (on(x + 1, y) + on(x - 1, y) + on(x, y + 1) + on(x, y - 1)) * 2 + on(x + 1, y + 1) + on(x - 1, y + 1) + on(x + 1, y - 1) + on(x - 1, y - 1)) / 16;
    for (let y = 0; y < size; y++) {
      const v = (y + 0.5) / scale - 0.5, y0 = Math.floor(v), fy = v - y0;
      for (let x = 0; x < size; x++) {
        const u = (x + 0.5) / scale - 0.5, x0 = Math.floor(u), fx = u - x0, edge = x0 < 0 || y0 < 0 || x0 >= SIDE - 1 || y0 >= SIDE - 1, i = y0 * SIDE + x0;
        const a = edge ? soft[near(x0, y0, drop)] : soft[i], b = edge ? soft[near(x0 + 1, y0, drop)] : soft[i + 1], c = edge ? soft[near(x0, y0 + 1, drop)] : soft[i + SIDE], d = edge ? soft[near(x0 + 1, y0 + 1, drop)] : soft[i + SIDE + 1];
        big[y * size + x] = ((a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy - 0.36) * 910;
      }
    }
    return big;
  });
  return { size, ink: out[0], wash: out[1] };
}
/** `Sheet.index` for a step of one past any edge. */
function near(x: number, y: number, drop: boolean): number {
  if (x >= 0 && y >= 0 && x < SIDE && y < SIDE) return y * SIDE + x;
  if (drop && x < 0) y += SIDE / 2; else if (drop && x >= SIDE) y -= SIDE / 2;
  return mod(y, SIDE) * SIDE + mod(x, SIDE);
}
