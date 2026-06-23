import type { Network, ParsedInvocation } from "@argus/core";
import { db } from "./client.js";

// ---------------------------------------------------------------------------
// Programs & IDLs
// ---------------------------------------------------------------------------

export interface ProgramInput {
  id: string;
  network: Network;
  name?: string | null;
  upgradeAuthority?: string | null;
  isImmutable?: boolean;
}

export async function upsertProgram(p: ProgramInput): Promise<void> {
  const sql = db();
  await sql`
    INSERT INTO programs (id, network, name, upgrade_authority, is_immutable)
    VALUES (${p.id}, ${p.network}, ${p.name ?? null}, ${p.upgradeAuthority ?? null}, ${p.isImmutable ?? false})
    ON CONFLICT (id) DO UPDATE SET
      name = COALESCE(EXCLUDED.name, programs.name),
      upgrade_authority = EXCLUDED.upgrade_authority,
      is_immutable = EXCLUDED.is_immutable
  `;
}

export interface ProgramRow {
  id: string;
  network: Network;
  upgradeAuthority: string | null;
  isImmutable: boolean;
}

export async function getProgram(programId: string): Promise<ProgramRow | null> {
  const sql = db();
  const [row] = await sql<
    { id: string; network: Network; upgrade_authority: string | null; is_immutable: boolean }[]
  >`SELECT id, network, upgrade_authority, is_immutable FROM programs WHERE id = ${programId}`;
  if (!row) return null;
  return {
    id: row.id,
    network: row.network,
    upgradeAuthority: row.upgrade_authority,
    isImmutable: row.is_immutable,
  };
}

export async function updateUpgradeAuthority(
  programId: string,
  upgradeAuthority: string | null,
): Promise<void> {
  const sql = db();
  await sql`
    UPDATE programs
    SET upgrade_authority = ${upgradeAuthority}, is_immutable = ${upgradeAuthority === null}
    WHERE id = ${programId}
  `;
}

export async function saveIdl(
  programId: string,
  json: unknown,
  source: "autofetch" | "manual",
): Promise<number> {
  const sql = db();
  const [row] = await sql<{ version: number }[]>`
    INSERT INTO idls (program_id, version, json, source)
    SELECT ${programId},
           COALESCE(MAX(version), 0) + 1,
           ${sql.json(json as Parameters<typeof sql.json>[0])},
           ${source}
    FROM idls WHERE program_id = ${programId}
    RETURNING version
  `;
  return row!.version;
}

export async function getLatestIdl(programId: string): Promise<unknown | null> {
  const sql = db();
  const [row] = await sql<{ json: unknown }[]>`
    SELECT json FROM idls WHERE program_id = ${programId}
    ORDER BY version DESC LIMIT 1
  `;
  return row?.json ?? null;
}

// ---------------------------------------------------------------------------
// Invocations
// ---------------------------------------------------------------------------

/** Batch-insert parsed invocations. Idempotent on (signature, invocation_index, created_at). */
export async function insertInvocations(rows: ParsedInvocation[]): Promise<number> {
  if (rows.length === 0) return 0;
  const sql = db();
  const records = rows.map((r) => ({
    program_id: r.programId,
    signature: r.signature,
    invocation_index: r.invocationIndex,
    slot: r.slot,
    discriminator: r.discriminator,
    instruction_name: r.instructionName,
    status: r.status,
    error_code: r.errorCode,
    compute_units: r.computeUnits,
    caller: r.caller,
    block_time: r.blockTime != null ? new Date(r.blockTime * 1000) : null,
    created_at: r.blockTime != null ? new Date(r.blockTime * 1000) : new Date(),
  }));
  const result = await sql`
    INSERT INTO invocations ${sql(records)}
    ON CONFLICT (signature, invocation_index, created_at) DO NOTHING
  `;
  return result.count;
}

/** Re-resolve instruction names after an IDL upload (PRD Flow 4, step 5-6). */
export async function getDistinctDiscriminators(programId: string): Promise<string[]> {
  const sql = db();
  const rows = await sql<{ discriminator: string }[]>`
    SELECT DISTINCT discriminator FROM invocations WHERE program_id = ${programId}
  `;
  return rows.map((r) => r.discriminator);
}

export async function renameInstruction(
  programId: string,
  discriminator: string,
  name: string,
): Promise<number> {
  const sql = db();
  const res = await sql`
    UPDATE invocations SET instruction_name = ${name}
    WHERE program_id = ${programId} AND discriminator = ${discriminator}
      AND instruction_name <> ${name}
  `;
  return res.count;
}

// ---------------------------------------------------------------------------
// Ownership
// ---------------------------------------------------------------------------

