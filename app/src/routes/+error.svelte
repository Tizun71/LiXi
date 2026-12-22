<script lang="ts">
  // A way out of a dead end: what happened in plain words, what to do, and the home page.
  import { page } from "$app/state";
  import EnvelopeIcon from "#lib/components/EnvelopeIcon.svelte";
  import { t } from "#lib/i18n.svelte.ts";

  const missing = $derived(page.status === 404);
</script>

<svelte:head><title>{missing ? t("e404_title") : t("e500_title")} · Lì xì số</title></svelte:head>

<div class="sky">
  <section class="err">
    <div class="mark" aria-hidden="true"><EnvelopeIcon size="96px" /></div>
    <p class="code">{page.status}</p>
    <h1>{missing ? t("e404_title") : t("e500_title")}</h1>
    <p class="body">{missing ? t("e404_body") : t("e500_body")}</p>
    <div class="actions">
      <a class="btn" href="/">{t("e_home")}</a>
      <a class="btn ghost" href="/send">{t("cta_send")}</a>
    </div>
  </section>
</div>

<style>
  .err {
    display: grid;
    justify-items: center;
    gap: 12px;
    text-align: center;
    max-width: 560px;
    margin: 0 auto;
    padding: 24px 0 40px;
  }
  .mark {
    transform: rotate(-8deg);
    filter: drop-shadow(0 18px 28px rgb(0 0 0 / 0.55));
  }
  .code {
    margin: 0;
    font: 700 0.9rem var(--sans);
    letter-spacing: 0.2em;
    color: #ffd66b;
  }
  h1 {
    margin: 0;
  }
  .body {
    margin: 0;
    color: rgb(246 231 214 / 0.8);
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    justify-content: center;
    margin-top: 8px;
  }
</style>
