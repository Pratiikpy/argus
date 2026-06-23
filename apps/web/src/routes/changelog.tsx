import { createFileRoute, Link } from "@tanstack/react-router";
import { MarketingNav, MarketingFooter } from "@/components/argus/marketing-chrome";
import { DEMO_ADDRESS } from "@/lib/demo-data";

export const Route = createFileRoute("/changelog")({
  head: () => ({
    meta: [
      { title: "Changelog — Argus" },
      { name: "description", content: "Shipped updates to Argus monitoring." },
    ],
  }),
  component: Changelog,
});

type Entry = {
  date: string;
  version: string;
  tag: "feature" | "fix" | "infra";
  title: string;
  body: string;
};

const ENTRIES: Entry[] = [
  {
    date: "2026-06-18",
    version: "1.4.0",
    tag: "feature",
    title: "Instruction-level compute unit histograms",
    body: "Every instruction now has a CU distribution chart. Spot the p99 outliers that are quietly burning your priority fees.",
  },
  {
    date: "2026-06-09",
    version: "1.3.2",
    tag: "fix",
    title: "Discord webhook retries with exponential backoff",
    body: "Webhook deliveries now retry up to 5 times across 90 seconds. No more silent drops during Discord's 502 spikes.",
  },
  {
    date: "2026-05-27",
    version: "1.3.0",
    tag: "feature",
    title: "Anchor IDL auto-resolution",
    body: "We resolve on-chain Anchor IDLs at dashboard load, so instruction names show up without uploading anything.",
  },
  {
    date: "2026-05-12",
    version: "1.2.1",
    tag: "infra",
    title: "Geth-style backfill from genesis-of-program",
    body: "New programs backfill 7d of history in ~40 seconds instead of 6 minutes. Backed by a parallel slot fetcher.",
  },
  {
    date: "2026-04-30",
    version: "1.2.0",
    tag: "feature",
    title: "Unique-callers panel + top-N table",
    body: "Daily uniques, top 20 fee payers, and a CSV export. Useful for growth dashboards and airdrop sybil checks.",
  },
];

const TAG_STYLES: Record<Entry["tag"], string> = {
  feature: "bg-primary/15 text-primary",
  fix: "bg-warn/15 text-warn",
  infra: "bg-muted text-muted-foreground",
};

function Changelog() {
  return (
    <div className="min-h-screen bg-background">
      <MarketingNav />
      <section className="border-b border-border">
        <div className="mx-auto max-w-[1080px] px-6 pt-20 pb-12">
          <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
            / Changelog
          </div>
          <h1 className="mt-6 font-display text-[clamp(48px,7vw,88px)] font-bold leading-[0.92] tracking-tight">
            What we <span className="text-primary">shipped.</span>
          </h1>
          <p className="mt-6 max-w-2xl text-[16px] leading-relaxed text-muted-foreground">
            Weekly-ish. Honest about regressions. Every entry is what we shipped to production,
            not what we planned.
          </p>
        </div>
      </section>

      <section>
        <div className="mx-auto max-w-[1080px] px-6 py-16">
          <ol className="relative border-l border-border">
            {ENTRIES.map((e) => (
              <li key={e.version} className="relative pl-8 pb-12 last:pb-0">
                <span className="absolute -left-[7px] top-1 h-3 w-3 rounded-full border-2 border-background bg-primary" />
                <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  <span>{e.date}</span>
                  <span className="text-foreground/30">·</span>
                  <span className="text-foreground">v{e.version}</span>
                  <span className={`rounded-full px-2 py-0.5 ${TAG_STYLES[e.tag]}`}>{e.tag}</span>
                </div>
                <h3 className="mt-3 font-display text-2xl font-bold tracking-tight">{e.title}</h3>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">{e.body}</p>
              </li>
            ))}
          </ol>

          <div className="mt-16 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-surface p-6">
            <div>
              <div className="font-display text-xl font-bold">Subscribe to release notes</div>
              <div className="text-sm text-muted-foreground">RSS, email, or in your dashboard.</div>
            </div>
            <Link
              to="/p/$address"
              params={{ address: DEMO_ADDRESS }}
              className="inline-flex h-10 items-center rounded-full bg-foreground px-5 text-[13px] font-medium text-background hover:bg-foreground/90"
            >
              Open dashboard
            </Link>
          </div>
        </div>
      </section>

      <MarketingFooter />
    </div>
  );
}
