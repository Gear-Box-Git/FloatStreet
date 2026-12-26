import { make, type Order } from './synth/make';
import type { Sample } from './synth/dsp';

/** Has sounds made in a worker, or here a few at a time if workers are not available. */
export class Bank {
  private worker: Worker | null = null;
  private waiting = new Map<number, { order: Order; done: (s: Sample) => void; fail: (e: unknown) => void }>();
  private queue: number[] = [];
  private busy = false;
  private n = 0;

  constructor() {
    try {
      this.worker = new Worker(new URL('./synth/worker.ts', import.meta.url), { type: 'module' });
      this.worker.onmessage = (e: MessageEvent<{ n: number; sample?: Sample; error?: string }>) => {
        const w = this.waiting.get(e.data.n); this.waiting.delete(e.data.n);
        if (w) { if (e.data.sample) w.done(e.data.sample); else w.fail(new Error(e.data.error)); }
      };
      this.worker.onerror = () => this.goLocal();
    } catch { this.goLocal(); }
  }
  get(order: Order): Promise<Sample> {
    return new Promise((done, fail) => {
      const n = this.n++; this.waiting.set(n, { order, done, fail });
      if (this.worker) this.worker.postMessage({ n, order }); else { this.queue.push(n); this.work(); }
    });
  }
  dispose(): void { this.worker?.terminate(); this.worker = null; this.waiting.clear(); this.queue = []; }

  private goLocal(): void { this.worker?.terminate(); this.worker = null; this.queue = [...this.waiting.keys()]; this.work(); }
  private work(): void {
    if (this.busy) return; this.busy = true;
    const step = (): void => {
      const n = this.queue.shift(); if (n === undefined) { this.busy = false; return; }
      const w = this.waiting.get(n); this.waiting.delete(n);
      if (w) { try { w.done(make(w.order)); } catch (e) { w.fail(e); } }
      setTimeout(step, 8);
    };
    setTimeout(step, 0);
  }
}
