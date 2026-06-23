import { RelTime } from "@/components/argus/rel-time";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { AddressChip } from "@/components/argus/address-chip";
import { StatusPill } from "@/components/argus/badges";
import { relTime, withCommas, shortAddr } from "@/lib/format";
import { ExternalLink, Loader2 } from "lucide-react";
import type { Tx } from "@/lib/demo-data";
import { useEffect, useState } from "react";

export function TxDrawer({
  tx, open, onOpenChange, hasIdl,
}: { tx: Tx | null; open: boolean; onOpenChange: (b: boolean) => void; hasIdl: boolean }) {
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (open) {
      setLoading(true);
      const t = setTimeout(() => setLoading(false), 350);
      return () => clearTimeout(t);
    }
  }, [open, tx?.sig]);

  if (!tx) return null;
  const accounts = [
    "9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin",
    tx.caller,
    "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
    "11111111111111111111111111111111",
  ];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-xl">
        <SheetHeader>
          <SheetDescription className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
            Transaction · {hasIdl ? tx.ix : tx.rawIx}
          </SheetDescription>
          <SheetTitle className="flex items-center gap-3 pt-1 font-display text-2xl tracking-tight">
            <StatusPill status={tx.status} />
            <span>{hasIdl ? tx.ix : tx.rawIx}</span>
          </SheetTitle>
        </SheetHeader>

        {loading ? (
          <div className="space-y-3 pt-6">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-10 animate-pulse rounded-md bg-surface" />
            ))}
          </div>
        ) : (
          <div className="space-y-6 pt-6">
            <Grid>
              <Cell label="Signature"><AddressChip value={tx.sig} head={6} tail={6} /></Cell>
              <Cell label="Block time"><RelTime ts={tx.ts} /></Cell>
              <Cell label="Slot"><span className="font-mono tabular text-[12px]">{withCommas(tx.slot)}</span></Cell>
              <Cell label="Fee"><span className="font-mono tabular text-[12px]">{withCommas(tx.fee)} lamports</span></Cell>
              <Cell label="Caller"><AddressChip value={tx.caller} /></Cell>
              {tx.errorCode && <Cell label="Error code"><span className="font-mono text-[12px] text-destructive">{tx.errorCode}</span></Cell>}
            </Grid>

            <Section title="Account public keys">
              <div className="space-y-1.5">
                {accounts.map((a, i) => (
                  <div key={i} className="flex items-center justify-between rounded-md border border-border bg-surface px-3 py-2">
                    <span className="font-mono text-[11.5px] text-muted-foreground">#{i}</span>
                    <span className="font-mono text-[12px]">{shortAddr(a, 6, 6)}</span>
                    <AddressChip value={a} head={2} tail={2} />
                  </div>
                ))}
              </div>
            </Section>

            <Section title="Decoded instruction data">
              {hasIdl ? (
                <table className="w-full text-[12.5px]">
                  <tbody>
                    {[
                      { f: "amount", v: "1,250,000", t: "u64" },
                      { f: "min_out", v: "1,200,000", t: "u64" },
                      { f: "deadline", v: "1,734,994,210", t: "i64" },
                    ].map((r) => (
                      <tr key={r.f} className="border-t border-border">
                        <td className="py-2 pr-4 font-mono text-muted-foreground">{r.f}</td>
                        <td className="py-2 pr-4 font-mono tabular">{r.v}</td>
                        <td className="py-2 text-right font-mono text-[11px] text-muted-foreground">{r.t}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="rounded-md border border-border bg-surface p-3">
                  <div className="mb-1.5 font-mono text-[10.5px] uppercase tracking-wider text-muted-foreground">Raw hex payload · upload IDL to decode</div>
                  <code className="block whitespace-pre-wrap break-all font-mono text-[11.5px] text-foreground/80">
                    f1c4a0e94d22b1080000000040420f00000000005bd3b16500000000000000000000000000000000
                  </code>
                </div>
              )}
            </Section>

            <Section title="Program logs">
              <pre className="overflow-x-auto rounded-md border border-border bg-surface p-3 font-mono text-[11.5px] leading-relaxed text-foreground/80">
{`Program ${shortAddr("9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin", 6, 6)} invoke [1]
Program log: Instruction: ${tx.ix}
Program log: amount=1250000 min_out=1200000
${tx.errorCode ? `Program log: Error: ${tx.errorCode}\nProgram failed: custom program error: 0x1770` : `Program consumed 1,815 of 200,000 compute units\nProgram returned success`}
`}
              </pre>
            </Section>

            <div className="flex flex-wrap gap-2">
              <ExtLink>Solscan</ExtLink>
              <ExtLink>Solana Explorer</ExtLink>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

function Grid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 gap-x-6 gap-y-4">{children}</div>;
}
function Cell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="eyebrow">{label}</div>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="eyebrow mb-3">{title}</div>
      {children}
    </div>
  );
}
function ExtLink({ children }: { children: React.ReactNode }) {
  return (
    <a href="#" onClick={(e) => e.preventDefault()} className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-3 py-1.5 text-[12px] hover:border-border-strong">
      {children} <ExternalLink className="h-3 w-3" />
    </a>
  );
}
