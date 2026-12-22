// Server-side fee payer. It sources and pays every transaction the app submits, so users
// never need XLM. It only signs as the transaction source: it holds no tokens and is never
// asked to authorize a contract call, so a request can spend nothing but its fees.
import { FEE_PAYER_CHANNELS, FEE_PAYER_SECRET } from "$app/env/private";
import {
  Address,
  BASE_FEE,
  Keypair,
  Operation,
  TransactionBuilder,
  hash,
  rpc,
  xdr,
} from "@stellar/stellar-sdk";
import { CONTRACTS, NETWORK, SMART_ACCOUNT } from "#lib/config.ts";
import { server } from "#lib/lixi/contract.ts";
import { Lanes } from "./lanes.ts";

// Fee payers. One account has one sequence number, so it can only have one transaction in
// flight. To serve many people at once the server uses a few "channel" accounts, each with
// its own queue (see lanes.ts). On testnet they are throwaway keys funded by Friendbot. With
// FEE_PAYER_SECRET they are derived from that key and funded from it once, so restarts and
// every serverless instance reuse the same accounts.
const CHANNELS = Math.max(1, Math.min(16, Number(FEE_PAYER_CHANNELS) || 4));
const CHANNEL_START_XLM = "5";
const lanes = new Lanes(CHANNELS);
const channels: (Promise<Keypair> | undefined)[] = Array.from({ length: CHANNELS }, () => undefined);
const isTestnet = () => NETWORK.passphrase.startsWith("Test SDF Network");

let primary: Keypair | undefined;
function primaryKey(): Keypair {
  if (!primary) {
    if (!FEE_PAYER_SECRET) throw new Error("FEE_PAYER_SECRET is required off testnet");
    primary = Keypair.fromSecret(FEE_PAYER_SECRET);
  }
  return primary;
}

async function exists(account: string): Promise<boolean> {
  try {
    await server().getAccount(account);
    return true;
  } catch {
    return false;
  }
}

/** Channel `i`'s key, creating and funding its account the first time. */
function channel(i: number): Promise<Keypair> {
  return (channels[i] ??= (async () => {
    if (!FEE_PAYER_SECRET) {
      if (!isTestnet()) throw new Error("FEE_PAYER_SECRET is required off testnet");
      const kp = Keypair.random();
      await server().fundAddress(kp.publicKey());
      console.warn(`[lixi] testnet fee payer channel ${i}: ${kp.publicKey()}`);
      return kp;
    }
    const root = primaryKey();
    const kp = Keypair.fromRawEd25519Seed(hash(Buffer.concat([root.rawSecretKey(), Buffer.from(`lixi-channel-${i}`)])));
    if (!(await exists(kp.publicKey()))) {
      // Fund it from the primary key. Concurrent first uses would race on the primary's
      // sequence number, so account creation has its own one-at-a-time queue.
      await funding.run(async () => {
        if (await exists(kp.publicKey())) return;
        const src = await server().getAccount(root.publicKey());
        const tx = new TransactionBuilder(src, { fee: BASE_FEE, networkPassphrase: NETWORK.passphrase })
          .addOperation(Operation.createAccount({ destination: kp.publicKey(), startingBalance: CHANNEL_START_XLM }))
          .setTimeout(60)
          .build();
        tx.sign(root);
        const sent = await server().sendTransaction(tx);
        if (sent.status === "ERROR") throw new Error("could not fund fee payer channel");
        await server().pollTransaction(sent.hash, { attempts: 30 });
      });
    }
    return kp;
  })().catch((e) => {
    channels[i] = undefined;
    throw e;
  }));
}
const funding = new Lanes(1);

export class RejectedError extends Error {
  constructor(public code: string, message = code) {
    super(message);
  }
}

export type Submitted = { hash: string; returnValue?: xdr.ScVal };

/** Simulates, signs as fee payer, submits and waits for one host function call. */
export function submitHostFunction(
  func: xdr.HostFunction,
  auth: xdr.SorobanAuthorizationEntry[],
): Promise<Submitted> {
  return lanes.run(async (lane) => {
    const kp = await channel(lane);
    const source = await server().getAccount(kp.publicKey());
    const tx = new TransactionBuilder(source, { fee: BASE_FEE, networkPassphrase: NETWORK.passphrase })
      .addOperation(Operation.invokeHostFunction({ func, auth }))
      .setTimeout(60)
      .build();
    const sim = await server().simulateTransaction(tx);
    if (rpc.Api.isSimulationError(sim)) throw new RejectedError("simulation_failed", sim.error);
    const ready = rpc.assembleTransaction(tx, sim).build();
    ready.sign(kp);
    const sent = await server().sendTransaction(ready);
    if (sent.status === "ERROR") {
      throw new RejectedError("submit_failed", sent.errorResult?.toXDR("base64") ?? "send failed");
    }
    const res = await server().pollTransaction(sent.hash, { attempts: 30 });
    if (res.status !== "SUCCESS") throw new RejectedError("onchain_failed", `${sent.hash} ${res.status}`);
    return { hash: sent.hash, returnValue: res.returnValue };
  });
}

export function invoke(contractId: string, fn: string, args: xdr.ScVal[]): Promise<Submitted> {
  const op = Operation.invokeContractFunction({ contract: contractId, function: fn, args });
  const body = op.body as unknown as { invokeHostFunctionOp: { hostFunction: xdr.HostFunction } };
  return submitHostFunction(body.invokeHostFunctionOp.hostFunction, []);
}

/**
 * What a passkey wallet may ask us to pay for: deploying a smart account from the
 * expected code, sending an envelope or reclaiming one, and plain token transfers.
 */
const ALLOWED_CALLS: Record<string, Set<string>> = {
  [CONTRACTS.lixi]: new Set(["create", "reclaim"]),
  [CONTRACTS.token]: new Set(["transfer"]),
};

export function checkSponsored(func: xdr.HostFunction, auth: xdr.SorobanAuthorizationEntry[]): void {
  if (auth.length === 0 || auth.length > 4) throw new RejectedError("bad_auth");
  // stellar-sdk 17 exposes XDR unions as plain properties.
  const f = func as unknown as {
    type: string;
    invokeContract?: { contractAddress: xdr.ScAddress; functionName: { toString(): string } };
    createContractV2?: { executable: { type: string; wasmHash?: { toXDR(f: "hex"): string } } };
  };
  if (f.type === "hostFunctionTypeInvokeContract" && f.invokeContract) {
    const target = Address.fromScAddress(f.invokeContract.contractAddress).toString();
    const fn = f.invokeContract.functionName.toString();
    if (!ALLOWED_CALLS[target]?.has(fn)) throw new RejectedError("not_allowed", `${target}.${fn}`);
    return;
  }
  if (f.type === "hostFunctionTypeCreateContractV2" && f.createContractV2) {
    const exe = f.createContractV2.executable;
    if (exe.type !== "contractExecutableWasm" || exe.wasmHash?.toXDR("hex") !== SMART_ACCOUNT.accountWasmHash) {
      throw new RejectedError("not_allowed", "unexpected contract code");
    }
    return;
  }
  throw new RejectedError("not_allowed");
}
