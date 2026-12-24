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

  // Degrees the beam turns: negative dips the left pan (what the contract holds), positive the
  // right (what it owes). At most 7 degrees, so the drawing stays calm.
  // The beam starts level and settles once the figures arrive.
  let settled = $state(false);
  $effect(() => {
    if (!p || settled) return;
    const timer = setTimeout(() => (settled = true), 150);
    return () => clearTimeout(timer);
  });
  function tilt(v: P): number {
    const held = Number(v.balance);
    const owed = Number(v.owed);
    const big = Math.max(held, owed, 1);
    return Math.max(-7, Math.min(7, ((owed - held) / big) * 14));
  }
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
          <!-- A red seal with an ivory tick, stamped on the verdict. -->
          <svg class="seal" viewBox="0 0 24 24" width="30" height="30" aria-hidden="true">
            <rect x="1" y="1" width="22" height="22" fill="#b3121f" />
            <rect x="3" y="3" width="18" height="18" fill="none" stroke="#fff1d6" stroke-width="0.8" />
            <path d="m7 12.4 3.3 3.3 6.6-7.2" fill="none" stroke="#fff1d6" stroke-width="2.2" stroke-linecap="square" />
          </svg>
          {t("proof_backed")}
        {:else if p.balance < p.owed}
          {t("proof_short", { amount: formatAmount(p.owed - p.balance), code: TOKEN.code })}
        {:else}
          {t("proof_partial", { n: p.checked, m: p.total })}
        {/if}
      </strong>
      <!-- Held against owed on an equal-arm balance in gold line, the kind a gold shop weighs
           with: the beam sits level when they match and dips toward whichever is heavier. -->
      <svg class="scale" viewBox="0 0 320 150" aria-hidden="true">
        <defs>
          <linearGradient id="leaf" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="320" y2="150">
            <stop offset="0" stop-color="#fff3c4" />
            <stop offset="0.45" stop-color="#f4c25b" />
            <stop offset="1" stop-color="#c98d16" />
          </linearGradient>
        </defs>
        <path d="M160 26 V132 M128 136 H192" stroke="url(#leaf)" stroke-width="3" fill="none" stroke-linecap="square" />
        <path d="M150 132 L160 120 L170 132 Z" fill="url(#leaf)" />
        <g class="beam" style:transform={`rotate(${settled ? tilt(p) : 0}deg)`}>
          <path d="M34 28 H286" stroke="url(#leaf)" stroke-width="3.5" stroke-linecap="square" />
          <circle cx="160" cy="28" r="6" fill="#b3121f" stroke="url(#leaf)" stroke-width="2" />
          <path d="M160 34 V54" stroke="url(#leaf)" stroke-width="2" />
          {#each [34, 286] as x}
            <path d={`M${x} 28 L${x - 26} 84 M${x} 28 L${x + 26} 84`} stroke="rgb(232 182 74 / 0.7)" stroke-width="1" />
            <path d={`M${x - 34} 84 Q${x} 108 ${x + 34} 84 Z`} fill="url(#leaf)" stroke="#8a5a10" stroke-width="1" />
          {/each}
        </g>
      </svg>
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
  /* On wide screens the page hangs like a scroll: centred, with a gilded rod above it. */
  @media (min-width: 900px) {
    .proof {
      margin-inline: auto;
    }
    /* One width for the whole scroll, so every section lines up under the rod. */
    .hero {
      max-width: 960px;
    }
    .proof.hero::before {
      content: "";
      display: block;
      height: 7px;
      margin: 0 -28px 12px;
      border-radius: 4px;
      background: linear-gradient(180deg, #ffe39a, #d39d3a 55%, #8a5a12);
      box-shadow: 0 6px 12px -6px rgb(0 0 0 / 0.8);
    }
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
  /* The verdict on a lacquer panel framed in gold. */
  .verdict {
    display: grid;
    gap: 16px;
    padding: 26px;
    border-radius: 2px;
    background: radial-gradient(ellipse at 50% 30%, rgb(120 34 16 / 0.4), transparent 70%), #0c0507;
    box-shadow:
      inset 0 0 0 1px rgb(232 182 74 / 0.8),
      inset 0 0 0 6px #0c0507,
      inset 0 0 0 7px rgb(232 182 74 / 0.35),
      0 24px 48px -28px rgb(0 0 0 / 0.8);
  }
  .say {
    display: flex;
    gap: 12px;
    align-items: center;
    color: #ffe7a8;
    font-size: 1.1rem;
  }
  .seal {
    flex: none;
    transform: rotate(-4deg);
    filter: drop-shadow(0 4px 10px rgb(0 0 0 / 0.4));
  }
  .scale {
    width: min(100%, 420px);
    justify-self: center;
    overflow: visible;
  }
  .beam {
    transform-origin: 160px 28px;
    transform-box: view-box;
    transition: transform 1.6s cubic-bezier(0.3, 1.6, 0.5, 1);
  }
  @media (prefers-reduced-motion: reduce) {
    .beam {
      transition: none;
    }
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
  /* The two figures in gold leaf, each under its own pan. */
  .nums b {
    padding-top: 0.1em;
    font: 700 clamp(2.2rem, 6vw, 3.4rem) / 1.1 var(--serif);
    font-variant-numeric: tabular-nums;
    background:
      repeating-linear-gradient(115deg, rgb(255 255 255 / 0.12) 0 2px, transparent 2px 9px),
      linear-gradient(160deg, #fff3c4 0%, #f4c25b 40%, #c98d16 65%, #ffe08a 100%);
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
  }
  .nums div:last-child {
    text-align: right;
    justify-items: end;
  }
  .nums small {
    margin-left: 0.3em;
    font: 600 1rem var(--sans);
    color: rgb(255 231 168 / 0.8);
    -webkit-text-fill-color: rgb(255 231 168 / 0.8);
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
    .nums b {
      font-size: 1.8rem;
    }
  }
</style>