export async function addOwner(programId: string, wallet: string): Promise<void> {
  const sql = db();
  await sql`
    INSERT INTO program_owners (program_id, wallet) VALUES (${programId}, ${wallet})
    ON CONFLICT (program_id, wallet) DO NOTHING
  `;
}

export async function isOwner(programId: string, wallet: string): Promise<boolean> {
  const sql = db();
  const [row] = await sql<{ one: number }[]>`
    SELECT 1 AS one FROM program_owners WHERE program_id = ${programId} AND wallet = ${wallet}
  `;
  return row != null;
}

// ---------------------------------------------------------------------------
// Dashboard metrics
// ---------------------------------------------------------------------------

export interface Overview {
  calls24h: number;
  calls7d: number;
  calls30d: number;
  errorRate7d: number;
  uniqueCallers7d: number;
  avgComputeUnits7d: number;
}

const EXECUTED = `status IN ('success','failed')`;

export async function getOverview(programId: string): Promise<Overview> {
  const sql = db();
  const [row] = await sql<
    {
      calls24h: string;
      calls7d: string;
      calls30d: string;
      failed7d: string;
      unique7d: string;
      avgcu7d: string | null;
    }[]
  >`
    SELECT
      count(*) FILTER (WHERE ${sql.unsafe(EXECUTED)} AND created_at > now() - interval '24 hours') AS calls24h,
      count(*) FILTER (WHERE ${sql.unsafe(EXECUTED)} AND created_at > now() - interval '7 days')  AS calls7d,
      count(*) FILTER (WHERE ${sql.unsafe(EXECUTED)} AND created_at > now() - interval '30 days') AS calls30d,
      count(*) FILTER (WHERE status = 'failed' AND created_at > now() - interval '7 days')         AS failed7d,
      count(DISTINCT caller) FILTER (WHERE created_at > now() - interval '7 days')                 AS unique7d,
      avg(compute_units) FILTER (WHERE status = 'success' AND created_at > now() - interval '7 days') AS avgcu7d
    FROM invocations
    WHERE program_id = ${programId}
  `;
  const calls7d = Number(row!.calls7d);
  const failed7d = Number(row!.failed7d);
  return {
    calls24h: Number(row!.calls24h),
    calls7d,
    calls30d: Number(row!.calls30d),
    errorRate7d: calls7d > 0 ? (failed7d / calls7d) * 100 : 0,
    uniqueCallers7d: Number(row!.unique7d),
    avgComputeUnits7d: Math.round(Number(row!.avgcu7d ?? 0)),
  };
}

export interface InstructionStat {
  instructionName: string;
  calls: number;
  failed: number;
  errorRate: number;
  avgComputeUnits: number;
}

export async function getInstructionDistribution(
  programId: string,
  days = 7,
): Promise<InstructionStat[]> {
  const sql = db();
  const rows = await sql<
    { instruction_name: string; calls: string; failed: string; avgcu: string | null }[]
  >`
    SELECT instruction_name,
           count(*) FILTER (WHERE ${sql.unsafe(EXECUTED)})        AS calls,
           count(*) FILTER (WHERE status = 'failed')              AS failed,
           avg(compute_units) FILTER (WHERE status = 'success')   AS avgcu
    FROM invocations
    WHERE program_id = ${programId}
      AND created_at > now() - (${days} || ' days')::interval
    GROUP BY instruction_name
    ORDER BY calls DESC
  `;
  return rows.map((r) => {
    const calls = Number(r.calls);
    const failed = Number(r.failed);
    return {
      instructionName: r.instruction_name,
      calls,
      failed,
      errorRate: calls > 0 ? (failed / calls) * 100 : 0,
      avgComputeUnits: Math.round(Number(r.avgcu ?? 0)),
    };
  });
}

export interface RecentInvocation {
  signature: string;
  invocationIndex: number;
  instructionName: string;
  status: string;
  errorCode: string | null;
  caller: string;
  blockTime: Date | null;
}

export async function getRecentInvocations(
  programId: string,
  limit = 50,
): Promise<RecentInvocation[]> {
  const sql = db();
  const rows = await sql<
    {
      signature: string;
      invocation_index: number;
      instruction_name: string;
      status: string;
      error_code: string | null;
      caller: string;
      block_time: Date | null;
    }[]
  >`
    SELECT signature, invocation_index, instruction_name, status, error_code, caller, block_time
    FROM invocations
    WHERE program_id = ${programId}
    ORDER BY created_at DESC
    LIMIT ${limit}
  `;
  return rows.map((r) => ({
    signature: r.signature,
    invocationIndex: r.invocation_index,
    instructionName: r.instruction_name,
    status: r.status,
    errorCode: r.error_code,
    caller: r.caller,
    blockTime: r.block_time,
  }));
}

