import { createFileRoute } from "@tanstack/react-router";
import { ArrowRight, Download, Check, X } from "lucide-react";
import { MarketingNav, MarketingFooter } from "@/components/argus/marketing-chrome";
import { SectionHeader } from "@/components/argus/section-header";
import { ArgusLogo, ArgusMark } from "@/components/argus/logo";
import { AddressChip } from "@/components/argus/address-chip";
import { NetworkBadge, StatusPill, AuthorityChip } from "@/components/argus/badges";
import { StatCard } from "@/components/argus/stat-card";
import { SPARK_TOTAL } from "@/lib/demo-data";
import { DEMO_ADDRESS } from "@/lib/demo-data";

export const Route = createFileRoute("/brand-kit")({
  head: () => ({
    meta: [
      { title: "Brand kit — Argus" },
      { name: "description", content: "Identity system for Argus: wordmark, mark, palette, type, motif, voice, and components." },
      { property: "og:title", content: "Brand kit — Argus" },
      { property: "og:description", content: "An identity system for the watchman of Solana programs." },
    ],
  }),
  component: BrandKit,
});

function BrandKit() {
  return (
    <div className="min-h-screen bg-background">
      <MarketingNav />
      <Header />
      <div className="mx-auto max-w-[1280px] space-y-24 px-6 py-24">
        <LogoSection />
        <PaletteSection />
        <TypeSection />
        <MotifSection />
        <VoiceSection />
        <ComponentsSection />
        <DownloadsSection />
      </div>
      <MarketingFooter />
    </div>
  );
}

function Header() {
  return (
    <section className="border-b border-border">
      <div className="mx-auto max-w-[1280px] px-6 pt-16 pb-20">
        <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
          <div className="inline-flex items-center gap-2">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-primary" />
            Brand kit · v1.0
          </div>
          <div>2026 · Watched by design</div>
        </div>
        <div className="mt-8 hairline" />
        <div className="mt-14 font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
          Argus / Identity system
        </div>
        <h1 className="mt-6 font-display text-[clamp(72px,12vw,176px)] font-bold leading-[0.88] tracking-tight">
          The brand kit for <br />
          <span className="text-primary">argus.</span>
        </h1>
        <p className="mt-10 max-w-2xl text-[16px] leading-relaxed text-muted-foreground">
          An identity system for the watchman of Solana programs. Wordmark, mark, palette, type,
          motif, voice, components, and downloadable base assets. Built for the dashboard, the
          terminal, and the on-call engineer reading it at 3am.
        </p>
        <div className="mt-12 flex flex-wrap items-center gap-4 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
          <span>Argus</span>
          <span className="text-foreground/30">/</span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3.5 w-9 rounded-sm bg-foreground" />
            <span className="inline-block h-3.5 w-3.5 rounded-sm bg-foreground" />
            <span className="inline-block h-3.5 w-14 rounded-sm bg-foreground" />
          </span>
          <span className="text-foreground/30">/</span>
          <span>Watched by default</span>
        </div>
      </div>
    </section>
  );
}

function LogoSection() {
  return (
    <SectionHeader
      number="01"
      eyebrow="Logo and mark"
      title={<>The mark is an aperture. <br />The wordmark is a sentence.</>}
      lede={<>An open eye drawn as concentric rings around a solid pupil. It reads as a lens, a target, a radar — and as the unblinking watchman the product is named for. The trailing period in the wordmark is part of the name; it is a closed statement, not a tagline.</>}
    >
      <div className="grid gap-6 md:grid-cols-2">
        <Showcase label="Mark · primary">
          <ArgusMark size={160} className="text-foreground" />
        </Showcase>
        <Showcase label="Wordmark · primary">
          <span className="font-display text-[88px] font-bold leading-none tracking-tight">
            argus<span className="text-primary">.</span>
          </span>
        </Showcase>
        <Showcase label="Lockup · horizontal">
          <span className="inline-flex items-center gap-4">
            <ArgusMark size={56} className="text-foreground" />
            <span className="font-display text-[56px] font-bold leading-none tracking-tight">
              argus<span className="text-primary">.</span>
            </span>
          </span>
        </Showcase>
        <Showcase label="Lockup · on accent" tone="accent">
          <span className="inline-flex items-center gap-4 text-primary-foreground">
            <ArgusMark size={56} />
            <span className="font-display text-[56px] font-bold leading-none tracking-tight">
              argus<span className="text-background">.</span>
            </span>
          </span>
        </Showcase>
      </div>

      <div className="mt-12 grid gap-6 md:grid-cols-2">
        <DoCard label="Do" ok>
          <ArgusLogo />
          <p className="mt-3 text-sm text-muted-foreground">Preserve the period. It’s part of the name.</p>
        </DoCard>
        <DoCard label="Don't">
          <span className="font-display text-2xl font-bold tracking-tight opacity-60">argus</span>
          <p className="mt-3 text-sm text-muted-foreground">Don’t strip the period or stretch the wordmark.</p>
        </DoCard>
      </div>
    </SectionHeader>
  );
}

