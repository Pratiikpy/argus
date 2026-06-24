import type { RawTransaction } from "../types.js";

/**
 * Transaction stream abstraction.
 *
 * Every data source — Helius LaserStream (gRPC), RPC polling, or a recorded
 * replay — implements this one interface. The parser, ingest loop, and tests
 * depend only on this contract, so the production stream can be swapped without
 * touching anything downstream. This directly addresses the PRD risk
 * "LaserStream API changes breaking the subscription interface": pin the SDK,
 * abstract it behind this interface.
 */
export interface TransactionStreamSource {
  /**
   * Begin delivering every transaction that invokes `programId`. The returned
   * promise resolves once the subscription is live. Each transaction is handed
   * to `handler` exactly once, normalised to {@link RawTransaction}.
   */
  subscribe(
    programId: string,
    handler: StreamHandler,
  ): Promise<StreamSubscription>;
}

export type StreamHandler = (tx: RawTransaction) => void | Promise<void>;

export interface StreamSubscription {
  /** Stop the subscription and release resources. */
  close(): Promise<void>;
}

/**
 * Detects gaps in the slot sequence so a backfill can be triggered (PRD risk:
 * "LaserStream drops events during congestion — track incoming slot numbers to
 * detect sequence gaps"). Slots are not strictly contiguous on Solana (skipped
 * slots are normal), so this only flags a *regression* — a slot lower than one
 * already seen, or a forward jump beyond a tolerance — as a signal that a
 * `getSignaturesForAddress` backfill of the range may be warranted.
 */
export class SlotGapTracker {
  private highest = 0;

  constructor(private readonly forwardJumpTolerance = 0) {}

  /** @returns a gap descriptor if a suspicious discontinuity is observed. */
  observe(slot: number): { kind: "regression" | "forward_jump"; from: number; to: number } | null {
    if (this.highest === 0) {
      this.highest = slot;
      return null;
    }
    if (slot < this.highest) {
      // Out-of-order delivery: a slot we should have seen earlier.
      return { kind: "regression", from: slot, to: this.highest };
    }
    const jump = slot - this.highest;
    const gap =
      this.forwardJumpTolerance > 0 && jump > this.forwardJumpTolerance
        ? { kind: "forward_jump" as const, from: this.highest, to: slot }
        : null;
    this.highest = slot;
    return gap;
  }

  get highestSlot(): number {
    return this.highest;
  }
}
