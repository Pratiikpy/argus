import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/server/http";
import { getCallsPerHour } from "@/server/db";

export const Route = createFileRoute("/v1/programs/$id/calls-per-hour")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const days = Number(new URL(request.url).searchParams.get("days") ?? 7);
        return json(await getCallsPerHour(params.id, days));
      },
    },
  },
});
