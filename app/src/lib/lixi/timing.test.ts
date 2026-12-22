import { describe, expect, it } from "vitest";
import { countdown, expiryFor, nextGiaoThua, nextMidnight, upcomingTet } from "./timing";

const DAY = 86_400;

describe("timed envelopes", () => {
  it("knows giao thừa only once it fits in the 30-day limit", () => {
    const tet2027 = Date.UTC(2027, 1, 5, 17) / 1000; // 00:00 on Feb 6 in Vietnam
    expect(nextGiaoThua(Date.UTC(2026, 11, 29) / 1000)).toBeNull();
    expect(nextGiaoThua(Date.UTC(2027, 0, 10) / 1000)?.at).toBe(tet2027);
    expect(nextGiaoThua(Date.UTC(2027, 0, 10) / 1000)?.name).toBe("Đinh Mùi");
    expect(nextGiaoThua(tet2027 + 1)).toBeNull();
  });

  it("says when giao thừa becomes bookable", () => {
    const t = upcomingTet(Date.UTC(2026, 11, 22) / 1000)!;
    expect(t.year).toBe(2027);
    expect(nextGiaoThua(t.bookableFrom - 1)).toBeNull();
    expect(nextGiaoThua(t.bookableFrom)?.year).toBe(2027);
  });

  it("finds the coming midnight in the sender's time zone", () => {
    const noonVn = Date.UTC(2026, 11, 22, 5) / 1000; // 12:00 in Hồ Chí Minh City
    expect(nextMidnight(noonVn, -420)).toBe(Date.UTC(2026, 11, 22, 17) / 1000);
    expect(nextMidnight(Date.UTC(2026, 11, 22, 23, 59) / 1000, 0)).toBe(Date.UTC(2026, 11, 23) / 1000);
  });

  it("keeps the expiry inside the contract limit and after the opening", () => {
    const now = 1_800_000_000;
    expect(expiryFor(now, 0, 3)).toBe(now + 3 * DAY);
    expect(expiryFor(now, now + DAY, 3)).toBe(now + 4 * DAY);
    expect(expiryFor(now, now + 28 * DAY, 3)).toBe(now + 30 * DAY - 60);
    expect(expiryFor(now, now + 29 * DAY, 3)).toBeNull();
  });

  it("formats what is left", () => {
    expect(countdown(2 * DAY + 3 * 3600 + 4 * 60 + 5)).toEqual({ days: 2, clock: "03:04:05" });
    expect(countdown(-5)).toEqual({ days: 0, clock: "00:00:00" });
  });
});
