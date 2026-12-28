import { describe, expect, it } from "vitest";
import { isInsufficientBalanceResult } from "./submit-result.ts";

describe("isInsufficientBalanceResult", () => {
  it("spots a fee channel that ran out of XLM", () => {
    // What the live faucet returned on 28 December, when its fee channel was empty.
    expect(isInsufficientBalanceResult("AAAAAAADAFj////5AAAAAA==")).toBe(true);
  });
  it("ignores other results and junk", () => {
    expect(isInsufficientBalanceResult("AAAAAAAAAGT////7AAAAAA==")).toBe(false); // txBadSeq
    expect(isInsufficientBalanceResult("TRY_AGAIN_LATER")).toBe(false);
  });
});
