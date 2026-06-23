/**
 * Per-invocation compute-unit attribution from program logs.
 *
 * `getTransaction` reports `computeUnitsConsumed` only at the transaction
 * level, but the PRD requires average CU *per instruction*. Solana's runtime
 * emits a log line for every program invoke:
 *
 *   Program <id> invoke [<depth>]
 *   ...
 *   Program <id> consumed <n> of <m> compute units
 *   Program <id> success
 *
 * We walk the log with a depth stack and collect, in order, the CU consumed by
 * each TOP-LEVEL (depth 1) invocation of the monitored program. Inner CPI
 * invocations (depth > 1) are ignored — CPI visibility is a V2 feature and the
 * MVP counts only top-level invocations.
 */

const INVOKE_RE = /^Program (\S+) invoke \[(\d+)\]$/;
const CONSUMED_RE = /^Program (\S+) consumed (\d+) of \d+ compute units$/;

/**
 * @returns CU consumed by each top-level invocation of `programId`, ordered to
 * match the program's top-level instruction order within the transaction.
 */
export function topLevelComputeUnits(
  logMessages: string[] | null | undefined,
  programId: string,
): number[] {
  if (!logMessages || logMessages.length === 0) return [];

  const result: number[] = [];
  // Stack of { programId, depth } for currently-open invokes.
  const stack: Array<{ id: string; depth: number }> = [];

  for (const line of logMessages) {
    const invoke = INVOKE_RE.exec(line);
    if (invoke) {
      stack.push({ id: invoke[1]!, depth: Number(invoke[2]) });
      continue;
    }
    const consumed = CONSUMED_RE.exec(line);
    if (consumed) {
      const top = stack[stack.length - 1];
      if (top && top.id === consumed[1] && top.depth === 1 && top.id === programId) {
        result.push(Number(consumed[2]));
      }
      continue;
    }
    // `Program <id> success` / `failed` closes the current frame.
    if (/^Program \S+ (success|failed)/.test(line)) {
      stack.pop();
    }
  }
  return result;
}
