// End-to-end check against the live testnet deployment, with throwaway classic accounts:
// sender drips tUSDC, creates a 2-share envelope, a fresh recipient claims with the link key,
// the sender reclaims the rest. Exits non-zero on any mismatch.
import { Address, Keypair, Operation, nativeToScVal, scValToNative, xdr, Asset, hash } from "@stellar/stellar-sdk";
import { randomBytes } from "node:crypto";
import { explorer, fund, loadDeployment, submit } from "./lib.ts";

const d = loadDeployment();
const u64 = (n: bigint | number) => nativeToScVal(BigInt(n), { type: "u64" });
const i128 = (n: bigint) => nativeToScVal(n, { type: "i128" });

function call(fn: string, args: xdr.ScVal[], contract = d.lixi.contract) {
  return Operation.invokeContractFunction({ contract, function: fn, args });
}

/** Same digest as the contract: sha256("LIXI-CLAIM-v1" || network_id || contract || id || recipient). */
function claimDigest(id: bigint, recipient: string): Buffer {
  const networkId = hash(Buffer.from(d.networkPassphrase));
  return hash(
    Buffer.concat([
      Buffer.from("LIXI-CLAIM-v1"),
      networkId,
      new Address(d.lixi.contract).toScVal().toXDR(),
      u64(id).toXDR(),
      new Address(recipient).toScVal().toXDR(),
    ]),
  );
}

async function main() {
  const sender = Keypair.random();
  const recipient = Keypair.random();
  await Promise.all([fund(sender), fund(recipient)]);
  const asset = new Asset(d.token.code, d.token.issuer);
  for (const kp of [sender, recipient]) await submit(kp, Operation.changeTrust({ asset }), false);

  await submit(sender, call("drip", [new Address(sender.publicKey()).toScVal()], d.faucet.contract));

  const claimKey = Keypair.fromRawEd25519Seed(randomBytes(32));
  const shares = [50_000_000n, 30_000_000n];
  const expires = BigInt(Math.floor(Date.now() / 1000) + 3600);
  const created = await submit(
    sender,
    call("create", [
      new Address(sender.publicKey()).toScVal(),
      xdr.ScVal.scvVec(shares.map(i128)),
      nativeToScVal(true),
      nativeToScVal(Buffer.from(claimKey.rawPublicKey()), { type: "bytes" }),
      u64(expires),
      nativeToScVal(Buffer.from("Chúc mừng năm mới!"), { type: "bytes" }),
      nativeToScVal(1, { type: "u32" }),
    ]),
  );
  const id = BigInt(scValToNative(created.returnValue!));
  console.log(`created #${id}  ${explorer("tx", created.hash)}`);

  const sig = Buffer.from(claimKey.sign(claimDigest(id, recipient.publicKey())));
  const claimed = await submit(
    recipient,
    call("claim", [u64(id), new Address(recipient.publicKey()).toScVal(), nativeToScVal(sig, { type: "bytes" })]),
  );
  const amount = BigInt(scValToNative(claimed.returnValue!));
  if (amount !== shares[0] && amount !== shares[1]) throw new Error(`unexpected share ${amount}`);
  console.log(`claimed ${amount}  ${explorer("tx", claimed.hash)}`);

  const reclaimed = await submit(sender, call("reclaim", [u64(id)]));
  const back = BigInt(scValToNative(reclaimed.returnValue!));
  if (back + amount !== shares[0] + shares[1]) throw new Error(`reclaim ${back} does not add up`);
  console.log(`reclaimed ${back}  ${explorer("tx", reclaimed.hash)}\nSMOKE OK`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
