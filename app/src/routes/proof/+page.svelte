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

<section class="proof">
  <h1>{t("proof_title")}</h1>
  <p class="lead">{t("proof_lead")}</p>

  {#if p}
    <div class="card verdict" class:ok={p.backed}>
      <strong>
        {#if p.backed}
          ✅ {t("proof_backed")}
        {:else if p.balance < p.owed}
          ⚠️ {t("proof_short", { amount: formatAmount(p.owed - p.balance), code: TOKEN.code })}
        {:else}
          {t("proof_partial", { n: p.checked, m: p.total })}
        {/if}
      </strong>
      <div class="nums">
        <div>
          <span class="hint">{t("proof_balance")}</span>
          <b>{formatAmount(p.balance)} {TOKEN.code}</b>
        </div>
        <div>
          <span class="hint">{t("proof_owed", { n: p.open })}</span>
          <b>{formatAmount(p.owed)} {TOKEN.code}</b>
        </div>
      </div>
      <span class="hint">
        {t("proof_checked", { n: p.checked, time: new Date(p.at).toLocaleTimeString() })}
        {#if p.archived}· {t("proof_archived", { n: p.archived })}{/if}
      </span>
    </div>
  {:else if error}
    <p class="error">{t("proof_unavailable")}</p>
  {:else}
    <p class="hint">…</p>
  {/if}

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
    max-width: 720px;
  }
  .lead {
    color: var(--muted);
    margin: 0;
  }
  .verdict {
    display: grid;
    gap: 12px;
    border: 2px solid var(--line);
  }
  .verdict.ok {
    border-color: #1f9d55;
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
    font: 700 1.5rem var(--serif);
    color: var(--red-deep);
  }
  .rules {
    list-style: none;
    padding: 0;
    margin: 0;
    display: grid;
    gap: 10px;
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
