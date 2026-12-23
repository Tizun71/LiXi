<script lang="ts">
  import { fly } from "svelte/transition";
  import { t } from "#lib/i18n.svelte.ts";
  import { TOKEN } from "#lib/config.ts";
  import { formatAmount } from "#lib/lixi/amount.ts";
  import { board } from "#lib/lixi/board.ts";
  import type { Envelope } from "#lib/lixi/contract.ts";

  let { env, me = null }: { env: Envelope; me?: string | null } = $props();

  const rows = $derived(board(env.claims, env.random));
  const left = $derived(env.status === "Open" ? env.count - env.claims.length : 0);
  const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;
  // Each row's bar shows its share against the biggest one, so the spread of luck reads at a glance.
  const top = $derived(rows.reduce((m, r) => (r.amount > m ? r.amount : m), 0n));
  const width = (a: bigint) => (top > 0n ? Math.max(6, Number((a * 100n) / top)) : 0);
</script>

<div class="board" aria-live="polite">
  <strong class="title">{t("board_title")}</strong>
  <ol>
    {#each rows as r (r.who)}
      <li class:me={r.who === me} class:lucky={r.luckiest} in:fly={{ y: 16, duration: 450 }}>
        <span class="rank">
          {#if r.luckiest}
            <svg viewBox="0 0 24 20" width="22" height="18" aria-hidden="true"><path d="M2 6l5 4 5-8 5 8 5-4-2 12H4Z" fill="#f4c25b" stroke="#c98d16" stroke-width="1.2" stroke-linejoin="round" /></svg>
          {:else}{r.rank}{/if}
        </span>
        <span class="who">{r.who === me ? t("board_you") : short(r.who)}</span>
        {#if r.luckiest}<span class="tag">{t("board_luckiest")}</span>{/if}
        <strong class="amt">{formatAmount(r.amount)} {TOKEN.code}</strong>
        {#if env.random}<span class="bar" aria-hidden="true"><span style:width={`${width(r.amount)}%`}></span></span>{/if}
      </li>
    {/each}
  </ol>
  {#if left > 0}<p class="hint">{t("board_left", { n: left })}</p>{/if}
</div>

<style>
  /* A ledger of gold leaf. Leaf is beaten from pieces about a centimetre square and laid sheet
     by sheet, so each share is a strip of small square sheets: more luck, more sheets. Rows are
     ruled with a hairline, not boxed, like a page of a gift book. */
  .board {
    display: grid;
    gap: 10px;
  }
  .title {
    font: 700 1.05rem var(--serif);
    color: var(--board-title, var(--red-deep));
  }
  ol {
    margin: 0;
    padding: 0;
    list-style: none;
    display: grid;
    border-top: 1px solid rgb(232 182 74 / 0.45);
  }
  li {
    display: grid;
    grid-template-columns: 2rem 1fr auto auto;
    align-items: center;
    gap: 6px 10px;
    padding: 12px 2px;
    border-bottom: 1px solid rgb(232 182 74 / 0.22);
    color: var(--row-ink, var(--ink));
  }
  li.me .who {
    color: #ffd66b;
    font-weight: 700;
  }
  .rank {
    display: grid;
    place-items: center;
    font: 700 1rem var(--serif);
    color: var(--row-muted, var(--muted));
  }
  .bar {
    grid-column: 2 / -1;
    height: 12px;
  }
  .bar span {
    display: block;
    height: 100%;
    /* square sheets, 12px each with a 2px seam, each with its own sheen */
    /* seams every 14px; two sheens on other periods so no two sheets catch the light alike */
    background:
      repeating-linear-gradient(90deg, transparent 0 12px, #120607 12px 14px),
      repeating-linear-gradient(90deg, rgb(255 246 210 / 0.55) 0 3px, transparent 9px 23px),
      repeating-linear-gradient(90deg, rgb(120 70 10 / 0.35) 0 5px, transparent 13px 37px),
      linear-gradient(180deg, #ffe39a, #e2ad49 55%, #c8902c);
    box-shadow: 0 0 6px rgb(255 214 107 / 0.18);
    transform-origin: left;
    animation: lay 0.9s ease-out both;
  }
  li.lucky .bar span {
    box-shadow: 0 0 10px rgb(255 214 107 / 0.4);
  }
  @keyframes lay {
    from {
      clip-path: inset(0 100% 0 0);
    }
    to {
      clip-path: inset(0 0 0 0);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .bar span {
      animation: none;
    }
  }
  .who {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 0.9rem;
  }
  .tag {
    font-size: 0.75rem;
    font-weight: 700;
    color: var(--row-tag, var(--red-deep));
  }
  .amt {
    white-space: nowrap;
    font-family: var(--serif);
    color: #ffd66b;
  }
  .hint {
    margin: 0;
    color: var(--board-hint, var(--muted));
  }
</style>
