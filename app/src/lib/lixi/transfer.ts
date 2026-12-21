import { StrKey } from "@stellar/stellar-sdk";

/** Why a "send to" address can't be used, or null when it can. */
export function recipientProblem(text: string, self: string | null): "bad_address" | "self_transfer" | null {
  const to = text.trim();
  if (!(StrKey.isValidEd25519PublicKey(to) || StrKey.isValidContract(to))) return "bad_address";
  if (self && to === self) return "self_transfer";
  return null;
}
