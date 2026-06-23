import bs58 from "bs58";
import { sha256 } from "js-sha256";
import type { RawTransaction, TransactionError } from "@argus/core";

export const PROGRAM_ID = "Arg1sProgram1111111111111111111111111111111";
export const OTHER_PROGRAM = "Other1Program111111111111111111111111111111";
export const FEE_PAYER_A = "Caller1111111111111111111111111111111111111";
export const FEE_PAYER_B = "Caller2222222222222222222222222222222222222";

/** Anchor legacy discriminator bytes for an instruction name. */
function discBytes(name: string): Uint8Array {
  return Uint8Array.from(sha256.array(`global:${name}`).slice(0, 8));
}

/** Base58 instruction data = 8 discriminator bytes (+ optional payload). */
export function ixData(name: string, payload: number[] = []): string {
  return bs58.encode(Uint8Array.from([...discBytes(name), ...payload]));
}

/** Minimal Anchor IDL covering the fixture instructions. */
export const FIXTURE_IDL = {
  metadata: { name: "argus_fixture" },
  instructions: [{ name: "deposit" }, { name: "withdraw" }, { name: "claim" }],
  errors: [
    { code: 6000, name: "SlippageExceeded", msg: "Slippage tolerance exceeded" },
    { code: 6001, name: "InsufficientFunds", msg: "Not enough funds" },
  ],
} as const;

interface Invoke {
  /** Instruction name (resolved via FIXTURE_IDL). */
  name: string;
  /** Program invoked; defaults to the build's monitored program. */
  program?: string;
}

interface BuildOpts {
  signature: string;
  slot: number;
  blockTime?: number | null;
  caller?: string;
  invokes: Invoke[];
  err?: TransactionError;
  /** Compute units consumed by each successful top-level monitored invoke, in order. */
  cu?: number[];
  /** The monitored program id (default invoke target + CU-attribution target). */
  programId?: string;
}

/**
 * Build a normalised RawTransaction with realistic program logs. Logs are
 * generated for a successful transaction so the CU attribution parser has data;
 * for a failed transaction the failing instruction emits a "failed" line.
 */
export function buildTx(opts: BuildOpts): RawTransaction {
  const monitored = opts.programId ?? PROGRAM_ID;
  const caller = opts.caller ?? FEE_PAYER_A;
  const accountKeys = [caller, monitored, OTHER_PROGRAM, "Acct11111111111111111111111111111111111111"];
  const indexOf = (p: string) => {
    const i = accountKeys.indexOf(p);
    return i >= 0 ? i : accountKeys.push(p) - 1;
  };

  const instructions = opts.invokes.map((inv) => ({
    programIdIndex: indexOf(inv.program ?? monitored),
    accounts: [0],
    data: ixData(inv.name),
  }));

  const err = opts.err ?? null;
  const isSuccess = err === null;
  const failingIndex =
    err && typeof err === "object" && "InstructionError" in err
      ? (err as { InstructionError: [number, unknown] }).InstructionError[0]
      : -1;

  // Synthesize program logs with invoke/consumed/result lines per top-level ix.
  const logMessages: string[] = [];
  let cuCursor = 0;
  opts.invokes.forEach((inv, i) => {
    const prog = inv.program ?? monitored;
    logMessages.push(`Program ${prog} invoke [1]`);
    if (isSuccess) {
      const cu = prog === monitored ? opts.cu?.[cuCursor++] ?? 1000 : 800;
      logMessages.push(`Program ${prog} consumed ${cu} of 200000 compute units`);
      logMessages.push(`Program ${prog} success`);
    } else if (i === failingIndex) {
      logMessages.push(`Program ${prog} failed: custom program error`);
    } else if (i < failingIndex) {
      logMessages.push(`Program ${prog} consumed 900 of 200000 compute units`);
      logMessages.push(`Program ${prog} success`);
    }
    // instructions after the failing one never execute → no logs
  });

  return {
    signature: opts.signature,
    slot: opts.slot,
    blockTime: opts.blockTime ?? 1_750_000_000 + opts.slot,
    message: { accountKeys, instructions },
    meta: {
      err,
      fee: 5000,
      computeUnitsConsumed: 1000,
      logMessages,
    },
  };
}

export const instructionError = (index: number, custom: number): TransactionError => ({
  InstructionError: [index, { Custom: custom }],
});
