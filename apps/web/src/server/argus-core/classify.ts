import type {
  InstructionErrorDetail,
  InvocationStatus,
  TransactionError,
} from "./types.js";

/**
 * Per-invocation classification, implementing PRD §14 verbatim.
 *
 * A Solana transaction is atomic: if it fails, none of its instructions commit.
 * To produce meaningful per-instruction error rates we attribute a failure to
 * the single instruction that caused it, not to every instruction in the tx.
 *
 * Rules (PRD §14):
 *  - tx succeeds  → every monitored invocation = `success`.
 *  - tx fails with InstructionError(index, _):
 *      - if `index` is a top-level invocation of the monitored program →
 *        that invocation = `failed`; all OTHER monitored invocations =
 *        `rolled_back`.
 *      - otherwise (the failing instruction belongs to another program) →
 *        all monitored invocations = `rolled_back`.
 *  - tx fails with a non-instruction (transaction-level) error →
 *        all monitored invocations = `rolled_back`.
 *
 * `rolled_back` invocations are excluded from both the numerator and the
 * denominator of every error-rate calculation.
 */

export interface ClassifyInput {
  err: TransactionError;
  /** Top-level message-instruction indexes that are invocations of the program, in order. */
  monitoredInstructionIndexes: number[];
}

export interface ClassifiedInvocation {
  /** Index into `monitoredInstructionIndexes` (i.e. the invocationIndex). */
  invocationIndex: number;
  status: InvocationStatus;
  /** Set only when status === "failed". */
  errorDetail: InstructionErrorDetail | null;
}

export function classifyInvocations(input: ClassifyInput): ClassifiedInvocation[] {
  const { err, monitoredInstructionIndexes } = input;

  // Success: every monitored invocation succeeded.
  if (err === null || err === undefined) {
    return monitoredInstructionIndexes.map((_, i) => ({
      invocationIndex: i,
      status: "success" as const,
      errorDetail: null,
    }));
  }

  const instructionError = readInstructionError(err);

  return monitoredInstructionIndexes.map((messageIndex, i) => {
    if (
      instructionError !== null &&
      instructionError.index === messageIndex
    ) {
      return {
        invocationIndex: i,
        status: "failed" as const,
        errorDetail: instructionError.detail,
      };
    }
    // Either another instruction failed, or it's a transaction-level error.
    return {
      invocationIndex: i,
      status: "rolled_back" as const,
      errorDetail: null,
    };
  });
}

interface ParsedInstructionError {
  index: number;
  detail: InstructionErrorDetail;
}

function readInstructionError(err: TransactionError): ParsedInstructionError | null {
  if (typeof err !== "object" || err === null) return null;
  const ie = (err as Record<string, unknown>).InstructionError;
  if (!Array.isArray(ie) || ie.length < 2) return null;
  const index = ie[0];
  if (typeof index !== "number") return null;
  return { index, detail: ie[1] as InstructionErrorDetail };
}

/** Normalise an InstructionError detail into a stable error-code string. */
export function errorCodeFromDetail(
  detail: InstructionErrorDetail | null,
  resolveErrorName?: (code: number) => string | undefined,
): string | null {
  if (detail === null) return null;
  if (typeof detail === "string") return detail;
  if (typeof detail === "object" && "Custom" in detail) {
    const code = (detail as { Custom: number }).Custom;
    const name = resolveErrorName?.(code);
    return name ? `${name} (${code})` : `Custom(${code})`;
  }
  // Unknown structured variant — serialise its key.
  const key = Object.keys(detail)[0];
  return key ?? "Unknown";
}
