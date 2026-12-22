// Public, non-secret network config. Contract ids come from deployments/testnet.json,
// which scripts/deploy-testnet.ts writes after a deploy.
import deployment from "../../../deployments/testnet.json";

export const NETWORK = {
  rpcUrl: deployment.rpcUrl,
  passphrase: deployment.networkPassphrase,
};

type Lixi = { contract: string; legacy?: { contract: string; below: number }[] };
const lixi = deployment.lixi as Lixi;

export const CONTRACTS = {
  lixi: lixi.contract,
  token: deployment.token.contract,
  faucet: deployment.faucet.contract,
  /** Earlier RedEnvelope deployments on the same token, still read so old links keep working. */
  legacy: (lixi.legacy ?? []).map((l) => ({ contract: l.contract, below: BigInt(l.below) })),
};

/** Every RedEnvelope contract that may hold money, newest first, with the ids it holds. */
export const ALL_LIXI = [
  { contract: CONTRACTS.lixi, from: CONTRACTS.legacy[0]?.below ?? 1n },
  ...CONTRACTS.legacy.map((l, i) => ({ contract: l.contract, from: CONTRACTS.legacy[i + 1]?.below ?? 1n })),
];

/** The RedEnvelope contract that holds envelope `id`. */
export function lixiFor(id: bigint): string {
  return ALL_LIXI.find((c) => id >= c.from)?.contract ?? CONTRACTS.lixi;
}

export const TOKEN = {
  code: deployment.token.code,
  decimals: deployment.token.decimals,
  faucetAmount: BigInt(deployment.faucet.amount || "0"),
};

/** True once deployments/testnet.json holds real contract ids. */
export const DEPLOYED = CONTRACTS.lixi.length === 56 && CONTRACTS.token.length === 56;

/** OpenZeppelin smart account (stellar-accounts v0.8.0) as published for testnet by smart-account-kit. */
export const SMART_ACCOUNT = {
  accountWasmHash: "c514d35ea67eaea9bfc1fb3327854c0c06111bc1ddebd4fe217c504c1004b9e1",
  webauthnVerifierAddress: "CC7EKIHQP3TN4CARQDND6CEOY2UXLWWC2X5GHTD5NLAT7BG5GPZIOM3F",
};

/** Contract limits, kept in step with contracts/red_envelope/src/lib.rs. */
export const LIMITS = {
  maxShares: 50,
  minShare: 100_000n,
  maxTotal: 10_000_000_000n,
  maxGreetingBytes: 256,
  maxLifetimeDays: 30,
};

export const DESIGNS = [
  { id: 0, key: "mai", colors: { body: "#c8102e", flap: "#a50d26", trim: "#f5c542", accent: "#ffd86b" } },
  { id: 1, key: "dao", colors: { body: "#d6336c", flap: "#b0204f", trim: "#ffe3a3", accent: "#ffc2d6" } },
  { id: 2, key: "mui", colors: { body: "#8f1d21", flap: "#6e1418", trim: "#e7b04b", accent: "#f8d98a" } },
] as const;
