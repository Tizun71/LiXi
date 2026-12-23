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
  const night = $derived(page.url.pathname === "/" || page.url.pathname === "/proof" || page.url.pathname.startsWith("/o/") || /^\/sent\/\d+$/.test(page.url.pathname) || page.status >= 400);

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
  <!-- Add to home screen: the app's own icon and the night colour for the browser bar. -->
  <link rel="manifest" href="/manifest.webmanifest" />
  <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
  <meta name="theme-color" content="#10060b" />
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

<!-- Brand, a short map of the app and the ways to check it, then the testnet note. -->
<footer class="wrap foot">
  <div class="foot-brand">
    <a class="brand" href="/">
      <img src="/favicon.svg" alt="" width="28" height="28" />
      <span>Lì xì số</span>
    </a>
    <p>{t("footer")}</p>
  </div>
  <nav class="foot-col" aria-label={t("foot_app")}>
    <strong>{t("foot_app")}</strong>
    <a href="/send">{t("cta_send")}</a>
    <a href="/wallet">{t("cta_wallet")}</a>
    <a href="/cashout">{t("cashout_nav")}</a>
  </nav>
  <nav class="foot-col" aria-label={t("foot_open")}>
    <strong>{t("foot_open")}</strong>
    <a href="/proof">{t("proof_nav")}</a>
    <a href="https://github.com/Tizun71/LiXi" target="_blank" rel="noopener">{t("foot_github")}</a>
  </nav>
  <p class="foot-note">{t("testnet_note")}</p>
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
  .top nav {
    display: flex;
    align-items: center;
    gap: 16px;
    font-weight: 500;
  }
  .top nav a {
    text-decoration: none;
    color: var(--ink);
  }
  .top nav a:hover {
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
    display: grid;
    grid-template-columns: 2fr 1fr 1fr;
    gap: 24px 32px;
    color: var(--muted);
    font-size: 0.9rem;
    margin-top: 48px;
    padding: 32px 0 28px;
    border-top: 1px solid rgb(201 141 22 / 0.35);
  }
  .foot .brand {
    font-size: 1.15rem;
  }
  .foot-brand p {
    margin: 8px 0 0;
    max-width: 30ch;
  }
  .foot-col {
    display: grid;
    gap: 6px;
    align-content: start;
  }
  .foot-col strong {
    color: var(--ink);
    font-size: 0.8rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  .foot-col a {
    color: var(--muted);
    text-decoration: none;
  }
  .foot-col a:hover {
    color: var(--red);
  }
  .foot-note {
    grid-column: 1 / -1;
    margin: 0;
    padding-top: 14px;
    border-top: 1px dashed var(--line);
    font-size: 0.82rem;
  }
  @media (max-width: 620px) {
    .foot {
      grid-template-columns: 1fr 1fr;
    }
    .foot-brand {
      grid-column: 1 / -1;
    }
  }
  @media (max-width: 520px) {
    .top nav a:first-child,
    .top nav a.wide {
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
