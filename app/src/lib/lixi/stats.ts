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

export type RecentClaim = { id: string; who: string; amount: bigint; at: number; design: number };

/** The newest claims across envelopes, newest first: the landing page's live feed. */
export function recentClaims(envelopes: Envelope[], n: number): RecentClaim[] {
  const all: RecentClaim[] = [];
  for (const e of envelopes) {
    for (const c of e.claims) all.push({ id: String(e.id), who: c.who, amount: c.amount, at: c.at, design: e.design });
  }
  return all.sort((a, b) => b.at - a.at).slice(0, n);
}

/** "CABC…WXYZ": enough of an address to tell wallets apart, not to read out. */
export function shortAddress(a: string): string {
  return a.length > 10 ? `${a.slice(0, 4)}…${a.slice(-4)}` : a;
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
