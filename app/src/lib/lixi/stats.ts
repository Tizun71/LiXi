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

/**
 * What the contract still owes: every share of an open envelope that nobody has taken yet.
 * Done and reclaimed envelopes owe nothing; an expired one still owes its sender.
 */
export function owed(envelopes: Envelope[]): bigint {
  let total = 0n;
  for (const e of envelopes) {
    if (e.status !== "Open") continue;
    const paid = e.claims.reduce((a, c) => a + c.amount, 0n);
    total += e.total - paid;
  }
  return total;
}

export type Proof = { balance: bigint; owed: bigint; open: number; checked: number; total: number; backed: boolean };

/** The contract is fully backed when its token balance covers everything it owes. */
export function proof(balance: bigint, total: number, envelopes: Envelope[]): Proof {
  const o = owed(envelopes);
  return {
    balance,
    owed: o,
    open: envelopes.filter((e) => e.status === "Open").length,
    checked: envelopes.length,
    total,
    backed: envelopes.length === total && balance >= o,
  };
}
