import { createFileRoute } from "@tanstack/react-router";
import { fallbackName, IdlResolver, validateIdl, type AnchorIdl } from "@/server/argus-core";
import { json } from "@/server/http";
import { getDistinctDiscriminators, renameInstruction, saveIdl } from "@/server/db";

export const Route = createFileRoute("/v1/programs/$id/idl")({
  server: {
    handlers: {
      // Upload an IDL and re-resolve all existing discriminators (PRD Flow 4).
      POST: async ({ params, request }) => {
        const body = (await request.json()) as unknown;
        if (!validateIdl(body)) return json({ error: "Malformed IDL JSON" }, 422);
        const version = await saveIdl(params.id, body);
        const idl = new IdlResolver(body as AnchorIdl);
        let renamed = 0;
        for (const disc of await getDistinctDiscriminators(params.id)) {
          renamed += await renameInstruction(params.id, disc, idl.resolveName(disc) ?? fallbackName(disc));
        }
        return json({ version, resolvedInstructions: idl.size, rowsRenamed: renamed });
      },
    },
  },
});
