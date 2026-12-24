<script lang="ts">
  import { onMount } from "svelte";
  import LacquerHero from "#lib/components/LacquerHero.svelte";
  import LiveFeed from "#lib/components/LiveFeed.svelte";
  import PlaqueStill from "#lib/components/PlaqueStill.svelte";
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

  // The five designs, each its own lacquer picture, with what it is for.
  const SET = [
    { design: 0, line: "occ_tet" },
    { design: 1, line: "occ_dao" },
    { design: 2, line: "occ_mui" },
    { design: 3, line: "occ_cuoi" },
    { design: 4, line: "occ_sinhnhat" },
  ] as const;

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

<!-- How it works as three panels of one set, hung side by side: the same plaque under its
     coat, half polished, and polished with the money showing. -->
<section class="how">
  <h2>{t("how_title")}</h2>
  <ol class="set">
    {#each [["coat", "how_1_t", "how_1_b"], ["half", "how_2_t", "how_2_b"], ["art", "how_3_t", "how_3_b"]] as [stage, title, body], i}
      <li>
        <PlaqueStill design={0} amount="8.88" code={TOKEN.code} stage={stage as "art"} />
        <div class="caption">
          <span class="num" aria-hidden="true">{i + 1}</span>
          <div>
            <strong>{t(title as "how_1_t")}</strong>
            <p>{t(body as "how_1_b")}</p>
          </div>
        </div>
      </li>
    {/each}
  </ol>
</section>

<!-- The designs as a row of small plaques, each a step away from the send form. -->
<section class="occasions">
  <h2>{t("occ_title")}</h2>
  <ul class="gallery">
    {#each SET as o}
      <li>
        <a href={`/send?design=${o.design}`}>
          <PlaqueStill design={o.design} />
          <strong>{t(`design_${DESIGNS[o.design].key}` as "design_mai")}</strong>
          <span>{t(o.line)}</span>
        </a>
      </li>
    {/each}
  </ul>
</section>

<!-- Questions people ask before trusting money to a link; each opens on its own. -->
<!-- The questions hung like a Tết couplet (câu đối): two red lacquer boards with a pair of
     facing lines in gold, our own, either side of the answers. -->
<section class="faq">
  <h2>{t("faq_title")}</h2>
  <div class="hall">
    <p class="board" aria-hidden="true">{t("couplet_1")}</p>
    <div class="qa">
      {#each [1, 2, 3, 4, 5] as n}
        <details>
          <summary>{t(`faq_q${n}` as "faq_q1")}</summary>
          <p>{t(`faq_a${n}` as "faq_a1")}{#if n === 5}{" "}<a href="/proof">{t("proof_nav")} →</a>{/if}</p>
        </details>
      {/each}
    </div>
    <p class="board" aria-hidden="true">{t("couplet_2")}</p>
  </div>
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
  /* The live figures lettered in gold leaf, set apart by thin gilded rules like the columns
     of an inscription. */
  .nums {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 10px 0;
  }
  .nums span {
    display: grid;
    justify-items: center;
    padding: 0 clamp(16px, 4vw, 36px);
    font-size: 0.9rem;
    letter-spacing: 0.04em;
    color: rgb(246 231 214 / 0.75);
  }
  .nums span + span {
    border-left: 1px solid rgb(232 182 74 / 0.45);
  }
  .nums strong {
    padding-top: 0.1em;
    font: 700 clamp(2rem, 4.6vw, 3rem) / 1.1 var(--serif);
    font-variant-numeric: tabular-nums;
    background:
      repeating-linear-gradient(115deg, rgb(255 255 255 / 0.12) 0 2px, transparent 2px 9px),
      linear-gradient(160deg, #fff3c4 0%, #f4c25b 40%, #c98d16 65%, #ffe08a 100%);
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
  }
  /* The latest claim as one line of inscription between two gilded rules, not a pill. */
  .sky :global(.feed) {
    margin-top: 0;
    background: none;
    border: 0;
    border-top: 1px solid rgb(232 182 74 / 0.35);
    border-bottom: 1px solid rgb(232 182 74 / 0.35);
    padding: 8px 18px;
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
  /* On wide screens the words are lettered straight onto the painting, with no panel, the
     way a title and seal sit on a hung picture; the dark lacquer at the left keeps them
     readable. */
  @media (min-width: 821px) {
    .cartouche {
      padding: 0;
      background: none;
      border: 0;
      box-shadow: none;
      gap: 22px;
    }
    .cartouche::before {
      content: "";
      position: absolute;
      left: -22px;
      top: 0.4em;
      bottom: 4px;
      width: 1px;
      background: linear-gradient(180deg, transparent, rgb(232 182 74 / 0.7) 15%, rgb(232 182 74 / 0.7) 85%, transparent);
    }
    .brand {
      font-size: clamp(5rem, 11vw, 9rem);
    }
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
  .how,
  .occasions,
  .faq {
    margin-top: 56px;
  }
  .how h2,
  .occasions h2,
  .faq h2 {
    text-align: center;
    font-size: clamp(1.5rem, 3vw, 2rem);
  }
  /* Three panels hung from one gold rod. */
  .set {
    position: relative;
    list-style: none;
    margin: 26px 0 0;
    padding: 22px 0 0;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: clamp(16px, 3vw, 40px);
  }
  .set::before {
    content: "";
    position: absolute;
    top: 0;
    left: 6%;
    right: 6%;
    height: 2px;
    background: linear-gradient(90deg, transparent, #e8b64a 12%, #e8b64a 88%, transparent);
  }
  .set li {
    position: relative;
    display: grid;
    gap: 14px;
  }
  /* The cord each panel hangs from. */
  .set li::before {
    content: "";
    position: absolute;
    top: -22px;
    left: 50%;
    width: 1px;
    height: 22px;
    background: #e8b64a;
  }
  .caption {
    display: flex;
    gap: 12px;
    align-items: start;
  }
  .num {
    flex: none;
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    margin-top: 2px;
    background: #b3121f;
    color: #fff1d6;
    font: 700 0.9rem var(--serif);
    box-shadow: inset 0 0 0 2px #b3121f, inset 0 0 0 3px rgb(255 241 214 / 0.8);
  }
  .caption strong {
    font: 700 1.1rem var(--serif);
    color: #ffe7a8;
  }
  .caption p {
    margin: 4px 0 0;
    color: var(--muted);
    font-size: 0.95rem;
  }
  .gallery {
    list-style: none;
    margin: 22px 0 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 18px;
  }
  .gallery a {
    display: grid;
    gap: 6px;
    text-decoration: none;
    color: var(--ink);
    transition: transform 0.2s;
  }
  .gallery a:hover {
    transform: translateY(-3px);
  }
  .gallery strong {
    margin-top: 6px;
    font: 700 1rem var(--serif);
    color: #ffe7a8;
  }
  .gallery span {
    font-size: 0.92rem;
    color: var(--muted);
  }
  .faq {
    max-width: 980px;
    margin-inline: auto;
  }
  /* Above the couplets, the title hangs as a horizontal board (hoành phi), as the boards hang
     over a hall with the couplets beside them: son lacquer, a doubled gold edge, gold words. */
  .faq h2 {
    justify-self: center;
    width: fit-content;
    margin: 0 auto 28px;
    padding: 12px 34px 14px;
    color: #ffd66b;
    letter-spacing: 0.08em;
    background:
      radial-gradient(70% 120% at 50% 0%, rgb(255 255 255 / 0.08), transparent 70%),
      linear-gradient(180deg, #a10e1e, #b3121f 50%, #7a0a1b);
    box-shadow:
      inset 0 0 0 1px rgb(232 182 74 / 0.9),
      inset 0 0 0 5px #9c111c,
      inset 0 0 0 6px rgb(232 182 74 / 0.45),
      0 16px 30px -16px rgb(0 0 0 / 0.8);
  }
  .hall {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    gap: clamp(20px, 4vw, 48px);
    align-items: stretch;
  }
  /* A couplet board: a tall plank of son lacquer, gold edge, the line written down it in gold. */
  .board {
    margin: 0;
    padding: 22px 12px;
    writing-mode: vertical-rl;
    font: 700 1.25rem / 1 var(--serif);
    letter-spacing: 0.22em;
    white-space: nowrap;
    color: #ffd66b;
    background: linear-gradient(180deg, #8f0b20, #b3121f 50%, #7a0a1b);
    box-shadow:
      inset 0 0 0 1px rgb(232 182 74 / 0.9),
      inset 0 0 0 4px #9c111c,
      inset 0 0 0 5px rgb(232 182 74 / 0.45),
      0 16px 30px -16px rgb(0 0 0 / 0.8);
    text-align: center;
  }
  details {
    border-bottom: 1px solid var(--line);
  }
  summary {
    list-style: none;
    display: flex;
    justify-content: space-between;
    gap: 12px;
    padding: 14px 0;
    font-weight: 600;
    cursor: pointer;
  }
  summary::-webkit-details-marker {
    display: none;
  }
  summary::after {
    content: "+";
    flex: none;
    font: 700 1.2rem var(--serif);
    color: #e8b64a;
  }
  details[open] summary::after {
    content: "−";
  }
  details p {
    margin: 0 0 16px;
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
    /* On phones the three panels hang one under another from a single gold cord, each a
       small plaque with its words beside it, so the three steps fit about one screen
       instead of three. */
    .set {
      grid-template-columns: 1fr;
      gap: 18px;
      padding: 0;
      margin-top: 22px;
    }
    .set::before {
      top: 0;
      bottom: 0;
      left: 52px;
      right: auto;
      width: 1px;
      height: auto;
      background: linear-gradient(180deg, transparent, #e8b64a 8%, #e8b64a 92%, transparent);
    }
    .set li::before {
      display: none;
    }
    .set li {
      grid-template-columns: 104px minmax(0, 1fr);
      align-items: center;
      gap: 16px;
    }
    .gallery {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .hall {
      grid-template-columns: minmax(0, 1fr);
    }
    .board {
      display: none;
    }
  }
</style>
