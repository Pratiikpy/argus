import { useEffect, useState } from "react";
import { relTime } from "@/lib/format";

/** Renders relative time only on the client to avoid SSR hydration mismatch. */
export function RelTime({ ts, className = "" }: { ts: number; className?: string }) {
  const [, force] = useState(0);
  useEffect(() => {
    const id = setInterval(() => force((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, []);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return <span suppressHydrationWarning className={className}>{mounted ? relTime(ts) : "—"}</span>;
}
