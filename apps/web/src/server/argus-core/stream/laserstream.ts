import bs58 from "bs58";
import type { RawTransaction, TransactionError } from "../types.js";
import {
  type StreamHandler,
  type StreamSubscription,
  type TransactionStreamSource,
} from "./source.js";

export interface LaserStreamOptions {
  endpoint: string;
  apiKey: string;
  commitment?: "processed" | "confirmed" | "finalized";
  /**
   * Decode a Geyser/yellowstone `meta.err` into the Solana JSON error union.
   * The proto delivers the transaction error as bincode-serialised bytes; the
   * exact decoding must be validated against a live stream before mainnet (see
   * PRD risk: "test against a staging endpoint before each SDK upgrade").
   * Injectable so it can be swapped/tested without a live connection.
   */
  decodeErr?: (err: unknown) => TransactionError;
  onError?: (err: unknown) => void;
}

/**
 * Production source: Helius LaserStream over gRPC (persistent subscription,
 * automatic reconnection with slot replay). Requires the paid Helius add-on.
 *
 * The SDK (`helius-laserstream`) is imported lazily so the rest of the system
 * builds and runs without it installed. When the add-on is not configured this
 * source is simply never selected (see {@link createStreamSource}); the polling
 * source serves as the working fallback.
 */
export class LaserStreamSource implements TransactionStreamSource {
  constructor(private readonly opts: LaserStreamOptions) {}

  async subscribe(
    programId: string,
    handler: StreamHandler,
  ): Promise<StreamSubscription> {
    // Lazy import via an indirect specifier so the optional peer dependency is
    // not resolved at build time. Cast through unknown to our structural type.
    const moduleId = "helius-laserstream";
    const sdk = (await import(/* @vite-ignore */ moduleId).catch(() => {
      throw new Error(
        "helius-laserstream is not installed. Add it as a dependency to use STREAM_SOURCE=laserstream.",
      );
    })) as unknown as LaserStreamSdk;

    const decodeErr = this.opts.decodeErr ?? defaultDecodeErr;

    const request = {
      transactions: {
        argus: {
          vote: false,
          failed: true, // we need failures for error-rate metrics
          accountInclude: [programId],
          accountExclude: [],
          accountRequired: [],
        },
      },
      commitment: commitmentLevel(sdk, this.opts.commitment ?? "confirmed"),
      accounts: {},
      slots: {},
      transactionsStatus: {},
      blocks: {},
      blocksMeta: {},
      entry: {},
      accountsDataSlice: [],
    };

    const handle = await sdk.subscribe(
      { apiKey: this.opts.apiKey, endpoint: this.opts.endpoint, replay: true },
      request,
      async (update: SubscribeUpdate) => {
        const txUpdate = update.transaction;
        if (!txUpdate?.transaction) return;
        const normalised = normalizeLaserStreamTx(txUpdate, decodeErr);
        if (normalised) await handler(normalised);
      },
      (err: unknown) => this.opts.onError?.(err),
    );

    return { close: async () => handle.cancel() };
  }
}

/** Normalise a LaserStream transaction update into a {@link RawTransaction}. */
export function normalizeLaserStreamTx(
  update: SubscribeUpdateTransaction,
  decodeErr: (err: unknown) => TransactionError,
): RawTransaction | null {
  const info = update.transaction;
  if (!info?.transaction?.message) return null;
  const message = info.transaction.message;
  const meta = info.meta;

  const staticKeys = (message.accountKeys ?? []).map(toBase58);
  const loadedWritable = (meta?.loadedWritableAddresses ?? []).map(toBase58);
  const loadedReadonly = (meta?.loadedReadonlyAddresses ?? []).map(toBase58);
  const accountKeys = [...staticKeys, ...loadedWritable, ...loadedReadonly];

  const instructions = (message.instructions ?? []).map((ix) => ({
    programIdIndex: ix.programIdIndex,
    accounts: Array.from(ix.accounts ?? []),
    data: bs58.encode(ix.data ?? new Uint8Array()),
  }));

  return {
    signature: toBase58(info.signature),
    slot: Number(update.slot ?? 0),
    blockTime: null, // not present per-tx in geyser; resolved at backfill/display time
    message: { accountKeys, instructions },
    meta: {
      err: meta?.err ? decodeErr(meta.err) : null,
      fee: Number(meta?.fee ?? 0),
      computeUnitsConsumed:
        meta?.computeUnitsConsumed != null
          ? Number(meta.computeUnitsConsumed)
          : undefined,
      logMessages: meta?.logMessages ?? null,
    },
  };
}

function defaultDecodeErr(err: unknown): TransactionError {
  // Some decoders pre-resolve the error to a plain object; pass that through.
  if (err && typeof err === "object" && !(err instanceof Uint8Array)) {
    return err as TransactionError;
  }
  // Raw bincode bytes — cannot be safely interpreted here. Mark as a generic
  // transaction-level failure so the invocation is counted as rolled_back
  // rather than silently treated as success.
  return { Unknown: true };
}

function toBase58(v: Uint8Array | string | undefined): string {
  if (v == null) return "";
  return typeof v === "string" ? v : bs58.encode(v);
}

function commitmentLevel(sdk: LaserStreamSdk, level: string): number {
  const map = sdk.CommitmentLevel as Record<string, number> | undefined;
  if (!map) return 1;
  return map[level.toUpperCase()] ?? map[level] ?? 1;
}

// --- Minimal structural typings for the lazily-imported SDK ---

interface LaserStreamSdk {
  subscribe(
    config: { apiKey: string; endpoint: string; replay?: boolean },
    request: unknown,
    onUpdate: (u: SubscribeUpdate) => void | Promise<void>,
    onError: (e: unknown) => void,
  ): Promise<{ cancel: () => void }>;
  CommitmentLevel?: Record<string, number>;
}

interface SubscribeUpdate {
  transaction?: SubscribeUpdateTransaction;
  slot?: number | string;
}

interface SubscribeUpdateTransaction {
  slot?: number | string;
  transaction?: {
    signature: Uint8Array;
    transaction?: {
      message?: {
        accountKeys?: Uint8Array[];
        instructions?: Array<{
          programIdIndex: number;
          accounts: Uint8Array | number[];
          data: Uint8Array;
        }>;
      };
    };
    meta?: {
      err?: unknown;
      fee?: number | string;
      computeUnitsConsumed?: number | string;
      logMessages?: string[] | null;
      loadedWritableAddresses?: Uint8Array[];
      loadedReadonlyAddresses?: Uint8Array[];
    };
  };
}
