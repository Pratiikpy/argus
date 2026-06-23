export * from "./source.js";
export * from "./polling.js";
export * from "./replay.js";
export * from "./laserstream.js";
export * from "./rpc.js";

import { LaserStreamSource } from "./laserstream.js";
import { PollingSource } from "./polling.js";
import type { TransactionStreamSource } from "./source.js";

export type StreamSourceKind = "laserstream" | "polling" | "replay";

export interface StreamConfig {
  kind: StreamSourceKind;
  rpcUrl?: string;
  pollIntervalMs?: number;
  pollPageSize?: number;
  laserstreamEndpoint?: string;
  heliusApiKey?: string;
  commitment?: "confirmed" | "finalized";
  onGap?: (gap: { kind: string; from: number; to: number }) => void;
  onError?: (err: unknown) => void;
}

/**
 * Build the configured stream source. The whole pipeline depends only on the
 * {@link TransactionStreamSource} interface, so switching providers is a
 * one-line env change (STREAM_SOURCE) with no downstream impact.
 */
export function createStreamSource(cfg: StreamConfig): TransactionStreamSource {
  switch (cfg.kind) {
    case "laserstream": {
      if (!cfg.laserstreamEndpoint || !cfg.heliusApiKey) {
        throw new Error(
          "STREAM_SOURCE=laserstream requires LASERSTREAM_ENDPOINT and HELIUS_API_KEY.",
        );
      }
      return new LaserStreamSource({
        endpoint: cfg.laserstreamEndpoint,
        apiKey: cfg.heliusApiKey,
        commitment: cfg.commitment,
        onError: cfg.onError,
      });
    }
    case "polling": {
      if (!cfg.rpcUrl) throw new Error("STREAM_SOURCE=polling requires RPC_URL.");
      return new PollingSource({
        rpcUrl: cfg.rpcUrl,
        intervalMs: cfg.pollIntervalMs,
        pageSize: cfg.pollPageSize,
        commitment: cfg.commitment,
        onGap: cfg.onGap,
        onError: cfg.onError,
      });
    }
    case "replay":
      throw new Error(
        "ReplaySource must be constructed directly with its fixture list.",
      );
    default:
      throw new Error(`Unknown stream source: ${cfg.kind as string}`);
  }
}
