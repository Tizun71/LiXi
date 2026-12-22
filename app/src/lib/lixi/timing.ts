// When a timed envelope ("lì xì giao thừa") opens, and how long until then.
import { LIMITS } from "../config";

const DAY = 86_400;
/** The contract's 30-day limit, less a minute so a transaction still fits once it lands. */
const MAX_LIFETIME = LIMITS.maxLifetimeDays * DAY - 60;
/** Keep a timed envelope open at least this long after it unlocks. */
export const MIN_OPEN_WINDOW = DAY;
/** The chain's clock trails the wall clock by up to one ledger (~5 s): wait a little past it. */
export const LEDGER_SLACK = 6;

/** Midnight on the first day of the lunar new year, Vietnam time (UTC+7), as unix seconds. */
const TET = [
  { year: 2027, name: "Đinh Mùi", at: Date.UTC(2027, 1, 5, 17) / 1000 },
  { year: 2028, name: "Mậu Thân", at: Date.UTC(2028, 0, 25, 17) / 1000 },
  { year: 2029, name: "Kỷ Dậu", at: Date.UTC(2029, 1, 12, 17) / 1000 },
];

/** The next giao thừa, and from when an envelope can be timed to open at it. */
export function upcomingTet(now: number): { year: number; name: string; at: number; bookableFrom: number } | null {
  const t = TET.find((x) => x.at > now);
  return t ? { ...t, bookableFrom: t.at + MIN_OPEN_WINDOW - MAX_LIFETIME } : null;
}

/** The next giao thừa that an envelope created now can still open at, if any. */
export function nextGiaoThua(now: number): { year: number; name: string; at: number } | null {
  return TET.find((t) => t.at > now && t.at + MIN_OPEN_WINDOW <= now + MAX_LIFETIME) ?? null;
}

/** The coming local midnight for a browser at `offsetMinutes` from UTC (as Date#getTimezoneOffset). */
export function nextMidnight(now: number, offsetMinutes: number): number {
  const local = now - offsetMinutes * 60;
  return (Math.floor(local / DAY) + 1) * DAY + offsetMinutes * 60;
}

/**
 * Expiry for an envelope that opens at `opensAt` (0 = now) and should stay open `days` after,
 * held inside the contract's 30-day limit. Null when it would not stay open a full day.
 */
export function expiryFor(now: number, opensAt: number, days: number): number | null {
  const start = Math.max(now, opensAt);
  const expires = Math.min(start + days * DAY, now + MAX_LIFETIME);
  return expires - start >= Math.min(MIN_OPEN_WINDOW, days * DAY) ? expires : null;
}

/** Seconds left split for a countdown: "2 ngày 03:04:05" style. */
export function countdown(left: number): { days: number; clock: string } {
  const s = Math.max(0, Math.floor(left));
  const days = Math.floor(s / DAY);
  const pad = (n: number) => String(n).padStart(2, "0");
  const r = s % DAY;
  return { days, clock: `${pad(Math.floor(r / 3600))}:${pad(Math.floor((r % 3600) / 60))}:${pad(r % 60)}` };
}
