# Argus — Designer Brief

Everything a product/UI designer needs to design and prototype **Argus**. This
is self-contained: you do not need the codebase or the PRD to design from it.
Build a clickable prototype (Figma or similar) covering every screen, state, and
flow below.

---

## 1. What Argus is (one paragraph)

Argus is hosted, zero-configuration monitoring for **Solana programs** (on-chain
smart contracts). A developer pastes their deployed program's address and
instantly gets a live dashboard: how many times the program is being called,
which instructions fail and why, compute-unit usage, who is calling it, and
real-time alerts (to Discord) when something breaks. Think **"Datadog / Vercel
Analytics, but for a Solana program."** Today developers have nothing like this —
they manually refresh a block explorer (Solscan) and find out about failures
from angry users.

**Tagline options:** "Know what your program is doing." / "Monitoring for Solana
programs, in 30 seconds." / "Stop refreshing Solscan."

---

## 2. Who it's for (personas — design for these three)

| Persona | Who | What they need on screen |
|---|---|---|
| **Ravi, 24 — solo builder** | One lending program live, no DevOps, checks Solscan each morning | A one-glance "is everything OK?" overview; dead-simple setup |
| **Sarah, 29 — eng lead, $2M TVL** | Team, on-call, failures = money lost | Clear instruction-level error breakdown a tired on-call engineer can read at 3am; alerts |
| **Marco, 32 — security auditor** | Monitors clients' programs post-audit | Per-program views he can share with clients; clean, trustworthy, exportable |

Design tone: **technical but calm.** These are developers. They want density and
truth, not marketing fluff or playful illustration. Trustworthy, precise,
fast-feeling. Closer to Linear / Vercel / Stripe dashboards than to a consumer app.

---

## 3. Core concepts (vocabulary to use correctly in the UI)

- **Program** — the thing being monitored. Identified by a long address
  (base58, ~44 chars, e.g. `9xQeWv…Gk3p`). Always show truncated with a copy button.
- **Instruction** — a named action inside a program (e.g. `deposit`, `withdraw`,
  `claim`). Before an "IDL" is loaded these show as cryptic ids like `ix_a3f2…`.
- **IDL** — a JSON file that maps the cryptic ids to human names. Users can
  upload it; we try to fetch it automatically first.
- **Invocation / call** — one execution of one instruction. A single transaction
  can contain several.
- **Caller** — the wallet that paid for / sent the transaction.
- **Error rate** — % of a given instruction's calls that failed.
- **Compute units (CU)** — Solana's gas/work metric per call.
- **Upgrade authority** — the wallet allowed to change the program. We use it to
  prove ownership (you can only set alerts on a program you own).
- **Network** — `mainnet` or `devnet`. Must be visible on every screen.

---

## 4. Screen inventory (design all of these)

### 4.1 Landing / Home  `/`
The entire first experience is **one input**.
- Big headline + sub (value prop), single field: **"Enter your program address"**, primary button **"Monitor"**.
- Network toggle or indicator (mainnet / devnet).
- Below the fold: 3–4 benefit blocks (instruction analytics, error alerts, caller trends, zero setup), a small "how it works" (paste → dashboard → connect wallet for alerts), pricing link, footer.
- **States:** default; invalid input (inline: "That doesn't look like a Solana address"); submitting (button spinner).
- Optional: a short list/grid of "example dashboards" the visitor can click to see a populated dashboard without typing anything (great for the prototype demo).

### 4.2 Program Dashboard  `/p/<address>`
The heart of the product. No login required to view. Sections, top to bottom:

1. **Header bar**
   - Program name (if known) + truncated address + copy button + "view on Solscan ↗".
   - Network badge (`devnet` / `mainnet`) — color-coded.
   - Upgrade-authority status chip: `Owned by you`, `Unclaimed`, or `Immutable`.
   - Primary CTA: **"Connect wallet to configure alerts"** (turns into "Add alert" once claimed).

2. **Overview cards** (4, single row, responsive to 2×2):
   - **Total calls** — with a 24h / 7d / 30d toggle.
   - **Error rate** — % with a tiny 7-day sparkline; red if high.
   - **Unique callers** — distinct wallets (7d).
   - **Avg compute units** — per successful call (7d).
   Each card: big number, label, small trend indicator (▲/▼ vs previous period).

3. **Calls over time** — line/area chart, hourly buckets, 30-day range, with a range selector (24h / 7d / 30d). Show successful vs failed as two series or a stacked area.

4. **Instruction distribution** — horizontal bar chart, one bar per instruction, sorted by call volume desc. Each bar shows name + count + its error-rate %. **Clicking a bar → Instruction Detail page.**

5. **Error rate per instruction** — small multiples or a table with a 7-day trend line per instruction. Red emphasis where error rate is elevated.

6. **Unique callers** — 7-day bar chart (distinct wallets per day).

7. **Recent transactions** — live-updating feed/table of the last 50 invocations. Columns: status icon (✓ success / ✗ failed), instruction name, caller (truncated), timestamp (relative, e.g. "12s ago"), signature (truncated, copy + Solscan link). New rows animate in. **Clicking a row → Instruction Detail (or Transaction Detail).**

