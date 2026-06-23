import { classifyInvocations, errorCodeFromDetail } from "./classify.js";
import { extractDiscriminator, fallbackName } from "./discriminator.js";
import type { IdlResolver } from "./idl.js";
import { topLevelComputeUnits } from "./logs.js";
import type { ParsedInvocation, RawTransaction } from "./types.js";

/**
 * Parse a normalised transaction into one ParsedInvocation per top-level
 * invocation of `programId`. Returns [] when the program is not invoked at the
 * top level (CPI-only invocations are deferred to V2).
 *
 * `accountKeys` on the message MUST be the fully resolved key list (static keys
 * followed by writable then readonly loaded addresses for v0 transactions) so
 * that `programIdIndex` and `accounts` resolve correctly. The stream sources
 * guarantee this normalisation before handing transactions to the parser.
 */
export function parseTransaction(
  tx: RawTransaction,
  programId: string,
  idl?: IdlResolver,
): ParsedInvocation[] {
  const keys = tx.message.accountKeys;
  const instructions = tx.message.instructions;

  // Top-level message-instruction indexes that invoke the monitored program.
  const monitoredIndexes: number[] = [];
  for (let i = 0; i < instructions.length; i++) {
    const ix = instructions[i]!;
    if (keys[ix.programIdIndex] === programId) monitoredIndexes.push(i);
  }
  if (monitoredIndexes.length === 0) return [];

  const classified = classifyInvocations({
    err: tx.meta.err,
    monitoredInstructionIndexes: monitoredIndexes,
  });

  const isSuccess = tx.meta.err === null || tx.meta.err === undefined;
  const cuPerInvocation = isSuccess
    ? topLevelComputeUnits(tx.meta.logMessages, programId)
    : [];

  const caller = keys[0] ?? "";

  return classified.map((c) => {
    const messageIndex = monitoredIndexes[c.invocationIndex]!;
    const ix = instructions[messageIndex]!;
    const discriminator = extractDiscriminator(ix.data);
    const name = idl?.resolveName(discriminator) ?? fallbackName(discriminator);

    const computeUnits =
      c.status === "success" ? cuPerInvocation[c.invocationIndex] ?? 0 : 0;

    const errorCode =
      c.status === "failed"
        ? errorCodeFromDetail(c.errorDetail, (code) => idl?.resolveErrorName(code))
        : null;

    return {
      programId,
      signature: tx.signature,
      invocationIndex: c.invocationIndex,
      slot: tx.slot,
      discriminator,
      instructionName: name,
      status: c.status,
      errorCode,
      computeUnits,
      caller,
      blockTime: tx.blockTime,
    } satisfies ParsedInvocation;
  });
}
