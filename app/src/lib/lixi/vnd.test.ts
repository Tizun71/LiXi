import { describe, expect, it } from "vitest";
import { formatVnd, plausibleRate, toVnd } from "./vnd";

describe("đồng estimate", () => {
  it("values base units and rounds to the nearest thousand", () => {
    expect(toVnd(36_400_000n, 26_150)).toBe(95_000);
    expect(toVnd(88_800_000n, 26_150)).toBe(232_000);
    expect(formatVnd(1_234_000)).toBe("1.234.000 ₫");
  });
  it("rejects rates that can't be right", () => {
    expect(plausibleRate(26_150)).toBe(true);
    expect(plausibleRate(0)).toBe(false);
    expect(plausibleRate("26150")).toBe(false);
    expect(plausibleRate(Number.NaN)).toBe(false);
  });
});
