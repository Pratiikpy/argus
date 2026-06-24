import { neon } from "@neondatabase/serverless";
import type { Network, ParsedInvocation } from "@/server/argus-core";

// Neon HTTP driver — runs in any serverless/edge environment over fetch.
let _sql: ReturnType<typeof neon> | undefined;
function sql() {
  if (_sql) return _sql;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  _sql = neon(url);
  return _sql;
}

// --- programs / idls ---

export interface ProgramRow {
  id: string;
  network: Network;
  upgradeAuthority: string | null;
  isImmutable: boolean;
}

export async function getProgram(id: string): Promise<ProgramRow | null> {
  const rows = (await sql()`
    SELECT id, network, upgrade_authority, is_immutable FROM programs WHERE id = ${id}
  `) as Array<{ id: string; network: Network; upgrade_authority: string | null; is_immutable: boolean }>;
  const r = rows[0];
  return r ? { id: r.id, network: r.network, upgradeAuthority: r.upgrade_authority, isImmutable: r.is_immutable } : null;
}

export async function upsertProgram(p: { id: string; network: Network; upgradeAuthority?: string | null; isImmutable?: boolean }): Promise<void> {
  await sql()`
    INSERT INTO programs (id, network, upgrade_authority, is_immutable)
    VALUES (${p.id}, ${p.network}, ${p.upgradeAuthority ?? null}, ${p.isImmutable ?? false})
    ON CONFLICT (id) DO UPDATE SET
      upgrade_authority = EXCLUDED.upgrade_authority,
      is_immutable = EXCLUDED.is_immutable
  `;
}

export async function updateUpgradeAuthority(id: string, authority: string | null): Promise<void> {
  await sql()`UPDATE programs SET upgrade_authority = ${authority}, is_immutable = ${authority === null} WHERE id = ${id}`;
}

export async function markBackfilled(id: string): Promise<void> {
  await sql()`UPDATE programs SET last_backfill_at = now() WHERE id = ${id}`;
}

export async function getLatestIdl(programId: string): Promise<unknown | null> {
  const rows = (await sql()`SELECT json FROM idls WHERE program_id = ${programId} ORDER BY version DESC LIMIT 1`) as Array<{ json: unknown }>;
  return rows[0]?.json ?? null;
}

export async function hasIdl(programId: string): Promise<boolean> {
  const rows = (await sql()`SELECT 1 AS one FROM idls WHERE program_id = ${programId} LIMIT 1`) as unknown[];
  return rows.length > 0;
}

export async function saveIdl(programId: string, json: unknown): Promise<number> {
  const rows = (await sql()`
    INSERT INTO idls (program_id, version, json, source)
    SELECT ${programId}, COALESCE(MAX(version), 0) + 1, ${JSON.stringify(json)}::jsonb, 'manual'
    FROM idls WHERE program_id = ${programId}
    RETURNING version
  `) as Array<{ version: number }>;
  return rows[0]!.version;
}

// --- invocations ---

export async function insertInvocations(rows: ParsedInvocation[]): Promise<number> {
  if (rows.length === 0) return 0;
  const cols = 12;
  const values: unknown[] = [];
  const tuples: string[] = [];
  rows.forEach((r, i) => {
    const b = i * cols;
    tuples.push(`($${b + 1},$${b + 2},$${b + 3},$${b + 4},$${b + 5},$${b + 6},$${b + 7},$${b + 8},$${b + 9},$${b + 10},$${b + 11},$${b + 12})`);
    const ts = r.blockTime != null ? new Date(r.blockTime * 1000).toISOString() : new Date().toISOString();
    values.push(r.programId, r.signature, r.invocationIndex, r.slot, r.discriminator, r.instructionName, r.status, r.errorCode, r.computeUnits, r.caller, ts, ts);
  });
  const text = `INSERT INTO invocations
    (program_id, signature, invocation_index, slot, discriminator, instruction_name, status, error_code, compute_units, caller, block_time, created_at)
    VALUES ${tuples.join(",")}
    ON CONFLICT (signature, invocation_index, created_at) DO NOTHING`;
  const res = await sql().query(text, values);
  return Array.isArray(res) ? res.length : 0;
}

// --- dashboard metrics ---

const EXECUTED = "status IN ('success','failed')";

