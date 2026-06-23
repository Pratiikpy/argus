export function NetworkBadge({ network }: { network: "mainnet" | "devnet" }) {
  const isDev = network === "devnet";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[10.5px] uppercase tracking-wider ${
        isDev
          ? "bg-warn/15 text-warn ring-1 ring-warn/30"
          : "bg-success/15 text-success ring-1 ring-success/30"
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${isDev ? "bg-warn" : "bg-success"}`} />
      {network}
    </span>
  );
}

export function StatusPill({ status }: { status: "success" | "failed" | "neutral" | "warn" }) {
  const m = {
    success: { c: "bg-success/15 text-success ring-success/30", l: "Success", dot: "bg-success" },
    failed: { c: "bg-destructive/15 text-destructive ring-destructive/30", l: "Failed", dot: "bg-destructive" },
    neutral: { c: "bg-muted text-muted-foreground ring-border", l: "—", dot: "bg-muted-foreground" },
    warn: { c: "bg-warn/15 text-warn ring-warn/30", l: "Warn", dot: "bg-warn" },
  }[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] ring-1 ${m.c}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${m.dot}`} />
      {m.l}
    </span>
  );
}

export function AuthorityChip({ status }: { status: "owned" | "unclaimed" | "immutable" }) {
  const m = {
    owned: { c: "bg-primary/15 text-primary ring-primary/30", l: "Owned by you" },
    unclaimed: { c: "bg-muted text-muted-foreground ring-border", l: "Unclaimed" },
    immutable: { c: "bg-foreground/10 text-foreground ring-border-strong", l: "Immutable" },
  }[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[10.5px] uppercase tracking-wider ring-1 ${m.c}`}>
      {m.l}
    </span>
  );
}
