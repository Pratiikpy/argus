import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/server/http";
import { getOverview } from "@/server/db";

export const Route = createFileRoute("/v1/programs/$id/overview")({
  server: { handlers: { GET: async ({ params }) => json(await getOverview(params.id)) } },
});
