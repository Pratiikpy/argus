# Deploying Argus

Two Node services (API + web) + the Neon database. Recommended host: **Railway**
for both services (long-running Node, supports the 60s alert cron and continuous
ingest); Neon for Postgres.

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
