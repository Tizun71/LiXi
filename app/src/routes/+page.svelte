<script lang="ts">
  import { onMount } from "svelte";
  import Envelope3D from "#lib/components/Envelope3D.svelte";
  import Petals from "#lib/components/Petals.svelte";
  import LiveFeed from "#lib/components/LiveFeed.svelte";
  import Lanterns from "#lib/components/Lanterns.svelte";
  import { drawFront } from "#lib/components/envelope-art.ts";
  import EnvelopeIcon from "#lib/components/EnvelopeIcon.svelte";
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

  // Examples of what people send: one envelope per occasion, drawn on the device.
  const OCCASIONS = [
    { design: 0, line: "occ_tet" },
    { design: 3, line: "occ_cuoi" },
    { design: 4, line: "occ_sinhnhat" },
  ] as const;
  let occThumbs = $state<string[]>([]);
  onMount(() => {
    const c = document.createElement("canvas");
    occThumbs = OCCASIONS.map((o) => {
      drawFront(c, o.design, i18n.lang === "en");
      return c.toDataURL("image/png");
    });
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

<div class="sky">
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
      <a class="btn" href="/send"><EnvelopeIcon /> {t("cta_send")}</a>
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
    <span class="live-head"><span class="dot" aria-hidden="true"></span>{t("live_label")}</span>
    <span class="nums">
      <span><strong>{stats.envelopes}</strong>{t("live_envelopes")}</span>
      <span><strong>{stats.opened}</strong>{t("live_opened")}</span>
      <span><strong>{formatAmount(stats.given)}</strong>{TOKEN.code} {t("live_given")}</span>
    </span>
  </a>
{/if}
{#if stats?.recent.length}<LiveFeed items={stats.recent} />{/if}
</div>

<section class="how">
  <h2>{t("how_title")}</h2>
  <ol>
    {#each [["envelope", "how_1_t", "how_1_b"], ["link", "how_2_t", "how_2_b"], ["touch", "how_3_t", "how_3_b"]] as [icon, title, body], i}
      <li class="card">
        <span class="badge" aria-hidden="true"><span class="coin">{i + 1}</span><svg class="icon" viewBox="0 0 32 32" width="34" height="34" aria-hidden="true">
            {#if icon === "envelope"}
              <rect x="7" y="4" width="18" height="24" rx="2.5" />
              <path d="M7.5 7.5 16 14l8.5-6.5" />
              <circle cx="16" cy="17.5" r="3.2" />
            {:else if icon === "link"}
              <path d="M13.5 18.5a5 5 0 0 0 7 0l4-4a5 5 0 0 0-7-7l-1.2 1.2" />
              <path d="M18.5 13.5a5 5 0 0 0-7 0l-4 4a5 5 0 0 0 7 7l1.2-1.2" />
            {:else}
              <path d="M10.5 15.5a5.5 5.5 0 0 1 11 0v2.5" />
              <path d="M7.5 19v-3.5a8.5 8.5 0 0 1 14-6.5" />
              <path d="M24.2 12.5a8.4 8.4 0 0 1 .3 2.3V19" />
              <path d="M16 15.5v4.5a6 6 0 0 1-2 4.4" />
              <path d="M13 15.8v3.7a3 3 0 0 1-1.2 2.4" />
              <path d="M19 17.5v2.5a9 9 0 0 1-1.1 4.3" />
            {/if}
          </svg></span>
        <strong>{t(title as "how_1_t")}</strong>
        <p>{t(body as "how_1_b")}</p>
      </li>
    {/each}
  </ol>
</section>

<!-- Not only Tết: real examples of what people send, each a step away from the send form. -->
<section class="occasions">
  <h2>{t("occ_title")}</h2>
  <ul>
    {#each OCCASIONS as o, i}
      <li class="card">
        {#if occThumbs[i]}<img src={occThumbs[i]} alt="" width="96" height="134" />{:else}<span class="ph"></span>{/if}
        <div>
          <strong>{t(`design_${DESIGNS[o.design].key}` as "design_mai")}</strong>
          <p>{t(o.line)}</p>
          <a href={`/send?design=${o.design}`}>{t("occ_cta")} →</a>
        </div>
      </li>
    {/each}
  </ul>
</section>

<!-- Questions people ask before trusting money to a link; each opens on its own. -->
<section class="faq">
  <h2>{t("faq_title")}</h2>
  {#each [1, 2, 3, 4, 5] as n}
    <details>
      <summary>{t(`faq_q${n}` as "faq_q1")}</summary>
      <p>{t(`faq_a${n}` as "faq_a1")}{#if n === 5}{" "}<a href="/proof">{t("proof_nav")} →</a>{/if}</p>
    </details>
  {/each}
</section>

<style>
  .sky .lead {
    color: rgb(246 231 214 / 0.78);
  }
  .sky .btn.ghost {
    color: #ffe7a8;
    box-shadow: inset 0 0 0 1.5px rgb(255 231 168 / 0.4);
  }
  .sky .tap {
    color: rgb(246 231 214 / 0.7);
  }
  .live {
    display: grid;
    justify-items: center;
    gap: 8px;
    margin: 8px auto 26px;
    color: inherit;
    text-decoration: none;
  }
  .live-head {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 0.8rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: rgb(246 231 214 / 0.7);
  }
  .nums {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 10px 40px;
  }
  .nums span {
    display: grid;
    justify-items: center;
    font-size: 0.9rem;
    color: rgb(246 231 214 / 0.75);
  }
  .nums strong {
    font: 700 clamp(1.8rem, 4vw, 2.6rem) / 1.1 var(--serif);
    color: #ffd66b;
    font-variant-numeric: tabular-nums;
  }
  .sky :global(.feed) {
    margin-top: 0;
    background: rgb(255 255 255 / 0.06);
    border-color: rgb(255 214 107 / 0.3);
    color: #f6e7d6;
  }
  .sky :global(.feed code) {
    color: #ffd66b;
  }
  .sky :global(.feed .tag) {
    color: #ffd66b;
  }
  .sky :global(.feed .when) {
    color: rgb(246 231 214 / 0.72);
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
    background: linear-gradient(100deg, #fff1d6 42%, #ffd66b 50%, #fff8e8 52%, #fff1d6 60%);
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
    background: rgb(255 214 107 / 0.08);
    border: 1px solid rgb(242 193 78 / 0.45);
    font-weight: 600;
    color: #ffe7a8;
  }
  .tet a {
    color: #ffd66b;
  }
  .designs {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-bottom: 22px;
  }
  @media (min-width: 821px) {
    .designs {
      flex-wrap: nowrap;
    }
  }
  .designs button {
    border: 1px solid rgb(255 231 168 / 0.28);
    background: rgb(255 255 255 / 0.05);
    color: #f6e7d6;
    border-radius: 999px;
    padding: 4px 10px;
    font: 500 0.8rem var(--sans);
    white-space: nowrap;
    cursor: pointer;
  }
  .designs button.active {
    border-color: #ffd66b;
    color: #ffd66b;
    background: rgb(255 214 107 / 0.1);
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
  /* One line style for all three steps: gold strokes, no fill, same weight. */
  .icon {
    fill: none;
    stroke: #c98d16;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .occasions {
    margin-top: 36px;
  }
  .faq {
    margin-top: 36px;
    max-width: 760px;
  }
  details {
    border-bottom: 1px solid var(--line);
  }
  summary {
    position: relative;
    padding: 16px 40px 16px 0;
    font-weight: 600;
    cursor: pointer;
    list-style: none;
  }
  summary::-webkit-details-marker {
    display: none;
  }
  summary::after {
    content: "+";
    position: absolute;
    right: 6px;
    top: 50%;
    transform: translateY(-50%);
    display: grid;
    place-items: center;
    width: 26px;
    height: 26px;
    border-radius: 50%;
    background: rgb(201 141 22 / 0.15);
    color: var(--red-deep);
    font: 700 1.1rem var(--sans);
  }
  details[open] summary::after {
    content: "–";
  }
  details p {
    margin: 0 0 16px;
    color: var(--muted);
    max-width: 65ch;
  }
  .occasions ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 16px;
  }
  .occasions li {
    display: flex;
    gap: 16px;
    align-items: center;
  }
  .occasions img,
  .occasions .ph {
    flex: none;
    width: 72px;
    height: 100px;
    border-radius: 8px;
    box-shadow: 0 12px 20px -12px rgb(110 0 20 / 0.6);
    transform: rotate(-4deg);
  }
  .occasions .ph {
    background: #c8102e;
  }
  .occasions li:nth-child(2) img {
    transform: rotate(3deg);
  }
  .occasions p {
    margin: 4px 0 8px;
    color: var(--muted);
  }
  .occasions a {
    font-weight: 600;
    text-decoration: none;
  }
  @media (max-width: 820px) {
    .occasions ul {
      grid-template-columns: 1fr;
    }
  }
  .how p {
    margin: 6px 0 0;
    color: var(--muted);
  }
  @media (max-width: 820px) {
    .hero {
      grid-template-columns: 1fr;
      gap: 4px;
      min-height: 0;
    }
    .scene {
      height: 340px;
      order: -1;
    }
    /* On a phone the main button comes right under the headline, inside the first screen. */
    .copy {
      display: flex;
      flex-direction: column;
    }
    .copy h1 {
      order: 0;
      font-size: 2rem;
    }
    .ctas {
      order: 1;
      margin: 4px 0 14px;
    }
    .lead {
      order: 2;
      font-size: 1rem;
    }
    .tet {
      order: 3;
    }
    .designs {
      order: 4;
      margin-top: 12px;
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