export async function getOverview(programId: string) {
  const r = (await sql().query(
    `SELECT
      count(*) FILTER (WHERE ${EXECUTED} AND created_at > now() - interval '24 hours') AS calls24h,
      count(*) FILTER (WHERE ${EXECUTED} AND created_at > now() - interval '7 days')  AS calls7d,
      count(*) FILTER (WHERE ${EXECUTED} AND created_at > now() - interval '30 days') AS calls30d,
      count(*) FILTER (WHERE status='failed' AND created_at > now() - interval '7 days') AS failed7d,
      count(DISTINCT caller) FILTER (WHERE created_at > now() - interval '7 days') AS unique7d,
      avg(compute_units) FILTER (WHERE status='success' AND created_at > now() - interval '7 days') AS avgcu7d
     FROM invocations WHERE program_id = $1`,
    [programId],
  )) as Array<{ calls24h: string; calls7d: string; calls30d: string; failed7d: string; unique7d: string; avgcu7d: string | null }>;
  const o = r[0]!;
  const calls7d = Number(o.calls7d);
  return {
    calls24h: Number(o.calls24h),
    calls7d,
    calls30d: Number(o.calls30d),
    errorRate7d: calls7d > 0 ? (Number(o.failed7d) / calls7d) * 100 : 0,
    uniqueCallers7d: Number(o.unique7d),
    avgComputeUnits7d: Math.round(Number(o.avgcu7d ?? 0)),
  };
}

export interface InstructionStat {
  instructionName: string;
  calls: number;
  failed: number;
  errorRate: number;
  avgComputeUnits: number;
}

export async function getInstructionDistribution(programId: string, days = 7): Promise<InstructionStat[]> {
  const rows = (await sql().query(
    `SELECT instruction_name,
       count(*) FILTER (WHERE ${EXECUTED}) AS calls,
       count(*) FILTER (WHERE status='failed') AS failed,
       avg(compute_units) FILTER (WHERE status='success') AS avgcu
     FROM invocations
     WHERE program_id = $1 AND created_at > now() - ($2 || ' days')::interval
     GROUP BY instruction_name ORDER BY calls DESC`,
    [programId, days],
  )) as Array<{ instruction_name: string; calls: string; failed: string; avgcu: string | null }>;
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

export interface RecentRow {
  signature: string;
  invocationIndex: number;
  instructionName: string;
  status: string;
  errorCode: string | null;
  caller: string;
  blockTime: string | null;
}

export async function getRecent(programId: string, limit = 50): Promise<RecentRow[]> {
  const rows = (await sql().query(
    `SELECT signature, invocation_index, instruction_name, status, error_code, caller, block_time
     FROM invocations WHERE program_id = $1 ORDER BY created_at DESC LIMIT $2`,
    [programId, limit],
  )) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    signature: r.signature as string,
    invocationIndex: r.invocation_index as number,
    instructionName: r.instruction_name as string,
    status: r.status as string,
    errorCode: (r.error_code as string | null) ?? null,
    caller: r.caller as string,
    blockTime: (r.block_time as string | null) ?? null,
  }));
}

export async function getCallsPerHour(programId: string, days = 7) {
  const rows = (await sql().query(
    `SELECT date_trunc('hour', created_at) AS hour,
       count(*) FILTER (WHERE ${EXECUTED}) AS calls,
       count(*) FILTER (WHERE status='failed') AS failed
     FROM invocations WHERE program_id = $1 AND created_at > now() - ($2 || ' days')::interval
     GROUP BY 1 ORDER BY 1`,
    [programId, days],
  )) as Array<{ hour: string; calls: string; failed: string }>;
  return rows.map((r) => ({ hour: r.hour, calls: Number(r.calls), failed: Number(r.failed) }));
}

export async function getUniqueCallersPerDay(programId: string, days = 7) {
  const rows = (await sql().query(
    `SELECT date_trunc('day', created_at) AS day, count(DISTINCT caller) AS callers
     FROM invocations WHERE program_id = $1 AND created_at > now() - ($2 || ' days')::interval
     GROUP BY 1 ORDER BY 1`,
    [programId, days],
  )) as Array<{ day: string; callers: string }>;
  return rows.map((r) => ({ day: r.day, callers: Number(r.callers) }));
}

