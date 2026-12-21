// Live numbers from the RedEnvelope contract for the landing page, cached
// for 30 seconds so a busy page does not hammer the RPC.
import { json } from "@sveltejs/kit";
import { scValToNative } from "@stellar/stellar-sdk";
import { CONTRACTS, DEPLOYED } from "#lib/config.ts";
import { getEnvelope, simulate, type Envelope } from "#lib/lixi/contract.ts";
import { summarize } from "#lib/lixi/stats.ts";
import { fail } from "#lib/server/http.ts";
import type { RequestHandler } from "./$types";

const TTL_MS = 30_000;
const SAMPLE = 60;
let cache: { at: number; body: Record<string, unknown> } | null = null;

async function load() {
  const next = BigInt(scValToNative(await simulate(CONTRACTS.lixi, "next_id", [])) as bigint);
  const count = Number(next > 1n ? next - 1n : 0n);
  const ids: bigint[] = [];
  for (let id = next - 1n; id >= 1n && ids.length < SAMPLE; id--) ids.push(id);
  const envelopes: Envelope[] = [];
  for (let i = 0; i < ids.length; i += 10) {
    const batch = await Promise.allSettled(ids.slice(i, i + 10).map((id) => getEnvelope(id)));
    for (const r of batch) if (r.status === "fulfilled") envelopes.push(r.value);
  }
  const s = summarize(count, envelopes);
  return { success: true, envelopes: s.envelopes, opened: s.opened, given: String(s.given), sampled: s.sampled };
}

export const GET: RequestHandler = async () => {
  if (!DEPLOYED) return fail(503, "not_deployed");
  if (!cache || Date.now() - cache.at > TTL_MS) {
    try {
      cache = { at: Date.now(), body: await load() };
    } catch {
      if (!cache) return fail(502, "rpc_unavailable");
    }
  }
  return json(cache.body);
};
