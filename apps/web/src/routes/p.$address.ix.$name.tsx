import { RelTime } from "@/components/argus/rel-time";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { z } from "zod";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis, Line, LineChart } from "recharts";
import { AddressChip } from "@/components/argus/address-chip";
import { StatusPill, NetworkBadge } from "@/components/argus/badges";
import { TxDrawer } from "@/components/argus/dashboard/tx-drawer";
import { compactNumber, pct, shortAddr } from "@/lib/format";
import { ERROR_CODES_WITHDRAW, INSTRUCTIONS, buildIxSeries, seedRecentTxs, type Tx } from "@/lib/demo-data";
import { isLive, useInstructionData } from "@/lib/use-program";

export const Route = createFileRoute("/p/$address/ix/$name")({
  validateSearch: z.object({ net: z.enum(["mainnet", "devnet"]).default("devnet").optional() }),
  head: ({ params }) => ({
    meta: [
      { title: `${params.name} — Argus instruction` },
      { name: "description", content: `Instruction-level analytics for ${params.name}: call volume, error rate, error code breakdown, and failed-call log.` },
    ],
  }),
  component: InstructionDetail,
});

const TIP = {
  background: "var(--color-popover)",
  border: "1px solid var(--color-border)",
  borderRadius: 8,
  fontSize: 12,
  color: "var(--color-popover-foreground)",
  padding: "8px 10px",
};

