# Argus — local full-stack launcher (Windows / PowerShell).
# Starts the backend API and the web app, each in its own window.
# Optional workers (ingest, alerts) are commented out — enable as needed.
#
#   ./launch.ps1
#
# Prereqs: pnpm install (root) and `cd apps/web; bun install` done once,
# and argus/.env populated (DATABASE_URL, HELIUS_API_KEY).

$root = $PSScriptRoot

Write-Host "Starting Argus…" -ForegroundColor Cyan

# Backend API (Hono) on :8787
Start-Process pwsh -ArgumentList "-NoExit", "-Command", "cd '$root'; pnpm api" -WindowStyle Normal

# Web app (TanStack Start) on :3000
Start-Process pwsh -ArgumentList "-NoExit", "-Command", "cd '$root/apps/web'; bun dev" -WindowStyle Normal

# Optional background workers:
# Start-Process pwsh -ArgumentList "-NoExit","-Command","cd '$root'; pnpm alerts"
# Start-Process pwsh -ArgumentList "-NoExit","-Command","cd '$root'; pnpm ingest <PROGRAM_ID>"

Write-Host "API     -> http://localhost:8787/health" -ForegroundColor Green
Write-Host "Web     -> http://localhost:3000" -ForegroundColor Green
Write-Host "Live example dashboard -> http://localhost:3000/p/JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4?net=mainnet" -ForegroundColor Green
