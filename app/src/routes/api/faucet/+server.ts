// Testnet only: asks the on-chain faucet contract to mint test dollars to an address.
import { json } from "@sveltejs/kit";
import { Address, StrKey, scValToNative } from "@stellar/stellar-sdk";
import { CONTRACTS, DEPLOYED } from "#lib/config.ts";
import { RejectedError, invoke } from "#lib/server/chain.ts";
import { fail, limited, readJson, toFailure } from "#lib/server/http.ts";
import type { RequestHandler } from "./$types";

export const POST: RequestHandler = async (event) => {
  if (!DEPLOYED || !CONTRACTS.faucet) return fail(503, "not_deployed");
  if (limited(event, "faucet", 6)) return fail(429, "rate_limited");
  try {
    const { to } = await readJson(event, 1024);
    if (typeof to !== "string" || !(StrKey.isValidContract(to) || StrKey.isValidEd25519PublicKey(to))) {
      throw new RejectedError("bad_request");
    }
    const res = await invoke(CONTRACTS.faucet, "drip", [new Address(to).toScVal()]);
    const amount = res.returnValue ? String(scValToNative(res.returnValue)) : "0";
    return json({ success: true, hash: res.hash, amount });
  } catch (err) {
    if (err instanceof RejectedError && /Error\(Contract, #1\)/.test(err.message)) {
      return fail(429, "too_soon", "Faucet already used today");
    }
    return toFailure(err);
  }
};
