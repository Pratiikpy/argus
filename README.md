<div align="center">

# 👁️ Argus

### Hosted, zero-config monitoring for Solana programs

Paste a deployed program address → get a live dashboard in seconds.
Call volume, per-instruction error rates, compute-unit trends, unique callers, and Discord alerts.
**No agents. No SDK. No RPC to configure. No login to view.**

[![Live](https://img.shields.io/badge/live-argus--solana.vercel.app-8b5cf6?style=for-the-badge)](https://argus-solana.vercel.app)
[![Proof deck](https://img.shields.io/badge/proof_deck-QA_evidence-34d399?style=for-the-badge)](https://argus-solana.vercel.app/proof-deck.html)
[![Solana](https://img.shields.io/badge/Solana-mainnet-14F195?style=for-the-badge&logo=solana&logoColor=black)](https://solscan.io/account/JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4)

[**Live app**](https://argus-solana.vercel.app) · [**Live dashboard (Jupiter v6)**](https://argus-solana.vercel.app/p/JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4?net=mainnet) · [**Proof deck**](https://argus-solana.vercel.app/proof-deck.html) · [**Pricing**](https://argus-solana.vercel.app/pricing)

</div>

![Argus live dashboard — Jupiter v6 on Solana mainnet](apps/web/public/proof/desktop-dashboard-live.png)

---

## The problem

Over 50,000 programs are deployed on Solana mainnet and their developers have **no visibility into runtime behavior**. They can't answer: how many times was this program called today? Which instruction fails most? Is an error spike happening right now? The current workflow is refreshing Solscan by hand — an explorer with no alerts, no time-series, and no instruction-level error rates. Developers learn about failures from angry users.

**Argus is the missing monitoring layer** — Datadog for a Solana program.

## What you get

- **Live dashboard** — calls over time, instruction breakdown, error rate per instruction, unique callers, average compute units, and a live transaction feed.
- **Atomic-aware error rates** — a Solana transaction is all-or-nothing; Argus attributes a failure to the *one* instruction that caused it and excludes rolled-back siblings, so per-instruction rates are meaningful (PRD §14).
- **Instruction drill-down** — per-instruction trends, error-code breakdown, and a failed-call log.
- **Discord alerts** — error-rate threshold, volume spike, or upgrade-authority change. Owner-gated via a read-only on-chain authority check (no signature).
- **Zero config** — paste an address; Argus reads it on-chain, backfills recent history, and the dashboard fills in.

## Architecture

```
Solana (mainnet / devnet)
   │
   ▼
TransactionStreamSource            packages/core/src/stream  (one interface, swappable)
   ├── PollingSource    — getSignaturesForAddress + getTransaction (works free, today)
   ├── LaserStreamSource — Helius gRPC (production throughput)
   └── ReplaySource     — fixtures (tests)
   │
   ▼
parseTransaction()                 packages/core/src/parse.ts
   • discriminator extraction + IDL name resolution
   • PRD §14 classification: success / failed / rolled_back (per-instruction)
   • per-instruction compute units from program logs
   │
   ▼
PostgreSQL (Neon)                  packages/db  ·  month range-partitioned
   │
   ▼
API + dashboard                    apps/web  (one Vercel deployment)
   • TanStack Start (React 19, SSR) frontend
   • /v1/* serverless server routes → Neon HTTP driver
   • register + on-chain backfill, metrics, live feed, alerts
```

The whole pipeline depends only on the `TransactionStreamSource` interface, so the data source is a one-line env swap. The same backend ships two ways: **serverless** server routes for the zero-ops Vercel deploy, and a **standalone Node service + workers** for an always-on host (continuous ingest + the 60s alert cron).

## Live example — real mainnet data

[**Jupiter v6**](https://argus-solana.vercel.app/p/JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4?net=mainnet) is monitored live right now:

| Metric | Value |
|---|---|
| Invocations | **238** |
| Error rate | **64.7%** (real — Jupiter swaps fail often on slippage) |
| Unique callers | **89** |
| Instructions | **7** |
| Rolled-back (excluded from error rate) | **15** |

Every number above is independently re-derived from the database with raw SQL on the [**proof deck**](https://argus-solana.vercel.app/proof-deck.html) — they match to the row.

## Quick start (local)

```bash
pnpm install                       # workspace: core, db, api
cd apps/web && bun install && cd ../..
cp .env.example .env               # set DATABASE_URL (Neon) + HELIUS_API_KEY
cp apps/web/.env.example apps/web/.env

pnpm db:migrate                    # schema + month partitions
./launch.ps1                       # Windows   (or ./launch.sh on macOS/Linux)
```

API → `:8787` · Web → `:3000`. Paste any deployed program address and watch it populate.

## Verify it

```bash
pnpm test                          # 14 unit tests (parser, §14 classifier, CU attribution)
pnpm -r typecheck                  # core + db + api
cd apps/web && bun run build       # web build (client + SSR)
cd qa && npm install && node run-qa.mjs   # judge-grade QA against the live deploy
```

## Project structure

| Path | Purpose |
|---|---|
| `packages/core` | Types, discriminator/IDL resolution, **§14 classifier**, parser, stream sources, on-chain authority check |
| `packages/db` | SQL migrations (month partitioning), connection pool, typed queries |
| `apps/api` | Standalone Node service: ingest worker, alert engine, Hono metrics/SSE API |
| `apps/web` | TanStack Start app — dashboard **+ the `/v1/*` API as serverless routes** (the deployed product) |
| `qa` | Playwright QA harness (`run-qa.mjs`) that drives the live deploy |
| `scripts` | `verify-e2e.ts`, `seed-from-chain.ts`, `simulate-calls.ts` |
| `tests` | Vitest unit tests + fixtures |

## Proven (judge-grade QA)

A Playwright harness drove the production deployment headless:

- **18/18 pages** render clean — 200 + zero console errors, desktop **and** mobile
- **14/14 API checks** pass — happy paths + adversarial (404 / 422 / 422 / 403)
- **API == database**, exactly — every metric ground-truthed against Neon
- **2 real bugs** found, fixed, and re-verified live

Full evidence, screenshots, and the ground-truth table: [**proof-deck.html**](https://argus-solana.vercel.app/proof-deck.html).

## Deploy

Production runs entirely on **Vercel** (frontend + API as serverless routes) with **Neon** Postgres — see [`DEPLOY.md`](./DEPLOY.md). The always-on alert cron and continuous ingest run on a Node host (Railway-ready) when needed.

## Status

Built, deployed, and monitoring real mainnet programs, with a judge-grade QA trail. MVP / grant-stage: the serverless deploy does register-time backfill + on-demand metrics; the 60s alert engine and continuous ingest run on a long-running host. Phantom wallet connect is wired; the full multi-wallet adapter is next.

<div align="center">

Built by [**Pratiikpy**](https://github.com/Pratiikpy) · for the Solana agentic-engineering grant

</div>
