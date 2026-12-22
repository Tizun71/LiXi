import { describe, expect, it } from "vitest";
import { owed, proof, recentClaims, shortAddress, summarize } from "./stats";
import type { Envelope } from "./contract";

const env = (amounts: bigint[]) => ({ claims: amounts.map((amount, i) => ({ who: `G${i}`, amount, at: i })) }) as Envelope;

describe("landing stats", () => {
  it("adds up opened shares and money given", () => {
    const s = summarize(3, [env([10n, 20n]), env([]), env([5n])]);
    expect(s).toEqual({ envelopes: 3, opened: 3, given: 35n, sampled: 3 });
  });
});

const box = (total: bigint, status: "Open" | "Done" | "Reclaimed", paid: bigint[]) =>
  ({ total, status, claims: paid.map((amount, i) => ({ who: `G${i}`, amount, at: i })) }) as unknown as Envelope;

describe("proof of reserves", () => {
  it("owes the unclaimed part of open envelopes only", () => {
    const list = [box(100n, "Open", [30n]), box(50n, "Done", [50n]), box(80n, "Reclaimed", [10n]), box(20n, "Open", [])];
    expect(owed(list)).toBe(90n);
  });
  it("is backed when the balance covers what is owed and every envelope was read", () => {
    const list = [box(100n, "Open", [30n])];
    expect(proof(70n, 1, list).backed).toBe(true);
    expect(proof(69n, 1, list).backed).toBe(false);
    expect(proof(500n, 2, list).backed).toBe(false);
  });
});

describe("live feed", () => {
  it("lists the newest claims across envelopes first", () => {
    const a = { id: 1n, design: 0, claims: [{ who: "GA", amount: 1n, at: 10 }, { who: "GB", amount: 2n, at: 30 }] };
    const b = { id: 2n, design: 3, claims: [{ who: "GC", amount: 3n, at: 20 }] };
    const r = recentClaims([a, b] as unknown as Envelope[], 2);
    expect(r.map((c) => c.who)).toEqual(["GB", "GC"]);
    expect(r[1]).toMatchObject({ id: "2", design: 3, amount: 3n });
  });
  it("shortens addresses", () => {
    expect(shortAddress("CBWGSESKHFQZEKV24L4UP4O6FQXFNIQOIMZACZE4QVKXMQRU4I4V4A3K")).toBe("CBWG…4A3K");
  });
});
