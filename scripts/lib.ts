// Shared helpers for the testnet scripts. Runs on Node >= 22.12 (native TS type stripping).
import {
  Account,
  BASE_FEE,
  Keypair,
  Networks,
  Operation,
  TransactionBuilder,
  rpc,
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
  lixi: { contract: string; wasmHash: string };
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
  if (soroban) tx = await server.prepareTransaction(tx);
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
