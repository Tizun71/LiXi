<script lang="ts">
  import { onMount } from "svelte";
  import { t } from "#lib/i18n.svelte.ts";
  import { detectInAppBrowser, isIOS, type InAppBrowser } from "#lib/inapp.ts";

  const NAMES: Record<InAppBrowser, string> = {
    zalo: "Zalo",
    facebook: "Messenger",
    instagram: "Instagram",
    line: "LINE",
    tiktok: "TikTok",
    webview: "",
  };

  let app = $state<InAppBrowser | null>(null);
  let ios = $state(false);
  let copied = $state(false);
  let hidden = $state(false);

  onMount(() => {
    app = detectInAppBrowser(navigator.userAgent);
    ios = isIOS(navigator.userAgent);
  });

  async function copy() {
    // The whole address, #k= included: it is the person's own link.
    try {
      await navigator.clipboard.writeText(location.href);
      copied = true;
    } catch {
      window.prompt(t("inapp_copy"), location.href);
    }
  }
</script>

{#if app && !hidden}
  <aside class="card inapp" role="alert">
    <strong>{t("inapp_title")}</strong>
    <p>{t("inapp_body", { app: NAMES[app] || t("inapp_this_app") })}</p>
    <p>{ios ? t("inapp_ios") : t("inapp_android")}</p>
    <div class="row">
      <button class="btn" onclick={copy}>{t("inapp_copy")}</button>
      <button class="link" onclick={() => (hidden = true)}>{t("inapp_stay")}</button>
    </div>
    {#if copied}<p class="success">{t("inapp_copied")}</p>{/if}
  </aside>
{/if}

<style>
  .inapp {
    border: 2px solid var(--gold);
    margin-bottom: 18px;
  }
  .inapp p {
    margin: 6px 0;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
    margin-top: 10px;
  }
  .link {
    background: none;
    border: 0;
    color: var(--muted);
    text-decoration: underline;
    cursor: pointer;
    font: inherit;
  }
</style>
