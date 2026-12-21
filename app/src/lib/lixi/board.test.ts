import { describe, expect, it } from "vitest";
import { board } from "./board";

const c = (who: string, amount: bigint, at: number) => ({ who, amount, at });

describe("claim board", () => {
  it("orders by time and crowns the biggest lucky share", () => {
    const rows = board([c("B", 30n, 20), c("A", 10n, 10), c("C", 60n, 30)], true);
    expect(rows.map((r) => r.who)).toEqual(["A", "B", "C"]);
    expect(rows.map((r) => r.rank)).toEqual([1, 2, 3]);
    expect(rows.filter((r) => r.luckiest).map((r) => r.who)).toEqual(["C"]);
  });
  it("gives a tie to whoever grabbed first", () => {
    const rows = board([c("A", 50n, 1), c("B", 50n, 2)], true);
    expect(rows.find((r) => r.luckiest)?.who).toBe("A");
  });
  it("has no crown for equal splits or a single claim", () => {
    expect(board([c("A", 5n, 1), c("B", 5n, 2)], false).some((r) => r.luckiest)).toBe(false);
    expect(board([c("A", 5n, 1)], true).some((r) => r.luckiest)).toBe(false);
  });
});
