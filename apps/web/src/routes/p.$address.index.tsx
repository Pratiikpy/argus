import { RelTime } from "@/components/argus/rel-time";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Bell, ExternalLink, Plus, Upload, AlertTriangle, Info, ArrowRight, Trash2, Send } from "lucide-react";
import { z } from "zod";
import { AddressChip } from "@/components/argus/address-chip";
import { NetworkBadge, AuthorityChip, StatusPill } from "@/components/argus/badges";
import { StatCard, Sparkline } from "@/components/argus/stat-card";
import { CallsOverTime, InstructionBars, CallersBar, Toggle } from "@/components/argus/dashboard/charts";
import { ConnectWalletDialog, AddAlertDialog, IdlUploadDialog } from "@/components/argus/dashboard/dialogs";
import { TxDrawer } from "@/components/argus/dashboard/tx-drawer";
import { nextDemoTx, type Instruction, type Tx } from "@/lib/demo-data";
import { DEMO_VM, isLive, useDashboardData, type DashboardPhase, type DashboardVM } from "@/lib/use-program";
import { compactNumber, cu, pct, shortAddr } from "@/lib/format";
import { api } from "@/lib/api";
import { connectWallet } from "@/lib/wallet";

function alertTypeLabel(t: "error_rate" | "volume_spike" | "new_authority"): string {
  return t === "error_rate" ? "Error rate" : t === "volume_spike" ? "Volume spike" : "New authority";
}

const stateSchema = z.object({
  state: z.enum(["live", "loading", "backfilling", "empty", "no-idl", "not-a-program", "closed"]).default("live").optional(),
  tab: z.enum(["overview", "alerts"]).default("overview").optional(),
  net: z.enum(["mainnet", "devnet"]).default("devnet").optional(),
});

export const Route = createFileRoute("/p/$address/")({
  validateSearch: stateSchema,
  head: ({ params }) => ({
    meta: [
      { title: `${params.address.slice(0, 6)}… — Argus` },
      { name: "description", content: `Live dashboard for Solana program ${params.address.slice(0, 6)}…${params.address.slice(-4)}.` },
    ],
  }),
  component: Dashboard,
});

function phaseToState(p: DashboardPhase): string {
  switch (p) {
    case "loading":
    case "registering":
      return "loading";
    case "not-a-program":
      return "not-a-program";
    case "empty":
      return "empty";
    case "ready":
      return "live";
  }
}

