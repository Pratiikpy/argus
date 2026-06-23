import {
  IdlResolver,
  parseTransaction,
  SolanaRpc,
  type AnchorIdl,
  type Network,
} from "@argus/core";
import { getLatestIdl, insertInvocations } from "@argus/db";
import { db } from "@argus/db";
import { rpcFor } from "./config.js";

/**
 * Historical backfill (PRD §14 "Historical backfill scope"): on first
 * registration, pull up to `max` recent transactions via getSignaturesForAddress
 * + getTransaction, parse them, and persist. Runs asynchronously — the dashboard
 * is usable with live data before this completes.
 *
 * Idempotent: re-running inserts the same rows with ON CONFLICT DO NOTHING.
 */
export async function backfillProgram(
  programId: string,
  network: Network,
  max = 1000,
): Promise<{ scanned: number; written: number }> {
  const rpc = new SolanaRpc(rpcFor(network));
  const idlJson = (await getLatestIdl(programId)) as AnchorIdl | null;
  const idl = new IdlResolver(idlJson);

  let scanned = 0;
  let written = 0;
  let before: string | undefined;
  const pageSize = 100;

  while (scanned < max) {
    const sigs = await rpc.getSignaturesForAddress(programId, {
      limit: Math.min(pageSize, max - scanned),
      before,
    });
    if (sigs.length === 0) break;

    for (const info of sigs) {
      const tx = await rpc.getTransaction(info.signature);
      scanned++;
      if (!tx) continue;
      const invocations = parseTransaction(tx, programId, idl);
      if (invocations.length > 0) written += await insertInvocations(invocations);
    }
    before = sigs[sigs.length - 1]!.signature;
    if (sigs.length < pageSize) break;
  }

  await db()`UPDATE programs SET last_backfill_at = now() WHERE id = ${programId}`;
  console.log(`[backfill] ${programId} (${network}): scanned ${scanned}, wrote ${written} invocations`);
  return { scanned, written };
}
