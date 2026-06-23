import { useMemo, useState } from "react";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, Cell,
} from "recharts";

const TOOLTIP_STYLE = {
  background: "var(--color-popover)",
  border: "1px solid var(--color-border)",
  borderRadius: 8,
  fontSize: 12,
  color: "var(--color-popover-foreground)",
  padding: "8px 10px",
};

export function CallsOverTime({ data }: { data: { t: string; success: number; failed: number }[] }) {
  const [range, setRange] = useState<"24h" | "7d" | "30d">("30d");
  const filtered = useMemo(() => {
    if (range === "24h") return data.slice(-1);
    if (range === "7d") return data.slice(-7);
    return data;
  }, [data, range]);
  return (
    <div className="surface-card p-5">
      <div className="flex items-center justify-between">
        <div>
          <div className="eyebrow">Calls over time</div>
          <div className="mt-1 font-display text-lg font-bold tracking-tight">Success vs failed</div>
        </div>
        <Toggle value={range} onChange={(v) => setRange(v as never)} options={["24h", "7d", "30d"]} />
      </div>
      <div className="mt-4 h-64">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={filtered} margin={{ left: -20, right: 8, top: 8, bottom: 0 }}>
            <defs>
              <linearGradient id="g-success" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--color-primary)" stopOpacity={0.35} />
                <stop offset="100%" stopColor="var(--color-primary)" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="g-failed" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--color-destructive)" stopOpacity={0.35} />
                <stop offset="100%" stopColor="var(--color-destructive)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="var(--color-border)" strokeDasharray="2 4" vertical={false} />
            <XAxis dataKey="t" stroke="var(--color-muted-foreground)" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
            <YAxis stroke="var(--color-muted-foreground)" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
            <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ stroke: "var(--color-border-strong)" }} />
            <Area type="monotone" dataKey="success" stroke="var(--color-primary)" fill="url(#g-success)" strokeWidth={1.5} stackId="a" />
            <Area type="monotone" dataKey="failed" stroke="var(--color-destructive)" fill="url(#g-failed)" strokeWidth={1.5} stackId="a" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <Legend items={[
        { c: "var(--color-primary)", l: "Success" },
        { c: "var(--color-destructive)", l: "Failed" },
      ]} />
    </div>
  );
}

export function InstructionBars({
  data,
  onSelect,
}: {
  data: { name: string; calls: number; errorRate: number; raw?: boolean }[];
  onSelect?: (name: string) => void;
}) {
  return (
    <div className="surface-card p-5">
      <div className="eyebrow">Instruction distribution</div>
      <div className="mt-1 font-display text-lg font-bold tracking-tight">By call volume · last 30d</div>
      <div className="mt-6 space-y-3">
        {data.map((d) => {
          const max = Math.max(...data.map((x) => x.calls));
          const w = (d.calls / max) * 100;
          const high = d.errorRate >= 5;
          return (
            <button
              key={d.name}
              onClick={() => onSelect?.(d.name)}
              className="group grid w-full grid-cols-[140px_1fr_120px] items-center gap-4 rounded-md py-1 text-left transition-colors hover:bg-surface"
            >
              <span className={`truncate font-mono text-[12.5px] ${d.raw ? "text-muted-foreground" : "text-foreground"}`}>{d.name}</span>
              <span className="relative block h-5 overflow-hidden rounded-sm bg-surface-2">
                <span
                  className="absolute inset-y-0 left-0 transition-all group-hover:brightness-110"
                  style={{ width: `${w}%`, background: high ? "var(--color-destructive)" : "var(--color-primary)" }}
                />
              </span>
              <span className="flex items-center justify-end gap-3">
                <span className="font-mono tabular text-[12px] text-muted-foreground">{compact(d.calls)}</span>
                <span className={`font-mono tabular text-[12px] ${high ? "text-destructive" : "text-muted-foreground"}`}>{d.errorRate.toFixed(1)}%</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function CallersBar({ data }: { data: { d: string; callers: number }[] }) {
  return (
    <div className="surface-card p-5">
      <div className="eyebrow">Unique callers · 7d</div>
      <div className="mt-1 font-display text-lg font-bold tracking-tight">Distinct wallets per day</div>
      <div className="mt-4 h-48">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ left: -20, right: 8, top: 8, bottom: 0 }}>
            <CartesianGrid stroke="var(--color-border)" strokeDasharray="2 4" vertical={false} />
            <XAxis dataKey="d" stroke="var(--color-muted-foreground)" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
            <YAxis stroke="var(--color-muted-foreground)" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
            <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: "var(--color-surface)" }} />
            <Bar dataKey="callers" radius={[2, 2, 0, 0]}>
              {data.map((_, i) => <Cell key={i} fill="var(--color-primary)" />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function Toggle({
  value, onChange, options,
}: { value: string; onChange: (v: string) => void; options: string[] }) {
  return (
    <div className="inline-flex items-center rounded-full border border-border bg-surface p-0.5 font-mono text-[10.5px] uppercase tracking-wider">
      {options.map((o) => (
        <button
          key={o}
          onClick={() => onChange(o)}
          className={`rounded-full px-3 py-1 transition-colors ${value === o ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"}`}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

function Legend({ items }: { items: { c: string; l: string }[] }) {
  return (
    <div className="mt-3 flex items-center gap-4 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
      {items.map((i) => (
        <span key={i.l} className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2 w-2 rounded-sm" style={{ background: i.c }} />
          {i.l}
        </span>
      ))}
    </div>
  );
}

function compact(n: number) {
  if (n >= 1000) return (n / 1000).toFixed(n >= 10000 ? 1 : 2) + "K";
  return String(n);
}
