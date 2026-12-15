// Server-side fee payer. It sources and pays every transaction the app submits, so users
// never need XLM. It only signs as the transaction source: it holds no tokens and is never
// asked to authorize a contract call, so a request can spend nothing but its fees.
import { FEE_PAYER_SECRET } from "$app/env/private";
import {
  Address,
  BASE_FEE,
  Keypair,
  Operation,
  TransactionBuilder,
  rpc,
  xdr,
} from "@stellar/stellar-sdk";
import { CONTRACTS, NETWORK, SMART_ACCOUNT } from "#lib/config.ts";
import { server } from "#lib/lixi/contract.ts";

let payer: Promise<Keypair> | undefined;

/** PRIVATE_FEE_PAYER_SECRET if set; on testnet otherwise a throwaway key funded by Friendbot. */
function feePayer(): Promise<Keypair> {
  return (payer ??= (async () => {
    const secret = FEE_PAYER_SECRET;
    if (secret) return Keypair.fromSecret(secret);
    if (!NETWORK.passphrase.startsWith("Test SDF Network")) {
      throw new Error("FEE_PAYER_SECRET is required off testnet");
    }
    const kp = Keypair.random();
    await server().fundAddress(kp.publicKey());
    console.warn(`[lixi] using a throwaway testnet fee payer ${kp.publicKey()}`);
    return kp;
  })().catch((e) => {
    payer = undefined;
    throw e;
  }));
}

// One fee payer means one sequence number, so submissions go one at a time.
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job, job);
  queue = run.catch(() => undefined);
  return run;
}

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
  return serial(async () => {
    const kp = await feePayer();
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
