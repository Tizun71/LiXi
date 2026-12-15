// Submits a claim. The browser signs the claim digest with the key from the link fragment;
// the signature commits to the recipient, so this server cannot redirect the money.
import { json } from "@sveltejs/kit";
import { Address, StrKey, nativeToScVal, scValToNative } from "@stellar/stellar-sdk";
import { CONTRACTS, DEPLOYED } from "#lib/config.ts";
import { RejectedError, invoke } from "#lib/server/chain.ts";
import { fail, limited, readJson, toFailure } from "#lib/server/http.ts";
import type { RequestHandler } from "./$types";

export const POST: RequestHandler = async (event) => {
  if (!DEPLOYED) return fail(503, "not_deployed");
  if (limited(event, "claim", 30)) return fail(429, "rate_limited");
  try {
    const { id, recipient, signature } = await readJson(event, 2048);
    if (typeof id !== "string" || !/^\d{1,19}$/.test(id)) throw new RejectedError("bad_request");
    if (typeof recipient !== "string" || !(StrKey.isValidContract(recipient) || StrKey.isValidEd25519PublicKey(recipient))) {
      throw new RejectedError("bad_request");
    }
    if (typeof signature !== "string" || !/^[0-9a-f]{128}$/i.test(signature)) throw new RejectedError("bad_request");
    const res = await invoke(CONTRACTS.lixi, "claim", [
      nativeToScVal(BigInt(id), { type: "u64" }),
      new Address(recipient).toScVal(),
      nativeToScVal(Buffer.from(signature, "hex"), { type: "bytes" }),
    ]);
    const amount = res.returnValue ? String(scValToNative(res.returnValue)) : "0";
    return json({ success: true, hash: res.hash, amount });
  } catch (err) {
    return toFailure(err);
  }
};
