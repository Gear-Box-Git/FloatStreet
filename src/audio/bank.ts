import { make, type Order } from './synth/make';
import type { Sample } from './synth/dsp';

interface Job { order: Order; rank: number; done: (s: Sample) => void; fail: (e: unknown) => void }
/** Lower goes first: people are waiting on a voice, then on a finger, then on music. */
const RANK: Record<Order['kind'], number> = { speech: 0, room: 2, note: 2, bed: 3, effect: 4 };

/** Has sounds made in a worker, most urgent first, or here a few at a time if workers are not available. */
export class Bank {
  private worker: Worker | null = null;
  private queue: Job[] = [];
  private sent = new Map<number, Job>();
  private n = 0;
  private local = false;

  constructor(start: () => Worker = () => new Worker(new URL('./synth/worker.ts', import.meta.url), { type: 'module' })) {
    try {
      this.worker = start();
      this.worker.onmessage = (e: MessageEvent<{ n: number; sample?: Sample; error?: string }>) => {
        const j = this.sent.get(e.data.n); this.sent.delete(e.data.n);
        if (e.data.sample) j?.done(e.data.sample); else j?.fail(new Error(e.data.error));
        this.next();
      };
      this.worker.onerror = () => { this.worker?.terminate(); this.worker = null; this.queue.unshift(...this.sent.values()); this.sent.clear(); this.next(); };
    } catch { this.worker = null; }
  }
  get(order: Order, urgent = false): Promise<Sample> {
    return new Promise((done, fail) => { this.queue.push({ order, rank: urgent ? Math.min(1, RANK[order.kind]) : RANK[order.kind], done, fail }); this.next(); });
  }
  dispose(): void { this.worker?.terminate(); this.worker = null; this.queue = []; this.sent.clear(); }

  private take(): Job | undefined {
    let best = 0; for (let i = 1; i < this.queue.length; i++) if (this.queue[i].rank < this.queue[best].rank) best = i;
    return this.queue.splice(best, 1)[0];
  }
  private next(): void {
    if (this.worker) {
      // Only two at a time, so something urgent never waits behind a crowd.
      while (this.sent.size < 2 && this.queue.length) { const j = this.take()!, n = this.n++; this.sent.set(n, j); this.worker.postMessage({ n, order: j.order }); }
    } else if (!this.local && this.queue.length) {
      this.local = true;
      setTimeout(() => { this.local = false; const j = this.take(); if (j) { try { j.done(make(j.order)); } catch (e) { j.fail(e); } } this.next(); }, 8);
    }
  }
}
