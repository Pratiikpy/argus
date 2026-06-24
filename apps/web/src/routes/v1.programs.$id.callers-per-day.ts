import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/server/http";
import { getUniqueCallersPerDay } from "@/server/db";

export const Route = createFileRoute("/v1/programs/$id/callers-per-day")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const days = Number(new URL(request.url).searchParams.get("days") ?? 7);
        return json(await getUniqueCallersPerDay(params.id, days));
      },
    },
  },
});
