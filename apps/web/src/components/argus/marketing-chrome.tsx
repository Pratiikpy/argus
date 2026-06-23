import { Link } from "@tanstack/react-router";
import { Github, ArrowUpRight, Menu } from "lucide-react";
import { ArgusLogo } from "./logo";

const LINKS = [
  { to: "/pricing", label: "Pricing" },
  { to: "/docs", label: "Docs" },
  { to: "/changelog", label: "Changelog" },
  { to: "/brand-kit", label: "Brand kit" },
  { to: "/manifesto", label: "Manifesto" },
] as const;

export function MarketingNav() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-6">
        <Link to="/" className="inline-flex">
          <ArgusLogo />
        </Link>
        <nav className="hidden items-center gap-7 md:flex">
          {LINKS.map((l) => (
            <Link
              key={l.label}
              to={l.to}
              className="text-[13px] text-muted-foreground transition-colors hover:text-foreground"
              activeOptions={{ exact: true }}
              activeProps={{ className: "text-foreground" }}
            >
              {l.label}
            </Link>
          ))}
          <a
            href="https://github.com"
            target="_blank"
            rel="noopener noreferrer"
            className="text-muted-foreground hover:text-foreground"
            aria-label="GitHub"
          >
            <Github className="h-4 w-4" />
          </a>
        </nav>
        <div className="flex items-center gap-2">
          <Link
            to="/p/$address"
            params={{ address: "9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin" }}
            className="group inline-flex h-9 items-center gap-1.5 rounded-full bg-foreground px-4 text-[13px] font-medium text-background transition-colors hover:bg-foreground/90"
          >
            Launch app
            <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </Link>
          <button className="inline-flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:text-foreground md:hidden" aria-label="Menu">
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </div>
    </header>
  );
}

export function MarketingFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto max-w-[1280px] px-6 py-12">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <ArgusLogo />
            <p className="mt-4 max-w-sm text-sm text-muted-foreground">
              Hosted, zero-configuration monitoring for Solana programs. Know what your program is doing.
            </p>
          </div>
          <div>
            <div className="eyebrow">Product</div>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link to="/pricing" className="text-muted-foreground hover:text-foreground">Pricing</Link></li>
              <li><Link to="/brand-kit" className="text-muted-foreground hover:text-foreground">Brand kit</Link></li>
              <li><Link to="/manifesto" className="text-muted-foreground hover:text-foreground">Manifesto</Link></li>
            </ul>
          </div>
          <div>
            <div className="eyebrow">Resources</div>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link to="/docs" className="text-muted-foreground hover:text-foreground">Docs</Link></li>
              <li><Link to="/changelog" className="text-muted-foreground hover:text-foreground">Changelog</Link></li>
              <li><a className="text-muted-foreground hover:text-foreground" href="#">Status</a></li>
            </ul>
          </div>
        </div>
        <div className="mt-12 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-6 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
          <span>© 2026 Argus Labs</span>
          <span>All-seeing · Always-on · Open source</span>
        </div>
      </div>
    </footer>
  );
}
