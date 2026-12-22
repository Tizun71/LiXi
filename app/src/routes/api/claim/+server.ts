// Submits a claim. The browser signs the claim digest with the key from the link fragment;
// the signature commits to the recipient, so this server cannot redirect the money.
//
// Claims are idempotent from the caller's side: if this wallet already holds a share of the
// envelope (a retry, a double tap, or a submit whose answer was lost), the answer is the
// share it got, not an error. The chain is the source of truth for that.

/** The share `recipient` already took from envelope `id`, if any. */
async function existingShare(id: string, recipient: string): Promise<bigint | null> {
  try {
    const env = await getEnvelope(BigInt(id));
    return env.claims.find((c) => c.who === recipient)?.amount ?? null;
  } catch {
    return null;
  }
}
import { json } from "@sveltejs/kit";
import { Address, StrKey, nativeToScVal, scValToNative } from "@stellar/stellar-sdk";
import { DEPLOYED, lixiFor } from "#lib/config.ts";
import { RejectedError, invoke } from "#lib/server/chain.ts";
import { getEnvelope } from "#lib/lixi/contract.ts";
import { fail, limited, readJson, toFailure } from "#lib/server/http.ts";
import type { RequestHandler } from "./$types";

export const POST: RequestHandler = async (event) => {
  if (!DEPLOYED) return fail(503, "not_deployed");
  if (limited(event, "claim", 30)) return fail(429, "rate_limited");
  let claimArgs: { id: string; recipient: string } | null = null;
  try {
    const { id, recipient, signature } = await readJson(event, 2048);
    if (typeof id !== "string" || !/^\d{1,19}$/.test(id)) throw new RejectedError("bad_request");
    if (typeof recipient !== "string" || !(StrKey.isValidContract(recipient) || StrKey.isValidEd25519PublicKey(recipient))) {
      throw new RejectedError("bad_request");
    }
    if (typeof signature !== "string" || !/^[0-9a-f]{128}$/i.test(signature)) throw new RejectedError("bad_request");
    claimArgs = { id, recipient };
    const before = await existingShare(id, recipient);
    if (before !== null) return json({ success: true, hash: null, amount: String(before), already: true });
    const res = await invoke(lixiFor(BigInt(id)), "claim", [
      nativeToScVal(BigInt(id), { type: "u64" }),
      new Address(recipient).toScVal(),
      nativeToScVal(Buffer.from(signature, "hex"), { type: "bytes" }),
    ]);
    const amount = res.returnValue ? String(scValToNative(res.returnValue)) : "0";
    return json({ success: true, hash: res.hash, amount });
  } catch (err) {
    // A submit can land on chain even when waiting for it timed out or failed: look before
    // telling someone their money didn't arrive.
    if (claimArgs) {
      const after = await existingShare(claimArgs.id, claimArgs.recipient);
      if (after !== null) return json({ success: true, hash: null, amount: String(after), already: true });
    }
    return toFailure(err);
  }
};
