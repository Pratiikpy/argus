import { describe, expect, it } from "vitest";
import { IdlResolver, parseTransaction } from "@argus/core";
import {
  buildTx,
  FEE_PAYER_B,
  FIXTURE_IDL,
  instructionError,
  PROGRAM_ID,
} from "./fixtures.js";

const idl = new IdlResolver(FIXTURE_IDL);

describe("parseTransaction", () => {
  it("resolves instruction names from the IDL and attributes CU on success", () => {
    const tx = buildTx({
      signature: "sig_success",
      slot: 100,
      invokes: [{ name: "deposit" }],
      cu: [4200],
    });
    const out = parseTransaction(tx, PROGRAM_ID, idl);
    expect(out).toHaveLength(1);
    expect(out[0]!.instructionName).toBe("deposit");
    expect(out[0]!.status).toBe("success");
    expect(out[0]!.computeUnits).toBe(4200);
    expect(out[0]!.caller).toBeDefined();
  });

  it("emits one row per top-level invocation, sharing the signature", () => {
    const tx = buildTx({
      signature: "sig_multi",
      slot: 101,
      invokes: [{ name: "deposit" }, { name: "withdraw" }],
      cu: [1000, 2000],
    });
    const out = parseTransaction(tx, PROGRAM_ID, idl);
    expect(out).toHaveLength(2);
    expect(out.map((o) => o.invocationIndex)).toEqual([0, 1]);
    expect(new Set(out.map((o) => o.signature))).toEqual(new Set(["sig_multi"]));
    expect(out.map((o) => o.computeUnits)).toEqual([1000, 2000]);
  });

  it("ignores transactions that do not invoke the program at top level", () => {
    const tx = buildTx({
      signature: "sig_other",
      slot: 102,
      invokes: [{ name: "noop", program: "Other1Program111111111111111111111111111111" }],
    });
    expect(parseTransaction(tx, PROGRAM_ID, idl)).toHaveLength(0);
  });

  it("classifies a failed instruction and resolves the error code, CU=0", () => {
    const tx = buildTx({
      signature: "sig_fail",
      slot: 103,
      caller: FEE_PAYER_B,
      invokes: [{ name: "withdraw" }],
      err: instructionError(0, 6000), // instructions[0] is the program invoke
    });
    const out = parseTransaction(tx, PROGRAM_ID, idl);
    expect(out[0]!.status).toBe("failed");
    expect(out[0]!.errorCode).toBe("SlippageExceeded (6000)");
    expect(out[0]!.computeUnits).toBe(0);
    expect(out[0]!.caller).toBe(FEE_PAYER_B);
  });

  it("falls back to ix_<disc> when no IDL is loaded", () => {
    const tx = buildTx({ signature: "sig_noidl", slot: 104, invokes: [{ name: "deposit" }], cu: [10] });
    const out = parseTransaction(tx, PROGRAM_ID); // no resolver
    expect(out[0]!.instructionName).toMatch(/^ix_[0-9a-f]{8}$/);
  });
});
