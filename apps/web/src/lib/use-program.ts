import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  api,
  ApiError,
  type CallersDayDTO,
  type HourlyDTO,
  type InstructionDTO,
  type Network,
  type OverviewDTO,
  type ProgramMeta,
  type RecentDTO,
} from "./api";
import {
  DEMO_ADDRESS,
  INSTRUCTIONS,
  OVERVIEW,
  SPARK_CALLERS,
  SPARK_CU,
  SPARK_ERR,
  SPARK_TOTAL,
  UNIQUE_CALLERS_7D,
  buildCallsSeries,
  seedRecentTxs,
  type Instruction,
  type Tx,
} from "./demo-data";
import { shortAddr } from "./format";

/** The demo address always renders static demo data (marketing showcase). */
export function isLive(address: string): boolean {
  return address !== DEMO_ADDRESS;
}

/**
 * False during SSR and the first client render, true after mount. Gating live
 * data on this keeps the server and first client render identical (demo VM),
 * avoiding hydration mismatches; live fetching kicks in right after hydration.
 */
function useMounted(): boolean {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted;
}

export type DashboardPhase = "loading" | "registering" | "not-a-program" | "empty" | "ready";

export interface DashboardVM {
  name: string;
  network: Network;
  claimed: boolean;
  hasIdl: boolean;
  overview: typeof OVERVIEW;
  instructions: Instruction[];
  callsData: { t: string; success: number; failed: number }[];
  callers7d: { d: string; callers: number }[];
  recent: Tx[];
  sparks: { total: number[]; err: number[]; callers: number[]; cu: number[] };
}

const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Static view-model used for the demo address (and as the default). */
export const DEMO_VM: DashboardVM = {
  name: "Lend Protocol",
  network: "devnet",
  claimed: true,
  hasIdl: true,
  overview: OVERVIEW,
  instructions: INSTRUCTIONS,
  callsData: buildCallsSeries(30),
  callers7d: UNIQUE_CALLERS_7D,
  recent: seedRecentTxs(12),
  sparks: { total: SPARK_TOTAL, err: SPARK_ERR, callers: SPARK_CALLERS, cu: SPARK_CU },
};

/**
 * Live dashboard data for a real program. Registers the program on first visit
 * (which triggers the server-side backfill), then polls metrics. Falls back to
 * the demo VM for the demo address or before the client has hydrated.
 */
export function useDashboardData(address: string, network: Network): {
  phase: DashboardPhase;
  vm: DashboardVM;
} {
  const mounted = useMounted();
  const live = isLive(address) && mounted;

  const meta = useQuery({
    queryKey: ["meta", address],
    enabled: live,
    retry: false,
    queryFn: async (): Promise<ProgramMeta> => {
      try {
        return await api.meta(address);
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) {
          const reg = await api.register(address, network);
          return {
            id: address,
            network: reg.network,
            upgradeAuthority: reg.upgradeAuthority,
            isImmutable: reg.isImmutable,
            hasIdl: false,
          };
        }
        throw e;
      }
    },
  });

  const ready = live && meta.isSuccess;
  const poll = { enabled: ready, refetchInterval: 8000 } as const;

  const overview = useQuery({ queryKey: ["overview", address], queryFn: () => api.overview(address), ...poll });
  const instructions = useQuery({ queryKey: ["ix", address], queryFn: () => api.instructions(address), ...poll });
  const callsPerHour = useQuery({ queryKey: ["cph", address], queryFn: () => api.callsPerHour(address, 7), ...poll });
  const callersPerDay = useQuery({ queryKey: ["cpd", address], queryFn: () => api.callersPerDay(address, 7), ...poll });
  const recent = useQuery({
    queryKey: ["recent", address],
    queryFn: () => api.recent(address, 50),
    enabled: ready,
    refetchInterval: 5000,
  });

  if (!live) return { phase: "ready", vm: DEMO_VM };

  if (meta.isError) {
    const status = meta.error instanceof ApiError ? meta.error.status : 0;
    if (status === 422) return { phase: "not-a-program", vm: { ...DEMO_VM, network } };
    return { phase: "loading", vm: { ...DEMO_VM, network } };
  }
  if (!meta.isSuccess) return { phase: meta.isFetching ? "registering" : "loading", vm: { ...DEMO_VM, network } };

  const o = overview.data;
  const ix = instructions.data ?? [];
  const series = toDailySeries(callsPerHour.data ?? []);
  const callers = toCallers7d(callersPerDay.data ?? []);

  const vm: DashboardVM = {
    name: shortAddr(address, 6, 6),
    network: meta.data.network,
    claimed: false,
    hasIdl: meta.data.hasIdl,
    overview: o ? mapOverview(o) : zeroOverview(),
    instructions: ix.map(mapInstruction),
    callsData: series,
    callers7d: callers,
    recent: (recent.data ?? []).map(mapRecent),
    sparks: buildSparks(series, callers, o?.avgComputeUnits7d ?? 0),
  };

  const stillLoading = overview.isLoading || instructions.isLoading;
  const empty = (o ? o.calls30d : 0) === 0 && ix.length === 0;
  const phase: DashboardPhase = stillLoading ? "loading" : empty ? "empty" : "ready";
  return { phase, vm };
}

