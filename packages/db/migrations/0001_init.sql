-- Argus schema — MVP (PRD §8 Data pipeline, §12 Day 3-4).
-- PostgreSQL 14+. Idempotent: safe to re-run.

-- Registered programs.
CREATE TABLE IF NOT EXISTS programs (
  id                  text PRIMARY KEY,                 -- program address (base58)
  network             text NOT NULL CHECK (network IN ('mainnet', 'devnet')),
  name                text,
  upgrade_authority   text,                             -- null => immutable
  is_immutable        boolean NOT NULL DEFAULT false,
  registered_at       timestamptz NOT NULL DEFAULT now(),
  last_backfill_at    timestamptz,
  closed_at           timestamptz                       -- set when program no longer exists on-chain
);

-- Server-side IDLs, versioned. Newest version wins for resolution.
CREATE TABLE IF NOT EXISTS idls (
  program_id   text NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  version      integer NOT NULL,
  json         jsonb NOT NULL,
  source       text NOT NULL CHECK (source IN ('autofetch', 'manual')),
  uploaded_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (program_id, version)
);

-- One row per top-level program invocation (PRD §8: N invocations => N rows).
-- Range-partitioned by month so partitions beyond a plan's retention window can
-- be dropped wholesale (PRD §13 storage-cost mitigation).
CREATE TABLE IF NOT EXISTS invocations (
  program_id        text NOT NULL,
  signature         text NOT NULL,
  invocation_index  integer NOT NULL,                   -- 0-based among program's top-level invocations
  slot              bigint NOT NULL,
  discriminator     text NOT NULL,
  instruction_name  text NOT NULL,
  status            text NOT NULL CHECK (status IN ('success', 'failed', 'rolled_back')),
  error_code        text,
  compute_units     integer NOT NULL DEFAULT 0,
  caller            text NOT NULL,                      -- fee payer (PRD caller attribution)
  block_time        timestamptz,
  created_at        timestamptz NOT NULL,               -- partition key (block_time, or ingest time if unknown)
  PRIMARY KEY (signature, invocation_index, created_at)
) PARTITION BY RANGE (created_at);

-- Catch-all partition so inserts never fail if a monthly partition is missing.
CREATE TABLE IF NOT EXISTS invocations_default PARTITION OF invocations DEFAULT;

-- Composite index mandated by PRD §8.
CREATE INDEX IF NOT EXISTS idx_invocations_prog_ix_time
  ON invocations (program_id, instruction_name, created_at);
-- Supports unique/top callers and recent-feed queries.
CREATE INDEX IF NOT EXISTS idx_invocations_prog_caller_time
  ON invocations (program_id, caller, created_at);
CREATE INDEX IF NOT EXISTS idx_invocations_prog_time
  ON invocations (program_id, created_at DESC);

-- Verified program ownership (PRD §6.1 Authentication).
CREATE TABLE IF NOT EXISTS program_owners (
  program_id   text NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  wallet       text NOT NULL,
  verified_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (program_id, wallet)
);

-- Alert rules (PRD §6.1 Alerts).
CREATE TABLE IF NOT EXISTS alert_rules (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id          text NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  type                text NOT NULL CHECK (type IN ('error_rate', 'volume_spike', 'new_authority')),
  instruction_name    text,                             -- scope (null => any instruction)
  threshold           numeric,                          -- pct for error_rate; calls/hr for volume_spike; null for new_authority
  discord_webhook_url text NOT NULL,
  enabled             boolean NOT NULL DEFAULT true,
  created_by          text NOT NULL,                    -- wallet
  created_at          timestamptz NOT NULL DEFAULT now(),
  last_fired_at       timestamptz,
  last_error          text,                             -- last webhook delivery error
  muted_until         timestamptz
);

CREATE INDEX IF NOT EXISTS idx_alert_rules_program ON alert_rules (program_id) WHERE enabled;

-- Append-only alert delivery log (PRD §8 alert_events).
CREATE TABLE IF NOT EXISTS alert_events (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_id      uuid REFERENCES alert_rules(id) ON DELETE SET NULL,
  program_id   text NOT NULL,
  type         text NOT NULL,
  message      text NOT NULL,
  value        numeric,
  delivered    boolean NOT NULL DEFAULT false,
  http_status  integer,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_alert_events_rule_time ON alert_events (rule_id, created_at DESC);