const SWATCHES = [
  { name: "Foreground", hex: "#202028", token: "--foreground", oklch: "0.16 0.01 270" },
  { name: "Background", hex: "#FBFBFB", token: "--background", oklch: "0.99 0 0" },
  { name: "Surface", hex: "#F2F2F2", token: "--surface", oklch: "0.97 0 0" },
  { name: "Border", hex: "#E0E0E0", token: "--border", oklch: "0.9 0 0" },
];
const ACCENT = [
  { name: "Electric Violet", hex: "#7C5CFF", token: "--primary", oklch: "0.58 0.22 290" },
  { name: "Violet Glow", hex: "#9F86FF", token: "--primary-glow", oklch: "0.7 0.22 290" },
];
const STATUS = [
  { name: "Success", hex: "#22C55E", token: "--success" },
  { name: "Failed", hex: "#EF4444", token: "--destructive" },
  { name: "Warn / Devnet", hex: "#F59E0B", token: "--warn" },
  { name: "Mainnet", hex: "#22C55E", token: "--mainnet" },
];

function PaletteSection() {
  return (
    <SectionHeader
      number="02"
      eyebrow="Palette"
      title={<>A neutral page. <br />One confident <span className="text-primary">violet.</span></>}
      lede={<>The base scale is bone, paper, and graphite — calm, long-session friendly. A single accent (Electric Violet) signals interactivity, brand, and the trailing period. Status colors are reserved for status only; never for decoration.</>}
    >
      <div>
        <div className="eyebrow mb-4">Neutrals</div>
        <div className="grid gap-3 md:grid-cols-4">
          {SWATCHES.map((s) => <Swatch key={s.name} {...s} />)}
        </div>
        <div className="eyebrow mt-12 mb-4">Accent</div>
        <div className="grid gap-3 md:grid-cols-4">
          {ACCENT.map((s) => <Swatch key={s.name} {...s} />)}
        </div>
        <div className="eyebrow mt-12 mb-4">Status</div>
        <div className="grid gap-3 md:grid-cols-4">
          {STATUS.map((s) => <Swatch key={s.name} {...s} />)}
        </div>
      </div>
    </SectionHeader>
  );
}

function Swatch({ name, hex, token, oklch }: { name: string; hex: string; token: string; oklch?: string }) {
  return (
    <div className="surface-card overflow-hidden">
      <div className="h-28 w-full" style={{ background: hex }} />
      <div className="space-y-1 p-4">
        <div className="font-display text-sm font-bold tracking-tight">{name}</div>
        <div className="font-mono text-[11px] text-muted-foreground">{hex}</div>
        <div className="font-mono text-[11px] text-muted-foreground/70">{token}</div>
        {oklch && <div className="font-mono text-[11px] text-muted-foreground/70">oklch({oklch})</div>}
      </div>
    </div>
  );
}

function TypeSection() {
  return (
    <SectionHeader
      number="03"
      eyebrow="Typography"
      title={<>Grotesk for headlines. <br />Mono for the truth.</>}
      lede={<>Space Grotesk for display: confident, geometric, with a hint of warmth. Inter for UI text: tabular, legible, neutral. JetBrains Mono for everything that must be exact — addresses, signatures, hex, error codes. We never typeset a number outside a tabular font.</>}
    >
      <div className="space-y-6">
        <TypeRow label="Display · Space Grotesk · 700" sample="Stop refreshing Solscan." className="font-display text-[88px] font-bold leading-[0.9]" />
        <TypeRow label="Heading · Space Grotesk · 700" sample="Owned by you" className="font-display text-[40px] font-bold leading-tight" />
        <TypeRow label="Body · Inter · 400" sample="Hosted, zero-configuration monitoring for Solana programs. Paste an address, read the dashboard, sleep." className="text-[16px] leading-relaxed text-foreground/80" />
        <TypeRow label="UI · Inter · 500" sample="Connect wallet to configure alerts" className="text-[13px] font-medium" />
        <TypeRow label="Mono · JetBrains Mono · 500" sample="9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin" className="font-mono text-[13px]" />
        <TypeRow label="Eyebrow · JetBrains Mono · 500 · caps" sample="OVERVIEW · 7D · ERROR RATE" className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground" />
      </div>
    </SectionHeader>
  );
}

