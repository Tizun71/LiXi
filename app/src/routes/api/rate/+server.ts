// Today's USD→VND rate for the "≈ … ₫" hint, from ExchangeRate-API's open access endpoint
// (updated daily; attribution is shown next to the figure). Cached for six hours. When the
// rate can't be fetched the app just leaves the hint out.
import { json } from "@sveltejs/kit";
import { plausibleRate } from "#lib/lixi/vnd.ts";
import { fail } from "#lib/server/http.ts";
import type { RequestHandler } from "./$types";

const SOURCE = "https://open.er-api.com/v6/latest/USD";
const TTL_MS = 6 * 60 * 60 * 1000;
let cache: { at: number; rate: number; asOf: string } | null = null;
let inflight: Promise<void> | null = null;

async function refresh() {
  const res = await fetch(SOURCE, { signal: AbortSignal.timeout(5000) });
  const body = await res.json();
  const rate = body?.rates?.VND;
  if (body?.result !== "success" || !plausibleRate(rate)) throw new Error("no usable rate");
  cache = { at: Date.now(), rate, asOf: String(body.time_last_update_utc ?? "") };
}

export const GET: RequestHandler = async () => {
  if (!cache || Date.now() - cache.at > TTL_MS) {
    try {
      inflight ??= refresh().finally(() => (inflight = null));
      await inflight;
    } catch {
      if (!cache) return fail(502, "rate_unavailable");
    }
  }
  return json(
    { success: true, rate: cache!.rate, asOf: cache!.asOf, source: "ExchangeRate-API" },
    { headers: { "cache-control": "public, max-age=3600" } },
  );
};
