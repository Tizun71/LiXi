// Shared helpers for the testnet scripts. Runs on Node >= 22.12 (native TS type stripping).
import {
  Account,
  BASE_FEE,
  Keypair,
  Networks,
  Operation,
  Transaction,
  TransactionBuilder,
  rpc,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const RPC_URL = process.env.STELLAR_RPC_URL ?? "https://soroban-testnet.stellar.org";
export const PASSPHRASE = process.env.STELLAR_NETWORK_PASSPHRASE ?? Networks.TESTNET;
export const server = new rpc.Server(RPC_URL, { allowHttp: RPC_URL.startsWith("http://") });

export type Deployment = {
  network: string;
  rpcUrl: string;
  networkPassphrase: string;
  deployedAt: string;
  token: { code: string; issuer: string; contract: string; decimals: number };
  faucet: { contract: string; amount: string; cooldownSeconds: number; wasmHash: string };
  /** `legacy`: earlier RedEnvelope deployments on the same token. Envelope ids below a
   *  legacy entry's `below` live there; newer ids live on `contract`. */
  lixi: { contract: string; wasmHash: string; firstId?: number; legacy?: { contract: string; below: number }[] };
  transactions: Record<string, string>;
};

export function loadDeployment(): Deployment {
  return JSON.parse(readFileSync(join(ROOT, "deployments", "testnet.json"), "utf8"));
}

export async function fund(kp: Keypair): Promise<void> {
  await server.fundAddress(kp.publicKey());
}

export type Sent = { hash: string; returnValue?: xdr.ScVal };

/** Build, simulate, sign and submit a single Soroban (or classic) operation. */
export async function submit(source: Keypair, op: xdr.Operation, soroban = true): Promise<Sent> {
  const acct: Account = await server.getAccount(source.publicKey());
  let tx = new TransactionBuilder(acct, { fee: BASE_FEE, networkPassphrase: PASSPHRASE })
    .addOperation(op)
    .setTimeout(120)
    .build();
  if (soroban) {
    try {
      tx = await server.prepareTransaction(tx);
    } catch (e) {
      await explainCost(tx);
      throw e;
    }
  }
  tx.sign(source);
  const sent = await server.sendTransaction(tx);
  if (sent.status === "ERROR") {
    throw new Error(`send failed: ${sent.errorResult?.toXDR("base64")}`);
  }
  const res = await server.pollTransaction(sent.hash, { attempts: 60 });
  if (res.status !== "SUCCESS") {
    throw new Error(`transaction ${sent.hash} ended ${res.status}`);
  }
  return { hash: sent.hash, returnValue: (res as rpc.Api.GetSuccessfulTransactionResponse).returnValue };
}

export function changeTrust(asset: import("@stellar/stellar-sdk").Asset) {
  return Operation.changeTrust({ asset });
}

export const explorer = (kind: "tx" | "contract" | "account", id: string) =>
  `https://stellar.expert/explorer/testnet/${kind}/${id}`;

/** `next_id()` of a RedEnvelope contract, read by simulation. */
export async function nextId(contract: string): Promise<number> {
  const src = Keypair.random();
  const tx = new TransactionBuilder(new Account(src.publicKey(), "0"), { fee: BASE_FEE, networkPassphrase: PASSPHRASE })
    .addOperation(Operation.invokeContractFunction({ contract, function: "next_id", args: [] }))
    .setTimeout(30)
    .build();
  const sim = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim) || !sim.result) throw new Error(`next_id failed on ${contract}`);
  return Number(scValToNative(sim.result.retval));
}

/** Prints what a simulation charges for, so a fee that won't fit in a transaction can be traced. */
export async function explainCost(tx: Transaction): Promise<void> {
  try {
    const raw: any = await (server as any)._simulateTransaction(tx);
    if (!raw.transactionData) {
      console.error("simulation:", JSON.stringify(raw).slice(0, 800));
      return;
    }
    const data = xdr.SorobanTransactionData.fromXDR(raw.transactionData, "base64");
    const r: any = data.resources();
    const fp = r.footprint();
    console.error("cost breakdown:", {
      minResourceFee: raw.minResourceFee,
      instructions: r.instructions(),
      readBytes: r.diskReadBytes?.() ?? r.readBytes?.(),
      writeBytes: r.writeBytes(),
      readOnly: fp.readOnly().length,
      readWrite: fp.readWrite().length,
      stateChanges: raw.stateChanges?.length,
    });
    for (const k of fp.readWrite()) console.error("  writes:", k.switch().name);
    for (const c of raw.stateChanges ?? []) console.error("  change:", c.type, (c.after ?? "").length, "b64 chars after");
  } catch (e) {
    console.error("could not explain the cost:", e);
  }
}
