<script lang="ts">
  import { onMount } from "svelte";
  import Envelope3D from "#lib/components/Envelope3D.svelte";
  import Petals from "#lib/components/Petals.svelte";
  import LiveFeed from "#lib/components/LiveFeed.svelte";
  import Lanterns from "#lib/components/Lanterns.svelte";
  import { celebrate, prime } from "#lib/chime.ts";
  import { i18n, t } from "#lib/i18n.svelte.ts";
  import { CONTRACTS, DEPLOYED, DESIGNS, TOKEN } from "#lib/config.ts";
  import { formatAmount } from "#lib/lixi/amount.ts";
  import { upcomingTet } from "#lib/lixi/timing.ts";

  let design = $state(0);
  let opened = $state(false);
  // Days to the next giao thừa, and whether an envelope can already be timed for it.
  const nowSec = Math.floor(Date.now() / 1000);
  const tet = upcomingTet(nowSec);
  const tetDays = tet ? Math.ceil((tet.at - nowSec) / 86_400) : 0;
  const shortDate = (s: number) =>
    new Date(s * 1000).toLocaleDateString(i18n.lang === "vi" ? "vi-VN" : "en-US", { day: "numeric", month: "short" });
  type Recent = { id: string; who: string; amount: bigint; at: number };
  let stats = $state<{ envelopes: number; opened: number; given: bigint; recent: Recent[] } | null>(null);

  // Real numbers from the contract, so the first screen proves it runs on chain.
  // Open the demo envelope by itself after a moment, so the first seconds show the payoff
  // even to someone who doesn't tap.
  onMount(() => {
    const t = setTimeout(() => (opened ||= true), 2800);
    return () => clearTimeout(t);
  });

  onMount(() => {
    if (!DEPLOYED) return;
    const load = async () => {
      try {
        const b = await (await fetch("/api/stats")).json();
        if (b.success)
          stats = {
            envelopes: b.envelopes,
            opened: b.opened,
            given: BigInt(b.given),
            recent: (b.recent ?? []).map((r: Recent & { amount: string }) => ({ ...r, amount: BigInt(r.amount) })),
          };
      } catch {
        // No strip is better than a wrong one.
      }
    };
    void load();
    const timer = setInterval(load, 30_000);
    return () => clearInterval(timer);
  });
</script>

<Petals />

