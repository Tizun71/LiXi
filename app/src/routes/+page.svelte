<script lang="ts">
  import { onMount } from "svelte";
  import LacquerHero from "#lib/components/LacquerHero.svelte";
  import LiveFeed from "#lib/components/LiveFeed.svelte";
  import { drawFront } from "#lib/components/envelope-art.ts";
  import EnvelopeIcon from "#lib/components/EnvelopeIcon.svelte";
  import { i18n, t } from "#lib/i18n.svelte.ts";
  import { CONTRACTS, DEPLOYED, DESIGNS, TOKEN } from "#lib/config.ts";
  import { formatAmount } from "#lib/lixi/amount.ts";
  import { upcomingTet } from "#lib/lixi/timing.ts";

  // Days to the next giao thừa, and whether an envelope can already be timed for it.
  const nowSec = Math.floor(Date.now() / 1000);
  const tet = upcomingTet(nowSec);
  const tetDays = tet ? Math.ceil((tet.at - nowSec) / 86_400) : 0;
  const shortDate = (s: number) =>
    new Date(s * 1000).toLocaleDateString(i18n.lang === "vi" ? "vi-VN" : "en-US", { day: "numeric", month: "short" });
  type Recent = { id: string; who: string; amount: bigint; at: number };
  let stats = $state<{ envelopes: number; opened: number; given: bigint; recent: Recent[] } | null>(null);

  // Real numbers from the contract, so the page proves it runs on chain.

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

<!-- A rough edge for the carved seal, like ink pressed into paper. -->
<svg width="0" height="0" style="position: absolute" aria-hidden="true">
  <filter id="rough"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" /><feDisplacementMap in="SourceGraphic" scale="2.2" /></filter>
</svg>

<!-- The first screen is a lacquer painting: rub it to polish the picture up. -->
<LacquerHero>
  <div class="hero">
    <p class="inscription" aria-hidden="true">Xuân Đinh Mùi</p>
    <span class="seal" aria-hidden="true">Lộc</span>
    <!-- The words sit in a framed title panel, as painters letter a title onto the picture. -->
    <div class="cartouche">
      <h1>
        <span class="brand">Lì xì số</span>
        <span class="tagline">{t("tagline")}</span>
      </h1>
      <div class="ctas">
        <a class="stamp" href="/send"><EnvelopeIcon /> {t("cta_send")}</a>
        <a class="quiet" href="/wallet">{t("cta_wallet")} →</a>
      </div>
    </div>
    {#if tet}
      <p class="tet">
        {t("tet_countdown", { n: tetDays, name: tet.name, year: String(tet.year) })}
        {#if nowSec >= tet.bookableFrom}
          <a href="/send?opens=tet">{t("tet_book")}</a>
        {:else}
          {t("tet_book_from", { date: shortDate(tet.bookableFrom) })}
        {/if}
      </p>
    {/if}
  </div>
</LacquerHero>

<div class="sky strip">
<p class="sub">{t("hero_sub")}</p>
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
    .dot {
      animation: none;
    }
  }
  /* The words of the first screen sit low on the left like an inscription on a hanging
     painting, over the darker lacquer the scrim keeps there. */
  .hero {
    position: relative;
    display: grid;
    justify-items: start;
    gap: 14px;
    max-width: 620px;
    color: #f6e7d6;
  }
  .inscription {
    position: absolute;
    left: -6px;
    bottom: calc(100% + 28px);
    margin: 0;
    writing-mode: vertical-rl;
    white-space: nowrap;
    font: 600 0.9rem var(--serif);
    letter-spacing: 0.3em;
    color: rgb(255 214 107 / 0.85);
  }
  /* A carved red seal, as painters stamp their work. */
  .seal {
    position: absolute;
    left: 30px;
    bottom: calc(100% + 30px);
    display: grid;
    place-items: center;
    width: 52px;
    height: 52px;
    border-radius: 6px;
    background: #b3121f;
    color: #fff1d6;
    font: 700 1.15rem var(--serif);
    transform: rotate(-4deg);
    box-shadow: inset 0 0 0 3px #b3121f, inset 0 0 0 4.5px rgb(255 241 214 / 0.8);
    filter: url(#rough) drop-shadow(0 4px 10px rgb(0 0 0 / 0.5));
  }
  h1 {
    display: grid;
    gap: 6px;
    margin: 0;
  }
  .cartouche {
    position: relative;
    display: grid;
    gap: 18px;
    padding: 22px 30px 26px;
    background: rgb(10 4 6 / 0.62);
    border: 1px solid rgb(232 182 74 / 0.7);
    box-shadow: inset 0 0 0 5px rgb(10 4 6 / 0.62), inset 0 0 0 6px rgb(232 182 74 / 0.35);
  }
  /* The name in gold leaf: a gold gradient with the grain of hammered leaf. Room above the
     letters so the stacked tone marks (ố, ộ) are not clipped by the text box. */
  .brand {
    font: 700 clamp(3.8rem, 10vw, 7.6rem) / 1.12 var(--serif);
    padding: 0.16em 0.06em 0.02em;
    margin: -0.16em -0.06em -0.02em;
    letter-spacing: -0.01em;
    background:
      repeating-linear-gradient(115deg, rgb(255 255 255 / 0.12) 0 2px, transparent 2px 9px),
      linear-gradient(160deg, #fff3c4 0%, #f4c25b 38%, #c98d16 62%, #ffe08a 82%, #b9821f 100%);
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
    filter: drop-shadow(0 4px 18px rgb(0 0 0 / 0.5));
    text-wrap: nowrap;
  }
  .tagline {
    font: 600 clamp(1.15rem, 2.2vw, 1.5rem) / 1.3 var(--serif);
    color: #fff1d6;
    max-width: 26ch;
  }
  .ctas {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 14px 26px;
  }
  /* The main button as a carved seal: square cut, red ground, an ivory line inside. */
  .stamp {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    padding: 14px 22px;
    background: #b3121f;
    color: #fff1d6;
    font: 700 1.05rem var(--serif);
    text-decoration: none;
    box-shadow: inset 0 0 0 4px #b3121f, inset 0 0 0 5.5px rgb(255 241 214 / 0.85), 0 8px 22px rgb(0 0 0 / 0.45);
    transition: transform 0.2s, background 0.2s;
  }
  .stamp:hover {
    background: #c81a26;
    transform: translateY(-1px) rotate(-0.6deg);
  }
  .quiet {
    color: #ffd66b;
    font-weight: 600;
    text-decoration: underline;
    text-decoration-color: rgb(255 214 107 / 0.45);
    text-underline-offset: 5px;
  }
  .tet {
    margin: 14px 0 0;
    font-size: 0.9rem;
    color: rgb(255 231 168 / 0.85);
    max-width: 52ch;
  }
  .tet a {
    color: #ffd66b;
  }
  .sub {
    margin: 0 auto 22px;
    max-width: 46ch;
    text-align: center;
    font-size: 1.1rem;
    color: rgb(246 231 214 / 0.82);
  }
  /* The live numbers and the feed sit on a band of black lacquer under the painting. */
  .strip {
    margin-top: 0;
    padding-top: 36px;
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
    .brand {
      font-size: clamp(3.2rem, 17vw, 4.6rem);
    }
    .cartouche {
      padding: 16px 18px 20px;
      gap: 14px;
    }
    .inscription,
    .seal {
      bottom: calc(100% + 18px);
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
