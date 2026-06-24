// Typed client for the Argus backend (apps/api). Base URL is configurable so
// the same build works locally and in production (Vercel -> Railway).
// Same-origin by default: the API is served by this app's own server routes
// under /v1/*. VITE_API_URL can override to point at an external backend.
export const API_BASE =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") ?? "";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`);
  if (!res.ok) throw new ApiError(`GET ${path} -> ${res.status}`, res.status);
  return (await res.json()) as T;
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const detail = (await res.json().catch(() => ({}))) as { error?: string };
    throw new ApiError(detail.error ?? `POST ${path} -> ${res.status}`, res.status);
  }
  return (await res.json()) as T;
}

export type Network = "mainnet" | "devnet";

export interface ProgramMeta {
  id: string;
  network: Network;
  upgradeAuthority: string | null;
  isImmutable: boolean;
  hasIdl: boolean;
}

export interface OverviewDTO {
  calls24h: number;
  calls7d: number;
  calls30d: number;
  errorRate7d: number;
  uniqueCallers7d: number;
  avgComputeUnits7d: number;
}

export interface InstructionDTO {
  instructionName: string;
  calls: number;
  failed: number;
  errorRate: number;
  avgComputeUnits: number;
}

export interface RecentDTO {
  signature: string;
  invocationIndex: number;
  instructionName: string;
  status: "success" | "failed" | "rolled_back";
  errorCode: string | null;
  caller: string;
  blockTime: string | null;
}

export interface HourlyDTO {
  hour: string;
  calls: number;
  failed: number;
}

export interface CallersDayDTO {
  day: string;
  callers: number;
}

export interface ErrorCodeDTO {
  code: string;
  count: number;
  pct: number;
}

export const api = {
  base: API_BASE,
  meta: (address: string) => get<ProgramMeta>(`/v1/programs/${address}`),
  register: (address: string, network?: Network) =>
    post<ProgramMeta & { program: string }>(`/v1/programs`, { address, network }),
  overview: (address: string) => get<OverviewDTO>(`/v1/programs/${address}/overview`),
  instructions: (address: string) => get<InstructionDTO[]>(`/v1/programs/${address}/instructions`),
  recent: (address: string, limit = 50) =>
    get<RecentDTO[]>(`/v1/programs/${address}/recent?limit=${limit}`),
  callsPerHour: (address: string, days = 7) =>
    get<HourlyDTO[]>(`/v1/programs/${address}/calls-per-hour?days=${days}`),
  callersPerDay: (address: string, days = 7) =>
    get<CallersDayDTO[]>(`/v1/programs/${address}/callers-per-day?days=${days}`),
  ixStat: (address: string, name: string) =>
    get<InstructionDTO>(`/v1/programs/${address}/ix/${encodeURIComponent(name)}`),
  ixCallsPerHour: (address: string, name: string, days = 30) =>
    get<HourlyDTO[]>(`/v1/programs/${address}/ix/${encodeURIComponent(name)}/calls-per-hour?days=${days}`),
  ixErrors: (address: string, name: string) =>
    get<ErrorCodeDTO[]>(`/v1/programs/${address}/ix/${encodeURIComponent(name)}/errors`),
  ixFailures: (address: string, name: string, limit = 50) =>
    get<RecentDTO[]>(`/v1/programs/${address}/ix/${encodeURIComponent(name)}/failures?limit=${limit}`),
  createAlert: (
    address: string,
    rule: {
      wallet: string;
      type: "error_rate" | "volume_spike" | "new_authority";
      threshold?: number;
      instructionName?: string;
      discordWebhookUrl: string;
    },
  ) => post<{ id: string; enabled: boolean; testDelivery?: { ok: boolean; status: number | null } }>(
    `/v1/programs/${address}/alerts`,
    rule,
  ),
  // Does not throw on 403 — the body distinguishes claimed / no-match / immutable.
  claim: async (
    address: string,
    wallet: string,
  ): Promise<{ claimed: boolean; error?: string; info?: { isImmutable: boolean } }> => {
    const res = await fetch(`${API_BASE}/v1/programs/${address}/claim`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ wallet }),
    });
    return (await res.json().catch(() => ({ claimed: false }))) as {
      claimed: boolean;
      error?: string;
      info?: { isImmutable: boolean };
    };
  },
};
