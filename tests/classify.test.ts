import { describe, expect, it } from "vitest";
import { classifyInvocations, errorCodeFromDetail } from "@argus/core";

describe("classifyInvocations (PRD §14)", () => {
  it("marks every monitored invocation success when the tx succeeds", () => {
    const out = classifyInvocations({ err: null, monitoredInstructionIndexes: [0, 2] });
    expect(out.map((o) => o.status)).toEqual(["success", "success"]);
  });

  it("marks the failing invocation failed and siblings rolled_back", () => {
    // Program invoked at message indexes 1 and 3; index 1 is the failure.
    const out = classifyInvocations({
      err: { InstructionError: [1, { Custom: 6001 }] },
      monitoredInstructionIndexes: [1, 3],
    });
    expect(out[0]!.status).toBe("failed");
    expect(out[0]!.errorDetail).toEqual({ Custom: 6001 });
    expect(out[1]!.status).toBe("rolled_back");
  });

  it("rolls back all monitored invocations when another program's ix fails", () => {
    // Failure at message index 0 (not a monitored invocation).
    const out = classifyInvocations({
      err: { InstructionError: [0, "InvalidAccountData"] },
      monitoredInstructionIndexes: [1, 2],
    });
    expect(out.map((o) => o.status)).toEqual(["rolled_back", "rolled_back"]);
  });

  it("rolls back on a transaction-level (non-instruction) error", () => {
    const out = classifyInvocations({
      err: { InsufficientFundsForFee: {} },
      monitoredInstructionIndexes: [0],
    });
    expect(out[0]!.status).toBe("rolled_back");
  });
});

describe("errorCodeFromDetail", () => {
  it("formats a custom code, resolving the IDL name when available", () => {
    expect(errorCodeFromDetail({ Custom: 6000 }, (c) => (c === 6000 ? "SlippageExceeded" : undefined))).toBe(
      "SlippageExceeded (6000)",
    );
    expect(errorCodeFromDetail({ Custom: 9999 })).toBe("Custom(9999)");
  });

  it("passes through string variants", () => {
    expect(errorCodeFromDetail("InvalidAccountData")).toBe("InvalidAccountData");
  });

  it("returns null when there is no error", () => {
    expect(errorCodeFromDetail(null)).toBeNull();
  });
});
