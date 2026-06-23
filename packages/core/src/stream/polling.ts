import { SolanaRpc } from "./rpc.js";
import {
  SlotGapTracker,
  type StreamHandler,
  type StreamSubscription,
  type TransactionStreamSource,
} from "./source.js";

export interface PollingOptions {
  rpcUrl: string;
  intervalMs?: number;
  pageSize?: number;
  commitment?: "confirmed" | "finalized";
  /** Called when a slot-sequence discontinuity is detected. */
  onGap?: (gap: { kind: string; from: number; to: number }) => void;
  /** Called on a poll error; polling continues with backoff. */
  onError?: (err: unknown) => void;
}

/**
 * Devnet/mainnet-capable source that needs no paid add-on: it polls
 * `getSignaturesForAddress` and fetches each new transaction with
 * `getTransaction`. Slower and lossier than LaserStream, but a fully working
 * fallback for development and for the free tier before a Helius key is wired.
 */
export class PollingSource implements TransactionStreamSource {
  private readonly rpc: SolanaRpc;
  private readonly intervalMs: number;
  private readonly pageSize: number;

  constructor(private readonly opts: PollingOptions) {
    this.rpc = new SolanaRpc(opts.rpcUrl, opts.commitment ?? "confirmed");
    this.intervalMs = opts.intervalMs ?? 10_000;
    this.pageSize = opts.pageSize ?? 100;
  }

  async subscribe(
    programId: string,
    handler: StreamHandler,
  ): Promise<StreamSubscription> {
    const gaps = new SlotGapTracker();
    let lastSeen: string | undefined;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let backoff = this.intervalMs;

    const tick = async (): Promise<void> => {
      if (stopped) return;
      try {
        const sigs = await this.rpc.getSignaturesForAddress(programId, {
          limit: this.pageSize,
          until: lastSeen,
        });
        // RPC returns newest-first; process oldest-first so handlers and the
        // gap tracker see chronological slot order.
        for (const info of sigs.reverse()) {
          if (stopped) return;
          const tx = await this.rpc.getTransaction(info.signature);
          if (!tx) continue;
          const gap = gaps.observe(tx.slot);
          if (gap) this.opts.onGap?.(gap);
          await handler(tx);
        }
        if (sigs.length > 0) lastSeen = sigs[sigs.length - 1]!.signature;
        backoff = this.intervalMs; // reset after a clean cycle
      } catch (err) {
        this.opts.onError?.(err);
        backoff = Math.min(backoff * 2, 60_000); // exponential backoff, cap 60s
      } finally {
        if (!stopped) timer = setTimeout(tick, backoff);
      }
    };

    // Anchor the cursor at the current head so we stream only new activity;
    // historical data is loaded separately by the backfill job.
    const head = await this.rpc.getSignaturesForAddress(programId, { limit: 1 });
    if (head.length > 0) lastSeen = head[0]!.signature;

    timer = setTimeout(tick, 0);

    return {
      close: async () => {
        stopped = true;
        if (timer) clearTimeout(timer);
      },
    };
  }
}
