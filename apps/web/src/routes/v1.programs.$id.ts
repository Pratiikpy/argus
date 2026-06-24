import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/server/http";
import { getProgram, hasIdl } from "@/server/db";

export const Route = createFileRoute("/v1/programs/$id")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const program = await getProgram(params.id);
        if (!program) return json({ error: "not_registered" }, 404);
        return json({
          id: program.id,
          network: program.network,
          upgradeAuthority: program.upgradeAuthority,
          isImmutable: program.isImmutable,
          hasIdl: await hasIdl(params.id),
        });
      },
    },
  },
});
