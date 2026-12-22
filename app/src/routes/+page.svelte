<script lang="ts">
  import { onMount } from "svelte";
  import Envelope3D from "#lib/components/Envelope3D.svelte";
  import Petals from "#lib/components/Petals.svelte";
  import { celebrate, prime } from "#lib/chime.ts";
  import { t } from "#lib/i18n.svelte.ts";
  import { CONTRACTS, DEPLOYED, TOKEN } from "#lib/config.ts";
  import { formatAmount } from "#lib/lixi/amount.ts";

  let design = $state(0);
  let opened = $state(false);
  let stats = $state<{ envelopes: number; opened: number; given: bigint } | null>(null);

  // Real numbers from the contract, so the first screen proves it runs on chain.
  // Open the demo envelope by itself after a moment, so the first seconds show the payoff
  // even to someone who doesn't tap.
  onMount(() => {
    const t = setTimeout(() => (opened ||= true), 2800);
    return () => clearTimeout(t);
  });

  onMount(() => {
    if (!DEPLOYED) return;
    const load = async () => {
      try {
        const b = await (await fetch("/api/stats")).json();
        if (b.success) stats = { envelopes: b.envelopes, opened: b.opened, given: BigInt(b.given) };
      } catch {
        // No strip is better than a wrong one.
      }
    };
    void load();
    const timer = setInterval(load, 30_000);
    return () => clearInterval(timer);
  });
</script>

<Petals />

<section class="hero">
  <div class="copy">
    <h1>{t("tagline")}</h1>
    <p class="lead">{t("hero_sub")}</p>
    <div class="ctas">
      <a class="btn" href="/send">🧧 {t("cta_send")}</a>
      <a class="btn ghost" href="/wallet">{t("cta_wallet")}</a>
    </div>
    <div class="designs" role="group" aria-label={t("design_label")}>
      {#each [0, 1, 2] as d}
        <button class:active={design === d} onclick={() => ((design = d), (opened = false))}>
          {t(d === 0 ? "design_mai" : d === 1 ? "design_dao" : "design_mui")}
        </button>
      {/each}
    </div>
  </div>
  <div class="scene">
    {#key design}
      <Envelope3D
        {design}
        {opened}
        interactive={!opened}
        onopen={() => (prime(), (opened = true), setTimeout(celebrate, 1300))}
        line1={formatAmount(88_800_000n)}
        line2="tUSDC · Lộc đầu năm"
        label={t("tap_to_open")}
      />
    {/key}
    {#if !opened}<p class="tap">{t("tap_to_open")}</p>{/if}
  </div>
</section>

{#if stats}
  <a
    class="live"
    href={`https://stellar.expert/explorer/testnet/contract/${CONTRACTS.lixi}`}
    target="_blank"
    rel="noopener"
  >
    <span class="dot" aria-hidden="true"></span>
    <span>{t("live_label")}</span>
    <strong>{stats.envelopes}</strong> {t("live_envelopes")} ·
    <strong>{stats.opened}</strong> {t("live_opened")} ·
    <strong>{formatAmount(stats.given)} {TOKEN.code}</strong> {t("live_given")}
  </a>
{/if}

<section class="how">
  <h2>{t("how_title")}</h2>
  <ol>
    <li class="card"><strong>{t("how_1_t")}</strong><p>{t("how_1_b")}</p></li>
    <li class="card"><strong>{t("how_2_t")}</strong><p>{t("how_2_b")}</p></li>
    <li class="card"><strong>{t("how_3_t")}</strong><p>{t("how_3_b")}</p></li>
  </ol>
</section>

<style>
  .live {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 6px;
    margin: 8px auto 28px;
    padding: 10px 16px;
    width: fit-content;
    max-width: 100%;
    border: 1px solid var(--line);
    border-radius: 999px;
    background: #fff;
    color: var(--ink);
    text-decoration: none;
    font-size: 0.95rem;
  }
  .live strong {
    color: var(--red-deep);
  }
  .dot {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: #1f9d55;
    animation: pulse 1.6s ease-in-out infinite;
  }
  @keyframes pulse {
    50% {
      opacity: 0.3;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .dot {
      animation: none;
    }
  }
  .hero {
    display: grid;
    grid-template-columns: 1.1fr 1fr;
    align-items: center;
    gap: 24px;
    min-height: 560px;
  }
  h1 {
    font-size: clamp(2.2rem, 5vw, 3.6rem);
  }
  .lead {
    font-size: 1.15rem;
    color: var(--muted);
    max-width: 34ch;
  }
  .ctas {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    margin: 22px 0;
  }
  .designs {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .designs button {
    border: 1.5px solid var(--line);
    background: #fff;
    border-radius: 999px;
    padding: 6px 14px;
    font: 500 0.9rem var(--sans);
    cursor: pointer;
  }
  .designs button.active {
    border-color: var(--red);
    color: var(--red);
  }
  .scene {
    position: relative;
    height: 520px;
  }
  .tap {
    position: absolute;
    bottom: 0;
    width: 100%;
    text-align: center;
    color: var(--muted);
    margin: 0;
  }
  .how ol {
    list-style: none;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 16px;
    counter-reset: step;
  }
  .how li {
    counter-increment: step;
  }
  .how li strong::before {
    content: counter(step) ". ";
    color: var(--red);
  }
  .how p {
    margin: 6px 0 0;
    color: var(--muted);
  }
  @media (max-width: 820px) {
    .hero {
      grid-template-columns: 1fr;
    }
    .scene {
      height: 420px;
      order: -1;
    }
    .how ol {
      grid-template-columns: 1fr;
    }
  }
</style>
