import { createFileRoute } from "@tanstack/react-router";
import { verifyOwnership } from "@/server/argus-core";
import { json } from "@/server/http";
import { NETWORK, rpcFor } from "@/server/config";
import { addOwner, getProgram, updateUpgradeAuthority } from "@/server/db";

export const Route = createFileRoute("/v1/programs/$id/claim")({
  server: {
    handlers: {
      POST: async ({ params, request }) => {
        const { wallet } = (await request.json()) as { wallet?: string };
        if (!wallet) return json({ error: "wallet required" }, 400);
        const program = await getProgram(params.id);
        const rpc = rpcFor(program?.network ?? NETWORK);
        const { verified, info } = await verifyOwnership(rpc, params.id, wallet);
        if (!verified) {
          return json({ claimed: false, error: "This wallet does not match the program's upgrade authority", info }, 403);
        }
        await updateUpgradeAuthority(params.id, info.upgradeAuthority);
        await addOwner(params.id, wallet);
        return json({ claimed: true });
      },
    },
  },
});
