<script lang="ts">
  // Why nobody, including us, can run off with the money: live numbers from the contract and
  // the rules it enforces, each with a link to check it yourself.
  import { onMount } from "svelte";
  import { t } from "#lib/i18n.svelte.ts";
  import { CONTRACTS, DEPLOYED, TOKEN } from "#lib/config.ts";
  import { formatAmount } from "#lib/lixi/amount.ts";

  type P = {
    balance: bigint;
    owed: bigint;
    open: number;
    checked: number;
    total: number;
    archived: number;
    backed: boolean;
    at: string;
  };
  let p = $state<P | null>(null);
  let error = $state(false);

  onMount(() => {
    if (!DEPLOYED) return;
    const load = async () => {
      try {
        const b = await (await fetch("/api/proof")).json();
        if (!b.success) throw new Error(b.code);
        p = { ...b, balance: BigInt(b.balance), owed: BigInt(b.owed) };
        error = false;
      } catch {
        error = true;
      }
    };
    void load();
    const timer = setInterval(load, 30_000);
    return () => clearInterval(timer);
  });

  const explorer = (c: string) => `https://stellar.expert/explorer/testnet/contract/${c}`;
  const repo = "https://github.com/Tizun71/LiXi/blob/main/contracts/red_envelope/src/lib.rs";
</script>

<svelte:head><title>{t("proof_title")} · Lì xì số</title></svelte:head>

<!-- The answer first, large, on the night sky: what the contract holds against what it owes. -->
<div class="sky">
<section class="proof hero">
  <h1>{t("proof_title")}</h1>
  <p class="lead">{t("proof_lead")}</p>

  {#if p}
    <div class="verdict" class:ok={p.backed}>
      <strong class="say">
        {#if p.backed}
          <svg class="shield" viewBox="0 0 24 28" width="30" height="34" aria-hidden="true">
            <path d="M12 1.5 22 5v8.2c0 6.3-4.3 11.3-10 13.3C6.3 24.5 2 19.5 2 13.2V5Z" fill="#f4c25b" stroke="#fff0c2" stroke-width="1" />
            <path d="m7.2 13.8 3.4 3.4 6.4-7" fill="none" stroke="#7a0818" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
          {t("proof_backed")}
        {:else if p.balance < p.owed}
          ⚠️ {t("proof_short", { amount: formatAmount(p.owed - p.balance), code: TOKEN.code })}
        {:else}
          {t("proof_partial", { n: p.checked, m: p.total })}
        {/if}
      </strong>
      <div class="nums">
        <div>
          <span class="label">{t("proof_balance")}</span>
          <b>{formatAmount(p.balance)}<small> {TOKEN.code}</small></b>
        </div>
        <div>
          <span class="label">{t("proof_owed", { n: p.open })}</span>
          <b>{formatAmount(p.owed)}<small> {TOKEN.code}</small></b>
        </div>
      </div>
      <!-- Owed against held: a full gold bar means every open envelope is covered. -->
      <div class="bar" aria-hidden="true">
        <span style:width={`${p.owed > 0n ? Math.min(100, Number((p.balance * 100n) / p.owed)) : 100}%`}></span>
      </div>
      <span class="label">
        {t("proof_checked", { n: p.checked, time: new Date(p.at).toLocaleTimeString() })}
        {#if p.archived}· {t("proof_archived", { n: p.archived })}{/if}
      </span>
    </div>
  {:else if error}
    <p class="error">{t("proof_unavailable")}</p>
  {:else}
    <div class="verdict" aria-busy="true" aria-label="…">
      <span class="skel" style="height: 26px; width: 70%"></span>
      <div class="nums">
        <span class="skel" style="height: 54px"></span>
        <span class="skel" style="height: 54px"></span>
      </div>
      <span class="skel" style="height: 8px"></span>
    </div>
  {/if}
</section>
</div>

<section class="proof">
  <h2>{t("proof_rules_title")}</h2>
  <ol class="rules">
    <li class="card"><strong>{t("proof_rule1_t")}</strong><p>{t("proof_rule1_b")}</p></li>
    <li class="card"><strong>{t("proof_rule2_t")}</strong><p>{t("proof_rule2_b")}</p></li>
    <li class="card"><strong>{t("proof_rule3_t")}</strong><p>{t("proof_rule3_b")}</p></li>
    <li class="card"><strong>{t("proof_rule4_t")}</strong><p>{t("proof_rule4_b")}</p></li>
  </ol>

  <h2>{t("proof_check_title")}</h2>
  <ul class="links">
    <li><a href={explorer(CONTRACTS.lixi)} target="_blank" rel="noopener">{t("proof_link_contract")}</a></li>
    {#each CONTRACTS.legacy as l}
      <li><a href={explorer(l.contract)} target="_blank" rel="noopener">{t("proof_link_legacy", { below: String(l.below) })}</a></li>
    {/each}
    <li><a href={repo} target="_blank" rel="noopener">{t("proof_link_code")}</a></li>
    <li><a href={explorer(CONTRACTS.token)} target="_blank" rel="noopener">{t("proof_link_token")}</a></li>
  </ul>
</section>

<style>
  .proof {
    display: grid;
    gap: 16px;
    max-width: 960px;
  }
  .hero {
    max-width: 820px;
  }
  .hero h1 {
    color: #fff3df;
    margin-bottom: 0;
  }
  .lead {
    color: rgb(246 231 214 / 0.78);
    margin: 0;
  }
  .label {
    color: rgb(246 231 214 / 0.7);
    font-size: 0.9rem;
  }
  .verdict {
    display: grid;
    gap: 16px;
    padding: 24px;
    border-radius: 20px;
    border: 1px solid rgb(255 214 107 / 0.45);
    background: linear-gradient(180deg, rgb(255 255 255 / 0.08), rgb(255 255 255 / 0.02));
    box-shadow: inset 0 1px 0 rgb(255 240 194 / 0.2), 0 24px 48px -28px rgb(0 0 0 / 0.8);
  }
  .say {
    display: flex;
    gap: 12px;
    align-items: center;
    color: #ffe7a8;
    font-size: 1.1rem;
  }
  .shield {
    flex: none;
    filter: drop-shadow(0 4px 10px rgb(0 0 0 / 0.4));
  }
  .nums {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  .nums div {
    display: grid;
    gap: 2px;
  }
  .nums b {
    font: 700 clamp(2.2rem, 6vw, 3.4rem) / 1.05 var(--serif);
    font-variant-numeric: tabular-nums;
    color: #ffd66b;
  }
  .nums small {
    margin-left: 0.3em;
    font: 600 1rem var(--sans);
    color: rgb(255 231 168 / 0.8);
  }
  .bar {
    height: 8px;
    border-radius: 999px;
    background: rgb(255 255 255 / 0.1);
    overflow: hidden;
  }
  .bar span {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: linear-gradient(90deg, #e0a73e, #ffd66b, #fff0c2);
  }
  .rules {
    list-style: none;
    padding: 0;
    margin: 0;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 14px;
  }
  @media (max-width: 720px) {
    .rules {
      grid-template-columns: 1fr;
    }
  }
  .rules p {
    margin: 4px 0 0;
  }
  .links {
    margin: 0;
    display: grid;
    gap: 6px;
  }
  @media (max-width: 520px) {
    .nums {
      grid-template-columns: 1fr;
    }
  }
</style>