// --- Instruction detail ---

export interface InstructionVM {
  calls: number;
  errorRate: number;
  callsSeries: { t: string; calls: number; err: number }[];
  errorCodes: { code: string; pct: number }[];
  failures: Tx[];
}

export function useInstructionData(address: string, name: string): {
  loading: boolean;
  vm: InstructionVM | null;
} {
  const mounted = useMounted();
  const live = isLive(address) && mounted;
  const stat = useQuery({ queryKey: ["ixstat", address, name], queryFn: () => api.ixStat(address, name), enabled: live, retry: false });
  const cph = useQuery({ queryKey: ["ixcph", address, name], queryFn: () => api.ixCallsPerHour(address, name, 30), enabled: live });
  const errs = useQuery({ queryKey: ["ixerr", address, name], queryFn: () => api.ixErrors(address, name), enabled: live });
  const fails = useQuery({ queryKey: ["ixfail", address, name], queryFn: () => api.ixFailures(address, name, 50), enabled: live, refetchInterval: 8000 });

  if (!live) return { loading: false, vm: null };
  if (!stat.isSuccess) return { loading: stat.isFetching, vm: null };

  return {
    loading: false,
    vm: {
      calls: stat.data.calls,
      errorRate: stat.data.errorRate,
      callsSeries: toDailyIxSeries(cph.data ?? []),
      errorCodes: (errs.data ?? []).map((e) => ({ code: e.code, pct: e.pct })),
      failures: (fails.data ?? []).map(mapRecent),
    },
  };
}

// --- mappers ---

function mapOverview(o: OverviewDTO): typeof OVERVIEW {
  return {
    totalCalls24h: o.calls24h,
    totalCalls7d: o.calls7d,
    totalCalls30d: o.calls30d,
    errorRate: round1(o.errorRate7d),
    uniqueCallers7d: o.uniqueCallers7d,
    avgCU: o.avgComputeUnits7d,
    totalCallsTrend: 0,
    errorTrend: 0,
    callersTrend: 0,
    cuTrend: 0,
  };
}

function zeroOverview(): typeof OVERVIEW {
  return {
    totalCalls24h: 0, totalCalls7d: 0, totalCalls30d: 0, errorRate: 0,
    uniqueCallers7d: 0, avgCU: 0, totalCallsTrend: 0, errorTrend: 0, callersTrend: 0, cuTrend: 0,
  };
}

function mapInstruction(i: InstructionDTO): Instruction {
  return {
    id: i.instructionName,
    rawId: i.instructionName,
    name: i.instructionName,
    calls: i.calls,
    errorRate: round1(i.errorRate),
    avgCU: i.avgComputeUnits,
  };
}

function mapRecent(r: RecentDTO): Tx {
  return {
    sig: r.signature,
    caller: r.caller,
    ix: r.instructionName,
    rawIx: r.instructionName,
    status: r.status === "success" ? "success" : "failed",
    errorCode: r.errorCode ?? undefined,
    ts: r.blockTime ? Date.parse(r.blockTime) : Date.now(),
    slot: 0,
    fee: 0,
  };
}

function toDailySeries(hourly: HourlyDTO[]): { t: string; success: number; failed: number }[] {
  const byDay = new Map<string, { success: number; failed: number }>();
  for (const h of hourly) {
    const key = new Date(h.hour).toISOString().slice(0, 10);
    const cur = byDay.get(key) ?? { success: 0, failed: 0 };
    cur.success += h.calls - h.failed;
    cur.failed += h.failed;
    byDay.set(key, cur);
  }
  return [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => ({ t: k.slice(5), success: v.success, failed: v.failed }));
}

function toDailyIxSeries(hourly: HourlyDTO[]): { t: string; calls: number; err: number }[] {
  return toDailySeries(hourly).map((d) => ({
    t: d.t,
    calls: d.success + d.failed,
    err: d.success + d.failed > 0 ? round1((d.failed / (d.success + d.failed)) * 100) : 0,
  }));
}

function toCallers7d(rows: CallersDayDTO[]): { d: string; callers: number }[] {
  return rows.map((r) => ({ d: WEEKDAY[new Date(r.day).getDay()] ?? "", callers: r.callers }));
}

function buildSparks(
  series: { success: number; failed: number }[],
  callers: { callers: number }[],
  avgCu: number,
): DashboardVM["sparks"] {
  const total = series.map((s) => s.success + s.failed);
  const err = series.map((s) =>
    s.success + s.failed > 0 ? round1((s.failed / (s.success + s.failed)) * 100) : 0,
  );
  const c = callers.map((x) => x.callers);
  const fallback = [0, 0];
  return {
    total: total.length ? total : fallback,
    err: err.length ? err : fallback,
    callers: c.length ? c : fallback,
    cu: total.length ? total.map(() => avgCu) : fallback,
  };
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
