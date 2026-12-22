<script lang="ts">
  // Move lì xì money from the passkey wallet to any Stellar address, such as
  // an exchange or another wallet. Fees are sponsored like everything else.
  import { t, errorText } from "#lib/i18n.svelte.ts";
  import { wallet, kit } from "#lib/wallet.svelte.ts";
  import { TOKEN } from "#lib/config.ts";
  import { formatAmount, parseAmount } from "#lib/lixi/amount.ts";
  import { buildTransfer, errorCode } from "#lib/lixi/contract.ts";
  import { recipientProblem } from "#lib/lixi/transfer.ts";

  let { initialTo = "", initialAmount = "" }: { initialTo?: string; initialAmount?: string } = $props();
  // svelte-ignore state_referenced_locally
  let to = $state(initialTo);
  // svelte-ignore state_referenced_locally
  let amountText = $state(initialAmount);
  let busy = $state(false);
  let error = $state("");
  let done = $state("");
  let hash = $state("");

  const amount = $derived(parseAmount(amountText));
  const problem = $derived.by(() => {
    if (!to) return "";
    const p = recipientProblem(to, wallet.address);
    if (p) return p;
    if (amountText && (amount === null || amount <= 0n)) return "amount";
    if (amount !== null && wallet.balance !== null && amount > wallet.balance) return "insufficient_balance";
    return "";
  });

  async function send() {
    if (!wallet.address || amount === null || problem) return;
    busy = true;
    error = "";
    done = "";
    try {
      const res = await (await kit()).signAndSubmit(await buildTransfer(wallet.address, to.trim(), amount));
      if (!res.success) throw res.error ?? new Error("transfer failed");
      hash = res.hash ?? "";
      done = t("sendon_done", { amount: formatAmount(amount), code: TOKEN.code });
      to = "";
      amountText = "";
      await wallet.refresh();
    } catch (e) {
      error = errorText(errorCode(e));
    } finally {
      busy = false;
    }
  }
</script>

<form class="card sendon" onsubmit={(e) => (e.preventDefault(), send())}>
  <strong>{t("sendon_title")}</strong>
  <label>
    {t("sendon_to")}
    <input bind:value={to} placeholder="G… / C…" autocomplete="off" spellcheck="false" />
  </label>
  <label>
    {t("amount_label", { code: TOKEN.code })}
    <input inputmode="decimal" bind:value={amountText} />
  </label>
  {#if problem}<p class="error">{errorText(problem)}</p>{/if}
  {#if error}<p class="error" role="alert">{error}</p>{/if}
  {#if done}
    <p class="success">
      {done}
      {#if hash}· <a href={`https://stellar.expert/explorer/testnet/tx/${hash}`} target="_blank" rel="noopener">{t("view_tx")}</a>{/if}
    </p>
  {/if}
  <button class="btn" disabled={busy || !!problem || !to || amount === null}>
    {busy ? t("sealing") : t("sendon_btn")}
  </button>
</form>

<style>
  .sendon {
    display: grid;
    gap: 10px;
  }
  label {
    display: grid;
    gap: 4px;
  }
  input {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  }
</style>
