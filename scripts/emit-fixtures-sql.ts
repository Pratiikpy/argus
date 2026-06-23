/**
 * Produce SQL for the e2e fixture dataset by running the REAL parser over REAL
 * fixture transactions. Used to verify the DB + query layer against Neon over
 * its HTTP API in environments where a raw Postgres TCP/TLS connection is not
 * available. The rows written are exactly what `parseTransaction` emits.
 */
import { writeFileSync } from "node:fs";
import { IdlResolver, parseTransaction, type ParsedInvocation } from "@argus/core";
import { buildTx, FIXTURE_IDL, instructionError } from "../tests/fixtures.js";

const NOW = Math.floor(Date.now() / 1000);
const PROGRAM_ID = `VerifyMCP${NOW}`;
const idl = new IdlResolver(FIXTURE_IDL);

const rows: ParsedInvocation[] = [];
let slot = 1000;
for (let i = 0; i < 30; i++) {
  rows.push(
    ...parseTransaction(
      buildTx({
        signature: `dep_${NOW}_${i}`,
        slot: slot++,
        blockTime: NOW - (60 - i),
        programId: PROGRAM_ID,
        invokes: [{ name: "deposit" }],
        cu: [1000 + i],
      }),
      PROGRAM_ID,
      idl,
    ),
  );
}
for (let i = 0; i < 25; i++) {
  const fail = i < 5;
  rows.push(
    ...parseTransaction(
      buildTx({
        signature: `wd_${NOW}_${i}`,
        slot: slot++,
        blockTime: NOW - (30 - (i % 30)),
        programId: PROGRAM_ID,
        invokes: [{ name: "withdraw" }],
        cu: fail ? undefined : [3000 + i],
        err: fail ? instructionError(0, 6000) : null,
      }),
      PROGRAM_ID,
      idl,
    ),
  );
}

const q = (s: string | null) => (s === null ? "NULL" : `'${s.replace(/'/g, "''")}'`);
const values = rows
  .map((r) => {
    const ts = `to_timestamp(${r.blockTime})`;
    return `(${q(r.programId)},${q(r.signature)},${r.invocationIndex},${r.slot},${q(
      r.discriminator,
    )},${q(r.instructionName)},${q(r.status)},${q(r.errorCode)},${r.computeUnits},${q(
      r.caller,
    )},${ts},${ts})`;
  })
  .join(",\n");

const sql = `-- generated fixtures for ${PROGRAM_ID} (${rows.length} rows)
INSERT INTO programs (id, network) VALUES (${q(PROGRAM_ID)}, 'devnet') ON CONFLICT (id) DO NOTHING;
INSERT INTO idls (program_id, version, json, source) VALUES (${q(PROGRAM_ID)}, 1, ${q(
  JSON.stringify(FIXTURE_IDL),
)}::jsonb, 'manual') ON CONFLICT DO NOTHING;
INSERT INTO invocations
  (program_id, signature, invocation_index, slot, discriminator, instruction_name, status, error_code, compute_units, caller, block_time, created_at)
VALUES
${values}
ON CONFLICT (signature, invocation_index, created_at) DO NOTHING;`;

const out = process.argv[2] ?? "fixtures.sql";
writeFileSync(out, sql);
console.log(PROGRAM_ID);
console.log(`rows=${rows.length} written to ${out}`);
