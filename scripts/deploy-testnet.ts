// Deploys the whole on-chain side of Li Xi So to Stellar testnet with throwaway keys:
//   1. a test dollar (tUSDC) and its Stellar Asset Contract,
//   2. the TestUsdFaucet contract, made admin of that SAC,
//   3. the RedEnvelope contract, bound to tUSDC.
// Writes deployments/testnet.json. No secret is stored: none is needed afterwards,
// because RedEnvelope has no admin and the faucet mints on chain.
//
//   node scripts/deploy-testnet.ts            # uses contracts/wasm/*.wasm
//   TOKEN=CIRCLE node scripts/deploy-testnet.ts  # bind RedEnvelope to Circle testnet USDC instead
//   TOKEN=KEEP node scripts/deploy-testnet.ts    # new RedEnvelope only; keep the token, faucet and
//                                                # old envelopes (read from the old contract)
import { Address, Asset, Keypair, Operation, nativeToScVal, scValToNative } from "@stellar/stellar-sdk";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PASSPHRASE, ROOT, RPC_URL, explorer, fund, loadDeployment, nextId, submit, type Deployment } from "./lib.ts";

const CIRCLE_USDC_ISSUER = "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";
const FAUCET_AMOUNT = 200_000_000n; // 20 tUSDC
const FAUCET_COOLDOWN = 24 * 60 * 60;

function wasm(name: string) {
  const buf = readFileSync(join(ROOT, "contracts", "wasm", `${name}.wasm`));
  return { buf, hash: createHash("sha256").update(buf).digest("hex") };
}

async function upload(kp: Keypair, buf: Buffer, label: string, txs: Record<string, string>) {
  const r = await submit(kp, Operation.uploadContractWasm({ wasm: buf }));
  txs[`upload_${label}`] = r.hash;
  return Buffer.from(scValToNative(r.returnValue!) as Uint8Array);
}

async function main() {
  const txs: Record<string, string> = {};
  const deployer = Keypair.random();
  console.log(`RPC ${RPC_URL}\nDeployer (throwaway) ${deployer.publicKey()}`);
  await fund(deployer);

  const lixiWasm = wasm("red_envelope");
  const faucetWasm = wasm("test_usd_faucet");

  // 1. Token
  let token: Deployment["token"];
  let faucet: Deployment["faucet"];
  const previous = process.env.TOKEN === "KEEP" ? loadDeployment() : undefined;
  let firstId = 1;
  let legacy: { contract: string; below: number }[] = [];
  if (previous) {
    // Continue the numbering above the old contract, so an id names one envelope.
    const oldNext = await nextId(previous.lixi.contract);
    // Leave at least 1000 spare ids: the old contract still takes direct `create` calls, and an
    // id it hands out must stay below `below` so the app keeps sending it there.
    firstId = Math.ceil((oldNext + 1000) / 1000) * 1000;
    legacy = [{ contract: previous.lixi.contract, below: firstId }, ...(previous.lixi.legacy ?? [])];
    token = previous.token;
    faucet = previous.faucet;
    console.log(`Keeping ${token.code} ${token.contract}; new envelopes start at #${firstId}`);
  } else if (process.env.TOKEN === "CIRCLE") {
    const asset = new Asset("USDC", CIRCLE_USDC_ISSUER);
    token = { code: "USDC", issuer: CIRCLE_USDC_ISSUER, contract: asset.contractId(PASSPHRASE), decimals: 7 };
    faucet = { contract: "", amount: "0", cooldownSeconds: 0, wasmHash: "" };
    console.log(`Using Circle USDC ${token.contract}`);
  } else {
    const asset = new Asset("tUSDC", deployer.publicKey());
    const sac = await submit(deployer, Operation.createStellarAssetContract({ asset }));
    txs.create_token = sac.hash;
    token = { code: "tUSDC", issuer: deployer.publicKey(), contract: asset.contractId(PASSPHRASE), decimals: 7 };
    console.log(`tUSDC SAC ${token.contract}`);

    // 2. Faucet, then hand it the SAC admin role.
    const fHash = await upload(deployer, faucetWasm.buf, "faucet", txs);
    const f = await submit(
      deployer,
      Operation.createCustomContract({
        address: new Address(deployer.publicKey()),
        wasmHash: fHash,
        constructorArgs: [
          new Address(token.contract).toScVal(),
          nativeToScVal(FAUCET_AMOUNT, { type: "i128" }),
          nativeToScVal(FAUCET_COOLDOWN, { type: "u64" }),
        ],
      }),
    );
    txs.create_faucet = f.hash;
    const faucetId = Address.fromScVal(f.returnValue!).toString();
    const admin = await submit(
      deployer,
      Operation.invokeContractFunction({
        contract: token.contract,
        function: "set_admin",
        args: [new Address(faucetId).toScVal()],
      }),
    );
    txs.set_faucet_admin = admin.hash;
    faucet = {
      contract: faucetId,
      amount: FAUCET_AMOUNT.toString(),
      cooldownSeconds: FAUCET_COOLDOWN,
      wasmHash: fHash.toString("hex"),
    };
    console.log(`Faucet ${faucetId}`);
  }

  // 3. RedEnvelope
  const lHash = await upload(deployer, lixiWasm.buf, "lixi", txs);
  const l = await submit(
    deployer,
    Operation.createCustomContract({
      address: new Address(deployer.publicKey()),
      wasmHash: lHash,
      constructorArgs: [new Address(token.contract).toScVal(), nativeToScVal(BigInt(firstId), { type: "u64" })],
    }),
  );
  txs.create_lixi = l.hash;
  const lixiId = Address.fromScVal(l.returnValue!).toString();
  console.log(`RedEnvelope ${lixiId}`);

  const out: Deployment = {
    network: "testnet",
    rpcUrl: RPC_URL,
    networkPassphrase: PASSPHRASE,
    deployedAt: new Date().toISOString(),
    token,
    faucet,
    lixi: { contract: lixiId, wasmHash: lHash.toString("hex"), firstId, ...(legacy.length ? { legacy } : {}) },
    transactions: previous ? { ...previous.transactions, ...txs } : txs,
  };
  mkdirSync(join(ROOT, "deployments"), { recursive: true });
  writeFileSync(join(ROOT, "deployments", "testnet.json"), JSON.stringify(out, null, 2) + "\n");
  console.log(`\nWrote deployments/testnet.json\n${explorer("contract", lixiId)}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
