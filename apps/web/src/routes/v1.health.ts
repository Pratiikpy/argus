import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/server/http";
import { NETWORK } from "@/server/config";

export const Route = createFileRoute("/v1/health")({
  server: { handlers: { GET: () => json({ ok: true, network: NETWORK }) } },
});
