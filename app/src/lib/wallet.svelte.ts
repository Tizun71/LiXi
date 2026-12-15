// The passkey wallet: an OpenZeppelin smart account on Stellar, controlled by a WebAuthn passkey.
// Fees are paid by this app's /api/send relayer, so a new wallet needs no XLM.
import type { SmartAccountKit } from "smart-account-kit";
import { NETWORK, SMART_ACCOUNT, CONTRACTS, DEPLOYED } from "./config";
import { tokenBalance } from "./lixi/contract";

let kitPromise: Promise<SmartAccountKit> | undefined;

export function kit(): Promise<SmartAccountKit> {
  return (kitPromise ??= import("smart-account-kit").then(
    ({ SmartAccountKit, IndexedDBStorage }) =>
      new SmartAccountKit({
        rpcUrl: NETWORK.rpcUrl,
        networkPassphrase: NETWORK.passphrase,
        accountWasmHash: SMART_ACCOUNT.accountWasmHash,
        webauthnVerifierAddress: SMART_ACCOUNT.webauthnVerifierAddress,
        storage: new IndexedDBStorage("lixi-so-wallet"),
        relayerUrl: `${location.origin}/api/send`,
        rpName: "Lì xì số",
        timeoutInSeconds: 60,
      }),
  ));
}

class Wallet {
  address = $state<string | null>(null);
  balance = $state<bigint | null>(null);
  busy = $state(false);
  restored = $state(false);

  /** Silently reconnects a wallet used before on this device. */
  async restore() {
    try {
      const r = await (await kit()).connectWallet();
      if (r) this.address = r.contractId;
    } catch {
      // no stored session, or it no longer verifies
    } finally {
      this.restored = true;
    }
    if (this.address) void this.refresh();
  }

  async create(name: string) {
    this.busy = true;
    try {
      const r = await (await kit()).createWallet("Lì xì số", name || "Lì xì số", { autoSubmit: true });
      if (r.submitResult && !r.submitResult.success) throw r.submitResult.error ?? new Error("deploy failed");
      this.address = r.contractId;
      this.balance = 0n;
    } finally {
      this.busy = false;
    }
  }

  async connect() {
    this.busy = true;
    try {
      const r = await (await kit()).connectWallet({ prompt: true });
      if (!r) throw new Error("no wallet");
      this.address = r.contractId;
      void this.refresh();
    } finally {
      this.busy = false;
    }
  }

  async disconnect() {
    await (await kit()).disconnect();
    this.address = null;
    this.balance = null;
  }

  async refresh() {
    if (!this.address || !DEPLOYED) return;
    try {
      this.balance = await tokenBalance(this.address);
    } catch {
      // a brand-new account with no balance entry still reads as 0 via the SAC
    }
  }
}

export const wallet = new Wallet();
export { CONTRACTS };