function InstructionDetail() {
  const { address, name } = Route.useParams();
  const { net = "devnet" } = Route.useSearch();
  const live = isLive(address);
  const liveData = useInstructionData(address, name);
  const [openTx, setOpenTx] = useState<Tx | null>(null);

  // Demo fallback values (used for the demo address).
  const demoIx = useMemo(() => INSTRUCTIONS.find((i) => i.name === name) ?? INSTRUCTIONS[1], [name]);
  const demoSeries = useMemo(() => buildIxSeries(30, demoIx.calls / 30, demoIx.errorRate / 100), [demoIx]);
  const demoFailed = useMemo(
    () => seedRecentTxs(18).map((t) => ({ ...t, ix: name, status: "failed" as const, errorCode: name === "withdraw" ? "SlippageExceeded (6000)" : "AccountFrozen (6004)" })),
    [name],
  );

  const calls = live ? liveData.vm?.calls ?? 0 : demoIx.calls;
  const errorRate = live ? liveData.vm?.errorRate ?? 0 : demoIx.errorRate;
  const callsSeries = live ? liveData.vm?.callsSeries ?? [] : demoSeries;
  const errorCodes = live ? liveData.vm?.errorCodes ?? [] : ERROR_CODES_WITHDRAW;
  const failed = live ? liveData.vm?.failures ?? [] : demoFailed;
  const loading = live && liveData.loading;

  return (
    <div className="mx-auto max-w-[1400px] px-6 py-6">
      <Link to="/p/$address" params={{ address }} search={{ net } as never} className="inline-flex items-center gap-1.5 text-[12px] text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to program
      </Link>

      <div className="surface-card mt-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <NetworkBadge network={net} />
              <span className="rounded-full bg-primary/15 px-2 py-0.5 font-mono text-[10.5px] uppercase tracking-wider text-primary ring-1 ring-primary/30">Instruction</span>
            </div>
            <h1 className="font-display text-4xl font-bold leading-none tracking-tight">{name}</h1>
            <div className="flex items-center gap-2">
              <AddressChip value={address} head={6} tail={6} />
              <a href={`https://solscan.io/account/${address}${net === "devnet" ? "?cluster=devnet" : ""}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[12px] text-muted-foreground hover:text-primary">
                Program on Solscan <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
          <div className="flex items-end gap-8">
            <div>
              <div className="eyebrow">Calls · 30d</div>
              <div className="mt-1 font-display tabular text-3xl font-bold">{compactNumber(calls)}</div>
            </div>
            <div>
              <div className="eyebrow">Error rate</div>
              <div className={`mt-1 font-display tabular text-3xl font-bold ${errorRate >= 5 ? "text-destructive" : ""}`}>{pct(errorRate)}</div>
            </div>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          <div className="surface-card h-72 animate-pulse" />
          <div className="surface-card h-72 animate-pulse" />
        </div>
      ) : (
        <>
          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            <div className="surface-card p-5">
              <div className="eyebrow">Calls per hour · 30d</div>
              <div className="mt-1 font-display text-lg font-bold tracking-tight">Volume</div>
              <div className="mt-4 h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={callsSeries} margin={{ left: -20, right: 8, top: 8, bottom: 0 }}>
                    <defs>
                      <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--color-primary)" stopOpacity={0.35} />
                        <stop offset="100%" stopColor="var(--color-primary)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="var(--color-border)" strokeDasharray="2 4" vertical={false} />
                    <XAxis dataKey="t" stroke="var(--color-muted-foreground)" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                    <YAxis stroke="var(--color-muted-foreground)" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={TIP} cursor={{ stroke: "var(--color-border-strong)" }} />
                    <Area type="monotone" dataKey="calls" stroke="var(--color-primary)" fill="url(#g1)" strokeWidth={1.5} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="surface-card p-5">
              <div className="eyebrow">Error rate % · 30d</div>
              <div className="mt-1 font-display text-lg font-bold tracking-tight">Failure trend</div>
              <div className="mt-4 h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={callsSeries} margin={{ left: -20, right: 8, top: 8, bottom: 0 }}>
                    <CartesianGrid stroke="var(--color-border)" strokeDasharray="2 4" vertical={false} />
                    <XAxis dataKey="t" stroke="var(--color-muted-foreground)" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                    <YAxis stroke="var(--color-muted-foreground)" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={TIP} cursor={{ stroke: "var(--color-border-strong)" }} />
                    <Line type="monotone" dataKey="err" stroke="var(--color-destructive)" strokeWidth={1.5} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="mt-6 surface-card p-5">
            <div className="eyebrow">Error code breakdown</div>
            <div className="mt-1 font-display text-lg font-bold tracking-tight">Most frequent failures</div>
            <div className="mt-4 h-48">
              {errorCodes.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">No failures recorded — nice.</div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={errorCodes} layout="vertical" margin={{ left: 0, right: 24, top: 8, bottom: 0 }}>
                    <CartesianGrid stroke="var(--color-border)" strokeDasharray="2 4" horizontal={false} />
                    <XAxis type="number" stroke="var(--color-muted-foreground)" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                    <YAxis type="category" dataKey="code" stroke="var(--color-muted-foreground)" tick={{ fontSize: 11, fontFamily: "var(--font-mono)" }} width={200} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={TIP} cursor={{ fill: "var(--color-surface)" }} />
                    <Bar dataKey="pct" radius={[0, 2, 2, 0]}>
                      {errorCodes.map((_, i) => <Cell key={i} fill="var(--color-destructive)" />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="mt-6 surface-card overflow-hidden">
            <div className="border-b border-border p-5">
              <div className="eyebrow">Error log · last 50 failures</div>
              <div className="mt-1 font-display text-lg font-bold tracking-tight">Click a row to drill in</div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-[12.5px]">
                <thead className="bg-surface text-left font-mono text-[10.5px] uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-5 py-2.5">Status</th>
                    <th className="px-3 py-2.5">Error code</th>
                    <th className="px-3 py-2.5">Caller</th>
                    <th className="px-3 py-2.5">Time</th>
                    <th className="px-3 py-2.5">Signature</th>
                  </tr>
                </thead>
                <tbody>
                  {failed.length === 0 && (
                    <tr><td colSpan={5} className="px-5 py-10 text-center text-muted-foreground">No failed invocations.</td></tr>
                  )}
                  {failed.map((t, i) => (
                    <tr key={t.sig + i} onClick={() => setOpenTx(t)} className="cursor-pointer border-t border-border transition-colors hover:bg-surface">
                      <td className="px-5 py-2.5"><StatusPill status="failed" /></td>
                      <td className="px-3 py-2.5"><span className="font-mono text-destructive">{t.errorCode}</span></td>
                      <td className="px-3 py-2.5"><span className="font-mono text-foreground/80">{shortAddr(t.caller, 4, 4)}</span></td>
                      <td className="px-3 py-2.5 text-muted-foreground"><RelTime ts={t.ts} /></td>
                      <td className="px-3 py-2.5"><span className="font-mono text-foreground/70">{shortAddr(t.sig, 4, 4)}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <TxDrawer tx={openTx} open={!!openTx} onOpenChange={(b) => !b && setOpenTx(null)} hasIdl={true} />
    </div>
  );
}
