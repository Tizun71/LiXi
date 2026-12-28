// Server-side fee payer. It sources and pays every transaction the app submits, so users
// never need XLM. It only signs as the transaction source: it holds no tokens and is never
// asked to authorize a contract call, so a request can spend nothing but its fees.
import { FEE_PAYER_CHANNELS, FEE_PAYER_SECRET } from "$app/env/private";
import {
  Address,
  Asset,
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
import { isInsufficientBalanceResult } from "./submit-result.ts";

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
      await fromPrimary(kp.publicKey(), "create");
    } else {
      // Serverless instances start with fresh counters, so check the balance once per instance
      // instead of only every TOPUP_EVERY uses, or long-lived channels slowly run dry.
      await topUpNowIfLow(kp.publicKey()).catch((e) => console.warn(`[lixi] channel ${i} top-up failed`, e));
    }
    return kp;
  })().catch((e) => {
    channels[i] = undefined;
    throw e;
  }));
}
const funding = new Lanes(1);

/**
 * Sends XLM from the primary key: creates a channel account or tops one up. Runs on its own
 * one-at-a-time queue because concurrent calls would race on the primary's sequence number.
 */
function fromPrimary(destination: string, kind: "create" | "topup"): Promise<void> {
  return funding.run(async () => {
    if (kind === "create" && (await exists(destination))) return;
    const root = primaryKey();
    const src = await server().getAccount(root.publicKey());
    const op =
      kind === "create"
        ? Operation.createAccount({ destination, startingBalance: CHANNEL_START_XLM })
        : Operation.payment({ destination, asset: Asset.native(), amount: CHANNEL_START_XLM });
    const tx = new TransactionBuilder(src, { fee: BASE_FEE, networkPassphrase: NETWORK.passphrase })
      .addOperation(op)
      .setTimeout(TX_VALID_SECONDS)
      .build();
    tx.sign(root);
    await sendAndWait(tx);
  });
}

// Top a derived channel up from the primary when it falls below this many stroops (2 XLM).
const TOPUP_BELOW = 20_000_000n;
const TOPUP_EVERY = 25;
const usesSinceCheck: number[] = Array.from({ length: CHANNELS }, () => 0);

async function topUpIfLow(lane: number, account: string) {
  if (!FEE_PAYER_SECRET || ++usesSinceCheck[lane] < TOPUP_EVERY) return;
  usesSinceCheck[lane] = 0;
  await topUpNowIfLow(account);
}

async function topUpNowIfLow(account: string) {
  if (!FEE_PAYER_SECRET) return;
  const entry = await server().getAccountEntry(account);
  // stellar-sdk 17 exposes XDR fields as plain properties.
  if (BigInt(entry.balance as unknown as bigint) < TOPUP_BELOW) await fromPrimary(account, "topup");
}

/** True when the network refused a transaction because its source can't pay the fee. */
function isInsufficientBalance(err: unknown): boolean {
  return err instanceof RejectedError && err.code === "submit_failed" && isInsufficientBalanceResult(err.message);
}

// Transactions are valid for this long, and we wait longer than that for each one, so a
// "not found" at the end means it can no longer land and the next one can reuse the
// sequence number safely.
const TX_VALID_SECONDS = 30;

async function sendAndWait(tx: ReturnType<TransactionBuilder["build"]>): Promise<rpc.Api.GetSuccessfulTransactionResponse> {
  const sent = await server().sendTransaction(tx);
  if (sent.status === "ERROR" || sent.status === "TRY_AGAIN_LATER") {
    throw new RejectedError("submit_failed", sent.errorResult?.toXDR("base64") ?? sent.status);
  }
  const res = await server().pollTransaction(sent.hash, {
    attempts: TX_VALID_SECONDS + 15,
    sleepStrategy: () => 1000,
  });
  if (res.status !== "SUCCESS") throw new RejectedError("onchain_failed", `${sent.hash} ${res.status}`);
  return res;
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
  return lanes.run(async (lane) => {
    let kp: Keypair;
    try {
      kp = await channel(lane);
    } catch (e) {
      // This channel can't be set up right now; send the next requests elsewhere.
      lanes.rest(lane, 60_000);
      throw e;
    }
    const attempt = async () => {
      const source = await server().getAccount(kp.publicKey());
      const tx = new TransactionBuilder(source, { fee: BASE_FEE, networkPassphrase: NETWORK.passphrase })
        .addOperation(Operation.invokeHostFunction({ func, auth }))
        .setTimeout(TX_VALID_SECONDS)
        .build();
      const sim = await server().simulateTransaction(tx);
      if (rpc.Api.isSimulationError(sim)) throw new RejectedError("simulation_failed", sim.error);
      const ready = rpc.assembleTransaction(tx, sim).build();
      ready.sign(kp);
      return sendAndWait(ready);
    };
    let res: rpc.Api.GetSuccessfulTransactionResponse;
    try {
      res = await attempt();
    } catch (e) {
      // The channel ran out of XLM for fees: refill it from the primary and try once more.
      if (!FEE_PAYER_SECRET || !isInsufficientBalance(e)) throw e;
      await fromPrimary(kp.publicKey(), "topup");
      res = await attempt();
    }
    void topUpIfLow(lane, kp.publicKey()).catch((e) => console.warn(`[lixi] channel ${lane} top-up failed`, e));
    return { hash: res.txHash, returnValue: res.returnValue };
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
  // Older deployments take no new envelopes, but senders can still take theirs back.
  ...Object.fromEntries(CONTRACTS.legacy.map((l) => [l.contract, new Set(["reclaim"])])),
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
