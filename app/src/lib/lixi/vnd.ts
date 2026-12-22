// What a dollar amount is worth in đồng, so a recipient in Vietnam reads "≈ 95.000 ₫"
// instead of a figure in a currency they don't use day to day. Display only: the money
// stays in dollars on chain.

/** A USD→VND rate is plausible if it sits in a wide band around today's (~26,000). */
export function plausibleRate(rate: unknown): rate is number {
  return typeof rate === "number" && Number.isFinite(rate) && rate > 10_000 && rate < 100_000;
}

/** Base units (7 decimals) of a dollar token, valued in đồng and rounded to the nearest 1.000 ₫. */
export function toVnd(units: bigint, rate: number, decimals = 7): number {
  const dollars = Number(units) / 10 ** decimals;
  return Math.round((dollars * rate) / 1000) * 1000;
}

export function formatVnd(vnd: number): string {
  return `${vnd.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")} ₫`;
}