function TypeRow({ label, sample, className }: { label: string; sample: string; className: string }) {
  return (
    <div className="grid gap-4 border-t border-border pt-6 md:grid-cols-[200px_1fr]">
      <div className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={className}>{sample}</div>
    </div>
  );
}

function MotifSection() {
  return (
    <SectionHeader
      number="04"
      eyebrow="Motif"
      title={<>The watchtower. <br />The aperture. <span className="text-primary">The radar.</span></>}
      lede={<>A single visual gesture: concentric rings around a center. Used at brand scale as the mark. Used at editorial scale as a quiet background pattern. Used in product only when it earns its place — never as decoration on a chart.</>}
    >
      <div className="grid gap-6 md:grid-cols-2">
        <div className="surface-card flex aspect-[5/3] items-center justify-center overflow-hidden">
          <RadarMotif />
        </div>
        <div className="surface-card flex aspect-[5/3] items-center justify-center overflow-hidden bg-foreground">
          <RadarMotif tone="dark" />
        </div>
      </div>
    </SectionHeader>
  );
}

function RadarMotif({ tone = "light" }: { tone?: "light" | "dark" }) {
  const stroke = tone === "dark" ? "rgba(255,255,255,0.18)" : "rgba(0,0,0,0.12)";
  const dot = tone === "dark" ? "#9F86FF" : "#7C5CFF";
  return (
    <svg viewBox="0 0 400 240" className="h-full w-full">
      {Array.from({ length: 10 }).map((_, i) => (
        <circle key={i} cx="200" cy="120" r={20 + i * 18} fill="none" stroke={stroke} strokeWidth="1" />
      ))}
      <line x1="0" y1="120" x2="400" y2="120" stroke={stroke} />
      <line x1="200" y1="0" x2="200" y2="240" stroke={stroke} />
      <circle cx="200" cy="120" r="6" fill={dot} />
      <circle cx="268" cy="86" r="3" fill={dot} />
      <circle cx="140" cy="160" r="3" fill={dot} />
      <circle cx="320" cy="140" r="3" fill={dot} />
    </svg>
  );
}

const VOICE = [
  { ok: true, t: "withdraw error rate is 14% — threshold 5%", d: "Numbers first. Verb-led. No exclamation." },
  { ok: false, t: "Uh oh! Something might be going wrong 😬", d: "Cute, vague, vibes-based. We don’t do this." },
  { ok: true, t: "Read-only. We never ask you to sign or approve a transaction.", d: "Reassurance that is also a promise." },
  { ok: false, t: "Connect your wallet to unlock the full Argus experience!", d: "Marketing fluff. There is no ‘experience.’" },
];

