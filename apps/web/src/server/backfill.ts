import { IdlResolver, parseTransaction, SolanaRpc, type AnchorIdl, type Network } from "@/server/argus-core";
import { rpcFor, BACKFILL_MAX } from "./config";
import { getLatestIdl, insertInvocations, markBackfilled } from "./db";

/**
 * Historical backfill (PRD §14): pull recent transactions via RPC, parse, and
 * persist. Bounded by BACKFILL_MAX so it fits a serverless invocation budget.
 */
export async function backfillProgram(programId: string, network: Network, max = BACKFILL_MAX): Promise<number> {
  const rpc = new SolanaRpc(rpcFor(network));
  const idl = new IdlResolver((await getLatestIdl(programId)) as AnchorIdl | null);
  let written = 0;
  let scanned = 0;
  let before: string | undefined;

  while (scanned < max) {
    const sigs = await rpc.getSignaturesForAddress(programId, { limit: Math.min(100, max - scanned), before });
    if (sigs.length === 0) break;
    for (const info of sigs) {
      const tx = await rpc.getTransaction(info.signature);
      scanned++;
      if (!tx) continue;
      const invs = parseTransaction(tx, programId, idl);
      if (invs.length > 0) written += await insertInvocations(invs);
    }
    before = sigs[sigs.length - 1]!.signature;
    if (sigs.length < 100) break;
  }
  await markBackfilled(programId);
  return written;
}
