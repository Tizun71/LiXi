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
    <span class="skel" style="height: 150px; border-radius: 18px" aria-busy="true" aria-label="…"></span>
  {:else if wallet.address}
    <!-- The wallet as a pass: brand colours, the balance as the one big figure, the address small. -->
    <div class="pass">
      <div class="pass-top">
        <img src="/favicon.svg" alt="" width="26" height="26" />
        <span>Lì xì số</span>
      </div>
      <div>
        <div class="pass-label">{t("wallet_balance")}</div>
        <div class="bal">
          {wallet.balance === null ? "…" : formatAmount(wallet.balance)}<small>{TOKEN.code}</small>
        </div>
      </div>
      <div class="addr" title={wallet.address}>
        <div class="pass-label">{t("wallet_address")}</div>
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
  .pass {
    position: relative;
    display: grid;
    gap: 14px;
    padding: 18px 20px;
    border-radius: 18px;
    color: #fff3df;
    background:
      radial-gradient(120% 90% at 100% 0%, rgb(255 214 107 / 0.25), transparent 55%),
      linear-gradient(150deg, #d3142f, #8f0b20);
    box-shadow:
      inset 0 0 0 1.5px rgb(244 194 91 / 0.7),
      inset 0 0 0 6px rgb(143 11 32 / 0.6),
      inset 0 0 0 7px rgb(244 194 91 / 0.35),
      0 16px 32px -18px rgb(110 0 20 / 0.7);
    overflow: hidden;
  }
  .pass-top {
    display: flex;
    align-items: center;
    gap: 8px;
    font: 700 1.05rem var(--serif);
    color: #ffe7a8;
  }
  .pass-label {
    font-size: 0.78rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: rgb(255 231 168 / 0.8);
  }
  .bal {
    font: 700 2.4rem / 1.1 var(--serif);
    font-variant-numeric: tabular-nums;
    color: #ffd66b;
  }
  .bal small {
    margin-left: 0.3em;
    font: 600 0.95rem var(--sans);
    color: rgb(255 231 168 / 0.85);
  }
  .addr .mono {
    color: #fff3df;
    font-size: 0.9rem;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }
</style>
