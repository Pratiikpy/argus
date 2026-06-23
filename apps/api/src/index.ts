import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { streamSSE } from "hono/streaming";
import {
  getUpgradeAuthority,
  IdlResolver,
  validateIdl,
  verifyOwnership,
  fallbackName,
  type AnchorIdl,
  type Network,
} from "@argus/core";
import {
  addOwner,
  createRule,
  getActiveRules,
  getCallsPerHour,
  getDistinctDiscriminators,
  getInstructionCallsPerHour,
  getInstructionDistribution,
  getInstructionErrorBreakdown,
  getInstructionFailures,
  getInstructionStat,
  getLatestIdl,
  getOverview,
  getProgram,
  getRecentInvocations,
  getUniqueCallersPerDay,
  isOwner,
  renameInstruction,
  saveIdl,
  updateUpgradeAuthority,
  upsertProgram,
} from "@argus/db";
import { loadConfig, rpcFor } from "./config.js";
import { backfillProgram } from "./backfill.js";
import { sendDiscord } from "./alerts/discord.js";

const cfg = loadConfig();
const app = new Hono();
app.use("*", cors());

app.get("/health", (c) => c.json({ ok: true, network: cfg.network }));

// Register a program: confirm it is deployed (on the given or detected network),
// capture its upgrade authority, and kick off an async historical backfill.
app.post("/programs", async (c) => {
  const body = await c.req.json<{ address: string; network?: Network }>();
  const address = body.address?.trim();
  if (!address) return c.json({ error: "address required" }, 400);

  // If a network is specified, check only that; otherwise try devnet then mainnet.
  const candidates: Network[] = body.network ? [body.network] : [cfg.network, otherNetwork(cfg.network)];
  let found: { network: Network; info: Awaited<ReturnType<typeof getUpgradeAuthority>> } | null = null;
  for (const net of candidates) {
    const info = await getUpgradeAuthority(rpcFor(net), address);
    if (info.exists) {
      found = { network: net, info };
      break;
    }
  }
  if (!found) {
    return c.json(
      { error: `This address is not a deployed program on ${candidates.join(" or ")}` },
      422,
    );
  }

  await upsertProgram({
    id: address,
    network: found.network,
    upgradeAuthority: found.info.upgradeAuthority,
    isImmutable: found.info.isImmutable,
  });

  // Backfill in the background; don't block the response.
  void backfillProgram(address, found.network, cfg.backfillMax).catch((err) =>
    console.error(`[backfill] ${address} failed:`, err),
  );

  return c.json({ program: address, network: found.network, ...found.info });
});

// Program metadata for the dashboard header. 404 if not yet registered.
app.get("/programs/:id", async (c) => {
  const id = c.req.param("id");
  const program = await getProgram(id);
  if (!program) return c.json({ error: "not_registered" }, 404);
  const hasIdl = (await getLatestIdl(id)) !== null;
  return c.json({
    id: program.id,
    network: program.network,
    upgradeAuthority: program.upgradeAuthority,
    isImmutable: program.isImmutable,
    hasIdl,
  });
});

app.get("/programs/:id/overview", async (c) =>
  c.json(await getOverview(c.req.param("id"))),
);
app.get("/programs/:id/instructions", async (c) =>
  c.json(await getInstructionDistribution(c.req.param("id"))),
);
app.get("/programs/:id/recent", async (c) =>
  c.json(await getRecentInvocations(c.req.param("id"), Number(c.req.query("limit") ?? 50))),
);
app.get("/programs/:id/calls-per-hour", async (c) =>
  c.json(await getCallsPerHour(c.req.param("id"), Number(c.req.query("days") ?? 30))),
);
app.get("/programs/:id/callers-per-day", async (c) =>
  c.json(await getUniqueCallersPerDay(c.req.param("id"), Number(c.req.query("days") ?? 7))),
);

