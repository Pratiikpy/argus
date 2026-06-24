import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/server/http";
import { getInstructionDistribution } from "@/server/db";

export const Route = createFileRoute("/v1/programs/$id/instructions")({
  server: { handlers: { GET: async ({ params }) => json(await getInstructionDistribution(params.id)) } },
});
