// Splits an envelope's total into shares. The contract only checks that each share is at least
// MIN_SHARE and that they add up; when `random` is set it hands them out in a random order.
import { LIMITS } from "../config";

export type Mode = "equal" | "lucky";

export class ShareError extends Error {}

/** Uniform random bigint in [0, max], from the platform CSPRNG. */
export function randomBelowOrEqual(max: bigint): bigint {
  if (max <= 0n) return 0n;
  const bits = max.toString(2).length;
  const bytes = Math.ceil(bits / 8);
  const mask = (1n << BigInt(bits)) - 1n;
  const buf = new Uint8Array(bytes);
  for (;;) {
    crypto.getRandomValues(buf);
    let x = 0n;
    for (const b of buf) x = (x << 8n) | BigInt(b);
    x &= mask;
    if (x <= max) return x;
  }
}

export function validate(total: bigint, count: number, minShare = LIMITS.minShare): void {
  if (!Number.isInteger(count) || count < 1) throw new ShareError("count");
  if (count > LIMITS.maxShares) throw new ShareError("too_many");
  if (total > LIMITS.maxTotal) throw new ShareError("too_large");
  if (total < minShare * BigInt(count)) throw new ShareError("too_small");
}

export function equalShares(total: bigint, count: number): bigint[] {
  validate(total, count);
  const n = BigInt(count);
  const base = total / n;
  const rest = Number(total % n);
  return Array.from({ length: count }, (_, i) => base + (i < rest ? 1n : 0n));
}

/**
 * "Lucky" split: everyone gets the minimum, and the rest is shared with the double-mean method
 * (each draw is uniform in [0, 2 × remaining / people left]), so the expected share is equal
 * but the amounts differ. The last share takes what is left.
 */
export function luckyShares(total: bigint, count: number, rand = randomBelowOrEqual): bigint[] {
  validate(total, count);
  const min = LIMITS.minShare;
  let left = total - min * BigInt(count);
  const out: bigint[] = [];
  for (let i = 0; i < count - 1; i++) {
    const cap = (left * 2n) / BigInt(count - i);
    const x = rand(cap);
    out.push(min + x);
    left -= x;
  }
  out.push(min + left);
  return out;
}

export function split(mode: Mode, total: bigint, count: number): bigint[] {
  return mode === "lucky" ? luckyShares(total, count) : equalShares(total, count);
}
