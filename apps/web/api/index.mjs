// Vercel serverless function (Web Handler signature) wrapping the built
// TanStack Start SSR fetch handler, which also serves the /v1/* server routes.
// Static import so Vercel's file tracer includes the SSR bundle.
import handler from "../dist/server/server.js";

export const config = { runtime: "nodejs" };

const handle = (request) => handler.fetch(request, {}, {});

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
export const OPTIONS = handle;
export const HEAD = handle;
