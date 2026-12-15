import { json, type RequestEvent } from "@sveltejs/kit";
import { allow } from "./ratelimit";
import { RejectedError } from "./chain";
import { errorCode } from "#lib/lixi/contract.ts";

export function fail(status: number, code: string, message = code) {
  // `success: false` and `message` are what smart-account-kit's relayer client reads.
  return json({ success: false, code, message }, { status });
}

export async function readJson(event: RequestEvent, maxBytes = 64 * 1024): Promise<Record<string, unknown>> {
  const text = await event.request.text();
  if (text.length > maxBytes) throw new RejectedError("too_large");
  const body = JSON.parse(text);
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new RejectedError("bad_request");
  return body;
}

export function limited(event: RequestEvent, name: string, limit: number, windowMs = 60 * 60 * 1000): boolean {
  let ip = "unknown";
  try {
    ip = event.getClientAddress();
  } catch {}
  return !allow(`${name}:${ip}`, limit, windowMs);
}

export function toFailure(err: unknown) {
  if (err instanceof SyntaxError) return fail(400, "bad_request");
  if (err instanceof RejectedError) {
    const status = err.code === "not_allowed" || err.code === "bad_auth" ? 403 : err.code === "bad_request" || err.code === "too_large" ? 400 : 422;
    const code = errorCode(err.message);
    return fail(status, code !== "unknown" ? code : err.code, err.message.slice(0, 300));
  }
  console.error("[lixi]", err);
  return fail(502, "upstream", "network error");
}
