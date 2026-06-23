// Production Node entry: serves the built TanStack Start SSR fetch handler
// (dist/server/server.js) over HTTP. Used for Node hosts (Railway, Render, Fly).
//   PORT=3000 node server-node.mjs   (after `vite build`)
import { serve } from "@hono/node-server";
import handler from "./dist/server/server.js";

const port = Number(process.env.PORT ?? 3000);
serve({ fetch: handler.fetch, port, hostname: "0.0.0.0" }, (info) => {
  console.log(`[web] listening on http://0.0.0.0:${info.port}`);
});
