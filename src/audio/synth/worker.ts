import { make, type Order } from './make';

/** Makes sounds away from the main thread, so the picture never stutters. */
const port = self as unknown as { onmessage: ((e: MessageEvent<{ n: number; order: Order }>) => void) | null; postMessage(m: unknown, move: Transferable[]): void };
port.onmessage = (e) => {
  const { n, order } = e.data;
  try { const sample = make(order); port.postMessage({ n, sample }, sample.ch.map((c) => c.buffer as ArrayBuffer)); }
  catch (err) { port.postMessage({ n, error: String(err) }, []); }
};
