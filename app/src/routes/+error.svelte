<script lang="ts">
  // A way out of a dead end: what happened in plain words, what to do, and the home page.
  import { page } from "$app/state";
  import PlaqueStill from "#lib/components/PlaqueStill.svelte";
  import { t } from "#lib/i18n.svelte.ts";

  const missing = $derived(page.status === 404);
</script>

<svelte:head><title>{missing ? t("e404_title") : t("e500_title")} · Lì xì số</title></svelte:head>

<div class="sky">
  <section class="err">
    <!-- A plaque half polished, and under the lacquer only the status: nothing in this envelope. -->
    <div class="mark" aria-hidden="true"><PlaqueStill design={0} amount={String(page.status)} stage="half" /></div>
    <p class="code sr-only">{page.status}</p>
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
    width: 180px;
    box-shadow: 0 20px 34px -14px rgb(0 0 0 / 0.85), 0 0 0 1px rgb(232 182 74 / 0.6);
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
