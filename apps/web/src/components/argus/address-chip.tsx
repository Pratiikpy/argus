import { useState } from "react";
import { Copy, Check } from "lucide-react";
import { shortAddr } from "@/lib/format";

export function AddressChip({
  value,
  head = 4,
  tail = 4,
  className = "",
}: {
  value: string;
  head?: number;
  tail?: number;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        navigator.clipboard?.writeText(value);
        setCopied(true);
        setTimeout(() => setCopied(false), 1200);
      }}
      className={`group inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2 py-1 font-mono text-[11.5px] text-foreground/90 transition-colors hover:border-border-strong hover:bg-surface-2 ${className}`}
      title={value}
    >
      <span className="tabular">{shortAddr(value, head, tail)}</span>
      {copied ? (
        <Check className="h-3 w-3 text-success" />
      ) : (
        <Copy className="h-3 w-3 text-muted-foreground group-hover:text-foreground" />
      )}
    </button>
  );
}