// Per-instruction detail endpoints.
app.get("/programs/:id/ix/:name", async (c) => {
  const stat = await getInstructionStat(c.req.param("id"), c.req.param("name"));
  if (!stat) return c.json({ error: "no_data" }, 404);
  return c.json(stat);
});
app.get("/programs/:id/ix/:name/calls-per-hour", async (c) =>
  c.json(
    await getInstructionCallsPerHour(
      c.req.param("id"),
      c.req.param("name"),
      Number(c.req.query("days") ?? 30),
    ),
  ),
);
app.get("/programs/:id/ix/:name/errors", async (c) =>
  c.json(await getInstructionErrorBreakdown(c.req.param("id"), c.req.param("name"))),
);
app.get("/programs/:id/ix/:name/failures", async (c) =>
  c.json(
    await getInstructionFailures(
      c.req.param("id"),
      c.req.param("name"),
      Number(c.req.query("limit") ?? 50),
    ),
  ),
);

// Upload an IDL and re-resolve all existing discriminators (PRD Flow 4).
app.post("/programs/:id/idl", async (c) => {
  const programId = c.req.param("id");
  const body = await c.req.json<unknown>();
  if (!validateIdl(body)) return c.json({ error: "Malformed IDL JSON" }, 422);
  const version = await saveIdl(programId, body, "manual");
  const idl = new IdlResolver(body as AnchorIdl);
  let renamed = 0;
  for (const disc of await getDistinctDiscriminators(programId)) {
    const name = idl.resolveName(disc) ?? fallbackName(disc);
    renamed += await renameInstruction(programId, disc, name);
  }
  return c.json({ version, resolvedInstructions: idl.size, rowsRenamed: renamed });
});

// Claim a program by proving upgrade-authority ownership (read-only, PRD Flow 2).
app.post("/programs/:id/claim", async (c) => {
  const programId = c.req.param("id");
  const { wallet } = await c.req.json<{ wallet: string }>();
  if (!wallet) return c.json({ error: "wallet required" }, 400);
  const program = await getProgram(programId);
  const rpc = program ? rpcFor(program.network) : cfg.rpcUrl;
  const { verified, info } = await verifyOwnership(rpc, programId, wallet);
  if (!verified) {
    return c.json(
      { claimed: false, error: "This wallet does not match the program's upgrade authority", info },
      403,
    );
  }
  await updateUpgradeAuthority(programId, info.upgradeAuthority);
  await addOwner(programId, wallet);
  return c.json({ claimed: true });
});

app.get("/programs/:id/alerts", async (c) => {
  const rules = await getActiveRules();
  return c.json(rules.filter((r) => r.programId === c.req.param("id")));
});

// Create an alert rule (owner-only); test-fires the webhook (PRD Flow 2, step 11-12).
app.post("/programs/:id/alerts", async (c) => {
  const programId = c.req.param("id");
  const body = await c.req.json<{
    wallet: string;
    type: "error_rate" | "volume_spike" | "new_authority";
    threshold?: number;
    instructionName?: string;
    discordWebhookUrl: string;
  }>();
  if (!(await isOwner(programId, body.wallet))) {
    return c.json({ error: "Only the verified program owner can configure alerts" }, 403);
  }
  const test = await sendDiscord(
    body.discordWebhookUrl,
    "✅ Argus test notification — alerts are configured for this program.",
  );
  const id = await createRule({
    programId,
    type: body.type,
    threshold: body.threshold ?? null,
    instructionName: body.instructionName ?? null,
    discordWebhookUrl: body.discordWebhookUrl,
    createdBy: body.wallet,
    enabled: test.ok,
    lastError: test.ok ? null : `Test delivery failed (status ${test.status ?? "timeout"})`,
  });
  return c.json({ id, enabled: test.ok, testDelivery: test });
});

// Live transaction feed via SSE (PRD §8: server-sent events).
app.get("/programs/:id/stream", (c) => {
  const programId = c.req.param("id");
  return streamSSE(c, async (stream) => {
    let lastKey = "";
    while (!stream.closed) {
      const recent = await getRecentInvocations(programId, 50);
      const newest = recent[0];
      const key = newest ? `${newest.signature}:${newest.invocationIndex}` : "";
      if (key && key !== lastKey) {
        lastKey = key;
        await stream.writeSSE({ event: "invocations", data: JSON.stringify(recent) });
      }
      await stream.sleep(2000);
    }
  });
});

function otherNetwork(n: Network): Network {
  return n === "mainnet" ? "devnet" : "mainnet";
}

serve({ fetch: app.fetch, port: cfg.port }, (info) => {
  console.log(`[api] listening on http://localhost:${info.port} (network=${cfg.network})`);
});

export { app };
