import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/server/http";
import { createRule, isOwner } from "@/server/db";
import { sendDiscord } from "@/server/discord";

export const Route = createFileRoute("/v1/programs/$id/alerts")({
  server: {
    handlers: {
      // Create an alert rule (owner-only); test-fires the webhook.
      POST: async ({ params, request }) => {
        const body = (await request.json()) as {
          wallet: string;
          type: "error_rate" | "volume_spike" | "new_authority";
          threshold?: number;
          instructionName?: string;
          discordWebhookUrl: string;
        };
        if (!(await isOwner(params.id, body.wallet))) {
          return json({ error: "Only the verified program owner can configure alerts" }, 403);
        }
        const test = await sendDiscord(body.discordWebhookUrl, "✅ Argus test notification — alerts are configured for this program.");
        const id = await createRule({
          programId: params.id,
          type: body.type,
          threshold: body.threshold ?? null,
          instructionName: body.instructionName ?? null,
          discordWebhookUrl: body.discordWebhookUrl,
          createdBy: body.wallet,
          enabled: test.ok,
          lastError: test.ok ? null : `Test delivery failed (status ${test.status ?? "timeout"})`,
        });
        return json({ id, enabled: test.ok, testDelivery: test });
      },
    },
  },
});