function Dashboard() {
  const { address } = Route.useParams();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const live = isLive(address);
  const network = search.net ?? "devnet";

  const { phase, vm } = useDashboardData(address, network);

  const demoState = search.state ?? "live";
  const state = live ? phaseToState(phase) : demoState;
  const tab = search.tab ?? "overview";

  const [demoHasIdl, setDemoHasIdl] = useState(demoState !== "no-idl");
  useEffect(() => setDemoHasIdl(demoState !== "no-idl"), [demoState]);
  const hasIdl = live ? vm.hasIdl : demoHasIdl;
  const noIdl = !hasIdl;

  const [openTx, setOpenTx] = useState<Tx | null>(null);
  const [walletOpen, setWalletOpen] = useState(false);
  const [alertOpen, setAlertOpen] = useState(false);
  const [idlOpen, setIdlOpen] = useState(false);
  const [claimed, setClaimed] = useState(!live);
  const [wallet, setWallet] = useState<string | null>(null);

  // Real wallet connect + on-chain ownership verification for live programs.
  const connectFn = live
    ? async (w: string) => {
        const pubkey = await connectWallet(w);
        if (!pubkey) return "no-wallet" as const;
        setWallet(pubkey);
        const r = await api.claim(address, pubkey);
        if (r.claimed) {
          setClaimed(true);
          return "claimed" as const;
        }
        return r.info?.isImmutable ? ("immutable" as const) : ("no-match" as const);
      }
    : undefined;

  const [alerts, setAlerts] = useState<Array<{ id: number; type: string; threshold?: number; scope?: string; webhook: string; enabled: boolean; lastFired?: string }>>(
    live ? [] : [{ id: 1, type: "Error rate", threshold: 5, scope: "any", webhook: "https://discord.com/api/webhooks/123/abc", enabled: true, lastFired: "12m ago" }],
  );

  // Demo address: animate the recent-tx feed locally. Live: the feed comes from
  // the polled API query inside the view-model.
  const [demoRecent, setDemoRecent] = useState<Tx[]>(() => DEMO_VM.recent);
  useEffect(() => {
    if (live) return;
    if (demoState === "loading" || demoState === "empty" || demoState === "not-a-program" || demoState === "closed") return;
    const id = setInterval(() => {
      setDemoRecent((r) => [{ ...nextDemoTx(), ts: Date.now() }, ...r].slice(0, 50));
    }, 4500);
    return () => clearInterval(id);
  }, [live, demoState]);

  const recent = live ? vm.recent : demoRecent;

  function setSearch(s: Partial<typeof search>) {
    navigate({ to: "/p/$address", params: { address }, search: { ...search, ...s } as never });
  }

  if (state === "not-a-program") return <NotAProgram address={address} network={network} />;

  return (
    <div className="mx-auto max-w-[1400px] px-6 py-6">
      {!live && <StateSwitcher value={demoState} onChange={(v) => setSearch({ state: v as never })} />}

      <ProgramHeader
        address={address}
        name={live ? vm.name : demoState === "empty" ? "Untitled program" : "Lend Protocol"}
        network={live ? vm.network : network}
        claimed={claimed}
        onConnect={() => setWalletOpen(true)}
        onAddAlert={() => setAlertOpen(true)}
        state={state}
      />

      <div className="mt-6 flex items-center gap-1 border-b border-border">
        {(["overview", "alerts"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setSearch({ tab: t })}
            className={`relative px-4 py-3 font-mono text-[11px] uppercase tracking-wider transition-colors ${
              tab === t ? "text-foreground" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {t}
            {tab === t && <span className="absolute inset-x-0 -bottom-px h-px bg-primary" />}
          </button>
        ))}
        <div className="ml-auto flex items-center gap-2 pb-2">
          <button onClick={() => setIdlOpen(true)} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-[12px] hover:border-border-strong">
            <Upload className="h-3.5 w-3.5" /> Upload IDL
          </button>
        </div>
      </div>

      {state === "backfilling" && (
        <Banner tone="info">Loading history… live data is already streaming. Charts will fill in progressively.</Banner>
      )}
      {state === "closed" && (
        <Banner tone="warn">This program no longer exists on {network}. Historical data is shown below.</Banner>
      )}
      {noIdl && state !== "loading" && state !== "empty" && (
        <Banner tone="info" action={<button onClick={() => setIdlOpen(true)} className="inline-flex items-center gap-1 rounded-md bg-primary px-3 py-1.5 text-[12px] font-medium text-primary-foreground hover:brightness-110">Upload IDL <ArrowRight className="h-3 w-3" /></button>}>
          Instructions show as raw discriminators. Upload your IDL to see real names.
        </Banner>
      )}

      {tab === "overview" ? (
        <OverviewTab
          state={state}
          vm={live ? vm : DEMO_VM}
          hasIdl={hasIdl}
          recent={recent}
          onSelectIx={(name) => navigate({ to: "/p/$address/ix/$name", params: { address, name }, search: { net: network } as never })}
          onOpenTx={(t) => setOpenTx(t)}
        />
      ) : (
        <AlertsTab
          alerts={alerts}
          onAdd={() => setAlertOpen(true)}
          onRemove={(id) => setAlerts((a) => a.filter((x) => x.id !== id))}
          onToggle={(id) => setAlerts((a) => a.map((x) => (x.id === id ? { ...x, enabled: !x.enabled } : x)))}
        />
      )}

      <ConnectWalletDialog open={walletOpen} onOpenChange={setWalletOpen} connectFn={connectFn} onClaimed={() => { setClaimed(true); setAlertOpen(true); }} />
      <AddAlertDialog
        open={alertOpen}
        onOpenChange={setAlertOpen}
        onSave={async (a) => {
          const scope = a.scope && a.scope !== "any" ? a.scope : undefined;
          if (live && wallet) {
            try {
              const res = await api.createAlert(address, {
                wallet,
                type: a.type,
                threshold: a.threshold,
                instructionName: scope,
                discordWebhookUrl: a.webhook,
              });
              setAlerts((cur) => [...cur, { id: Date.now(), type: alertTypeLabel(a.type), threshold: a.threshold, scope: a.scope, webhook: a.webhook, enabled: res.enabled }]);
            } catch {
              setAlerts((cur) => [...cur, { id: Date.now(), type: alertTypeLabel(a.type), threshold: a.threshold, scope: a.scope, webhook: a.webhook, enabled: false }]);
            }
          } else {
            setAlerts((cur) => [...cur, { id: Date.now(), type: alertTypeLabel(a.type), threshold: a.threshold, scope: a.scope, webhook: a.webhook, enabled: true }]);
          }
        }}
      />
      <IdlUploadDialog open={idlOpen} onOpenChange={setIdlOpen} onResolved={() => { setDemoHasIdl(true); if (!live) setSearch({ state: "live" }); }} />
      <TxDrawer tx={openTx} open={!!openTx} onOpenChange={(b) => !b && setOpenTx(null)} hasIdl={hasIdl} />
    </div>
  );
}

function ProgramHeader({
  address, name, network, claimed, onConnect, onAddAlert, state,
}: { address: string; name: string; network: "mainnet" | "devnet"; claimed: boolean; onConnect: () => void; onAddAlert: () => void; state: string }) {
  return (
    <div className="surface-card overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-4 p-5">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <NetworkBadge network={network} />
            <AuthorityChip status={claimed ? "owned" : "unclaimed"} />
            {state === "closed" && <span className="rounded-full bg-destructive/15 px-2 py-0.5 font-mono text-[10.5px] uppercase tracking-wider text-destructive ring-1 ring-destructive/30">Closed</span>}
          </div>
          <h1 className="font-display text-3xl font-bold leading-none tracking-tight">{name}</h1>
          <div className="flex items-center gap-2">
            <AddressChip value={address} head={6} tail={6} />
            <a href={`https://solscan.io/account/${address}${network === "devnet" ? "?cluster=devnet" : ""}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[12px] text-muted-foreground hover:text-primary">
              View on Solscan <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {claimed ? (
            <button onClick={onAddAlert} className="inline-flex h-10 items-center gap-1.5 rounded-full bg-primary px-4 text-[13px] font-medium text-primary-foreground hover:brightness-110">
              <Plus className="h-3.5 w-3.5" /> Add alert
            </button>
          ) : (
            <button onClick={onConnect} className="inline-flex h-10 items-center gap-1.5 rounded-full bg-foreground px-4 text-[13px] font-medium text-background hover:bg-foreground/90">
              <Bell className="h-3.5 w-3.5" /> Connect wallet to configure alerts
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function OverviewTab({
  state, vm, hasIdl, recent, onSelectIx, onOpenTx,
}: {
  state: string;
  vm: DashboardVM;
  hasIdl: boolean;
  recent: Tx[];
  onSelectIx: (name: string) => void;
  onOpenTx: (t: Tx) => void;
}) {
  const [period, setPeriod] = useState<"24h" | "7d" | "30d">("7d");
  const o = vm.overview;
  const total = period === "24h" ? o.totalCalls24h : period === "7d" ? o.totalCalls7d : o.totalCalls30d;

  if (state === "loading") return <Skeletons />;

  if (state === "empty") {
    return (
      <div className="surface-card mt-6 flex flex-col items-center justify-center gap-3 py-24 text-center">
        <div className="font-display text-2xl font-bold tracking-tight">No calls yet.</div>
        <p className="max-w-md text-sm text-muted-foreground">We'll show activity here as soon as your program is used. Backfill of recent history may still be running.</p>
      </div>
    );
  }

  return (
    <div className="mt-6 space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total calls"
          value={compactNumber(total)}
          trend={o.totalCallsTrend}
          spark={vm.sparks.total}
          right={<Toggle value={period} onChange={(v) => setPeriod(v as never)} options={["24h", "7d", "30d"]} />}
        />
        <StatCard label="Error rate · 7d" value={pct(o.errorRate)} trend={o.errorTrend} spark={vm.sparks.err} variant="danger" />
        <StatCard label="Unique callers · 7d" value={compactNumber(o.uniqueCallers7d)} trend={o.callersTrend} spark={vm.sparks.callers} />
        <StatCard label="Avg compute · 7d" value={cu(o.avgCU)} trend={o.cuTrend} spark={vm.sparks.cu} />
      </div>

      <CallsOverTime data={vm.callsData} />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <InstructionBars
            data={vm.instructions.map((i) => ({ name: hasIdl ? i.name : i.rawId + "…", calls: i.calls, errorRate: i.errorRate, raw: !hasIdl }))}
            onSelect={(n) => onSelectIx(hasIdl ? n : vm.instructions.find((i) => n.startsWith(i.rawId))?.name ?? n)}
          />
        </div>
        <CallersBar data={vm.callers7d} />
      </div>

      <ErrorRatePerInstruction instructions={vm.instructions} hasIdl={hasIdl} />

      <RecentTxTable recent={recent} hasIdl={hasIdl} onOpenTx={onOpenTx} />
    </div>
  );
}

function ErrorRatePerInstruction({ instructions, hasIdl }: { instructions: Instruction[]; hasIdl: boolean }) {
  return (
    <div className="surface-card overflow-hidden">
      <div className="border-b border-border p-5">
        <div className="eyebrow">Error rate per instruction · 7d</div>
        <div className="mt-1 font-display text-lg font-bold tracking-tight">Where pain is concentrated</div>
      </div>
      <div className="divide-y divide-border">
        {instructions.length === 0 && (
          <div className="px-5 py-10 text-center text-sm text-muted-foreground">No instructions observed yet.</div>
        )}
        {instructions.map((i) => {
          const high = i.errorRate >= 5;
          const trend = Array.from({ length: 14 }, (_, k) => Math.max(0, i.errorRate + Math.sin((k + i.calls) / 1.7) * 1.8));
          return (
            <div key={i.id} className="grid grid-cols-[180px_120px_1fr_120px] items-center gap-6 px-5 py-3">
              <span className={`truncate font-mono text-[12.5px] ${hasIdl ? "" : "text-muted-foreground"}`}>{hasIdl ? i.name : i.rawId + "…"}</span>
              <span className={`font-mono tabular text-[13px] ${high ? "text-destructive" : "text-foreground"}`}>{i.errorRate.toFixed(1)}%</span>
              <Sparkline values={trend} variant={high ? "danger" : "default"} />
              <span className="text-right font-mono tabular text-[12px] text-muted-foreground">{compactNumber(i.calls)} calls</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function RecentTxTable({ recent, hasIdl, onOpenTx }: { recent: Tx[]; hasIdl: boolean; onOpenTx: (t: Tx) => void }) {
  return (
    <div className="surface-card overflow-hidden">
      <div className="flex items-center justify-between border-b border-border p-5">
        <div>
          <div className="eyebrow">Recent transactions · live</div>
          <div className="mt-1 font-display text-lg font-bold tracking-tight">Last 50 invocations</div>
        </div>
        <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-wider text-success">
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-success" />
          </span>
          Streaming
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-[12.5px]">
          <thead className="bg-surface text-left font-mono text-[10.5px] uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-5 py-2.5">Status</th>
              <th className="px-3 py-2.5">Instruction</th>
              <th className="px-3 py-2.5">Caller</th>
              <th className="px-3 py-2.5">Time</th>
              <th className="px-3 py-2.5">Signature</th>
              <th className="px-3 py-2.5" />
            </tr>
          </thead>
          <tbody>
            {recent.length === 0 && (
              <tr><td colSpan={6} className="px-5 py-10 text-center text-muted-foreground">Waiting for transactions…</td></tr>
            )}
            {recent.map((t, i) => (
              <tr
                key={t.sig + t.ix + i}
                onClick={() => onOpenTx(t)}
                className={`group cursor-pointer border-t border-border transition-colors hover:bg-surface ${i === 0 ? "animate-in fade-in slide-in-from-top-1 duration-300" : ""}`}
              >
                <td className="px-5 py-2.5"><StatusPill status={t.status} /></td>
                <td className="px-3 py-2.5">
                  <span className={`font-mono ${hasIdl ? "" : "text-muted-foreground"}`}>{hasIdl ? t.ix : t.rawIx + "…"}</span>
                  {t.errorCode && <span className="ml-2 font-mono text-[11px] text-destructive">{t.errorCode}</span>}
                </td>
                <td className="px-3 py-2.5"><span className="font-mono text-foreground/80">{shortAddr(t.caller, 4, 4)}</span></td>
                <td className="px-3 py-2.5 text-muted-foreground"><RelTime ts={t.ts} /></td>
                <td className="px-3 py-2.5"><span className="font-mono text-foreground/70">{shortAddr(t.sig, 4, 4)}</span></td>
                <td className="px-3 py-2.5 text-right text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100">
                  <ArrowRight className="ml-auto h-3.5 w-3.5" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Skeletons() {
  return (
    <div className="mt-6 space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="surface-card h-[148px] animate-pulse" />
        ))}
      </div>
      <div className="surface-card h-72 animate-pulse" />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="surface-card h-72 animate-pulse lg:col-span-2" />
        <div className="surface-card h-72 animate-pulse" />
      </div>
      <div className="surface-card h-80 animate-pulse" />
    </div>
  );
}

function AlertsTab({
  alerts, onAdd, onRemove, onToggle,
}: {
  alerts: Array<{ id: number; type: string; threshold?: number; scope?: string; webhook: string; enabled: boolean; lastFired?: string }>;
  onAdd: () => void;
  onRemove: (id: number) => void;
  onToggle: (id: number) => void;
}) {
  return (
    <div className="mt-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight">Alerts</h2>
          <p className="mt-1 text-sm text-muted-foreground">Get pinged the moment something breaks.</p>
        </div>
        <button onClick={onAdd} className="inline-flex h-10 items-center gap-1.5 rounded-full bg-primary px-4 text-[13px] font-medium text-primary-foreground hover:brightness-110">
          <Plus className="h-3.5 w-3.5" /> Add alert
        </button>
      </div>

      {alerts.length === 0 ? (
        <div className="surface-card flex flex-col items-center gap-3 py-20 text-center">
          <div className="font-display text-xl font-bold tracking-tight">No alerts yet.</div>
          <p className="max-w-sm text-sm text-muted-foreground">Get notified the moment something breaks.</p>
          <button onClick={onAdd} className="mt-2 inline-flex h-10 items-center gap-1.5 rounded-full bg-foreground px-4 text-[13px] font-medium text-background hover:bg-foreground/90">
            Create your first rule
          </button>
        </div>
      ) : (
        <div className="surface-card divide-y divide-border overflow-hidden">
          {alerts.map((a) => (
            <div key={a.id} className="grid grid-cols-[1fr_auto] gap-4 p-5">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-primary/15 px-2 py-0.5 font-mono text-[10.5px] uppercase tracking-wider text-primary">{a.type}</span>
                  {a.threshold !== undefined && <span className="font-mono text-[12px] text-foreground">≥ {a.threshold}%</span>}
                  {a.scope && a.scope !== "any" && <span className="font-mono text-[12px] text-muted-foreground">scope: {a.scope}</span>}
                </div>
                <div className="font-mono text-[12px] text-muted-foreground">{a.webhook.slice(0, 64)}…</div>
                {a.lastFired && <div className="font-mono text-[11px] text-muted-foreground">Last fired {a.lastFired}</div>}
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => onToggle(a.id)} className={`h-6 w-11 rounded-full p-0.5 transition-colors ${a.enabled ? "bg-primary" : "bg-muted"}`}>
                  <span className={`block h-5 w-5 rounded-full bg-background transition-transform ${a.enabled ? "translate-x-5" : ""}`} />
                </button>
                <button className="rounded-md p-2 text-muted-foreground hover:bg-surface hover:text-foreground" title="Test"><Send className="h-3.5 w-3.5" /></button>
                <button onClick={() => onRemove(a.id)} className="rounded-md p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive" title="Delete">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <DiscordReference />
    </div>
  );
}

function DiscordReference() {
  return (
    <div className="surface-card overflow-hidden">
      <div className="border-b border-border p-5">
        <div className="eyebrow">Discord notification · reference</div>
        <div className="mt-1 font-display text-lg font-bold tracking-tight">What your team will see</div>
      </div>
      <div className="bg-[#313338] p-5 text-[#dcddde]">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <AlertTriangle className="h-4 w-4" />
          </div>
          <div>
            <div className="text-[13px] font-semibold text-white">
              Argus <span className="ml-1 rounded bg-[#5865f2] px-1.5 py-0.5 text-[10px] uppercase">App</span>
              <span className="ml-2 text-[11px] font-normal text-white/50">Today at 03:14</span>
            </div>
            <div className="mt-1 text-[13.5px]">
              ⚠️ <span className="font-semibold text-white">[withdraw] error rate 14% — threshold 5%</span>
              <span className="ml-2 text-white/70">(7 / 50 in 5m)</span>
              <a href="#" onClick={(e) => e.preventDefault()} className="ml-2 text-[#00a8fc] hover:underline">View →</a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Banner({ tone, children, action }: { tone: "info" | "warn"; children: React.ReactNode; action?: React.ReactNode }) {
  const m = tone === "warn" ? "border-warn/30 bg-warn/10 text-warn" : "border-primary/30 bg-primary/10 text-foreground";
  const Icon = tone === "warn" ? AlertTriangle : Info;
  return (
    <div className={`mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3.5 text-[13px] ${m}`}>
      <div className="flex items-center gap-2">
        <Icon className={`h-4 w-4 ${tone === "warn" ? "text-warn" : "text-primary"}`} />
        <span>{children}</span>
      </div>
      {action}
    </div>
  );
}

function StateSwitcher({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const opts = ["live", "loading", "backfilling", "empty", "no-idl", "not-a-program", "closed"];
  return (
    <div className="mb-4 flex items-center gap-2 rounded-md border border-dashed border-border bg-surface/40 px-3 py-2 text-[11px]">
      <span className="font-mono uppercase tracking-wider text-muted-foreground">Demo state →</span>
      <div className="flex flex-wrap gap-1">
        {opts.map((o) => (
          <button
            key={o}
            onClick={() => onChange(o)}
            className={`rounded px-2 py-0.5 font-mono ${value === o ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"}`}
          >
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}

function NotAProgram({ address, network }: { address: string; network: "mainnet" | "devnet" }) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center justify-center px-6 py-32 text-center">
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-destructive/15 text-destructive">
        <AlertTriangle className="h-6 w-6" />
      </span>
      <h1 className="mt-6 font-display text-3xl font-bold tracking-tight">This address is not a deployed program on {network}.</h1>
      <p className="mt-3 text-sm text-muted-foreground">It might be a wallet, a token mint, or a closed account.</p>
      <div className="mt-2"><AddressChip value={address} head={8} tail={8} /></div>
      <div className="mt-8 flex gap-2">
        <a href={`/p/${address}?net=${network === "devnet" ? "mainnet" : "devnet"}`} className="inline-flex h-10 items-center gap-1.5 rounded-full bg-foreground px-4 text-[13px] font-medium text-background">
          Try {network === "devnet" ? "mainnet" : "devnet"}
        </a>
        <a href="/" className="inline-flex h-10 items-center gap-1.5 rounded-full border border-border-strong px-4 text-[13px]">Back to landing</a>
      </div>
    </div>
  );
}