**Dashboard states to design:**
- **Loading** — skeletons for every card/chart (must feel instant; load target < 2s).
- **Backfilling** — subtle banner: "Loading history… live data is already streaming." Charts fill in progressively.
- **Empty / brand-new program** — "No calls yet. We'll show activity here as soon as your program is used."
- **IDL not resolved** — instructions show as `ix_a3f2…`; a prominent but non-blocking card: **"Upload your IDL to see real instruction names"** → opens IDL upload modal.
- **Not a program** — full-screen friendly error: "This address is not a deployed program on devnet." (it might be a wallet or token). Offer to switch network.
- **Program closed** — banner: "This program no longer exists on devnet. Historical data is shown below." Charts still render history.

### 4.3 Instruction Detail  `/p/<address>/ix/<name>`
Drill-down for one instruction (e.g. `withdraw`).
- Header: instruction name, parent program link (breadcrumb), its current call volume + error rate.
- **Two time-series charts** (30-day, separate): calls per hour, and error-rate %.
- **Error code breakdown** — bar chart of most frequent error codes for this instruction (e.g. `SlippageExceeded (6000)`, `InsufficientFunds (6001)`).
- **Error log** — table of the last 50 *failed* calls: error code, caller, timestamp, signature. Each row clickable → Transaction Detail.
- States: loading, empty ("no failures recorded — nice"), no-IDL (raw error codes shown as numbers).

### 4.4 Transaction Detail  (drawer/modal over the page)
Opened from any error-log row or recent-tx row.
- Status, instruction name, signature (copy), block time, slot, caller, fee.
- **Account public keys** involved (always available) — list, truncated + copy each.
- **Decoded instruction data** — field/value table *if* IDL present; otherwise show **raw hex payload** with a note "Upload IDL to decode".
- **Program logs** — monospace log output block.
- External links: **Solscan ↗**, **Solana Explorer ↗**.
- Loading state: this view fetches on demand (~200–500ms) — design a brief skeleton.

### 4.5 Connect wallet + Claim flow
Triggered by "Connect wallet to configure alerts".
- Step 1: wallet picker (Phantom is primary). Standard wallet-connect modal.
- Step 2 (automatic, read-only check): "Verifying ownership…" then one of:
  - ✅ **Claimed** — "You own this program. Alerts unlocked." → reveal Add Alert.
  - ❌ **No match** — "This wallet does not match the program's upgrade authority. You can view the dashboard but can't configure alerts."
  - 🔒 **Immutable** — "This program is immutable (no upgrade authority), so alerts can't be configured."
- No signing is required — design copy should reassure: "Read-only. We never ask you to sign or approve a transaction."

### 4.6 Alerts
**Add Alert modal:**
- Alert type selector (3): **Error rate**, **Volume spike**, **New authority**.
- Conditional fields:
  - Error rate → threshold % (+ optional: scope to a specific instruction).
  - Volume spike → threshold calls/hour.
  - New authority → no threshold (just on/off).
- **Discord webhook URL** field (+ helper link "How to get a Discord webhook").
- **"Send test notification"** button → shows success ("✓ Test sent to your channel") or failure inline (webhook bad/timed out) without losing the form.
- Save.

**Alerts list** (on the dashboard or a tab):
- Each rule: type, threshold, scope, enabled toggle, last-fired timestamp, a "test" and "delete" action.
- Empty state: "No alerts yet. Get notified the moment something breaks."

**Alert message (Discord)** — design a reference of what the notification looks like, since users will see it:
> ⚠️ **[withdraw] error rate 14% — threshold 5%** (7/50 in 5m) · [View →]

