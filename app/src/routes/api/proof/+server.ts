// Proof of reserves, read straight from the chain: the RedEnvelope contract's token balance
// next to the sum of every share still waiting in an open envelope. Anyone can rerun the same
// reads against the public RPC; this endpoint only saves them the work. Cached for 30 seconds.
import { json } from "@sveltejs/kit";
import { scValToNative } from "@stellar/stellar-sdk";
import { CONTRACTS, DEPLOYED } from "#lib/config.ts";
import { getEnvelope, simulate, tokenBalance, type Envelope } from "#lib/lixi/contract.ts";
import { proof } from "#lib/lixi/stats.ts";
import { fail } from "#lib/server/http.ts";
import type { RequestHandler } from "./$types";

const TTL_MS = 30_000;
// Past this many envelopes the page says it checked the newest ones only, and claims no proof.
const MAX_ENVELOPES = 1000;
let cache: { at: number; body: Record<string, unknown> } | null = null;

async function load() {
  const next = BigInt(scValToNative(await simulate(CONTRACTS.lixi, "next_id", [])) as bigint);
  const total = Number(next > 1n ? next - 1n : 0n);
  const ids: bigint[] = [];
  for (let id = next - 1n; id >= 1n && ids.length < MAX_ENVELOPES; id--) ids.push(id);
  const envelopes: Envelope[] = [];
  for (let i = 0; i < ids.length; i += 20) {
    // Every read has to succeed: a proof with holes in it is no proof.
    envelopes.push(...(await Promise.all(ids.slice(i, i + 20).map((id) => getEnvelope(id)))));
  }
  const balance = await tokenBalance(CONTRACTS.lixi);
  const p = proof(balance, total, envelopes);
  return {
    success: true,
    contract: CONTRACTS.lixi,
    token: CONTRACTS.token,
    balance: String(p.balance),
    owed: String(p.owed),
    open: p.open,
    checked: p.checked,
    total: p.total,
    backed: p.backed,
    at: new Date().toISOString(),
  };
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
