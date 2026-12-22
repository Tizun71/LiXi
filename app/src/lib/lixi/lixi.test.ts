import { describe, expect, it } from "vitest";
import vectors from "../../../../test-vectors/claim_digest.json";
import { formatAmount, parseAmount, setAmountStyle, toPlain } from "./amount";
import { fromHex, toHex } from "./bytes";
import { claimDigest } from "./digest";
import { claimKeypair, decodeSeed, decryptGreeting, encodeSeed, encryptGreeting, newSeed, seedFromHash } from "./seed";
import { ShareError, equalShares, luckyShares } from "./shares";
import { LIMITS } from "../config";

describe("amount", () => {
  it("writes plain amounts for links", () => {
    expect(toPlain(36_400_000n)).toBe("3.64");
    expect(toPlain(12_345_000_000_000n)).toBe("1234500");
    expect(parseAmount(toPlain(36_400_000n))).toBe(36_400_000n);
  });
  it("switches separators for English", () => {
    setAmountStyle("en");
    expect(formatAmount(12_345_678_900n)).toBe("1,234.56");
    setAmountStyle("vi");
    expect(formatAmount(12_345_678_900n)).toBe("1.234,56");
  });
  it("parses dot and comma decimals", () => {
    expect(parseAmount("12")).toBe(120_000_000n);
    expect(parseAmount("0.5")).toBe(5_000_000n);
    expect(parseAmount("1,25")).toBe(12_500_000n);
    expect(parseAmount("0.0000001")).toBe(1n);
  });
  it("rejects junk and too many decimals", () => {
    for (const s of ["", "abc", "-1", "1e5", "0.00000001", "1.2.3"]) expect(parseAmount(s)).toBeNull();
  });
  it("formats in Vietnamese style", () => {
    expect(formatAmount(12_345_670_000n)).toBe("1.234,56");
    expect(formatAmount(10_000_000n)).toBe("1");
    expect(formatAmount(1n, 7)).toBe("0,0000001");
  });
});

describe("shares", () => {
  it("equal split adds up and differs by at most one unit", () => {
    const s = equalShares(10_000_001n, 3);
    expect(s.reduce((a, b) => a + b)).toBe(10_000_001n);
    expect(Math.max(...s.map(Number)) - Math.min(...s.map(Number))).toBeLessThanOrEqual(1);
  });
  it("lucky split adds up and respects the minimum", () => {
    for (let run = 0; run < 200; run++) {
      const n = 1 + (run % LIMITS.maxShares);
      const total = LIMITS.minShare * BigInt(n) + BigInt(run) * 1_234_567n;
      const s = luckyShares(total, n);
      expect(s).toHaveLength(n);
      expect(s.reduce((a, b) => a + b)).toBe(total);
      for (const x of s) expect(x >= LIMITS.minShare).toBe(true);
    }
  });
  it("rejects impossible splits", () => {
    expect(() => equalShares(LIMITS.minShare * 2n - 1n, 2)).toThrow(ShareError);
    expect(() => equalShares(LIMITS.maxTotal + 1n, 1)).toThrow(ShareError);
    expect(() => equalShares(10n ** 9n, LIMITS.maxShares + 1)).toThrow(ShareError);
    expect(() => equalShares(10n ** 9n, 0)).toThrow(ShareError);
  });
});

describe("seed and greeting", () => {
  it("round-trips the seed through the link fragment", () => {
    const seed = newSeed();
    expect(seedFromHash(`#k=${encodeSeed(seed)}`)).toEqual(seed);
    expect(seedFromHash("#k=short")).toBeNull();
    expect(seedFromHash("")).toBeNull();
    expect(() => decodeSeed("!!")).toThrow();
  });
  it("encrypts the greeting so only the link holder can read it", async () => {
    const seed = newSeed();
    const box = await encryptGreeting(seed, "Năm mới phát tài 🧧");
    expect(box.length).toBeLessThanOrEqual(LIMITS.maxGreetingBytes);
    expect(await decryptGreeting(seed, box)).toBe("Năm mới phát tài 🧧");
    expect(await decryptGreeting(newSeed(), box)).toBeNull();
    expect(await decryptGreeting(seed, new Uint8Array())).toBe("");
  });
  it("refuses a greeting that would not fit on chain", async () => {
    await expect(encryptGreeting(newSeed(), "x".repeat(229))).rejects.toThrow();
  });
});

describe("claim digest matches the contract's test vectors", () => {
  const seed = fromHex(vectors.seed);
  const kp = claimKeypair(seed);
  it("derives the same claim key", () => {
    expect(toHex(kp.rawPublicKey())).toBe(vectors.public_key);
  });
  for (const c of vectors.cases) {
    it(`id ${c.id} to ${c.recipient.slice(0, 6)}…`, () => {
      const d = claimDigest(vectors.network_passphrase, vectors.contract, BigInt(c.id), c.recipient);
      expect(toHex(d)).toBe(c.digest);
      expect(toHex(kp.sign(d))).toBe(c.signature);
    });
  }
});
