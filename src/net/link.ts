/** An ordered, reliable line to one other device. WebRTC in the game, memory in tests. */
export interface Link {
  send(frame: string): void;
  /** Characters waiting to go out. */
  readonly backlog: number;
  readonly open: boolean;
  onFrame: ((frame: string) => void) | null;
  onClose: (() => void) | null;
  close(): void;
}

/** Frames stay small enough for every WebRTC version, and long messages do not block short ones for long. */
export const FRAME = 16_000;
/** A furnished twelve-room house is about 200 kB. */
export const MAX_MESSAGE = 3_000_000;
/** More than this in ten seconds is a broken or hostile device. */
const FLOOD = 12_000_000;

/** Turns messages into frames and back. Frames are plain ASCII, so cutting one never splits a letter. */
export class Wire {
  private part: string[] = [];
  private size = 0;
  private heard = { since: 0, chars: 0 };
  /** When we last heard anything. */
  last: number;
  constructor(readonly link: Link, private now: () => number, public receive: (msg: unknown) => void, closed: () => void) {
    this.last = now();
    link.onFrame = (frame) => {
      const t = this.last = this.now();
      if (t - this.heard.since > 10_000) this.heard = { since: t, chars: 0 };
      this.heard.chars += frame.length; this.size += frame.length;
      if (this.size > MAX_MESSAGE || this.heard.chars > FLOOD || frame.length > FRAME + 1) return this.fail();
      this.part.push(frame.slice(1));
      if (frame[0] === '+') return;
      const text = this.part.join('');
      this.part = []; this.size = 0;
      let msg: unknown;
      try { msg = JSON.parse(text); } catch { return this.fail(); }
      this.receive(msg);
    };
    link.onClose = closed;
  }
  private fail(): void { console.warn('A friend’s device sent something unreadable, so the line was dropped.'); this.part = []; this.link.close(); }
  send(msg: unknown): void {
    if (!this.link.open) return;
    const text = JSON.stringify(msg).replace(/[\u0080-\uffff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
    for (let i = 0; i < text.length; i += FRAME) this.link.send((i + FRAME < text.length ? '+' : '.') + text.slice(i, i + FRAME));
  }
}
