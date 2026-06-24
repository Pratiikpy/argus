import { createFileRoute } from "@tanstack/react-router";
import { getUpgradeAuthority, type Network } from "@/server/argus-core";
import { json } from "@/server/http";
import { NETWORK, otherNetwork, rpcFor, BACKFILL_MAX } from "@/server/config";
import { upsertProgram } from "@/server/db";
import { backfillProgram } from "@/server/backfill";

export const Route = createFileRoute("/v1/programs")({
  server: {
    handlers: {
      // Register a program: detect network, capture authority, quick backfill.
      POST: async ({ request }) => {
        const body = (await request.json()) as { address?: string; network?: Network };
        const address = body.address?.trim();
        if (!address) return json({ error: "address required" }, 400);

        const candidates: Network[] = body.network ? [body.network] : [NETWORK, otherNetwork(NETWORK)];
        let found: { network: Network; info: Awaited<ReturnType<typeof getUpgradeAuthority>> } | null = null;
        for (const net of candidates) {
          const info = await getUpgradeAuthority(rpcFor(net), address);
          if (info.exists) {
            found = { network: net, info };
            break;
          }
        }
        if (!found) return json({ error: `This address is not a deployed program on ${candidates.join(" or ")}` }, 422);

        await upsertProgram({
          id: address,
          network: found.network,
          upgradeAuthority: found.info.upgradeAuthority,
          isImmutable: found.info.isImmutable,
        });
        try {
          await backfillProgram(address, found.network, BACKFILL_MAX);
        } catch (e) {
          console.error("[register] backfill failed", e);
        }
        return json({ program: address, network: found.network, ...found.info });
      },
    },
  },
});
