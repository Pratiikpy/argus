// Deterministic seeded PRNG so SSR + client hydration agree on all chart data.
// Each consumer takes its own fresh seeded generator so module-eval order
// doesn't affect output.
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DEMO_ADDRESS = "9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin";

export type Instruction = {
  id: string;
  rawId: string;
  name: string;
  calls: number;
  errorRate: number;
  avgCU: number;
};

export const INSTRUCTIONS: Instruction[] = [
  { id: "deposit", rawId: "ix_a3f2", name: "deposit", calls: 12400, errorRate: 0.2, avgCU: 1015 },
  { id: "withdraw", rawId: "ix_b71c", name: "withdraw", calls: 8900, errorRate: 6.4, avgCU: 3015 },
  { id: "claim", rawId: "ix_c2e9", name: "claim", calls: 3200, errorRate: 1.1, avgCU: 980 },
  { id: "liquidate", rawId: "ix_d04a", name: "liquidate", calls: 410, errorRate: 18.0, avgCU: 42000 },
];

export const OVERVIEW = {
  totalCalls24h: 2310,
  totalCalls7d: 24910,
  totalCalls30d: 98400,
  errorRate: 3.1,
  uniqueCallers7d: 1840,
  avgCU: 6200,
  totalCallsTrend: 12.4,
  errorTrend: -0.8,
  callersTrend: 4.2,
  cuTrend: -3.1,
};

// Use a fixed epoch (not Date.now()) so date labels don't drift across SSR/client.
const EPOCH = 1_734_900_000_000; // Dec 22, 2024 — stable label baseline

export function buildCallsSeries(days = 30) {
  const r = mulberry32(0xc415 + days);
  const out: { t: string; success: number; failed: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(EPOCH - i * 86400000);
    const base = 2800 + Math.sin(i / 2.1) * 600 + (r() - 0.5) * 300;
    const failed = Math.max(20, base * (0.025 + r() * 0.03));
    out.push({
      t: d.toISOString().slice(5, 10),
      success: Math.round(base - failed),
      failed: Math.round(failed),
    });
  }
  return out;
}

function seeded(seed: number, n: number, fn: (r: () => number, i: number) => number) {
  const r = mulberry32(seed);
  return Array.from({ length: n }, (_, i) => fn(r, i));
}

export const SPARK_TOTAL = seeded(0x5a1, 14, (r, i) => Math.round(2200 + Math.sin(i / 1.4) * 400 + r() * 200));
export const SPARK_ERR = seeded(0x5a2, 14, (r) => 2 + r() * 3);
export const SPARK_CALLERS = seeded(0x5a3, 14, (r) => 200 + r() * 90);
export const SPARK_CU = seeded(0x5a4, 14, (r) => 5800 + r() * 800);

export const UNIQUE_CALLERS_7D = (() => {
  const r = mulberry32(0xc417);
  return Array.from({ length: 7 }, (_, i) => ({
    d: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][i],
    callers: Math.round(220 + r() * 120),
  }));
})();

export type Tx = {
  sig: string;
  caller: string;
  ix: string;
  rawIx: string;
  status: "success" | "failed";
  ts: number;
  errorCode?: string;
  slot: number;
  fee: number;
};

const CALLERS = [
  "Bv3kQ9xQs7m1pHnLb2Tt9xQs9pLm2Rt7",
  "9pLm2Rt7Wm4cYy7Hh0m0Kbz3Cz1aWw8e",
  "Cz1aWw8eQa5b2DhX4Tn5q1Z9Qab2DXY1",
  "GfQa5b2DnP9Hh0m0KX4Tn5q1Z2Cz1aWw",
  "7HhJrQQz9pLm2Rt0m0Kbz3Cz1aWw8eGz",
];
const SIGS = [
  "4Tn5q1Z9Qab2D8nXz7Wm4cYy7Hh0m0Kbz3Cz1aWw8eQa5b2DhX4Tn5q1Z",
  "7HhJrQQz9pLm2Rt0m0KbqzCz1aWw8eGzQa5b2DhX4Tn5q1Z9Qab2DXY1",
  "9QabwxZJrQQzCz1aWw8eGzQa5b2DhX4Tn5q1ZpLm2Rt7HhJ0m0Kbz3Cz",
  "2RtXmKr5q1Z9Qab2D8nXz7Wm4cYy7Hh0m0Kbz3Cz1aWw8eQa5b2DhX4T",
  "5bDhX4Tn5q1Z9Qab2D8nXz7Wm4cYy7Hh0m0Kbz3Cz1aWw8eQa5bGfQa5",
];

const TX_POOL: Array<Pick<Tx, "ix" | "rawIx" | "status" | "errorCode">> = [
  { ix: "deposit", rawIx: "ix_a3f2", status: "success" },
  { ix: "deposit", rawIx: "ix_a3f2", status: "success" },
  { ix: "withdraw", rawIx: "ix_b71c", status: "success" },
  { ix: "withdraw", rawIx: "ix_b71c", status: "failed", errorCode: "SlippageExceeded (6000)" },
  { ix: "claim", rawIx: "ix_c2e9", status: "success" },
  { ix: "withdraw", rawIx: "ix_b71c", status: "failed", errorCode: "InsufficientFunds (6001)" },
  { ix: "liquidate", rawIx: "ix_d04a", status: "failed", errorCode: "AccountFrozen (6004)" },
  { ix: "deposit", rawIx: "ix_a3f2", status: "success" },
];

let liveCursor = 1_000_000;

/** Used by the live-streaming interval — advances a process-wide cursor. */
export function nextDemoTx(): Tx {
  const i = liveCursor++;
  const p = TX_POOL[i % TX_POOL.length];
  return {
    ...p,
    sig: SIGS[i % SIGS.length],
    caller: CALLERS[i % CALLERS.length],
    ts: Date.now(),
    slot: 287_412_088 + i,
    fee: 5000,
  };
}

/** Deterministic seed for the initial table — same on SSR and client. */
export function seedRecentTxs(n = 12): Tx[] {
  const out: Tx[] = [];
  for (let i = 0; i < n; i++) {
    const p = TX_POOL[i % TX_POOL.length];
    out.push({
      ...p,
      sig: SIGS[i % SIGS.length],
      caller: CALLERS[i % CALLERS.length],
      // ts is only displayed via <RelTime>, which is client-only — value doesn't ship to HTML.
      ts: Date.now() - i * 9000,
      slot: 287_412_088 - i,
      fee: 5000,
    });
  }
  return out;
}

export const ERROR_CODES_WITHDRAW = [
  { code: "SlippageExceeded (6000)", pct: 61 },
  { code: "InsufficientFunds (6001)", pct: 27 },
  { code: "AccountFrozen (6004)", pct: 12 },
];

export function buildIxSeries(days = 30, avg = 300, errRate = 0.05) {
  const r = mulberry32(0xb71c + Math.round(avg));
  return Array.from({ length: days }, (_, i) => {
    const d = new Date(EPOCH - (days - 1 - i) * 86400000);
    const calls = Math.round(avg + Math.sin(i / 1.8) * (avg * 0.3) + r() * (avg * 0.2));
    const err = Math.max(0, errRate * 100 + (r() - 0.5) * 3);
    return { t: d.toISOString().slice(5, 10), calls, err: +err.toFixed(1) };
  });
}