function VoiceSection() {
  return (
    <SectionHeader
      number="05"
      eyebrow="Voice"
      title={<>Technical. Calm. <span className="text-primary">Precise.</span></>}
      lede={<>We write for the engineer reading the dashboard at 3am. Short. Specific. Number-led. Never cute, never gradient-y, never asking the user to be excited about software they didn’t want to need.</>}
    >
      <div className="grid gap-4 md:grid-cols-2">
        {VOICE.map((v, i) => (
          <div key={i} className="surface-card flex items-start gap-4 p-5">
            <span className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${v.ok ? "bg-success/15 text-success" : "bg-destructive/15 text-destructive"}`}>
              {v.ok ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
            </span>
            <div>
              <div className="font-display text-lg font-bold tracking-tight">{v.t}</div>
              <div className="mt-1 text-sm text-muted-foreground">{v.d}</div>
            </div>
          </div>
        ))}
      </div>
    </SectionHeader>
  );
}

function ComponentsSection() {
  return (
    <SectionHeader
      number="06"
      eyebrow="Components"
      title={<>The vocabulary of <br />the dashboard.</>}
      lede={<>The small, repeating units the product is made of: address chips, network badges, status pills, stat cards. Designed to be glanced at, not studied.</>}
    >
      <div className="grid gap-4 md:grid-cols-2">
        <Showcase label="Buttons">
          <div className="flex flex-wrap items-center gap-3">
            <button className="inline-flex h-10 items-center gap-1.5 rounded-full bg-foreground px-4 text-[13px] font-medium text-background">
              Monitor <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button className="inline-flex h-10 items-center gap-1.5 rounded-full border border-border-strong bg-background px-4 text-[13px]">Secondary</button>
            <button className="inline-flex h-10 items-center gap-1.5 rounded-full bg-primary px-4 text-[13px] font-medium text-primary-foreground">Add alert</button>
          </div>
        </Showcase>
        <Showcase label="Input">
          <div className="flex w-full max-w-md items-center gap-2 rounded-full border border-border-strong bg-surface p-1.5">
            <span className="rounded-full bg-foreground px-3 py-1 font-mono text-[10.5px] uppercase tracking-wider text-background">devnet</span>
            <span className="flex-1 px-2 font-mono text-[12px] text-muted-foreground">9xQeWvG816…PusVFin</span>
            <span className="rounded-full bg-foreground px-3 py-1.5 text-[12px] text-background">Monitor</span>
          </div>
        </Showcase>
        <Showcase label="Badges">
          <div className="flex flex-wrap items-center gap-3">
            <NetworkBadge network="devnet" />
            <NetworkBadge network="mainnet" />
            <AuthorityChip status="owned" />
            <AuthorityChip status="unclaimed" />
            <AuthorityChip status="immutable" />
            <StatusPill status="success" />
            <StatusPill status="failed" />
          </div>
        </Showcase>
        <Showcase label="Address chip">
          <div className="flex flex-wrap items-center gap-3">
            <AddressChip value={DEMO_ADDRESS} />
            <AddressChip value="4Tn5q1Z9Qab2D8nXz7Wm4cYy7Hh0m0Kbz3Cz1aWw8eQa5b2DhX4Tn5q1Z" head={5} tail={5} />
          </div>
        </Showcase>
        <div className="md:col-span-2">
          <Showcase label="Stat card">
            <div className="grid w-full gap-4 sm:grid-cols-2">
              <StatCard label="Total calls · 7d" value="24.9K" trend={12.4} spark={SPARK_TOTAL} />
              <StatCard label="Error rate · 7d" value="3.1%" trend={-0.8} spark={SPARK_TOTAL.map((v) => v * 0.04)} variant="danger" />
            </div>
          </Showcase>
        </div>
      </div>
    </SectionHeader>
  );
}

function DownloadsSection() {
  const files = [
    { name: "argus-mark.svg", size: "1.2 KB" },
    { name: "argus-wordmark.svg", size: "1.8 KB" },
    { name: "argus-lockup.svg", size: "2.1 KB" },
    { name: "argus-social-cover.png", size: "84 KB" },
  ];
  return (
    <SectionHeader
      number="07"
      eyebrow="Downloads"
      title={<>Base assets. <br />Take what you need.</>}
      lede={<>Logo, wordmark, lockup, and social cover. SVG where possible. Use the mark on dark only when paired with the primary accent for the period.</>}
    >
      <div className="grid gap-3 md:grid-cols-2">
        {files.map((f) => (
          <a
            key={f.name}
            href="#"
            onClick={(e) => e.preventDefault()}
            className="surface-card group flex items-center justify-between p-5 transition-colors hover:border-border-strong"
          >
            <div>
              <div className="font-mono text-[13px] text-foreground">{f.name}</div>
              <div className="mt-1 font-mono text-[11px] text-muted-foreground">{f.size}</div>
            </div>
            <Download className="h-4 w-4 text-muted-foreground transition-colors group-hover:text-primary" />
          </a>
        ))}
      </div>
    </SectionHeader>
  );
}

function Showcase({ label, children, tone = "default" }: { label: string; children: React.ReactNode; tone?: "default" | "accent" }) {
  return (
    <div className="surface-card overflow-hidden">
      <div className="border-b border-border px-5 py-3 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
      <div className={`flex min-h-[200px] items-center justify-center p-10 ${tone === "accent" ? "bg-primary" : ""}`}>
        {children}
      </div>
    </div>
  );
}

function DoCard({ label, ok, children }: { label: string; ok?: boolean; children: React.ReactNode }) {
  return (
    <div className="surface-card p-6">
      <div className={`inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider ${ok ? "text-success" : "text-destructive"}`}>
        {ok ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
        {label}
      </div>
      <div className="mt-6">{children}</div>
    </div>
  );
}
