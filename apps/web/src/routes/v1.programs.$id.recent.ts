import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/server/http";
import { getRecent } from "@/server/db";

export const Route = createFileRoute("/v1/programs/$id/recent")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const limit = Number(new URL(request.url).searchParams.get("limit") ?? 50);
        return json(await getRecent(params.id, limit));
      },
    },
  },
});
