<script lang="ts">
  // "≈ 95.000 ₫" under a dollar amount, with the rate's source. Hidden when no rate is available.
  import { formatVnd, plausibleRate, toVnd } from "#lib/lixi/vnd.ts";
  import { t } from "#lib/i18n.svelte.ts";

  let { units }: { units: bigint } = $props();
  let rate = $state<number | null>(null);

  $effect(() => {
    let alive = true;
    fetch("/api/rate")
      .then((r) => r.json())
      .then((b) => {
        if (alive && b.success && plausibleRate(b.rate)) rate = b.rate;
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  });
</script>

{#if rate}
  <p class="vnd">
    ≈ <strong>{formatVnd(toVnd(units, rate))}</strong>
    <a href="https://www.exchangerate-api.com" target="_blank" rel="noopener">{t("vnd_source")}</a>
  </p>
{/if}

<style>
  .vnd {
    margin: 0;
    font-size: 1.15rem;
    color: var(--vnd-color, var(--red-deep));
  }
  .vnd a {
    margin-left: 6px;
    font-size: 0.75rem;
    color: var(--vnd-muted, var(--muted));
  }
</style>
