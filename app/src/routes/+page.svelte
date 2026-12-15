<script lang="ts">
  import Envelope3D from "#lib/components/Envelope3D.svelte";
  import { t } from "#lib/i18n.svelte.ts";

  let design = $state(0);
  let opened = $state(false);
</script>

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
        onopen={() => (opened = true)}
        line1="8,88"
        line2="tUSDC · Lộc đầu năm"
        label={t("tap_to_open")}
      />
    {/key}
    {#if !opened}<p class="tap">{t("tap_to_open")}</p>{/if}
  </div>
</section>

<section class="how">
  <h2>{t("how_title")}</h2>
  <ol>
    <li class="card"><strong>{t("how_1_t")}</strong><p>{t("how_1_b")}</p></li>
    <li class="card"><strong>{t("how_2_t")}</strong><p>{t("how_2_b")}</p></li>
    <li class="card"><strong>{t("how_3_t")}</strong><p>{t("how_3_b")}</p></li>
  </ol>
</section>

<style>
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
