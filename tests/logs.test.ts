import { describe, expect, it } from "vitest";
import { topLevelComputeUnits } from "@argus/core";
import { PROGRAM_ID } from "./fixtures.js";

describe("topLevelComputeUnits", () => {
  it("collects CU for each top-level invocation, ignoring CPI (depth > 1)", () => {
    const logs = [
      `Program ${PROGRAM_ID} invoke [1]`,
      `Program TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA invoke [2]`,
      `Program TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA consumed 3000 of 190000 compute units`,
      `Program TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA success`,
      `Program ${PROGRAM_ID} consumed 12000 of 200000 compute units`,
      `Program ${PROGRAM_ID} success`,
      `Program ${PROGRAM_ID} invoke [1]`,
      `Program ${PROGRAM_ID} consumed 8000 of 200000 compute units`,
      `Program ${PROGRAM_ID} success`,
    ];
    // The inner Token program CU (3000) must not be attributed to PROGRAM_ID.
    expect(topLevelComputeUnits(logs, PROGRAM_ID)).toEqual([12000, 8000]);
  });

  it("returns empty for missing logs", () => {
    expect(topLevelComputeUnits(null, PROGRAM_ID)).toEqual([]);
    expect(topLevelComputeUnits([], PROGRAM_ID)).toEqual([]);
  });
});
