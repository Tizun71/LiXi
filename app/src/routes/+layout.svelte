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
  // Every page is a lacquer panel now, so the header always sits on dark in light colours.
  const night = true;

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
<!-- The footer as the colophon (lạc khoản) a painter leaves in the margin: a short
     vertical inscription with the work's name and year, two seals, and the links set small
     beside it like a dedication. -->
<footer class="wrap foot">
  <div class="colophon">
    <p class="inscr" aria-hidden="true">Lì xì số · Xuân Đinh Mùi</p>
    <div class="seals" aria-hidden="true">
      <span class="seal red">Lộc</span>
      <span class="seal line">số</span>
    </div>
  </div>
  <div class="foot-text">
    <a class="brand" href="/">
      <img src="/favicon.svg" alt="" width="24" height="24" />
      <span>Lì xì số</span>
    </a>
    <p>{t("footer")}</p>
    <nav class="foot-links" aria-label={t("foot_app")}>
      <a href="/send">{t("cta_send")}</a>
      <a href="/wallet">{t("cta_wallet")}</a>
      <a href="/cashout">{t("cashout_nav")}</a>
      <a href="/proof">{t("proof_nav")}</a>
      <a href="https://github.com/Tizun71/LiXi" target="_blank" rel="noopener">{t("foot_github")}</a>
    </nav>
    <p class="foot-note">{t("testnet_note")}</p>
  </div>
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
    border: 1px solid var(--line);
    background: transparent;
    border-radius: 2px;
    padding: 4px 10px;
    font: 600 0.8rem var(--sans);
    cursor: pointer;
  }
  .banner {
    background: rgb(232 182 74 / 0.1);
    border: 1px solid rgb(232 182 74 / 0.6);
    border-radius: 2px;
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
    justify-content: flex-end;
    align-items: stretch;
    gap: 22px;
    color: var(--muted);
    font-size: 0.88rem;
    margin-top: 56px;
    padding: 30px 0 32px;
    border-top: 1px solid rgb(201 141 22 / 0.3);
  }
  .colophon {
    display: flex;
    gap: 10px;
    align-items: flex-start;
  }
  .inscr {
    margin: 0;
    writing-mode: vertical-rl;
    font: 600 0.95rem var(--serif);
    letter-spacing: 0.28em;
    color: rgb(232 182 74 / 0.9);
    white-space: nowrap;
  }
  .seals {
    display: grid;
    gap: 8px;
    padding-top: 4px;
  }
  .seal {
    display: grid;
    place-items: center;
    width: 38px;
    height: 38px;
    font: 700 0.8rem var(--serif);
  }
  .seal.red {
    background: #b3121f;
    color: #fff1d6;
    box-shadow: inset 0 0 0 2px #b3121f, inset 0 0 0 3px rgb(255 241 214 / 0.8);
    transform: rotate(-3deg);
  }
  /* The second seal cut the other way: red lines on the paper, as painters pair them. */
  .seal.line {
    color: #e0413a;
    box-shadow: inset 0 0 0 2px #e0413a;
    transform: rotate(2deg);
  }
  .foot-text {
    display: grid;
    gap: 8px;
    align-content: start;
    max-width: 46ch;
    text-align: right;
    justify-items: end;
  }
  .foot .brand {
    font-size: 1.05rem;
  }
  .foot-text p {
    margin: 0;
  }
  .foot-links {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 4px 16px;
  }
  .foot-links a {
    color: #ffd66b;
    text-decoration: none;
  }
  .foot-links a:hover {
    text-decoration: underline;
  }
  .foot-note {
    padding-top: 8px;
    border-top: 1px solid rgb(232 182 74 / 0.2);
    font-size: 0.8rem;
  }
  @media (max-width: 620px) {
    .foot {
      flex-direction: row-reverse;
      justify-content: flex-start;
    }
    .foot-text {
      text-align: left;
      justify-items: start;
    }
    .foot-links {
      justify-content: flex-start;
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
