import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import { Wallet, Check, X, Lock, Loader2, Upload, FileJson, AlertCircle, Send } from "lucide-react";

type WalletState = "picker" | "verifying" | "claimed" | "no-match" | "immutable" | "no-wallet";

export function ConnectWalletDialog({
  open, onOpenChange, initial = "picker", onClaimed, connectFn,
}: {
  open: boolean;
  onOpenChange: (b: boolean) => void;
  initial?: WalletState;
  onClaimed?: () => void;
  /** Real connect: returns the verification outcome. When omitted, the dialog
   *  runs the simulated demo flow. */
  connectFn?: (wallet: string) => Promise<Exclude<WalletState, "picker" | "verifying">>;
}) {
  const [state, setState] = useState<WalletState>(initial);

  function reset(s: WalletState = "picker") {
    setState(s);
  }

  async function pick(wallet: string) {
    setState("verifying");
    if (connectFn) {
      try {
        setState(await connectFn(wallet));
      } catch {
        setState("no-wallet");
      }
    } else {
      setTimeout(() => setState("claimed"), 900);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(b) => { onOpenChange(b); if (!b) reset(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl tracking-tight">Connect wallet</DialogTitle>
          <DialogDescription className="text-[13px]">
            Read-only. We never ask you to sign or approve a transaction.
          </DialogDescription>
        </DialogHeader>

        {state === "picker" && (
          <div className="space-y-2">
            {["Phantom", "Solflare", "Backpack"].map((w) => (
              <button
                key={w}
                onClick={() => void pick(w)}
                className="flex w-full items-center justify-between rounded-lg border border-border bg-surface p-4 text-left transition-colors hover:border-border-strong"
              >
                <span className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary/15 text-primary">
                    <Wallet className="h-4 w-4" />
                  </span>
                  <span className="font-display font-bold tracking-tight">{w}</span>
                </span>
                <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">Detected</span>
              </button>
            ))}
            {!connectFn && (
              <div className="pt-2 text-[12px] text-muted-foreground">
                Test other outcomes:
                <button className="ml-2 underline hover:text-foreground" onClick={() => setState("no-match")}>no match</button>
                <span className="mx-1">·</span>
                <button className="underline hover:text-foreground" onClick={() => setState("immutable")}>immutable</button>
              </div>
            )}
          </div>
        )}

        {state === "verifying" && (
          <div className="flex flex-col items-center justify-center gap-4 py-8 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <div className="font-display text-lg font-bold tracking-tight">Verifying ownership…</div>
            <div className="text-sm text-muted-foreground">Reading the program’s upgrade authority on-chain.</div>
          </div>
        )}

        {state === "claimed" && (
          <ResultPane
            tone="success"
            icon={<Check className="h-5 w-5" />}
            title="Claimed."
            body="This wallet matches the program’s upgrade authority. Alerts unlocked."
            cta={<Button onClick={() => { onClaimed?.(); onOpenChange(false); }}>Configure alerts</Button>}
          />
        )}

        {state === "no-match" && (
          <ResultPane
            tone="warn"
            icon={<X className="h-5 w-5" />}
            title="No match."
            body="This wallet does not match the upgrade authority. You can view the dashboard but can’t configure alerts."
            cta={<Button variant="outline" onClick={() => setState("picker")}>Try another wallet</Button>}
          />
        )}

        {state === "immutable" && (
          <ResultPane
            tone="muted"
            icon={<Lock className="h-5 w-5" />}
            title="Immutable program."
            body="This program has no upgrade authority, so alerts can’t be configured. Read-only is the limit."
            cta={<Button variant="outline" onClick={() => onOpenChange(false)}>Got it</Button>}
          />
        )}

        {state === "no-wallet" && (
          <ResultPane
            tone="muted"
            icon={<Wallet className="h-5 w-5" />}
            title="Wallet not detected."
            body="Install a Solana wallet (Phantom) and try again. Connecting is read-only — no signature required."
            cta={<Button variant="outline" onClick={() => setState("picker")}>Back</Button>}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function ResultPane({ tone, icon, title, body, cta }: { tone: "success" | "warn" | "muted"; icon: React.ReactNode; title: string; body: string; cta: React.ReactNode }) {
  const m = {
    success: "bg-success/15 text-success",
    warn: "bg-destructive/15 text-destructive",
    muted: "bg-muted text-muted-foreground",
  }[tone];
  return (
    <div className="flex flex-col items-center gap-4 py-6 text-center">
      <span className={`flex h-10 w-10 items-center justify-center rounded-full ${m}`}>{icon}</span>
      <div className="font-display text-2xl font-bold tracking-tight">{title}</div>
      <div className="max-w-[36ch] text-sm text-muted-foreground">{body}</div>
      <div className="pt-2">{cta}</div>
    </div>
  );
}

type AlertType = "error_rate" | "volume_spike" | "new_authority";
type TestResult = null | { ok: boolean; msg: string };

export function AddAlertDialog({
  open, onOpenChange, onSave,
}: { open: boolean; onOpenChange: (b: boolean) => void; onSave?: (a: { type: AlertType; threshold?: number; scope?: string; webhook: string }) => void }) {
  const [type, setType] = useState<AlertType>("error_rate");
  const [threshold, setThreshold] = useState(5);
  const [scope, setScope] = useState("any");
  const [webhook, setWebhook] = useState("");
  const [test, setTest] = useState<TestResult>(null);
  const [testing, setTesting] = useState(false);

  function runTest() {
    setTesting(true);
    setTest(null);
    setTimeout(() => {
      const ok = webhook.startsWith("https://discord.com/api/webhooks/");
      setTest({ ok, msg: ok ? "Test sent to your channel." : "Webhook URL looks invalid or timed out." });
      setTesting(false);
    }, 700);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl tracking-tight">Add alert</DialogTitle>
          <DialogDescription className="text-[13px]">
            Get notified the moment something breaks. Discord webhook delivery.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <div>
            <Label className="eyebrow">Alert type</Label>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {(
                [
                  { id: "error_rate", l: "Error rate" },
                  { id: "volume_spike", l: "Volume spike" },
                  { id: "new_authority", l: "New authority" },
                ] as const
              ).map((o) => (
                <button
                  key={o.id}
                  onClick={() => setType(o.id)}
                  className={`rounded-md border p-3 text-left text-[13px] transition-colors ${
                    type === o.id ? "border-primary bg-primary/10 text-foreground" : "border-border hover:bg-surface"
                  }`}
                >
                  <div className="font-display font-bold tracking-tight">{o.l}</div>
                </button>
              ))}
            </div>
          </div>

          {type === "error_rate" && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="eyebrow">Threshold %</Label>
                <Input type="number" value={threshold} onChange={(e) => setThreshold(+e.target.value)} className="mt-2 font-mono tabular" />
              </div>
              <div>
                <Label className="eyebrow">Scope (optional)</Label>
                <select value={scope} onChange={(e) => setScope(e.target.value)} className="mt-2 h-10 w-full rounded-md border border-border bg-background px-3 text-[13px]">
                  <option value="any">Any instruction</option>
                  <option value="deposit">deposit</option>
                  <option value="withdraw">withdraw</option>
                  <option value="claim">claim</option>
                  <option value="liquidate">liquidate</option>
                </select>
              </div>
            </div>
          )}
          {type === "volume_spike" && (
            <div>
              <Label className="eyebrow">Threshold (calls / hour)</Label>
              <Input type="number" value={threshold} onChange={(e) => setThreshold(+e.target.value)} className="mt-2 font-mono tabular" />
            </div>
          )}
          {type === "new_authority" && (
            <div className="rounded-md border border-border bg-surface p-3 text-[13px] text-muted-foreground">
              No threshold. Fires whenever the upgrade authority changes.
            </div>
          )}

          <div>
            <Label className="eyebrow">Discord webhook URL</Label>
            <Input
              value={webhook}
              onChange={(e) => setWebhook(e.target.value)}
              placeholder="https://discord.com/api/webhooks/…"
              className="mt-2 font-mono text-[12px]"
            />
            <div className="mt-1.5 text-[11px] text-muted-foreground">
              <a className="underline hover:text-foreground" href="#" onClick={(e) => e.preventDefault()}>How to get a Discord webhook</a>
            </div>
          </div>

          {test && (
            <div className={`flex items-center gap-2 rounded-md border p-3 text-[12.5px] ${test.ok ? "border-success/30 bg-success/10 text-success" : "border-destructive/30 bg-destructive/10 text-destructive"}`}>
              {test.ok ? <Check className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
              {test.msg}
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 sm:justify-between">
          <Button variant="outline" onClick={runTest} disabled={testing || !webhook}>
            {testing ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Send className="mr-1.5 h-3.5 w-3.5" />}
            Send test
          </Button>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button
              onClick={() => {
                onSave?.({ type, threshold, scope, webhook });
                onOpenChange(false);
              }}
              disabled={!webhook}
            >
              Save alert
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type IdlState = "idle" | "validating" | "success" | "error";

export function IdlUploadDialog({
  open, onOpenChange, onResolved,
}: { open: boolean; onOpenChange: (b: boolean) => void; onResolved?: () => void }) {
  const [state, setState] = useState<IdlState>("idle");
  const [name, setName] = useState<string | null>(null);

  function handleFile(file: File) {
    setName(file.name);
    setState("validating");
    setTimeout(() => {
      if (file.name.toLowerCase().endsWith(".json")) {
        setState("success");
        setTimeout(() => { onResolved?.(); onOpenChange(false); setState("idle"); }, 900);
      } else {
        setState("error");
      }
    }, 800);
  }

  return (
    <Dialog open={open} onOpenChange={(b) => { onOpenChange(b); if (!b) { setState("idle"); setName(null); } }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl tracking-tight">Upload IDL</DialogTitle>
          <DialogDescription className="text-[13px]">
            From your Anchor build, <code className="font-mono">target/idl/*.json</code>. Resolves cryptic instruction ids to human names.
          </DialogDescription>
        </DialogHeader>

        <label
          className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed border-border p-10 text-center transition-colors hover:border-primary hover:bg-primary/5"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files?.[0];
            if (f) handleFile(f);
          }}
        >
          <Upload className="h-6 w-6 text-muted-foreground" />
          <div className="font-display font-bold tracking-tight">Drop a .json file or click to choose</div>
          <div className="text-[12px] text-muted-foreground">{name ?? "Anchor IDL · .json"}</div>
          <input
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
          />
        </label>

        {state === "validating" && (
          <div className="flex items-center gap-2 text-[12.5px] text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Validating…
          </div>
        )}
        {state === "success" && (
          <div className="flex items-center gap-2 rounded-md border border-success/30 bg-success/10 p-3 text-[12.5px] text-success">
            <Check className="h-4 w-4" /> Resolved 12 instructions, renamed 4,300 records.
          </div>
        )}
        {state === "error" && (
          <div className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-[12.5px] text-destructive">
            <AlertCircle className="h-4 w-4" /> Malformed IDL JSON — please upload a valid Anchor IDL.
          </div>
        )}

        <div className="text-[11px] text-muted-foreground">
          <FileJson className="mr-1 inline h-3 w-3" />
          We try to fetch your IDL on-chain first. This is the fallback.
        </div>
      </DialogContent>
    </Dialog>
  );
}
