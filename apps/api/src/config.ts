import type { Network, StreamSourceKind } from "@argus/core";

/** Resolve runtime configuration from the environment. */
export function loadConfig() {
  const network = (process.env.NETWORK ?? "devnet") as Network;
  const kind = (process.env.STREAM_SOURCE ?? "polling") as StreamSourceKind;
  return {
    network,
    streamKind: kind,
    heliusApiKey: process.env.HELIUS_API_KEY,
    rpcUrl: process.env.RPC_URL ?? rpcFor(network),
    pollIntervalMs: Number(process.env.POLL_INTERVAL_MS ?? 10_000),
    pollPageSize: Number(process.env.POLL_PAGE_SIZE ?? 100),
    laserstreamEndpoint: process.env.LASERSTREAM_ENDPOINT,
    backfillMax: Number(process.env.BACKFILL_MAX ?? 1000),
    port: Number(process.env.PORT ?? 8787),
  };
}

/**
 * RPC endpoint for a given network. Prefers a Helius key (free tier works for
 * both mainnet and devnet) so registration/backfill aren't throttled by the
 * public RPC; falls back to the public cluster endpoints.
 */
export function rpcFor(network: Network): string {
  const key = process.env.HELIUS_API_KEY;
  if (key) {
    return network === "mainnet"
      ? `https://mainnet.helius-rpc.com/?api-key=${key}`
      : `https://devnet.helius-rpc.com/?api-key=${key}`;
  }
  return network === "mainnet"
    ? "https://api.mainnet-beta.solana.com"
    : "https://api.devnet.solana.com";
}
