import type { ReactNode } from "react";

export function SectionHeader({
  number,
  eyebrow,
  title,
  lede,
  children,
}: {
  number: string;
  eyebrow: string;
  title: ReactNode;
  lede?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="grid gap-10 border-t border-border pt-12 md:grid-cols-[200px_1fr]">
      <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
        <div>{number}</div>
        <div className="mt-1 text-foreground/70">/ {eyebrow}</div>
      </div>
      <div>
        <h2 className="font-display text-[clamp(36px,5vw,64px)] font-bold leading-[0.95] tracking-tight">
          {title}
        </h2>
        {lede ? (
          <p className="mt-5 max-w-2xl text-[15px] leading-relaxed text-muted-foreground">{lede}</p>
        ) : null}
        {children ? <div className="mt-10">{children}</div> : null}
      </div>
    </div>
  );
}
