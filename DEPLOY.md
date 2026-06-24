# Deploying Argus

**Production runs entirely on Vercel** (frontend + API as serverless server
routes) with Neon for Postgres. Live: https://web-pratiikpys-projects.vercel.app

## Vercel (primary — single project)

The web app (`apps/web`) embeds the API as TanStack Start server routes under
`/v1/*`, backed by the Neon HTTP driver — so one Vercel deployment serves
everything.

```bash
cd apps/web
vercel link --yes
# set production env (once):
vercel env add DATABASE_URL production      # Neon connection string
vercel env add HELIUS_API_KEY production
vercel env add NETWORK production            # mainnet | devnet
vercel env add BACKFILL_MAX production       # e.g. 40
vercel deploy --prod --yes
```

Key files: `apps/web/vercel.json` (rewrites all routes to the SSR function,
`includeFiles` the built server), `apps/web/api/index.mjs` (Vercel Web-handler
wrapping the built `dist/server/server.js`). `vite.config.ts` sets
`ssr.noExternal: true` so the serverless bundle is self-contained.

Run migrations against the production DB once: `DATABASE_URL=... pnpm db:migrate`.

Note: the 60s alert engine and continuous ingest are long-running and not part of
the serverless deployment — run those on a Node host (below) when needed; the
serverless app still registers programs and backfills recent history on demand.

---

## Railway (alternative — long-running Node, full workers)

Two Node services (API + web) + Neon. Use this when you want the always-on alert
cron and continuous ingest.

## 0. Database (Neon) — already provisioned

Project `argus`. Apply the schema against the production database:

```bash
DATABASE_URL="<neon-connection-string>" pnpm db:migrate
```

## 1. Backend API — Railway

New Railway project → **Deploy from GitHub** → `Pratiikpy/argus`.

**Service: argus-api**
- Root directory: `/` (repo root)
- Install: `corepack enable && pnpm install`
- Start: `pnpm start:api`
- Variables:
  - `DATABASE_URL` = Neon connection string (use the `-pooler` host)
  - `HELIUS_API_KEY` = your Helius key
  - `NETWORK` = `mainnet` (or `devnet`)
  - `APP_URL` = the web app's public URL (for alert deep links)
  - `PG_POOL_MAX` = `5`
  - (`PORT` is provided by Railway automatically)

Optional extra services in the same project (same repo, different start command):
- **argus-alerts** — Start: `pnpm start:alerts` (60s alert engine)
- **argus-ingest** — Start: `pnpm start:ingest <PROGRAM_ID>` (continuous stream)

Note the API's public URL (e.g. `https://argus-api.up.railway.app`).

## 2. Frontend — Railway (or any Node host)

**Service: argus-web**
- Root directory: `apps/web`
- Install: `npm install`
- Build: `npm run build`
- Start: `npm run start`  (runs `node server-node.mjs`, binds `0.0.0.0:$PORT`)
- Variables:
  - `VITE_API_URL` = the API URL from step 1 — **build-time**, so set it before
    the first build (it is inlined into the client bundle).

The web service serves SSR via the built `dist/server/server.js` handler.

## 3. Verify

- `GET https://<api>/health` → `{ ok: true }`
- Open the web URL → landing + demo dashboard render.
- Paste a real program address → backend registers + backfills → live data.

## CLI alternative

```bash
railway login              # interactive (your browser) — required once
railway link               # select/create the project
railway up                 # deploy the current service
```

## Vercel note

The web app builds a **Node SSR server** (not Vercel's serverless output), so it
runs on a Node host. To use Vercel instead, add a nitro Vercel preset to the
TanStack Start build; Railway/Render/Fly work out of the box with the config above.
