import { ArrowDown, ArrowUp } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

export function StatCard({
  label,
  value,
  trend,
  spark,
  variant = "default",
  right,
}: {
  label: string;
  value: ReactNode;
  trend?: number;
  spark?: number[];
  variant?: "default" | "danger";
  right?: ReactNode;
}) {
  const positive = (trend ?? 0) >= 0;
  return (
    <div className="surface-card relative flex flex-col gap-4 p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="eyebrow">{label}</div>
        {right}
      </div>
      <div className="flex items-end justify-between gap-4">
        <div
          className={`font-display tabular text-[40px] font-bold leading-none tracking-tight ${
            variant === "danger" ? "text-destructive" : "text-foreground"
          }`}
        >
          {value}
        </div>
        {typeof trend === "number" && (
          <div
            className={`inline-flex items-center gap-1 font-mono text-[11px] tabular ${
              positive ? "text-success" : "text-destructive"
            }`}
          >
            {positive ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
            {Math.abs(trend).toFixed(1)}%
          </div>
        )}
      </div>
      {spark ? <Sparkline values={spark} variant={variant} /> : null}
    </div>
  );
}

export function Sparkline({
  values,
  variant = "default",
  height = 32,
}: {
  values: number[];
  variant?: "default" | "danger";
  height?: number;
}) {
  // Render only on the client — sparkline values can drift between SSR module
  // cache and client bundle in dev, producing harmless but noisy hydration warnings.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted || !values.length) return <div style={{ height }} />;
  const w = 120;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const step = w / (values.length - 1);
  const pts = values
    .map((v, i) => `${i * step},${height - ((v - min) / range) * (height - 4) - 2}`)
    .join(" ");
  const color = variant === "danger" ? "var(--color-destructive)" : "var(--color-primary)";
  return (
    <svg viewBox={`0 0 ${w} ${height}`} className="h-8 w-full" preserveAspectRatio="none">
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.5" />
    </svg>
  );
}
