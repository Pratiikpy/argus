import { createFileRoute } from "@tanstack/react-router";
import { MarketingNav, MarketingFooter } from "@/components/argus/marketing-chrome";

export const Route = createFileRoute("/manifesto")({
  head: () => ({
    meta: [
      { title: "Manifesto — Argus" },
      { name: "description", content: "Why we built Argus: developers deserve to know what their on-chain code is doing — without writing a single line of monitoring." },
      { property: "og:title", content: "Manifesto — Argus" },
      { property: "og:description", content: "Stop refreshing Solscan. Know what your program is doing." },
    ],
  }),
  component: Manifesto,
});

function Manifesto() {
  return (
    <div className="min-h-screen bg-background">
      <MarketingNav />
      <section className="border-b border-border">
        <div className="mx-auto max-w-[920px] px-6 py-24">
          <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
            Manifesto · v1.0
          </div>
          <h1 className="mt-6 font-display text-[clamp(48px,7vw,96px)] font-bold leading-[0.95] tracking-tight">
            On-chain code <br /> deserves <span className="text-primary">eyes.</span>
          </h1>

          <div className="mt-16 space-y-10 text-[17px] leading-relaxed text-foreground/85">
            <p>
              Every other piece of software in 2026 is observed. Web apps, mobile apps, internal
              dashboards — they all ship with metrics, traces, and an on-call rotation that gets
              paged the second something breaks. Solana programs ship blind.
            </p>
            <p>
              The current state of the art is: a developer refreshes a block explorer in the morning,
              squints at hex error codes, and finds out about a failure from an angry user in a
              Discord channel two hours later. We think that is absurd.
            </p>
            <p>
              Argus is a single bet: <span className="text-primary font-medium">monitoring should
              be a thirty-second decision, not a quarter-long project.</span> Paste an address. Read
              a dashboard. Get a webhook when something breaks. That’s the whole product.
            </p>
            <p>
              We will not ship features that require an SDK, a sidecar, or a Solana RPC of your own.
              We will not ask you to sign a transaction to view your own data. We will not sell your
              callers’ wallet activity. If we ever do, we’ve failed.
            </p>
            <p>
              The watchman has a hundred eyes for a reason. Sleep well.
            </p>
          </div>

          <div className="mt-20 border-t border-border pt-8 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
            — The Argus team · Open source · MIT
          </div>
        </div>
      </section>
      <MarketingFooter />
    </div>
  );
}
