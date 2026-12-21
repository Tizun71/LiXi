import type { Claim } from "./contract";

export type BoardRow = Claim & { rank: number; luckiest: boolean };

/**
 * Claims in the order they were grabbed, each with its place and a flag on
 * the biggest share. The crown only makes sense for a lucky split with at
 * least two people in, and a tie gives it to whoever grabbed first.
 */
export function board(claims: Claim[], random: boolean): BoardRow[] {
  const ordered = [...claims].sort((a, b) => a.at - b.at);
  let best = -1;
  if (random && ordered.length >= 2) {
    best = 0;
    for (let i = 1; i < ordered.length; i++) if (ordered[i].amount > ordered[best].amount) best = i;
  }
  return ordered.map((c, i) => ({ ...c, rank: i + 1, luckiest: i === best }));
}
