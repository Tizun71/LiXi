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
</script>

<div class="board" aria-live="polite">
  <strong class="title">{t("board_title")}</strong>
  <ol>
    {#each rows as r (r.who)}
      <li class:me={r.who === me} class:lucky={r.luckiest} in:fly={{ y: 16, duration: 450 }}>
        <span class="rank">{r.luckiest ? "👑" : r.rank}</span>
        <span class="who">{r.who === me ? t("board_you") : short(r.who)}</span>
        {#if r.luckiest}<span class="tag">{t("board_luckiest")}</span>{/if}
        <strong class="amt">{formatAmount(r.amount)} {TOKEN.code}</strong>
      </li>
    {/each}
  </ol>
  {#if left > 0}<p class="hint">{t("board_left", { n: left })}</p>{/if}
</div>

<style>
  .board {
    display: grid;
    gap: 8px;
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
    gap: 6px;
  }
  li {
    display: grid;
    grid-template-columns: 2rem 1fr auto auto;
    align-items: center;
    gap: 8px;
    padding: 8px 10px;
    border-radius: 10px;
    background: #fff;
    border: 1px solid var(--line);
    color: var(--ink);
  }
  li.me {
    border-color: var(--red);
  }
  li.lucky {
    background: linear-gradient(90deg, #fff4d1, #fff);
    border-color: var(--gold);
  }
  .rank {
    text-align: center;
    font-weight: 700;
    color: var(--muted);
  }
  .who {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 0.9rem;
  }
  .tag {
    font-size: 0.75rem;
    font-weight: 700;
    color: var(--red-deep);
  }
  .amt {
    white-space: nowrap;
  }
  .hint {
    margin: 0;
    color: var(--board-hint, var(--muted));
  }
</style>