### 4.7 IDL upload modal
- Drag-and-drop / file-picker for a `.json` file (from the dev's Anchor build, `target/idl/`).
- Validating → success ("Resolved 12 instructions, renamed 4,300 records") or error ("Malformed IDL JSON — please upload a valid Anchor IDL").
- After success: dashboard re-renders with human names.

### 4.8 Pricing  `/pricing`
Four tiers — design as a comparison table/cards:

| Free $0 | Builder $9/mo | Team $29/mo | Enterprise |
|---|---|---|---|
| 1 program | 5 programs | 20 programs | Unlimited |
| 30-day retention | 90-day | 180-day | Custom |
| Discord, 3 alert rules | Discord + Email, unlimited rules | All channels, 5-seat workspace, API | SSO, support, custom |

Note: viewing dashboards is always free and needs no account; only alert config needs wallet auth.

---

## 5. Cross-cutting UI requirements

**Number formatting** (developers notice sloppiness here):
- Big counts abbreviated: 1,240 → `1.24K`, 3,400,000 → `3.4M`.
- Percentages: 1 decimal (`20.0%`); 0 stays `0%`.
- Addresses/signatures: always truncate middle `9xQe…Gk3p`, always copyable.
- Timestamps: relative in feeds ("12s ago", "3m ago"), absolute on hover.
- Compute units: thousands separators (`1,815 CU`).

**Status colors:** success = green, failed = red, rolled-back/neutral = grey, warning/elevated error = amber. Keep an accessible (WCAG AA) palette — these will be stared at for long sessions; avoid pure-saturated reds on white.

**Every screen** must show the **network** (devnet/mainnet) unmistakably — mixing them up is a real user error we must prevent. Consider an amber tint for devnet.

**Responsive:** primary target is desktop (developers on laptops). Cards collapse 4→2→1; charts stay legible; tables become horizontally scrollable. A read-only mobile view of the dashboard is nice-to-have.

**Empty / loading / error states are first-class** — design them for the dashboard, instruction detail, transaction detail, alerts, and recent-tx feed. Skeletons over spinners.

**Accessibility:** keyboard navigable, focus states, sufficient contrast, don't encode meaning in color alone (pair with icons/labels).

---

## 6. Visual direction (starting point — make it yours)

- **Mood:** precise, technical, trustworthy, fast. Dark mode primary (developers live in dark), with a clean light mode. Linear/Vercel/Stripe-dashboard energy.
- **Type:** a clean grotesk/sans for UI (Inter, Geist, or similar); a monospace for addresses, signatures, logs, hex, error codes (JetBrains Mono / Geist Mono).
- **Density:** information-dense but breathable; generous use of small, legible labels; tabular numbers for all metrics so columns align.
- **Charts:** restrained, 1–2 accent colors + status colors; no heavy gridlines; tooltips on hover; no 3D, no gradients-for-decoration.
- **Brand:** name "Argus" (the hundred-eyed all-seeing watchman of myth — an eye / watchtower / radar motif fits, but keep it subtle, not literal clip-art). A single accent color (e.g. a confident violet or electric blue) over a neutral grey scale.
- **Anti-goals:** no playful illustrations, no marketing gradients on the dashboard, no rounded-cartoon style. This is a serious tool.

Deliver: a small design-token set (color scale incl. dark+light, type scale, spacing, radius, status colors) plus the screens.

---

## 7. Primary flows to make clickable in the prototype

1. **First visit → dashboard:** Landing → paste address → Monitor → populated Dashboard (use the demo data in §8).
2. **Resolve names:** Dashboard with `ix_…` names → Upload IDL → dashboard re-renders with `deposit`/`withdraw`/`claim`.
3. **Drill into a failure:** Dashboard → click `withdraw` bar → Instruction Detail → click a failed row → Transaction Detail (accounts, logs, error code).
4. **Claim + first alert:** Connect wallet → ✅ claimed → Add Alert (error rate, 5%, Discord URL) → Send test (success) → Save → see it in Alerts list.
5. **Alert states:** show the "no match" claim rejection and the "webhook test failed" inline error.

---

## 8. Realistic sample data (use this so screens look true)

Use a program named **"Lend Protocol"**, address `9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin`, network **devnet**, status **Owned by you**.

Instructions (distribution, error rate, avg CU):
- `deposit` — 12,400 calls, 0.2% errors, 1,015 CU
- `withdraw` — 8,900 calls, **6.4% errors**, 3,015 CU
- `claim` — 3,200 calls, 1.1% errors, 980 CU
- `liquidate` — 410 calls, **18.0% errors**, 42,000 CU

Overview: Total calls 24h **2,310** / 7d **24,910** / 30d **98,400**; Error rate **3.1%**; Unique callers (7d) **1,840**; Avg CU **6,200**.

Recent feed sample rows:
- ✓ `deposit` · `Bv3k…9xQs` · 8s ago · `4Tn…q1Z`
- ✗ `withdraw` · `9pLm…2Rt7` · 23s ago · `7Hh…m0K` · error `SlippageExceeded (6000)`
- ✓ `claim` · `Cz1a…Ww8e` · 41s ago · `9Qa…b2D`

Error codes for `withdraw`: `SlippageExceeded (6000)` 61%, `InsufficientFunds (6001)` 27%, `AccountFrozen (6004)` 12%.

Discord alert example: `⚠️ [liquidate] error rate 18.0% — threshold 5% (74/410 in 5m)`.

---

## 9. Deliverables checklist for the designer

- [ ] Design tokens (color light+dark, type, spacing, radius, status colors)
- [ ] Landing page (+ invalid/submitting states)
- [ ] Dashboard (+ loading, backfilling, empty, no-IDL, not-a-program, closed states)
- [ ] Instruction detail (+ empty, no-IDL states)
- [ ] Transaction detail drawer (+ decoded vs raw-hex variants, loading)
- [ ] Wallet connect + claim (success / no-match / immutable)
- [ ] Add-alert modal (3 types) + alerts list (+ empty) + test success/fail
- [ ] IDL upload modal (validating / success / error)
- [ ] Pricing page
- [ ] Discord alert message reference
- [ ] Clickable prototype wiring the 5 flows in §7

Questions while designing? The product spec (PRD) has exhaustive detail on every
metric and rule, but everything you need to design is in this document.