export async function getInstructionStat(programId: string, name: string): Promise<InstructionStat | null> {
  const all = await getInstructionDistribution(programId, 30);
  return all.find((i) => i.instructionName === name) ?? null;
}

export async function getInstructionCallsPerHour(programId: string, name: string, days = 30) {
  const rows = (await sql().query(
    `SELECT date_trunc('hour', created_at) AS hour,
       count(*) FILTER (WHERE ${EXECUTED}) AS calls,
       count(*) FILTER (WHERE status='failed') AS failed
     FROM invocations WHERE program_id = $1 AND instruction_name = $2 AND created_at > now() - ($3 || ' days')::interval
     GROUP BY 1 ORDER BY 1`,
    [programId, name, days],
  )) as Array<{ hour: string; calls: string; failed: string }>;
  return rows.map((r) => ({ hour: r.hour, calls: Number(r.calls), failed: Number(r.failed) }));
}

export async function getInstructionErrorBreakdown(programId: string, name: string, days = 30) {
  const rows = (await sql().query(
    `SELECT error_code, count(*) AS count
     FROM invocations WHERE program_id = $1 AND instruction_name = $2 AND status='failed' AND created_at > now() - ($3 || ' days')::interval
     GROUP BY error_code ORDER BY count DESC`,
    [programId, name, days],
  )) as Array<{ error_code: string | null; count: string }>;
  const total = rows.reduce((s, r) => s + Number(r.count), 0);
  return rows.map((r) => ({ code: r.error_code ?? "Unknown", count: Number(r.count), pct: total > 0 ? Math.round((Number(r.count) / total) * 100) : 0 }));
}

export async function getInstructionFailures(programId: string, name: string, limit = 50): Promise<RecentRow[]> {
  const rows = (await sql().query(
    `SELECT signature, invocation_index, instruction_name, status, error_code, caller, block_time
     FROM invocations WHERE program_id = $1 AND instruction_name = $2 AND status='failed' ORDER BY created_at DESC LIMIT $3`,
    [programId, name, limit],
  )) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    signature: r.signature as string,
    invocationIndex: r.invocation_index as number,
    instructionName: r.instruction_name as string,
    status: r.status as string,
    errorCode: (r.error_code as string | null) ?? null,
    caller: r.caller as string,
    blockTime: (r.block_time as string | null) ?? null,
  }));
}

// --- ownership / alerts ---

export async function addOwner(programId: string, wallet: string): Promise<void> {
  await sql()`INSERT INTO program_owners (program_id, wallet) VALUES (${programId}, ${wallet}) ON CONFLICT (program_id, wallet) DO NOTHING`;
}

export async function isOwner(programId: string, wallet: string): Promise<boolean> {
  const rows = (await sql()`SELECT 1 AS one FROM program_owners WHERE program_id = ${programId} AND wallet = ${wallet}`) as unknown[];
  return rows.length > 0;
}

export async function createRule(input: {
  programId: string;
  type: "error_rate" | "volume_spike" | "new_authority";
  instructionName?: string | null;
  threshold?: number | null;
  discordWebhookUrl: string;
  createdBy: string;
  enabled: boolean;
  lastError?: string | null;
}): Promise<string> {
  const rows = (await sql()`
    INSERT INTO alert_rules (program_id, type, instruction_name, threshold, discord_webhook_url, created_by, enabled, last_error)
    VALUES (${input.programId}, ${input.type}, ${input.instructionName ?? null}, ${input.threshold ?? null},
            ${input.discordWebhookUrl}, ${input.createdBy}, ${input.enabled}, ${input.lastError ?? null})
    RETURNING id
  `) as Array<{ id: string }>;
  return rows[0]!.id;
}

export async function renameInstruction(programId: string, discriminator: string, name: string): Promise<number> {
  const res = await sql().query(
    `UPDATE invocations SET instruction_name = $3 WHERE program_id = $1 AND discriminator = $2 AND instruction_name <> $3`,
    [programId, discriminator, name],
  );
  return Array.isArray(res) ? res.length : 0;
}

export async function getDistinctDiscriminators(programId: string): Promise<string[]> {
  const rows = (await sql()`SELECT DISTINCT discriminator FROM invocations WHERE program_id = ${programId}`) as Array<{ discriminator: string }>;
  return rows.map((r) => r.discriminator);
}
