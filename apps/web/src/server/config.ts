import type { Network } from "@/server/argus-core";

export const NETWORK = (process.env.NETWORK ?? "devnet") as Network;
// Small synchronous backfill on register so data appears immediately within a
// serverless invocation; a cron tops up further history.
export const BACKFILL_MAX = Number(process.env.BACKFILL_MAX ?? 40);
export const APP_URL = process.env.APP_URL ?? "";

/** RPC endpoint for a network, preferring the Helius key (free tier covers both). */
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

export function otherNetwork(n: Network): Network {
  return n === "mainnet" ? "devnet" : "mainnet";
}
