import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, ArrowRight } from "lucide-react";
import { MarketingNav, MarketingFooter } from "@/components/argus/marketing-chrome";

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      { title: "Pricing — Argus" },
      { name: "description", content: "Free to view any dashboard. Paid tiers unlock more programs, longer retention, and alert channels." },
      { property: "og:title", content: "Pricing — Argus" },
      { property: "og:description", content: "Free, Builder, Team, Enterprise — start at $0." },
    ],
  }),
  component: Pricing,
});

const TIERS = [
  {
    name: "Free",
    price: "$0",
    period: "forever",
    blurb: "Try it. View any dashboard with no account.",
    features: ["1 program", "30-day retention", "Discord alerts", "3 alert rules", "Community support"],
    cta: "Open dashboard",
  },
  {
    name: "Builder",
    price: "$9",
    period: "/ month",
    blurb: "For solo developers shipping one or two programs.",
    features: ["5 programs", "90-day retention", "Discord + Email alerts", "Unlimited rules", "Email support"],
    cta: "Start Builder",
    featured: true,
  },
  {
    name: "Team",
    price: "$29",
    period: "/ month",
    blurb: "For on-call engineering teams behind a real protocol.",
    features: ["20 programs", "180-day retention", "All channels", "5-seat workspace", "API access"],
    cta: "Start Team",
  },
  {
    name: "Enterprise",
    price: "Custom",
    period: "",
    blurb: "Audit firms and protocols at scale.",
    features: ["Unlimited programs", "Custom retention", "SSO + audit log", "Dedicated support", "Custom SLAs"],
    cta: "Contact sales",
  },
];

function Pricing() {
  return (
    <div className="min-h-screen bg-background">
      <MarketingNav />
      <section className="border-b border-border">
        <div className="mx-auto max-w-[1280px] px-6 py-24">
          <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
            Pricing · 2026
          </div>
          <h1 className="mt-6 max-w-[20ch] font-display text-[clamp(56px,8vw,112px)] font-bold leading-[0.92] tracking-tight">
            Free to watch. <br />
            <span className="text-primary">Pay to be told.</span>
          </h1>
          <p className="mt-8 max-w-2xl text-[16px] leading-relaxed text-muted-foreground">
            Viewing any program’s dashboard is always free and needs no account. Paid plans add
            more programs, longer retention, more alert channels, and team workspaces.
          </p>

          <div className="mt-16 grid gap-4 lg:grid-cols-4 md:grid-cols-2">
            {TIERS.map((t) => (
              <div
                key={t.name}
                className={`relative flex flex-col gap-6 rounded-xl border p-6 ${
                  t.featured ? "border-foreground bg-foreground text-background" : "border-border bg-card"
                }`}
              >
                {t.featured && (
                  <span className="absolute -top-2 left-6 rounded-full bg-primary px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-primary-foreground">
                    Most picked
                  </span>
                )}
                <div>
                  <div className={`font-mono text-[11px] uppercase tracking-wider ${t.featured ? "text-background/60" : "text-muted-foreground"}`}>
                    {t.name}
                  </div>
                  <div className="mt-3 flex items-baseline gap-1">
                    <span className="font-display text-5xl font-bold tracking-tight">{t.price}</span>
                    <span className={`text-sm ${t.featured ? "text-background/70" : "text-muted-foreground"}`}>{t.period}</span>
                  </div>
                  <p className={`mt-3 text-sm ${t.featured ? "text-background/80" : "text-muted-foreground"}`}>{t.blurb}</p>
                </div>
                <ul className="flex flex-1 flex-col gap-2.5 text-sm">
                  {t.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className={`mt-0.5 h-4 w-4 shrink-0 ${t.featured ? "text-primary-foreground" : "text-primary"}`} />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  to="/p/$address"
                  params={{ address: "9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin" }}
                  className={`group inline-flex h-10 items-center justify-between rounded-full px-4 text-[13px] font-medium transition-colors ${
                    t.featured
                      ? "bg-background text-foreground hover:bg-background/90"
                      : "bg-foreground text-background hover:bg-foreground/90"
                  }`}
                >
                  {t.cta}
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>
            ))}
          </div>

          <p className="mt-10 max-w-3xl font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
            All plans · Read-only RPC · No signing required · You can leave at any time.
          </p>
        </div>
      </section>
      <MarketingFooter />
    </div>
  );
}
