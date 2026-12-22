<script lang="ts">
  import "../app.css";
  import { onMount } from "svelte";
  import { page } from "$app/state";
  import { i18n, t } from "#lib/i18n.svelte.ts";
  import { wallet } from "#lib/wallet.svelte.ts";
  import { DEPLOYED } from "#lib/config.ts";
  import InAppNotice from "#lib/components/InAppNotice.svelte";

  let { children } = $props();
  // Pages whose first screen is the night sky: the header sits on it in light colours.
  const night = $derived(page.url.pathname === "/" || page.url.pathname === "/proof" || page.url.pathname.startsWith("/o/"));

  onMount(() => {
    i18n.init();
    void wallet.restore();
  });
</script>

<svelte:head>
  <title>Lì xì số</title>
  <meta name="description" content="Lì xì bằng đô la số trên Stellar, gửi qua một đường link, mở bằng passkey." />
  <meta property="og:title" content="Lì xì số" />
  <meta property="og:description" content="Bạn nhận được lì xì! Mở bằng vân tay hoặc Face ID." />
  <!-- Chat apps fetch this card; they never see the #k= key, which stays in the browser. -->
  <meta property="og:image" content={`${page.url.origin}/og.png`} />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:type" content="website" />
  <meta name="twitter:card" content="summary_large_image" />
</svelte:head>

<header class="wrap top" class:night>
  <a class="brand" href="/">
    <img src="/favicon.svg" alt="" width="32" height="32" />
    <span>Lì xì số</span>
  </a>
  <nav>
    <a href="/send">{t("cta_send")}</a>
    <a href="/wallet">{t("cta_wallet")}</a>
    <a href="/proof">{t("proof_nav")}</a>
    <a class="wide" href="/cashout">{t("cashout_nav")}</a>
    <button class="lang" onclick={() => i18n.toggle()} aria-label="Language">
      {i18n.lang === "vi" ? "EN" : "VI"}
    </button>
  </nav>
</header>

{#if !DEPLOYED}
  <p class="wrap banner">{t("not_deployed")}</p>
{/if}

<main class="wrap">
  <InAppNotice />
  {@render children()}
</main>

<footer class="wrap foot">
  <span>{t("testnet_note")}</span>
  <span>{t("footer")}</span>
</footer>

<style>
  .top {
    position: relative;
    z-index: 3;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 18px 0;
    gap: 12px;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 10px;
    text-decoration: none;
    font: 700 1.35rem var(--serif);
    color: var(--red-deep);
  }
  nav {
    display: flex;
    align-items: center;
    gap: 16px;
    font-weight: 500;
  }
  nav a {
    text-decoration: none;
    color: var(--ink);
  }
  nav a:hover {
    color: var(--red);
  }
  .lang {
    border: 1.5px solid var(--line);
    background: #fff;
    border-radius: 999px;
    padding: 4px 10px;
    font: 600 0.8rem var(--sans);
    cursor: pointer;
  }
  .banner {
    background: #fff1d6;
    border: 1px solid var(--gold);
    border-radius: 12px;
    padding: 10px 14px;
  }
  main {
    min-height: 70vh;
  }
  /* Above the falling petals; the header above the night sky that main tucks under it. */
  main,
  .foot,
  .banner {
    position: relative;
    z-index: 1;
  }
  .foot {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 8px;
    color: var(--muted);
    font-size: 0.85rem;
    padding: 40px 0 28px;
  }
  @media (max-width: 520px) {
    nav a:first-child,
    nav a.wide {
      display: none;
    }
  }
  .night .brand {
    color: #ffe7a8;
  }
  .night nav a {
    color: #f6e7d6;
  }
  .night nav a:hover {
    color: #ffd66b;
  }
  .night .lang {
    background: rgb(255 255 255 / 0.08);
    border-color: rgb(255 231 168 / 0.3);
    color: #f6e7d6;
  }
</style>
