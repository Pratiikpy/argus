import type { RawTransaction } from "../types.js";
import {
  SlotGapTracker,
  type StreamHandler,
  type StreamSubscription,
  type TransactionStreamSource,
} from "./source.js";

/**
 * Deterministic source backed by an in-memory list of normalised transactions.
 * Used by tests and by the end-to-end verification harness so the whole
 * pipeline (parse → write → aggregate → alert) can run with zero external
 * dependencies and zero API keys.
 */
export class ReplaySource implements TransactionStreamSource {
  constructor(
    private readonly transactions: RawTransaction[],
    private readonly opts: { delayMs?: number; onGap?: (g: unknown) => void } = {},
  ) {}

  async subscribe(
    _programId: string,
    handler: StreamHandler,
  ): Promise<StreamSubscription> {
    const gaps = new SlotGapTracker();
    let stopped = false;

    (async () => {
      for (const tx of this.transactions) {
        if (stopped) return;
        const gap = gaps.observe(tx.slot);
        if (gap) this.opts.onGap?.(gap);
        await handler(tx);
        if (this.opts.delayMs) await sleep(this.opts.delayMs);
      }
    })();

    return { close: async () => void (stopped = true) };
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
