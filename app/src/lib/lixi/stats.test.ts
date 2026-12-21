import { describe, expect, it } from "vitest";
import { summarize } from "./stats";
import type { Envelope } from "./contract";

const env = (amounts: bigint[]) => ({ claims: amounts.map((amount, i) => ({ who: `G${i}`, amount, at: i })) }) as Envelope;

describe("landing stats", () => {
  it("adds up opened shares and money given", () => {
    const s = summarize(3, [env([10n, 20n]), env([]), env([5n])]);
    expect(s).toEqual({ envelopes: 3, opened: 3, given: 35n, sampled: 3 });
  });
});
