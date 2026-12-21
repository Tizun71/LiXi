import { describe, expect, it } from "vitest";
import { Keypair, StrKey } from "@stellar/stellar-sdk";
import { recipientProblem } from "./transfer";

describe("send to another wallet", () => {
  const g = Keypair.random().publicKey();
  const c = StrKey.encodeContract(new Uint8Array(32).fill(7));

  it("accepts account and contract addresses", () => {
    expect(recipientProblem(g, null)).toBeNull();
    expect(recipientProblem(` ${c} `, null)).toBeNull();
  });
  it("rejects typos and sending to yourself", () => {
    expect(recipientProblem(g.slice(0, -1) + (g.endsWith("A") ? "B" : "A"), null)).toBe("bad_address");
    expect(recipientProblem("hello", null)).toBe("bad_address");
    expect(recipientProblem(c, c)).toBe("self_transfer");
  });
});
