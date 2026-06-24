import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/server/http";
import { getInstructionErrorBreakdown } from "@/server/db";

export const Route = createFileRoute("/v1/programs/$id/ix/$name/errors")({
  server: { handlers: { GET: async ({ params }) => json(await getInstructionErrorBreakdown(params.id, params.name)) } },
});
