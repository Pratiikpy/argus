import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/server/http";
import { getInstructionStat } from "@/server/db";

export const Route = createFileRoute("/v1/programs/$id/ix/$name")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const stat = await getInstructionStat(params.id, params.name);
        return stat ? json(stat) : json({ error: "no_data" }, 404);
      },
    },
  },
});
