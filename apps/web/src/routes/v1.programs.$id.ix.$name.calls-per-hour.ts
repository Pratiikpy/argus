import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/server/http";
import { getInstructionCallsPerHour } from "@/server/db";

export const Route = createFileRoute("/v1/programs/$id/ix/$name/calls-per-hour")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const days = Number(new URL(request.url).searchParams.get("days") ?? 30);
        return json(await getInstructionCallsPerHour(params.id, params.name, days));
      },
    },
  },
});
