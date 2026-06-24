# Argus

Hosted, zero-configuration monitoring for Solana programs — call volume,
per-instruction error rates, compute-unit trends, unique callers, and alerting
on the runtime behavior of deployed mainnet/devnet programs.

This repository contains the Week-1 backend: the data pipeline, transaction
parser, database, and alert engine. See [`SOLWATCH_PRD.md`](../SOLWATCH_PRD.md)
for the full product spec.

## Architecture

```
Solana (mainnet/devnet)
   │
   ▼
TransactionStreamSource          packages/core/src/stream
   ├── LaserStreamSource  (Helius gRPC — production, paid add-on)
   ├── PollingSource      (getSignaturesForAddress + getTransaction — works today, no key)
   └── ReplaySource       (fixtures — tests & verification)
   │
   ▼
parseTransaction()               packages/core/src/parse.ts
   • discriminator extraction + IDL name resolution
   • per-invocation classification (success / failed / rolled_back) — PRD §14
   • per-instruction compute-unit attribution from program logs
   │
   ▼
PostgreSQL (Neon)                packages/db
   • invocations: one row per top-level invocation, month range-partitioned
   • programs, idls, alert_rules, alert_events, program_owners
   │
   ▼
Alert engine (60s)               apps/api/src/alerts
   • 5-minute rolling window; error-rate / volume-spike / new-authority
   • Discord webhook delivery with deep links
   │
   ▼
Hono API + SSE                   apps/api/src/index.ts
```

The entire pipeline depends only on the `TransactionStreamSource` interface, so
the data source is a one-line env change (`STREAM_SOURCE`) — no Helius key is
required for development.

## Packages

| Path | Purpose |
|---|---|
| `packages/core` | Types, discriminator/IDL resolution, §14 classifier, parser, stream sources, on-chain authority checks |
| `packages/db` | SQL migrations (partitioning), connection pool, typed queries |
| `apps/api` | Ingest worker, alert engine, register + backfill, Hono metrics/SSE API |
| `apps/web` | Frontend — TanStack Start + React + Tailwind + shadcn/ui dashboard |
| `scripts` | `verify-e2e.ts` (pipeline check), `seed-from-chain.ts` (load real on-chain data), `simulate-calls.ts` (devnet demo) |
| `tests` | Vitest unit tests + fixtures for the parser, classifier, CU attribution |

`apps/web` is a standalone bun-managed app (its own lockfile); everything else
is a pnpm workspace.

## Run locally (full stack)

```bash
# one-time
pnpm install                       # workspace (core, db, api)
cd apps/web && bun install && cd ../..
cp .env.example .env               # set DATABASE_URL (Neon) + HELIUS_API_KEY
cp apps/web/.env.example apps/web/.env   # VITE_API_URL=http://localhost:8787

pnpm db:migrate                    # schema + current/next month partitions

# launch API + web together
./launch.ps1                       # Windows
./launch.sh                        # macOS / Linux
```

- API → http://localhost:8787 · Web → http://localhost:3000
- Paste any deployed program address on the landing page → the backend registers
  it, backfills recent history from chain (via your Helius key), and the
  dashboard fills in live.
- Optional workers: `pnpm ingest <PROGRAM_ID>` (continuous stream) and
  `pnpm alerts` (60s alert engine).

## Verify

```bash
pnpm test                          # 14 unit tests (no DB, no network)
pnpm -r typecheck                  # core + db + api
cd apps/web && bun run build       # web build (client + SSR)
tsx --env-file=.env scripts/verify-e2e.ts          # full pipeline -> Neon -> alert
tsx --env-file=.env scripts/seed-from-chain.ts <PROGRAM_ID> mainnet 250 seed.sql
```

## Deploy

**Live:** https://web-pratiikpys-projects.vercel.app — the whole app (frontend +
the `/v1/*` API) runs on **Vercel** as a single project; the API routes are
TanStack Start server routes that talk to **Neon** over its HTTP driver. See
[`DEPLOY.md`](./DEPLOY.md) for the full setup. In short:

- `apps/web` deploys to Vercel (root dir `apps/web`, build `vite build`). The SSR
  handler is served by `api/index.mjs`; `vercel.json` rewrites all routes to it.
- Env on Vercel: `DATABASE_URL`, `HELIUS_API_KEY`, `NETWORK`, `BACKFILL_MAX`.
- The standalone `apps/api` Hono server + `pnpm alerts`/`pnpm ingest` workers
  remain available for a long-running host (Railway) when you want the 60s alert
  cron and continuous streaming.

## Switching to Helius LaserStream

Set in `.env`:

```
STREAM_SOURCE=laserstream
LASERSTREAM_ENDPOINT=<your gRPC endpoint>
HELIUS_API_KEY=<key with LaserStream add-on>
```

and add `helius-laserstream` as a dependency. Nothing downstream changes.

## Status

Full stack wired end-to-end and launchable: data pipeline, parser, partitioned
DB, alert engine, register + chain backfill, and a live React dashboard that
reads real metrics from the API. Seeded with real mainnet data
(`JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4`).

Remaining for production polish: Phantom wallet-adapter integration for the
claim/alert flow (UI is in place; backend `verify`/`claim`/`alerts` endpoints
exist), and the Vercel + Railway deploy.
