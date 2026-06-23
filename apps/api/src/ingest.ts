import {
  createStreamSource,
  IdlResolver,
  parseTransaction,
  type AnchorIdl,
} from "@argus/core";
import { getLatestIdl, insertInvocations, upsertProgram } from "@argus/db";
import { loadConfig } from "./config.js";

/**
 * Ingest worker: subscribe to a program's transactions, parse each into
 * invocations, and persist them. One process per program for the MVP; the
 * stream source is selected by STREAM_SOURCE (polling by default, LaserStream
 * when the Helius add-on is configured).
 *
 * Usage: tsx src/ingest.ts <PROGRAM_ID>
 */
export async function runIngest(programId: string): Promise<() => Promise<void>> {
  const cfg = loadConfig();

  await upsertProgram({ id: programId, network: cfg.network });

  const idlJson = (await getLatestIdl(programId)) as AnchorIdl | null;
  const idl = new IdlResolver(idlJson);
  console.log(
    `[ingest] program=${programId} network=${cfg.network} source=${cfg.streamKind} idl=${
      idl.size > 0 ? `${idl.size} ix` : "none"
    }`,
  );

  const source = createStreamSource({
    kind: cfg.streamKind,
    rpcUrl: cfg.rpcUrl,
    pollIntervalMs: cfg.pollIntervalMs,
    pollPageSize: cfg.pollPageSize,
    laserstreamEndpoint: cfg.laserstreamEndpoint,
    heliusApiKey: cfg.heliusApiKey,
    onGap: (gap) =>
      console.warn(`[ingest] slot ${gap.kind}: ${gap.from} -> ${gap.to} (backfill candidate)`),
    onError: (err) => console.error("[ingest] stream error:", err),
  });

  const sub = await source.subscribe(programId, async (tx) => {
    const invocations = parseTransaction(tx, programId, idl);
    if (invocations.length === 0) return;
    const written = await insertInvocations(invocations);
    if (written > 0) {
      console.log(
        `[ingest] ${tx.signature.slice(0, 8)}… +${written} invocation(s) ` +
          invocations.map((i) => `${i.instructionName}:${i.status}`).join(", "),
      );
    }
  });

  console.log("[ingest] live.");
  return sub.close;
}

if (process.argv[1]?.endsWith("ingest.ts") || process.argv[1]?.endsWith("ingest.js")) {
  const programId = process.argv[2];
  if (!programId) {
    console.error("usage: tsx src/ingest.ts <PROGRAM_ID>");
    process.exit(1);
  }
  runIngest(programId).then((close) => {
    process.on("SIGINT", () => {
      void close().then(() => process.exit(0));
    });
  });
}
