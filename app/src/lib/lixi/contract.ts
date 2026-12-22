// Reads and transaction builders for RedEnvelope and the token. Works in the browser and on the server.
import {
  Account,
  Address,
  BASE_FEE,
  Operation,
  TransactionBuilder,
  contract,
  nativeToScVal,
  rpc,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";
import { CONTRACTS, NETWORK, lixiFor } from "../config";

/** Simulation-only source account; it never signs or pays. */
const NULL_ACCOUNT = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";

let _server: rpc.Server | undefined;
export function server(): rpc.Server {
  return (_server ??= new rpc.Server(NETWORK.rpcUrl));
}

export type Status = "Open" | "Done" | "Reclaimed";
export type Claim = { who: string; amount: bigint; at: number };
export type Envelope = {
  id: bigint;
  sender: string;
  total: bigint;
  count: number;
  shares: bigint[];
  random: boolean;
  claimKey: Uint8Array;
  createdAt: number;
  /** Claims are refused before this time (a timed envelope). Equals createdAt otherwise. */
  opensAt: number;
  expiresAt: number;
  greeting: Uint8Array;
  design: number;
  claims: Claim[];
  status: Status;
};

/** Contract error codes, from contracts/red_envelope/src/lib.rs. */
export const ERRORS: Record<number, string> = {
  1: "not_found",
  2: "not_open",
  3: "expired",
  4: "already_claimed",
  5: "invalid_shares",
  6: "share_too_small",
  7: "too_many_shares",
  8: "total_too_large",
  9: "invalid_expiry",
  10: "greeting_too_long",
  11: "overflow",
  12: "not_yet_open",
  13: "invalid_open_time",
};

/** Maps a simulation or submission error to a short code such as "already_claimed". */
export function errorCode(err: unknown): string {
  const text = err instanceof Error ? err.message : String(err);
  const m = text.match(/Error\(Contract, #(\d+)\)/);
  if (m) return ERRORS[Number(m[1])] ?? "contract_error";
  if (/balance is not sufficient|resulting balance is not within the allowed range/i.test(text)) return "insufficient_balance";
  if (/NotAllowedError|cancel|abort/i.test(text)) return "cancelled";
  return "unknown";
}

export async function simulate(contractId: string, method: string, args: xdr.ScVal[]): Promise<xdr.ScVal> {
  const tx = new TransactionBuilder(new Account(NULL_ACCOUNT, "0"), {
    fee: BASE_FEE,
    networkPassphrase: NETWORK.passphrase,
  })
    .addOperation(Operation.invokeContractFunction({ contract: contractId, function: method, args }))
    .setTimeout(30)
    .build();
  const sim = await server().simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) throw new Error(sim.error);
  if (!sim.result) throw new Error("no result");
  return sim.result.retval;
}

const u64 = (n: bigint) => nativeToScVal(n, { type: "u64" });
const addr = (a: string) => new Address(a).toScVal();

function bytes(v: unknown): Uint8Array {
  return v instanceof Uint8Array ? new Uint8Array(v) : new Uint8Array();
}

export function parseEnvelope(id: bigint, val: xdr.ScVal): Envelope {
  const n = scValToNative(val) as Record<string, any>;
  const status = Array.isArray(n.status) ? n.status[0] : n.status;
  return {
    id,
    sender: n.sender,
    total: BigInt(n.total),
    count: Number(n.count),
    shares: (n.shares as unknown[]).map((s) => BigInt(s as bigint)),
    random: Boolean(n.random),
    claimKey: bytes(n.claim_key),
    createdAt: Number(n.created_at),
    // Envelopes on the first deployment have no opening time: they opened at creation.
    opensAt: Number(n.opens_at ?? n.created_at),
    expiresAt: Number(n.expires_at),
    greeting: bytes(n.greeting),
    design: Number(n.design),
    claims: (n.claims as any[]).map((c) => ({ who: c.who, amount: BigInt(c.amount), at: Number(c.at) })),
    status: status as Status,
  };
}

export async function getEnvelope(id: bigint): Promise<Envelope> {
  return parseEnvelope(id, await simulate(lixiFor(id), "get", [u64(id)]));
}

export async function tokenBalance(address: string): Promise<bigint> {
  const v = await simulate(CONTRACTS.token, "balance", [addr(address)]);
  return BigInt(scValToNative(v) as bigint);
}

/** Seconds until `address` may use the faucet again (0 = now). */
export async function faucetWait(address: string): Promise<number> {
  return Number(scValToNative(await simulate(CONTRACTS.faucet, "wait", [addr(address)])));
}

export type CreateArgs = {
  sender: string;
  shares: bigint[];
  random: boolean;
  claimKey: Uint8Array;
  /** Unix seconds; 0 or a past time opens the envelope at once. */
  opensAt: number;
  expiresAt: number;
  greeting: Uint8Array;
  design: number;
};

function assembled(method: string, args: xdr.ScVal[], contractId: string = CONTRACTS.lixi) {
  return contract.AssembledTransaction.build({
    contractId,
    method,
    args,
    networkPassphrase: NETWORK.passphrase,
    rpcUrl: NETWORK.rpcUrl,
    parseResultXdr: (v: xdr.ScVal) => scValToNative(v),
  });
}

/** Simulated `create` call, ready for the passkey wallet to sign the sender's authorization. */
export function buildCreate(a: CreateArgs) {
  return assembled("create", [
    addr(a.sender),
    xdr.ScVal.scvVec(a.shares.map((s) => nativeToScVal(s, { type: "i128" }))),
    nativeToScVal(a.random),
    nativeToScVal(a.claimKey, { type: "bytes" }),
    u64(BigInt(a.opensAt)),
    u64(BigInt(a.expiresAt)),
    nativeToScVal(a.greeting, { type: "bytes" }),
    nativeToScVal(a.design, { type: "u32" }),
  ]);
}

export function buildReclaim(id: bigint) {
  return assembled("reclaim", [u64(id)], lixiFor(id));
}

/** Simulated token `transfer` from the passkey wallet, e.g. to move lì xì money to another wallet. */
export function buildTransfer(from: string, to: string, amount: bigint) {
  return assembled("transfer", [addr(from), addr(to), nativeToScVal(amount, { type: "i128" })], CONTRACTS.token);
}

/** The return value of a confirmed transaction, e.g. the new envelope id after `create`. */
export async function returnValue(hash: string): Promise<xdr.ScVal | undefined> {
  const res = await server().pollTransaction(hash, { attempts: 20 });
  return res.status === "SUCCESS" ? res.returnValue : undefined;
}
