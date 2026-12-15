// Token amounts are bigints in the token's smallest unit (7 decimals for Stellar assets).
const DECIMALS = 7;
const UNIT = 10n ** BigInt(DECIMALS);

/** Parses "12", "12.5" or "12,5" into base units. Returns null for anything else. */
export function parseAmount(input: string, decimals = DECIMALS): bigint | null {
  const s = input.trim().replace(",", ".");
  if (!/^\d{1,12}(\.\d*)?$/.test(s)) return null;
  const [whole, frac = ""] = s.split(".");
  if (frac.length > decimals) return null;
  return BigInt(whole) * 10n ** BigInt(decimals) + BigInt(frac.padEnd(decimals, "0") || "0");
}

/** Formats base units for display, trimming trailing zeros, at most `maxFrac` decimals (rounded down). */
export function formatAmount(value: bigint, maxFrac = 2, decimals = DECIMALS): string {
  const neg = value < 0n;
  const v = neg ? -value : value;
  const unit = 10n ** BigInt(decimals);
  const whole = v / unit;
  let frac = (v % unit).toString().padStart(decimals, "0").slice(0, maxFrac).replace(/0+$/, "");
  const w = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${neg ? "-" : ""}${w}${frac ? "," + frac : ""}`;
}

export { UNIT };
