import { createFileRoute, Link } from "@tanstack/react-router";
import { MarketingNav, MarketingFooter } from "@/components/argus/marketing-chrome";
import { Book, Terminal, Webhook, ShieldCheck, ArrowRight } from "lucide-react";

export const Route = createFileRoute("/docs")({
  head: () => ({
    meta: [
      { title: "Docs — Argus" },
      { name: "description", content: "Argus documentation: getting started, alerts, webhooks, and API." },
    ],
  }),
  component: Docs,
});

const SECTIONS = [
  {
    icon: Book,
    eyebrow: "Start here",
    title: "Quickstart",
    body: "Paste a program address. Read a dashboard. The five-minute version.",
    items: ["Supported networks", "Resolving an IDL", "Reading the overview"],
  },
  {
    icon: Webhook,
    eyebrow: "Alerts",
    title: "Discord & webhooks",
    body: "Configure thresholds, payload shape, retry semantics, and signature verification.",
    items: ["Webhook payload schema", "Signing & verification", "Rate limits"],
  },
  {
    icon: Terminal,
    eyebrow: "API",
    title: "REST & streaming",
    body: "Pull metrics into Grafana, Prometheus, or your own dashboards.",
    items: ["Auth tokens", "GET /v1/programs/:address/metrics", "SSE stream"],
  },
  {
    icon: ShieldCheck,
    eyebrow: "Security",
    title: "Ownership proofs",
    body: "How Argus verifies the upgrade authority without ever asking for a transaction signature.",
    items: ["Read-only signing", "Multi-sig authorities", "Revoking access"],
  },
];

function Docs() {
  return (
    <div className="min-h-screen bg-background">
      <MarketingNav />

      <section className="border-b border-border">
        <div className="mx-auto max-w-[1280px] px-6 pt-20 pb-12">
          <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
            / Docs
          </div>
          <h1 className="mt-6 max-w-[20ch] font-display text-[clamp(48px,7vw,88px)] font-bold leading-[0.92] tracking-tight">
            Everything Argus does, <span className="text-primary">documented.</span>
          </h1>
          <p className="mt-6 max-w-2xl text-[16px] leading-relaxed text-muted-foreground">
            Short pages. Real examples. Copy-pasteable. If something here is wrong, open an issue —
            we treat docs bugs like product bugs.
          </p>
        </div>
      </section>

      <section className="border-b border-border">
        <div className="mx-auto max-w-[1280px] px-6 py-16">
          <div className="grid gap-px overflow-hidden rounded-2xl border border-border bg-border md:grid-cols-2">
            {SECTIONS.map((s) => (
              <div key={s.title} className="bg-card p-8">
                <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  <s.icon className="h-3.5 w-3.5 text-primary" />
                  {s.eyebrow}
                </div>
                <h2 className="mt-4 font-display text-2xl font-bold tracking-tight">{s.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.body}</p>
                <ul className="mt-5 space-y-2 border-t border-border pt-4">
                  {s.items.map((i) => (
                    <li key={i}>
                      <a
                        href="#"
                        className="group inline-flex items-center gap-2 text-sm text-foreground/80 hover:text-primary"
                      >
                        <span className="font-mono text-[10px] text-muted-foreground">→</span>
                        {i}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-b border-border bg-surface">
        <div className="mx-auto max-w-[1280px] px-6 py-16">
          <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
            / Webhook payload
          </div>
          <h2 className="mt-4 font-display text-3xl font-bold tracking-tight">A real alert</h2>
          <pre className="mt-6 overflow-x-auto rounded-xl border border-border bg-background p-6 font-mono text-[12.5px] leading-relaxed text-foreground">
{`{
  "alert_id":     "alr_8KdJ2",
  "program":      "9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin",
  "network":      "mainnet",
  "rule":         "error_rate > 5% over 5m",
  "instruction":  "deposit",
  "observed":     0.087,
  "threshold":    0.05,
  "window_start": "2026-06-22T17:42:00Z",
  "window_end":   "2026-06-22T17:47:00Z",
  "sample_tx":    "5Vt8…m2QF",
  "dashboard":    "https://argus.dev/p/9xQe…VFin"
}`}
          </pre>
        </div>
      </section>

      <section>
        <div className="mx-auto max-w-[1280px] px-6 py-20 text-center">
          <h2 className="font-display text-3xl font-bold tracking-tight">Still stuck?</h2>
          <p className="mt-3 text-muted-foreground">We answer in Discord faster than in email. Both work.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <a
              href="#"
              className="group inline-flex h-11 items-center gap-1.5 rounded-full bg-foreground px-5 text-[13px] font-medium text-background hover:bg-foreground/90"
            >
              Join Discord
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </a>
            <Link
              to="/changelog"
              className="inline-flex h-11 items-center rounded-full border border-border-strong bg-background px-5 text-[13px] text-foreground hover:bg-surface"
            >
              See changelog
            </Link>
          </div>
        </div>
      </section>

      <MarketingFooter />
    </div>
  );
}
