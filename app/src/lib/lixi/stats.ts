import type { Envelope } from "./contract";

export type Stats = {
  envelopes: number;
  opened: number;
  given: bigint;
  /** How many envelopes the totals cover, counted back from the newest. */
  sampled: number;
};

/** Totals for the landing page: envelopes made, shares opened and money handed out. */
export function summarize(count: number, envelopes: Envelope[]): Stats {
  let opened = 0;
  let given = 0n;
  for (const e of envelopes) {
    opened += e.claims.length;
    for (const c of e.claims) given += c.amount;
  }
  return { envelopes: count, opened, given, sampled: envelopes.length };
}
