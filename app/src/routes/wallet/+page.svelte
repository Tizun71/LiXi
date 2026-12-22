<script lang="ts">
  import { onMount } from "svelte";
  import WalletPanel from "#lib/components/WalletPanel.svelte";
  import SendOn from "#lib/components/SendOn.svelte";
  import { t } from "#lib/i18n.svelte.ts";
  import { wallet } from "#lib/wallet.svelte.ts";
  import { TOKEN } from "#lib/config.ts";
  import { formatAmount } from "#lib/lixi/amount.ts";
  import { getEnvelope, type Status } from "#lib/lixi/contract.ts";
  import { listSent, type SentEnvelope } from "#lib/sent.ts";

  // "Thank them back" links prefill the send form: /wallet?to=C…&amount=1
  const q = typeof location === "undefined" ? new URLSearchParams() : new URLSearchParams(location.search);
  const thankTo = q.get("to") ?? "";
  const thankAmount = q.get("amount") ?? "";

  let sent = $state<(SentEnvelope & { status?: Status; opened?: number })[]>([]);

  onMount(async () => {
    sent = await listSent();
    await Promise.all(
      sent.map(async (s, i) => {
        try {
          const e = await getEnvelope(BigInt(s.id));
          sent[i] = { ...s, status: e.status, opened: e.claims.length };
        } catch {}
      }),
    );
  });
</script>

<svelte:head><title>{t("cta_wallet")} · Lì xì số</title></svelte:head>

<section class="w">
  <h1>{t("wallet_title")}</h1>
  <WalletPanel />
  {#if wallet.address}<SendOn initialTo={thankTo} initialAmount={thankAmount} />{/if}
  <h2>{t("my_envelopes")}</h2>
  {#if sent.length === 0}
    <p class="hint">{t("none_sent")}</p>
  {:else}
    <ul>
      {#each sent as s}
        <li class="card">
          <a href={`/sent/${s.id}#k=${s.seed}`}>#{s.id}</a>
          <span>{formatAmount(BigInt(s.total))} {TOKEN.code}</span>
          <span class="hint">
            {s.status ? `${t(`status_${s.status}`)} · ${t("opened", { n: s.opened ?? 0, m: s.count })}` : "…"}
          </span>
        </li>
      {/each}
    </ul>
  {/if}
  {#if wallet.address}
    <button class="btn ghost" onclick={() => wallet.disconnect()}>{t("wallet_disconnect")}</button>
  {/if}
</section>

<style>
  .w {
    display: grid;
    gap: 16px;
    max-width: 640px;
  }
  ul {
    list-style: none;
    padding: 0;
    margin: 0;
    display: grid;
    gap: 10px;
  }
  li {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
    padding: 14px 18px;
  }
  .w > .btn {
    justify-self: start;
  }
</style>
