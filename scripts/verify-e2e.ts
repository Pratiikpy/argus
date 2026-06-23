/**
 * End-to-end Week-1 verification — no external API keys required.
 *
 *   1. migrate the schema
 *   2. register a fresh program + its IDL
 *   3. stream fixture transactions through the REAL ReplaySource -> parser
 *   4. persist parsed invocations to Neon
 *   5. query the dashboard metrics back and print them
 *   6. configure an error-rate alert and run the REAL alert engine once,
 *      delivering to a local webhook sink, proving the alert fires end-to-end
 *
 * Run: tsx scripts/verify-e2e.ts   (requires DATABASE_URL)
 */
import { createServer } from "node:http";
import {
  IdlResolver,
  parseTransaction,
  ReplaySource,
  type RawTransaction,
} from "@argus/core";
import {
  createRule,
  getInstructionDistribution,
  getOverview,
  getRecentInvocations,
  insertInvocations,
  migrate,
  saveIdl,
  upsertProgram,
} from "@argus/db";
import { evaluateRules } from "../apps/api/src/alerts/engine.js";
import { buildTx, FIXTURE_IDL, instructionError } from "../tests/fixtures.js";

const NOW = Math.floor(Date.now() / 1000);
const PROGRAM_ID = `Verify${NOW}1111111111111111111111111111`.slice(0, 44);

function generateFixtures(): RawTransaction[] {
  const txs: RawTransaction[] = [];
  let slot = 1_000;
  // 30 successful deposits.
  for (let i = 0; i < 30; i++) {
    txs.push(
      buildTx({
        signature: `dep_${NOW}_${i}`,
        slot: slot++,
        blockTime: NOW - (60 - i),
        programId: PROGRAM_ID,
        invokes: [{ name: "deposit" }],
        cu: [1000 + i],
      }),
    );
  }
  // 25 withdraws, 5 failing => 20% error rate (> 10% threshold, >= 20 calls).
  for (let i = 0; i < 25; i++) {
    const fail = i < 5;
    txs.push(
      buildTx({
        signature: `wd_${NOW}_${i}`,
        slot: slot++,
        blockTime: NOW - (30 - (i % 30)),
        programId: PROGRAM_ID,
        invokes: [{ name: "withdraw" }],
        cu: fail ? undefined : [3000 + i],
        err: fail ? instructionError(0, 6000) : null,
      }),
    );
  }
  return txs;
}

async function main() {
  console.log("== Argus Week-1 E2E verification ==\n");

  console.log("1) migrate schema");
  await migrate();

  console.log(`2) register program ${PROGRAM_ID} + IDL`);
  await upsertProgram({ id: PROGRAM_ID, network: "devnet" });
  await saveIdl(PROGRAM_ID, FIXTURE_IDL, "manual");

  const fixtures = generateFixtures();
  const idl = new IdlResolver(FIXTURE_IDL);

  console.log(`3-4) stream ${fixtures.length} txs through ReplaySource -> parser -> Neon`);
  const source = new ReplaySource(fixtures);
  let written = 0;
  await new Promise<void>((resolve) => {
    let handled = 0;
    void source.subscribe(PROGRAM_ID, async (tx) => {
      const invs = parseTransaction(tx, PROGRAM_ID, idl);
      written += await insertInvocations(invs);
      if (++handled === fixtures.length) resolve();
    });
  });
  console.log(`   inserted ${written} invocation rows\n`);

  console.log("5) dashboard metrics read back from Neon:");
  console.log("   overview:", await getOverview(PROGRAM_ID));
  console.table(await getInstructionDistribution(PROGRAM_ID));
  const recent = await getRecentInvocations(PROGRAM_ID, 3);
  console.log("   recent (3):", recent.map((r) => `${r.instructionName}:${r.status}`).join(", "), "\n");

  console.log("6) configure error-rate alert + run engine against a local sink");
  const sink = await startSink();
  await createRule({
    programId: PROGRAM_ID,
    type: "error_rate",
    threshold: 10, // %
    discordWebhookUrl: sink.url,
    createdBy: "verifier",
    enabled: true,
  });
  const fired = await evaluateRules("https://api.devnet.solana.com");
  await delay(200);
  console.log(`   alerts delivered: ${fired}`);
  console.log(`   sink received: ${sink.received().length} message(s)`);
  for (const m of sink.received()) console.log(`   > ${m.replace(/\n/g, "  ")}`);
  await sink.close();

  const ok = written === 55 && fired === 1 && sink.received().length === 1;
  console.log(`\n== RESULT: ${ok ? "PASS ✅" : "CHECK ⚠️"} ==`);
  process.exit(ok ? 0 : 1);
}

// Minimal local HTTP server standing in for a Discord webhook.
async function startSink() {
  const messages: string[] = [];
  const server = createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      try {
        messages.push(JSON.parse(body).content ?? body);
      } catch {
        messages.push(body);
      }
      res.writeHead(204).end();
    });
  });
  await new Promise<void>((r) => server.listen(0, r));
  const addr = server.address();
  const port = typeof addr === "object" && addr ? addr.port : 0;
  return {
    url: `http://127.0.0.1:${port}/webhook`,
    received: () => messages,
    close: () => new Promise<void>((r) => server.close(() => r())),
  };
}

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

main().catch((err) => {
  console.error("E2E failed:", err);
  process.exit(1);
});
