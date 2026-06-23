/**
 * Seed Neon with REAL on-chain data: fetch a program's recent transactions via
 * Helius RPC, run them through the REAL Argus parser, and emit SQL.
 *
 * In normal operation the backend backfills automatically on registration; this
 * script exists to pre-populate the database (and to verify the parser against
 * live mainnet/devnet data) in environments where a direct Postgres connection
 * isn't available — the emitted SQL is applied over Neon's HTTP API.
 *
 *   tsx --env-file=.env scripts/seed-from-chain.ts <PROGRAM_ID> <mainnet|devnet> <count> <outfile>
 */
import { writeFileSync } from "node:fs";
import {
  IdlResolver,
  parseTransaction,
  SolanaRpc,
  type Network,
  type ParsedInvocation,
} from "@argus/core";

const programId = process.argv[2];
const network = (process.argv[3] ?? "mainnet") as Network;
const count = Number(process.argv[4] ?? 150);
const outfile = process.argv[5] ?? "seed.sql";

if (!programId) {
  console.error("usage: tsx --env-file=.env scripts/seed-from-chain.ts <PROGRAM_ID> <network> <count> <outfile>");
  process.exit(1);
}

const key = process.env.HELIUS_API_KEY;
const rpcUrl = key
  ? `https://${network}.helius-rpc.com/?api-key=${key}`
  : network === "mainnet"
    ? "https://api.mainnet-beta.solana.com"
    : "https://api.devnet.solana.com";

async function main() {
  const rpc = new SolanaRpc(rpcUrl);
  const idl = new IdlResolver(null); // no IDL -> names resolve to ix_<disc>
  const rows: ParsedInvocation[] = [];

  let before: string | undefined;
  let scanned = 0;
  console.error(`fetching up to ${count} txs for ${programId} on ${network}…`);
  while (scanned < count) {
    const sigs = await rpc.getSignaturesForAddress(programId, {
      limit: Math.min(100, count - scanned),
      before,
    });
    if (sigs.length === 0) break;
    for (const info of sigs) {
      const tx = await rpc.getTransaction(info.signature);
      scanned++;
      if (!tx) continue;
      rows.push(...parseTransaction(tx, programId, idl));
    }
    before = sigs[sigs.length - 1]!.signature;
    if (sigs.length < 100) break;
  }

  const q = (s: string | null) => (s === null ? "NULL" : `'${s.replace(/'/g, "''")}'`);
  const values = rows
    .map((r) => {
      const ts = r.blockTime ? `to_timestamp(${r.blockTime})` : "now()";
      return `(${q(r.programId)},${q(r.signature)},${r.invocationIndex},${r.slot},${q(r.discriminator)},${q(
        r.instructionName,
      )},${q(r.status)},${q(r.errorCode)},${r.computeUnits},${q(r.caller)},${ts},${ts})`;
    })
    .join(",\n");

  const sql = `INSERT INTO programs (id, network) VALUES (${q(programId)}, '${network}') ON CONFLICT (id) DO NOTHING;
INSERT INTO invocations
  (program_id, signature, invocation_index, slot, discriminator, instruction_name, status, error_code, compute_units, caller, block_time, created_at)
VALUES
${values}
ON CONFLICT (signature, invocation_index, created_at) DO NOTHING;`;

  writeFileSync(outfile, sql);
  const instructions = new Set(rows.map((r) => r.instructionName));
  const failed = rows.filter((r) => r.status === "failed").length;
  console.error(
    `scanned ${scanned} txs -> ${rows.length} invocations (${instructions.size} distinct instructions, ${failed} failed) -> ${outfile}`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
