import { xdr } from "@stellar/stellar-sdk";

/**
 * True when a refused submission's result (base64 TransactionResult XDR) says the source
 * account couldn't pay the fee, which is what happens when a fee channel runs out of XLM.
 */
export function isInsufficientBalanceResult(resultXdr: string): boolean {
  try {
    // stellar-sdk 17 exposes XDR unions as plain properties.
    const res = xdr.TransactionResult.fromXDR(resultXdr, "base64") as unknown as { result: { type?: string } | string };
    const kind = typeof res.result === "string" ? res.result : res.result.type;
    return kind === "txInsufficientBalance";
  } catch {
    return false;
  }
}
