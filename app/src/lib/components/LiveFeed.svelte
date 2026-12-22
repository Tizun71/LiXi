<script lang="ts">
  // One line at a time from the newest claims on chain: "CBWG…4A3K just got 3.64 tUSDC · 5 min ago".
  // It proves at a glance that real people open real envelopes, and links each line to its envelope's
  // contract record. Still under prefers-reduced-motion: the line changes without sliding.
  import { onMount } from "svelte";
  import { fly } from "svelte/transition";
  import { i18n, t } from "#lib/i18n.svelte.ts";
  import { TOKEN } from "#lib/config.ts";
  import { formatAmount } from "#lib/lixi/amount.ts";
  import EnvelopeIcon from "#lib/components/EnvelopeIcon.svelte";

  type Item = { id: string; who: string; amount: bigint; at: number };
  let { items }: { items: Item[] } = $props();

  let index = $state(0);
  let now = $state(Date.now() / 1000);
  let still = $state(false);

  onMount(() => {
    still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = setInterval(() => {
      index = (index + 1) % Math.max(1, items.length);
      now = Date.now() / 1000;
    }, 3200);
    return () => clearInterval(timer);
  });

  function ago(at: number): string {
    const s = Math.max(0, now - at);
    const rtf = new Intl.RelativeTimeFormat(i18n.lang === "vi" ? "vi" : "en", { numeric: "auto" });
    if (s < 60) return rtf.format(-Math.round(s), "second");
    if (s < 3600) return rtf.format(-Math.round(s / 60), "minute");
    if (s < 86400) return rtf.format(-Math.round(s / 3600), "hour");
    return rtf.format(-Math.round(s / 86400), "day");
  }

  const item = $derived(items.length ? items[index % items.length] : null);
</script>

{#if item}
  <div class="feed" aria-live="off">
    <span class="tag">{t("feed_label")}</span>
    <div class="slot">
      {#key index}
        <p in:fly={{ y: still ? 0 : 18, duration: still ? 0 : 380 }} out:fly={{ y: still ? 0 : -18, duration: still ? 0 : 300 }}>
          <EnvelopeIcon size="1em" /> <code>{item.who}</code>
          {t("feed_got", { amount: formatAmount(item.amount), code: TOKEN.code })}
          <span class="when">· {ago(item.at)}</span>
        </p>
      {/key}
    </div>
  </div>
{/if}

<style>
  .feed {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: -16px auto 28px;
    padding: 8px 14px;
    width: fit-content;
    max-width: 100%;
    border-radius: 14px;
    background: linear-gradient(90deg, #fff7e6, #fffdf7);
    border: 1px solid #f3d68a;
    font-size: 0.92rem;
  }
  .tag {
    flex: none;
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--red);
  }
  .slot {
    display: grid;
    overflow: hidden;
    height: 1.5em;
  }
  .slot p {
    grid-area: 1 / 1;
    margin: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  code {
    font: 600 0.85em ui-monospace, SFMono-Regular, Menlo, monospace;
    color: var(--red-deep);
  }
  .when {
    color: var(--muted);
  }
  @media (max-width: 520px) {
    .when {
      display: none;
    }
  }
</style>
