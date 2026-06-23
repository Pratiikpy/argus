import { createFileRoute, Outlet, Link } from "@tanstack/react-router";
import { ArgusLogo } from "@/components/argus/logo";
import { Github, ArrowUpRight } from "lucide-react";

export const Route = createFileRoute("/p/$address")({
  component: DashboardLayout,
});

function DashboardLayout() {
  return (
    <div className="dark min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[1400px] items-center justify-between px-6">
          <Link to="/" className="inline-flex">
            <ArgusLogo />
          </Link>
          <nav className="hidden items-center gap-6 md:flex">
            <Link to="/pricing" className="text-[12.5px] text-muted-foreground hover:text-foreground">Pricing</Link>
            <Link to="/brand-kit" className="text-[12.5px] text-muted-foreground hover:text-foreground">Brand kit</Link>
            <Link to="/manifesto" className="text-[12.5px] text-muted-foreground hover:text-foreground">Manifesto</Link>
            <a href="https://github.com" target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-foreground" aria-label="GitHub">
              <Github className="h-4 w-4" />
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <a href="#" onClick={(e) => e.preventDefault()} className="inline-flex h-8 items-center gap-1 rounded-full border border-border-strong px-3 text-[12px] text-muted-foreground hover:text-foreground">
              Docs <ArrowUpRight className="h-3 w-3" />
            </a>
          </div>
        </div>
      </header>
      <Outlet />
    </div>
  );
}
