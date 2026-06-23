import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { ArrowRight, Bell, Zap, Users, Eye, Loader2 } from "lucide-react";
import { MarketingNav, MarketingFooter } from "@/components/argus/marketing-chrome";
import { isLikelySolanaAddress } from "@/lib/format";
import { DEMO_ADDRESS } from "@/lib/demo-data";
import { AddressChip } from "@/components/argus/address-chip";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Argus — Monitoring for Solana programs, in 30 seconds" },
      {
        name: "description",
        content: "Paste your program address and instantly get a live dashboard, error-rate breakdowns, and Discord alerts. No DevOps. No agents.",
      },
      { property: "og:title", content: "Argus — Monitoring for Solana programs" },
      { property: "og:description", content: "Stop refreshing Solscan. Know what your program is doing." },
    ],
  }),
  component: Landing,
});

function Landing() {
  return (
    <div className="min-h-screen bg-background">
      <MarketingNav />
      <Hero />
      <Benefits />
      <HowItWorks />
      <ExampleDashboards />
      <CTA />
      <MarketingFooter />
    </div>
  );
}

function Hero() {
  const navigate = useNavigate();
  const [value, setValue] = useState("");
  const [network, setNetwork] = useState<"mainnet" | "devnet">("devnet");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function submit(e: FormEvent) {
    e.preventDefault();
    const v = value.trim() || DEMO_ADDRESS;
    if (!isLikelySolanaAddress(v)) {
      setError("That doesn't look like a Solana address.");
      return;
    }
    setError(null);
    setSubmitting(true);
    setTimeout(() => {
      navigate({ to: "/p/$address", params: { address: v }, search: { net: network } as never });
    }, 500);
  }

  return (
    <section className="border-b border-border">
      <div className="mx-auto max-w-[1280px] px-6 pt-20 pb-24 md:pt-28 md:pb-32">
        <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
          <span className="mr-3 inline-block h-1.5 w-1.5 -translate-y-[2px] rounded-full bg-primary align-middle" />
          Monitoring · v1.0 · live
        </div>
        <h1 className="mt-6 max-w-[18ch] font-display text-[clamp(56px,9vw,128px)] font-bold leading-[0.92] tracking-tight">
          Know what your program <span className="text-primary">is doing.</span>
        </h1>
        <p className="mt-8 max-w-2xl text-[17px] leading-relaxed text-muted-foreground">
          Argus is hosted, zero-configuration monitoring for Solana programs. Paste a deployed
          program address and get a live dashboard, instruction-level error breakdowns, and
          Discord alerts — in thirty seconds. No agents. No SDK. No login required to view.
        </p>

        <form onSubmit={submit} className="mt-12 max-w-3xl">
          <div className="flex items-center gap-2 rounded-full border border-border-strong bg-surface p-1.5 transition-colors focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/15">
            <div className="flex items-center gap-1 rounded-full bg-background p-1">
              {(["mainnet", "devnet"] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setNetwork(n)}
                  className={`rounded-full px-3 py-1.5 font-mono text-[10.5px] uppercase tracking-wider transition-colors ${
                    network === n ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
            <input
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Enter your program address — e.g. 9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin"
              className="flex-1 bg-transparent px-3 font-mono text-[13px] text-foreground placeholder:text-muted-foreground/70 focus:outline-none"
              spellCheck={false}
            />
            <button
              type="submit"
              disabled={submitting}
              className="group inline-flex h-11 items-center gap-1.5 rounded-full bg-foreground px-5 text-[13px] font-medium text-background transition-colors hover:bg-foreground/90 disabled:opacity-70"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Monitor"}
              {!submitting && (
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              )}
            </button>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3 px-2 text-[12px] text-muted-foreground">
            {error ? (
              <span className="text-destructive">{error}</span>
            ) : (
              <>
                <span>Try the demo:</span>
                <button
                  type="button"
                  onClick={() => setValue(DEMO_ADDRESS)}
                  className="font-mono text-foreground/80 hover:text-primary"
                >
                  {DEMO_ADDRESS.slice(0, 8)}…{DEMO_ADDRESS.slice(-6)}
                </button>
                <span className="text-foreground/30">·</span>
                <span>Read-only. No wallet needed to view.</span>
              </>
            )}
          </div>
        </form>
      </div>
    </section>
  );
}

const BENEFITS = [
  { icon: Eye, t: "Instruction analytics", d: "Per-instruction call volume, error rate, and compute units. Drill into any failure in two clicks." },
  { icon: Bell, t: "Real-time alerts", d: "Discord webhooks fire the moment error rate or call volume crosses your threshold." },
  { icon: Users, t: "Caller trends", d: "Unique wallets per day, top callers, fee payers. Spot a spike before your users do." },
  { icon: Zap, t: "Zero setup", d: "Paste an address and you’re done. No agents, no SDK install, no Solana RPC to configure." },
];

function Benefits() {
  return (
    <section className="border-b border-border">
      <div className="mx-auto max-w-[1280px] px-6 py-24">
        <div className="grid gap-10 md:grid-cols-[200px_1fr]">
          <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
            <div>01</div>
            <div className="mt-1">/ Features</div>
          </div>
          <div>
            <h2 className="font-display text-[clamp(36px,5vw,64px)] font-bold leading-[0.95] tracking-tight">
              Everything an on-call <br /> engineer needs at 3am.
            </h2>
            <div className="mt-12 grid gap-px overflow-hidden rounded-lg border border-border bg-border md:grid-cols-2">
              {BENEFITS.map((b) => (
                <div key={b.t} className="bg-card p-7">
                  <b.icon className="h-5 w-5 text-primary" />
                  <h3 className="mt-5 font-display text-xl font-bold tracking-tight">{b.t}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{b.d}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const STEPS = [
  { n: "01", t: "Paste an address", d: "Drop in your deployed program address. We resolve the IDL automatically if it exists." },
  { n: "02", t: "Read the dashboard", d: "Calls, errors, callers, compute units — live. No login needed to view." },
  { n: "03", t: "Connect a wallet", d: "Prove ownership with your upgrade authority (read-only) to configure alerts." },
];

function HowItWorks() {
  return (
    <section className="border-b border-border">
      <div className="mx-auto max-w-[1280px] px-6 py-24">
        <div className="grid gap-10 md:grid-cols-[200px_1fr]">
          <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
            <div>02</div>
            <div className="mt-1">/ How it works</div>
          </div>
          <div>
            <h2 className="font-display text-[clamp(36px,5vw,64px)] font-bold leading-[0.95] tracking-tight">
              Three steps. <br /> Then it just <span className="text-primary">watches.</span>
            </h2>
            <div className="mt-12 grid gap-px bg-border md:grid-cols-3">
              {STEPS.map((s) => (
                <div key={s.n} className="bg-card p-7">
                  <div className="font-mono text-[11px] uppercase tracking-wider text-primary">{s.n}</div>
                  <h3 className="mt-4 font-display text-xl font-bold tracking-tight">{s.t}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.d}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const EXAMPLES = [
  { name: "Lend Protocol", net: "devnet" as const, calls: "98.4K", err: "3.1%" },
  { name: "Margin DEX", net: "mainnet" as const, calls: "412K", err: "0.8%" },
  { name: "NFT Mint v3", net: "mainnet" as const, calls: "2.1M", err: "0.2%" },
];

function ExampleDashboards() {
  return (
    <section className="border-b border-border bg-surface">
      <div className="mx-auto max-w-[1280px] px-6 py-24">
        <div className="grid gap-10 md:grid-cols-[200px_1fr]">
          <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
            <div>03</div>
            <div className="mt-1">/ Live demos</div>
          </div>
          <div>
            <h2 className="font-display text-[clamp(36px,5vw,64px)] font-bold leading-[0.95] tracking-tight">
              See a populated dashboard, <br /> no address required.
            </h2>
            <div className="mt-12 grid gap-4 md:grid-cols-3">
              {EXAMPLES.map((e) => (
                <Link
                  key={e.name}
                  to="/p/$address"
                  params={{ address: DEMO_ADDRESS }}
                  className="surface-card group flex flex-col gap-5 p-5 transition-colors hover:border-border-strong"
                >
                  <div className="flex items-center justify-between">
                    <AddressChip value={DEMO_ADDRESS} />
                    <span className={`font-mono text-[10.5px] uppercase tracking-wider ${e.net === "devnet" ? "text-warn" : "text-success"}`}>
                      {e.net}
                    </span>
                  </div>
                  <div className="font-display text-2xl font-bold tracking-tight">{e.name}</div>
                  <div className="grid grid-cols-2 gap-4 border-t border-border pt-4">
                    <div>
                      <div className="eyebrow">Calls 30d</div>
                      <div className="font-display tabular text-xl font-bold">{e.calls}</div>
                    </div>
                    <div>
                      <div className="eyebrow">Error rate</div>
                      <div className="font-display tabular text-xl font-bold">{e.err}</div>
                    </div>
                  </div>
                  <div className="mt-2 inline-flex items-center gap-1 text-[12px] text-primary opacity-0 transition-opacity group-hover:opacity-100">
                    Open dashboard <ArrowRight className="h-3 w-3" />
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function CTA() {
  return (
    <section className="border-b border-border">
      <div className="mx-auto max-w-[1280px] px-6 py-32 text-center">
        <div className="eyebrow">Pricing starts at $0</div>
        <h2 className="mx-auto mt-6 max-w-[18ch] font-display text-[clamp(48px,7vw,96px)] font-bold leading-[0.95] tracking-tight">
          Stop refreshing <span className="text-primary">Solscan.</span>
        </h2>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <Link
            to="/p/$address"
            params={{ address: DEMO_ADDRESS }}
            className="group inline-flex h-12 items-center gap-1.5 rounded-full bg-foreground px-6 text-[14px] font-medium text-background transition-colors hover:bg-foreground/90"
          >
            Open the demo dashboard
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
          <Link
            to="/pricing"
            className="inline-flex h-12 items-center gap-1.5 rounded-full border border-border-strong bg-background px-6 text-[14px] text-foreground transition-colors hover:bg-surface"
          >
            See pricing
          </Link>
        </div>
      </div>
    </section>
  );
}