export interface HourlyPoint {
  hour: Date;
  calls: number;
  failed: number;
}

export async function getCallsPerHour(programId: string, days = 30): Promise<HourlyPoint[]> {
  const sql = db();
  const rows = await sql<{ hour: Date; calls: string; failed: string }[]>`
    SELECT date_trunc('hour', created_at) AS hour,
           count(*) FILTER (WHERE ${sql.unsafe(EXECUTED)}) AS calls,
           count(*) FILTER (WHERE status = 'failed')       AS failed
    FROM invocations
    WHERE program_id = ${programId}
      AND created_at > now() - (${days} || ' days')::interval
    GROUP BY 1 ORDER BY 1
  `;
  return rows.map((r) => ({ hour: r.hour, calls: Number(r.calls), failed: Number(r.failed) }));
}

export interface CallersDayPoint {
  day: Date;
  callers: number;
}

export async function getUniqueCallersPerDay(
  programId: string,
  days = 7,
): Promise<CallersDayPoint[]> {
  const sql = db();
  const rows = await sql<{ day: Date; callers: string }[]>`
    SELECT date_trunc('day', created_at) AS day, count(DISTINCT caller) AS callers
    FROM invocations
    WHERE program_id = ${programId} AND created_at > now() - (${days} || ' days')::interval
    GROUP BY 1 ORDER BY 1
  `;
  return rows.map((r) => ({ day: r.day, callers: Number(r.callers) }));
}

// --- Per-instruction detail ---

export async function getInstructionStat(
  programId: string,
  name: string,
  days = 30,
): Promise<InstructionStat | null> {
  const all = await getInstructionDistribution(programId, days);
  return all.find((i) => i.instructionName === name) ?? null;
}

export async function getInstructionCallsPerHour(
  programId: string,
  name: string,
  days = 30,
): Promise<HourlyPoint[]> {
  const sql = db();
  const rows = await sql<{ hour: Date; calls: string; failed: string }[]>`
    SELECT date_trunc('hour', created_at) AS hour,
           count(*) FILTER (WHERE ${sql.unsafe(EXECUTED)}) AS calls,
           count(*) FILTER (WHERE status = 'failed')       AS failed
    FROM invocations
    WHERE program_id = ${programId} AND instruction_name = ${name}
      AND created_at > now() - (${days} || ' days')::interval
    GROUP BY 1 ORDER BY 1
  `;
  return rows.map((r) => ({ hour: r.hour, calls: Number(r.calls), failed: Number(r.failed) }));
}

export interface ErrorCodeStat {
  code: string;
  count: number;
  pct: number;
}

export async function getInstructionErrorBreakdown(
  programId: string,
  name: string,
  days = 30,
): Promise<ErrorCodeStat[]> {
  const sql = db();
  const rows = await sql<{ error_code: string | null; count: string }[]>`
    SELECT error_code, count(*) AS count
    FROM invocations
    WHERE program_id = ${programId} AND instruction_name = ${name} AND status = 'failed'
      AND created_at > now() - (${days} || ' days')::interval
    GROUP BY error_code ORDER BY count DESC
  `;
  const total = rows.reduce((s, r) => s + Number(r.count), 0);
  return rows.map((r) => ({
    code: r.error_code ?? "Unknown",
    count: Number(r.count),
    pct: total > 0 ? Math.round((Number(r.count) / total) * 100) : 0,
  }));
}

export async function getInstructionFailures(
  programId: string,
  name: string,
  limit = 50,
): Promise<RecentInvocation[]> {
  const sql = db();
  const rows = await sql<
    {
      signature: string;
      invocation_index: number;
      instruction_name: string;
      status: string;
      error_code: string | null;
      caller: string;
      block_time: Date | null;
    }[]
  >`
    SELECT signature, invocation_index, instruction_name, status, error_code, caller, block_time
    FROM invocations
    WHERE program_id = ${programId} AND instruction_name = ${name} AND status = 'failed'
    ORDER BY created_at DESC LIMIT ${limit}
  `;
  return rows.map((r) => ({
    signature: r.signature,
    invocationIndex: r.invocation_index,
    instructionName: r.instruction_name,
    status: r.status,
    errorCode: r.error_code,
    caller: r.caller,
    blockTime: r.block_time,
  }));
}

// ---------------------------------------------------------------------------
// Alert engine window aggregates (PRD §14: fixed 5-minute rolling window)
// ---------------------------------------------------------------------------

export interface InstructionWindowStat {
  instructionName: string;
  total: number; // executed (success + failed); rolled_back excluded
  failed: number;
  errorRate: number;
}