<section class="hero">
  <div class="copy">
    <h1>{t("tagline")}</h1>
    <p class="lead">{t("hero_sub")}</p>
    {#if tet}
      <p class="tet">
        🏮 {t("tet_countdown", { n: tetDays, name: tet.name, year: String(tet.year) })}
        {#if nowSec >= tet.bookableFrom}
          <a href="/send?opens=tet">{t("tet_book")}</a>
        {:else}
          {t("tet_book_from", { date: shortDate(tet.bookableFrom) })}
        {/if}
      </p>
    {/if}
    <div class="ctas">
      <a class="btn" href="/send">🧧 {t("cta_send")}</a>
      <a class="btn ghost" href="/wallet">{t("cta_wallet")}</a>
    </div>
    <div class="designs" role="group" aria-label={t("design_label")}>
      {#each DESIGNS as d}
        <button class:active={design === d.id} onclick={() => ((design = d.id), (opened = false))}>
          {t(`design_${d.key}`)}
        </button>
      {/each}
    </div>
  </div>
  <div class="scene">
    <Lanterns />
    {#key design}
      <Envelope3D
        {design}
        {opened}
        interactive={!opened}
        onopen={() => (prime(), (opened = true), setTimeout(celebrate, 1300))}
        line1={i18n.lang && formatAmount(88_800_000n)}
        line2={`tUSDC · ${DESIGNS[design]?.occasion === "wedding" ? "Mừng hạnh phúc" : DESIGNS[design]?.occasion === "birthday" ? "Mừng tuổi mới" : "Lộc đầu năm"}`}
        label={t("tap_to_open")}
      />
    {/key}
    {#if !opened}<p class="tap">{t("tap_to_open")}</p>{/if}
  </div>
</section>

{#if stats}
  <a
    class="live"
    href={`https://stellar.expert/explorer/testnet/contract/${CONTRACTS.lixi}`}
    target="_blank"
    rel="noopener"
  >
    <span class="dot" aria-hidden="true"></span>
    <span>{t("live_label")}</span>
    <strong>{stats.envelopes}</strong> {t("live_envelopes")} ·
    <strong>{stats.opened}</strong> {t("live_opened")} ·
    <strong>{formatAmount(stats.given)} {TOKEN.code}</strong> {t("live_given")}
  </a>
{/if}

{#if stats?.recent.length}<LiveFeed items={stats.recent} />{/if}

<section class="how">
  <h2>{t("how_title")}</h2>
  <ol>
    {#each [["🧧", "how_1_t", "how_1_b"], ["🔗", "how_2_t", "how_2_b"], ["👆", "how_3_t", "how_3_b"]] as [icon, title, body], i}
      <li class="card">
        <span class="badge" aria-hidden="true"><span class="coin">{i + 1}</span><span class="icon">{icon}</span></span>
        <strong>{t(title as "how_1_t")}</strong>
        <p>{t(body as "how_1_b")}</p>
      </li>
    {/each}
  </ol>
</section>

<style>
  .live {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 6px;
    margin: 8px auto 28px;
    padding: 10px 16px;
    width: fit-content;
    max-width: 100%;
    border: 1px solid var(--line);
    border-radius: 999px;
    background: #fff;
    color: var(--ink);
    text-decoration: none;
    font-size: 0.95rem;
  }
  .live strong {
    color: var(--red-deep);
  }
  .dot {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: #1f9d55;
    animation: pulse 1.6s ease-in-out infinite;
  }
  @keyframes pulse {
    50% {
      opacity: 0.3;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .dot,
    h1 {
      animation: none;
    }
  }
  .hero {
    display: grid;
    grid-template-columns: 1.1fr 1fr;
    align-items: center;
    gap: 24px;
    min-height: 560px;
  }
  h1 {
    font-size: clamp(2.2rem, 5vw, 3.6rem);
    /* A band of gold passes over the deep red now and then, like light on foil. */
    background: linear-gradient(100deg, var(--red-deep) 42%, #e9a91f 50%, #ffd66b 52%, var(--red-deep) 60%);
    background-size: 300% 100%;
    background-position: 100% 0;
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
    animation: sheen 9s ease-in-out 0.8s infinite;
  }
  @keyframes sheen {
    0% {
      background-position: 100% 0;
    }
    22%,
    100% {
      background-position: 0% 0;
    }
  }
  .lead {
    font-size: 1.15rem;
    color: var(--muted);
    max-width: 34ch;
  }
  .ctas {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    margin: 22px 0;
  }
  .tet {
    margin: 0;
    padding: 10px 14px;
    border-radius: 12px;
    background: #fff4e0;
    border: 1px solid var(--gold);
    font-weight: 600;
    color: var(--red-deep);
  }
  .tet a {
    color: var(--red);
  }
  .designs {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .designs button {
    border: 1.5px solid var(--line);
    background: #fff;
    border-radius: 999px;
    padding: 6px 14px;
    font: 500 0.9rem var(--sans);
    cursor: pointer;
  }
  .designs button.active {
    border-color: var(--red);
    color: var(--red);
  }
  .scene {
    position: relative;
    height: 520px;
  }
  .tap {
    position: absolute;
    bottom: 0;
    width: 100%;
    text-align: center;
    color: var(--muted);
    margin: 0;
  }
  .how ol {
    list-style: none;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 16px;
    counter-reset: step;
  }
  .how ol {
    position: relative;
  }
  /* A dotted gold thread linking the three coins. */
  .how ol::before {
    content: "";
    position: absolute;
    top: 68px;
    left: 12%;
    right: 12%;
    border-top: 2px dashed var(--gold);
    z-index: 0;
  }
  .how li {
    position: relative;
    z-index: 1;
    padding-top: 22px;
  }
  .badge {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 10px;
  }
  .coin {
    display: grid;
    place-items: center;
    width: 48px;
    height: 48px;
    border-radius: 50%;
    background: radial-gradient(circle at 35% 30%, #fff1b8, #f2c14e 55%, #c98d16);
    box-shadow: inset 0 0 0 3px rgba(143, 11, 32, 0.25), 0 6px 14px rgba(201, 141, 22, 0.35);
    font: 700 1.3rem var(--serif);
    color: var(--red-deep);
  }
  .icon {
    font-size: 1.6rem;
  }
  .how p {
    margin: 6px 0 0;
    color: var(--muted);
  }
  @media (max-width: 820px) {
    .hero {
      grid-template-columns: 1fr;
    }
    .scene {
      height: 420px;
      order: -1;
    }
    .how ol {
      grid-template-columns: 1fr;
    }
    .how ol::before {
      top: 12%;
      bottom: 12%;
      left: 46px;
      right: auto;
      border-top: 0;
      border-left: 2px dashed var(--gold);
    }
  }
</style>
