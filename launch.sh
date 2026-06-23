#!/usr/bin/env bash
# Argus — local full-stack launcher (macOS / Linux).
# Starts the backend API and the web app together; Ctrl-C stops both.
#
#   ./launch.sh
#
# Prereqs: `pnpm install` (root), `cd apps/web && bun install` once,
# and argus/.env populated (DATABASE_URL, HELIUS_API_KEY).
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

pids=()
cleanup() { kill "${pids[@]}" 2>/dev/null || true; }
trap cleanup EXIT INT TERM

( cd "$root" && pnpm api ) & pids+=($!)
( cd "$root/apps/web" && bun dev ) & pids+=($!)

# Optional workers:
# ( cd "$root" && pnpm alerts ) & pids+=($!)
# ( cd "$root" && pnpm ingest <PROGRAM_ID> ) & pids+=($!)

echo "API -> http://localhost:8787/health"
echo "Web -> http://localhost:3000"
wait
