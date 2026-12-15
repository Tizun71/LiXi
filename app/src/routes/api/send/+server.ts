// Fee-sponsoring relayer for smart-account-kit: it POSTs {func, auth} (base64 XDR), we check the
// call is one this app sponsors, pay the fee and answer {success, data: {hash}}.
import { json } from "@sveltejs/kit";
import { xdr } from "@stellar/stellar-sdk";
import { DEPLOYED } from "#lib/config.ts";
import { RejectedError, checkSponsored, submitHostFunction } from "#lib/server/chain.ts";
import { fail, limited, readJson, toFailure } from "#lib/server/http.ts";
import type { RequestHandler } from "./$types";

export const POST: RequestHandler = async (event) => {
  if (!DEPLOYED) return fail(503, "not_deployed");
  if (limited(event, "send", 40)) return fail(429, "rate_limited", "Too many requests, try again later");
  try {
    const body = await readJson(event);
    if (typeof body.func !== "string" || !Array.isArray(body.auth) || !body.auth.every((a) => typeof a === "string")) {
      throw new RejectedError("bad_request");
    }
    let func: xdr.HostFunction;
    let auth: xdr.SorobanAuthorizationEntry[];
    try {
      func = xdr.HostFunction.fromXDR(body.func, "base64");
      auth = (body.auth as string[]).map((a) => xdr.SorobanAuthorizationEntry.fromXDR(a, "base64"));
    } catch {
      throw new RejectedError("bad_request", "invalid XDR");
    }
    checkSponsored(func, auth);
    const { hash } = await submitHostFunction(func, auth);
    return json({ success: true, data: { hash, status: "confirmed" } });
  } catch (err) {
    return toFailure(err);
  }
};
