// Must match `digest` in contracts/red_envelope/src/lib.rs:
// sha256("LIXI-CLAIM-v1" || sha256(passphrase) || contract.to_xdr || id(u64).to_xdr || recipient.to_xdr)
import { Address, hash, nativeToScVal } from "@stellar/stellar-sdk";
import { concat } from "./bytes";

const DOMAIN = new TextEncoder().encode("LIXI-CLAIM-v1");

export function claimDigest(passphrase: string, contractId: string, id: bigint, recipient: string): Uint8Array {
  return new Uint8Array(
    hash(
      Buffer.from(
        concat(
          DOMAIN,
          new Uint8Array(hash(Buffer.from(passphrase))),
          new Uint8Array(new Address(contractId).toScVal().toXDR()),
          new Uint8Array(nativeToScVal(id, { type: "u64" }).toXDR()),
          new Uint8Array(new Address(recipient).toScVal().toXDR()),
        ),
      ),
    ),
  );
}
