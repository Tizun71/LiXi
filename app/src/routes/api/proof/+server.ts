// Proof of reserves, read straight from the chain: the RedEnvelope contract's token balance
// next to the sum of every share still waiting in an open envelope. Anyone can rerun the same
// reads against the public RPC; this endpoint only saves them the work. Cached for 30 seconds.
import { json } from "@sveltejs/kit";
import { scValToNative } from "@stellar/stellar-sdk";
import { CONTRACTS, DEPLOYED } from "#lib/config.ts";
import { errorCode, getEnvelope, simulate, tokenBalance, type Envelope } from "#lib/lixi/contract.ts";
import { proof } from "#lib/lixi/stats.ts";
import { fail, limited } from "#lib/server/http.ts";
import type { RequestHandler } from "./$types";

const TTL_MS = 30_000;
// Past this many envelopes the page says it checked the newest ones only, and claims no proof.
const MAX_ENVELOPES = 1000;
let cache: { at: number; body: Record<string, unknown> } | null = null;

/**
 * Reads one envelope. An envelope whose storage was archived (untouched for months, long past
 * its expiry) comes back as null: it is counted and shown, never silently dropped.
 */
async function read(id: bigint): Promise<Envelope | null> {
  try {
    return await getEnvelope(id);
  } catch (e) {
    const text = e instanceof Error ? e.message : String(e);
    if (errorCode(e) === "not_found" || /archiv|restore/i.test(text)) return null;
    throw e;
  }
}

async function snapshot() {
  const next = BigInt(scValToNative(await simulate(CONTRACTS.lixi, "next_id", [])) as bigint);
  const total = Number(next > 1n ? next - 1n : 0n);
  const ids: bigint[] = [];
  for (let id = next - 1n; id >= 1n && ids.length < MAX_ENVELOPES; id--) ids.push(id);
  const envelopes: Envelope[] = [];
  let archived = 0;
  for (let i = 0; i < ids.length; i += 20) {
    for (const e of await Promise.all(ids.slice(i, i + 20).map(read))) {
      if (e) envelopes.push(e);
      else archived++;
    }
  }
  return { total, envelopes, archived };
}

async function load() {
  // The envelopes and the balance are separate reads. A claim landing between them would
  // make the books look short, so read the balance on both sides and retry if it moved.
  for (let attempt = 0; ; attempt++) {
    const before = await tokenBalance(CONTRACTS.lixi);
    const { total, envelopes, archived } = await snapshot();
    const balance = await tokenBalance(CONTRACTS.lixi);
    if (balance !== before && attempt < 3) continue;
    const p = proof(balance, total - archived, envelopes);
    return {
      success: true,
      contract: CONTRACTS.lixi,
      token: CONTRACTS.token,
      balance: String(p.balance),
      owed: String(p.owed),
      open: p.open,
      checked: p.checked,
      total,
      archived,
      backed: p.backed,
      settled: balance === before,
      at: new Date().toISOString(),
    };
  }
}

// One load at a time, shared by everyone who asks while it runs.
let inflight: Promise<Record<string, unknown>> | null = null;

export const GET: RequestHandler = async (event) => {
  if (!DEPLOYED) return fail(503, "not_deployed");
  if (limited(event, "proof", 240)) return fail(429, "rate_limited");
  if (!cache || Date.now() - cache.at > TTL_MS) {
    try {
      inflight ??= load().finally(() => (inflight = null));
      cache = { at: Date.now(), body: await inflight };
    } catch {
      if (!cache) return fail(502, "rpc_unavailable");
    }
  }
  return json(cache.body);
};
