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
    <!-- The wallet as the lid of a lacquer box: black lacquer, a gilded border, flowers of
         mother-of-pearl in the corners, the balance lettered in gold leaf in the middle. -->
    <div class="pass">
      <svg class="corners" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="nacre" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="#f4efe6" />
            <stop offset="0.35" stop-color="#e7c9d9" />
            <stop offset="0.6" stop-color="#bfe0dc" />
            <stop offset="1" stop-color="#f1e3c3" />
          </linearGradient>
        </defs>
      </svg>
      {#each ["tl", "tr", "bl", "br"] as c}
        <svg class={`flower ${c}`} viewBox="-10 -10 20 20" aria-hidden="true">
          {#each [0, 72, 144, 216, 288] as a}
            <ellipse cx="0" cy="-5" rx="3.2" ry="4.6" transform={`rotate(${a})`} fill="url(#nacre)" stroke="#120708" stroke-width="0.5" />
          {/each}
          <circle r="2" fill="#d9a63a" />
        </svg>
      {/each}
      <div class="pass-label">{t("wallet_balance")}</div>
      <div class="bal">
        {wallet.balance === null ? "…" : formatAmount(wallet.balance)}<small>{TOKEN.code}</small>
      </div>
      <div class="addr" title={wallet.address}>
        <span class="pass-label">{t("wallet_address")}</span>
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
    justify-items: center;
    gap: 6px;
    padding: 30px 20px 24px;
    border-radius: 2px;
    text-align: center;
    color: #f3e6d3;
    background:
      radial-gradient(ellipse at 50% 35%, rgb(120 34 16 / 0.45), transparent 70%),
      linear-gradient(160deg, #150809, #0c0507);
    box-shadow:
      inset 0 0 0 1px rgb(232 182 74 / 0.85),
      inset 0 0 0 6px #0c0507,
      inset 0 0 0 7px rgb(232 182 74 / 0.4),
      0 16px 32px -18px rgb(0 0 0 / 0.8);
    overflow: hidden;
  }
  .corners {
    position: absolute;
    width: 0;
    height: 0;
  }
  .flower {
    position: absolute;
    width: 26px;
    height: 26px;
  }
  .tl {
    top: 12px;
    left: 12px;
  }
  .tr {
    top: 12px;
    right: 12px;
    transform: rotate(36deg);
  }
  .bl {
    bottom: 12px;
    left: 12px;
    transform: rotate(18deg);
  }
  .br {
    bottom: 12px;
    right: 12px;
    transform: rotate(54deg);
  }
  .pass-label {
    font-size: 0.75rem;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: rgb(232 182 74 / 0.9);
  }
  /* The balance in gold leaf: a gold gradient with the grain of hammered leaf. */
  .bal {
    padding: 0.12em 0.05em 0;
    font: 700 2.8rem / 1.15 var(--serif);
    font-variant-numeric: tabular-nums;
    background:
      repeating-linear-gradient(115deg, rgb(255 255 255 / 0.12) 0 2px, transparent 2px 9px),
      linear-gradient(160deg, #fff3c4 0%, #f4c25b 40%, #c98d16 65%, #ffe08a 100%);
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
  }
  .bal small {
    margin-left: 0.3em;
    font: 600 0.95rem var(--sans);
    color: rgb(255 231 168 / 0.85);
    -webkit-text-fill-color: rgb(255 231 168 / 0.85);
  }
  .addr {
    display: flex;
    gap: 8px;
    align-items: baseline;
    margin-top: 6px;
  }
  .addr .mono {
    color: #f3e6d3;
    font-size: 0.85rem;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }
</style>
