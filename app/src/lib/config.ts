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

/**
 * Envelope artwork. `seal` is the character on the gold seal (or "cake", drawn), `wish` the line
 * under it, `coin` the word on the inner card. Ids are stored on chain, so never renumber.
 */
export const DESIGNS = [
  { id: 0, key: "mai", occasion: "tet", seal: "Phúc", wish: "AN KHANG · THỊNH VƯỢNG", wishEn: "Peace and prosperity", coin: "Lộc",
    colors: { body: "#c8102e", flap: "#a50d26", trim: "#f5c542", accent: "#ffd86b" } },
  { id: 1, key: "dao", occasion: "tet", seal: "Phúc", wish: "AN KHANG · THỊNH VƯỢNG", wishEn: "Peace and prosperity", coin: "Lộc",
    colors: { body: "#d6336c", flap: "#b0204f", trim: "#ffe3a3", accent: "#ffc2d6" } },
  { id: 2, key: "mui", occasion: "tet", seal: "Phúc", wish: "AN KHANG · THỊNH VƯỢNG", wishEn: "Peace and prosperity", coin: "Lộc",
    colors: { body: "#8f1d21", flap: "#6e1418", trim: "#e7b04b", accent: "#f8d98a" } },
  { id: 3, key: "cuoi", occasion: "wedding", seal: "囍", wish: "TRĂM NĂM HẠNH PHÚC", wishEn: "A lifetime of happiness", coin: "Hỷ",
    colors: { body: "#b3121f", flap: "#8a0d17", trim: "#f2c14e", accent: "#ffe08a" } },
  { id: 4, key: "sinhnhat", occasion: "birthday", seal: "cake", wish: "SINH NHẬT VUI VẺ", wishEn: "Happy birthday", coin: "Vui",
    colors: { body: "#1f4fa3", flap: "#163a7c", trim: "#f5c542", accent: "#ffd86b" } },
] as const;

export type Occasion = (typeof DESIGNS)[number]["occasion"];