export async function getInstructionErrorRates(
  programId: string,
  windowMinutes = 5,
): Promise<InstructionWindowStat[]> {
  const sql = db();
  const rows = await sql<{ instruction_name: string; total: string; failed: string }[]>`
    SELECT instruction_name,
           count(*) FILTER (WHERE ${sql.unsafe(EXECUTED)}) AS total,
           count(*) FILTER (WHERE status = 'failed')       AS failed
    FROM invocations
    WHERE program_id = ${programId}
      AND created_at > now() - (${windowMinutes} || ' minutes')::interval
    GROUP BY instruction_name
  `;
  return rows.map((r) => {
    const total = Number(r.total);
    const failed = Number(r.failed);
    return {
      instructionName: r.instruction_name,
      total,
      failed,
      errorRate: total > 0 ? (failed / total) * 100 : 0,
    };
  });
}

/** Executed call count in the window, extrapolated to calls/hour. */
export async function getCallRatePerHour(
  programId: string,
  windowMinutes = 5,
): Promise<number> {
  const sql = db();
  const [row] = await sql<{ total: string }[]>`
    SELECT count(*) FILTER (WHERE ${sql.unsafe(EXECUTED)}) AS total
    FROM invocations
    WHERE program_id = ${programId}
      AND created_at > now() - (${windowMinutes} || ' minutes')::interval
  `;
  return Number(row!.total) * (60 / windowMinutes);
}

// ---------------------------------------------------------------------------
// Alert rules & events
// ---------------------------------------------------------------------------

export interface AlertRule {
  id: string;
  programId: string;
  type: "error_rate" | "volume_spike" | "new_authority";
  instructionName: string | null;
  threshold: number | null;
  discordWebhookUrl: string;
  enabled: boolean;
  mutedUntil: Date | null;
  lastFiredAt: Date | null;
}

function mapRule(r: {
  id: string;
  program_id: string;
  type: AlertRule["type"];
  instruction_name: string | null;
  threshold: string | null;
  discord_webhook_url: string;
  enabled: boolean;
  muted_until: Date | null;
  last_fired_at: Date | null;
}): AlertRule {
  return {
    id: r.id,
    programId: r.program_id,
    type: r.type,
    instructionName: r.instruction_name,
    threshold: r.threshold != null ? Number(r.threshold) : null,
    discordWebhookUrl: r.discord_webhook_url,
    enabled: r.enabled,
    mutedUntil: r.muted_until,
    lastFiredAt: r.last_fired_at,
  };
}

export async function getActiveRules(): Promise<AlertRule[]> {
  const sql = db();
  const rows = await sql<Parameters<typeof mapRule>[0][]>`
    SELECT id, program_id, type, instruction_name, threshold, discord_webhook_url,
           enabled, muted_until, last_fired_at
    FROM alert_rules
    WHERE enabled AND (muted_until IS NULL OR muted_until < now())
  `;
  return rows.map(mapRule);
}

export interface CreateRuleInput {
  programId: string;
  type: AlertRule["type"];
  instructionName?: string | null;
  threshold?: number | null;
  discordWebhookUrl: string;
  createdBy: string;
  enabled?: boolean;
  lastError?: string | null;
}

export async function createRule(input: CreateRuleInput): Promise<string> {
  const sql = db();
  const [row] = await sql<{ id: string }[]>`
    INSERT INTO alert_rules
      (program_id, type, instruction_name, threshold, discord_webhook_url, created_by, enabled, last_error)
    VALUES
      (${input.programId}, ${input.type}, ${input.instructionName ?? null}, ${input.threshold ?? null},
       ${input.discordWebhookUrl}, ${input.createdBy}, ${input.enabled ?? true}, ${input.lastError ?? null})
    RETURNING id
  `;
  return row!.id;
}

export async function markRuleFired(ruleId: string): Promise<void> {
  const sql = db();
  await sql`UPDATE alert_rules SET last_fired_at = now() WHERE id = ${ruleId}`;
}

export async function muteRule(ruleId: string, until: Date): Promise<void> {
  const sql = db();
  await sql`UPDATE alert_rules SET muted_until = ${until} WHERE id = ${ruleId}`;
}

export async function recordAlertEvent(e: {
  ruleId: string;
  programId: string;
  type: string;
  message: string;
  value?: number | null;
  delivered: boolean;
  httpStatus?: number | null;
}): Promise<void> {
  const sql = db();
  await sql`
    INSERT INTO alert_events (rule_id, program_id, type, message, value, delivered, http_status)
    VALUES (${e.ruleId}, ${e.programId}, ${e.type}, ${e.message}, ${e.value ?? null}, ${e.delivered}, ${e.httpStatus ?? null})
  `;
}
