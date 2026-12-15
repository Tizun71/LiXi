<script lang="ts">
  // Create or reconnect the passkey wallet, show the balance, and get test dollars.
  import { wallet } from "#lib/wallet.svelte.ts";
  import { t, errorText } from "#lib/i18n.svelte.ts";
  import { TOKEN, DEPLOYED } from "#lib/config.ts";
  import { formatAmount } from "#lib/lixi/amount.ts";
  import { errorCode } from "#lib/lixi/contract.ts";

  let { intro = "", showFaucet = true }: { intro?: string; showFaucet?: boolean } = $props();

  let name = $state("");
  let error = $state("");
  let faucetMsg = $state("");
  let dripping = $state(false);

  async function run(fn: () => Promise<void>) {
    error = "";
    try {
      await fn();
    } catch (e) {
      error = errorText(errorCode(e));
    }
  }

  async function drip() {
    if (!wallet.address) return;
    dripping = true;
    faucetMsg = "";
    error = "";
    try {
      const res = await fetch("/api/faucet", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ to: wallet.address }),
      });
      const body = await res.json();
      if (!body.success) {
        error = body.code === "too_soon" ? t("faucet_too_soon") : errorText(body.code);
        return;
      }
      faucetMsg = t("faucet_done", { amount: formatAmount(BigInt(body.amount)), code: TOKEN.code });
      await wallet.refresh();
    } catch {
      error = errorText("unknown");
    } finally {
      dripping = false;
    }
  }

  const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-6)}`;
</script>

<section class="card panel" aria-live="polite">
  {#if !wallet.restored}
    <p class="hint">…</p>
  {:else if wallet.address}
    <div class="row">
      <div>
        <div class="hint">{t("wallet_balance")}</div>
        <div class="bal">
          {wallet.balance === null ? "…" : formatAmount(wallet.balance)} <small>{TOKEN.code}</small>
        </div>
      </div>
      <div class="addr" title={wallet.address}>
        <div class="hint">{t("wallet_address")}</div>
        <span class="mono">{short(wallet.address)}</span>
      </div>
    </div>
    {#if showFaucet && DEPLOYED && TOKEN.faucetAmount > 0n}
      <button class="btn gold block" onclick={drip} disabled={dripping}>
        {t("faucet", { amount: formatAmount(TOKEN.faucetAmount), code: TOKEN.code })}
      </button>
    {/if}
    {#if faucetMsg}<p class="success">{faucetMsg}</p>{/if}
  {:else}
    <p>{intro || t("wallet_none")}</p>
    <label>
      <span class="hint">{t("wallet_name")}</span>
      <input bind:value={name} maxlength="40" autocomplete="nickname" placeholder="Minh" />
    </label>
    <div class="actions">
      <button class="btn" onclick={() => run(() => wallet.create(name.trim()))} disabled={wallet.busy || !DEPLOYED}>
        {wallet.busy ? t("wallet_creating") : t("wallet_create")}
      </button>
      <button class="btn ghost" onclick={() => run(() => wallet.connect())} disabled={wallet.busy}>
        {t("wallet_connect")}
      </button>
    </div>
  {/if}
  {#if error}<p class="error" role="alert">{error}</p>{/if}
</section>

<style>
  .panel {
    display: grid;
    gap: 14px;
  }
  .panel p {
    margin: 0;
  }
  .row {
    display: flex;
    justify-content: space-between;
    gap: 16px;
    flex-wrap: wrap;
  }
  .bal {
    font: 700 2rem var(--serif);
    color: var(--red-deep);
  }
  .bal small {
    font: 600 0.9rem var(--sans);
    color: var(--muted);
  }
  .addr {
    text-align: right;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }
</style>
