<script lang="ts">
  import { onMount } from "svelte";
  import { page } from "$app/state";
  import { replaceState } from "$app/navigation";
  import LacquerPlaque from "#lib/components/LacquerPlaque.svelte";
  import WalletPanel from "#lib/components/WalletPanel.svelte";
  import ClaimBoard from "#lib/components/ClaimBoard.svelte";
  import VndHint from "#lib/components/VndHint.svelte";
  import EnvelopeIcon from "#lib/components/EnvelopeIcon.svelte";
  import Fireworks from "#lib/components/Fireworks.svelte";
  import { celebrate, prime } from "#lib/chime.ts";
  import { i18n, t, errorText } from "#lib/i18n.svelte.ts";
  import { wallet } from "#lib/wallet.svelte.ts";
  import { LIMITS, NETWORK, TOKEN, lixiFor } from "#lib/config.ts";
  import { formatAmount, toPlain } from "#lib/lixi/amount.ts";
  import { toHex } from "#lib/lixi/bytes.ts";
  import { claimDigest } from "#lib/lixi/digest.ts";
  import { errorCode, getEnvelope, type Envelope } from "#lib/lixi/contract.ts";
  import { claimKeypair, decryptGreeting, seedFromHash } from "#lib/lixi/seed.ts";
  import { LEDGER_SLACK, countdown } from "#lib/lixi/timing.ts";
  import { drawShareCard, shareCard } from "#lib/share-card.ts";

  const id = page.params.id ?? "";
  let env = $state<Envelope | null>(null);
  let seed: Uint8Array | null = null;
  let greeting = $state("");
  let error = $state("");
  let busy = $state(false);
  let status = $state<"" | "sending" | "retrying" | "checking">("");
  let amount = $state<bigint | null>(null);
  let hash = $state("");
  // Seconds from opening the link to the money landing: the number the demo is about.
  let seconds = $state<string | null>(null);
  const openedAt = typeof performance === "undefined" ? 0 : performance.now();

  // Wall clock for the countdown of a timed envelope, ticking once a second while it waits.
  let now = $state(Date.now() / 1000);
  // Seconds added when the chain says "not yet" although our clock said it was time: a phone
  // whose clock runs fast gets the countdown back instead of an error.
  let skew = $state(0);
  const unlockAt = $derived(env ? env.opensAt + LEDGER_SLACK + skew : 0);
  const locked = $derived(!!env && env.status === "Open" && unlockAt > now);
  const left = $derived(env ? countdown(unlockAt - now) : null);
  // Fireworks over the sky when a countdown watched on this page reaches zero.
  let watched = false;
  let fireworks = $state(false);
  $effect(() => {
    if (locked) watched = true;
    else if (watched && env && !fireworks) fireworks = true;
  });
  $effect(() => {
    if (!locked) return;
    const timer = setInterval(() => (now = Date.now() / 1000), 1000);
    return () => clearInterval(timer);
  });
  const date = (s: number) =>
    new Date(s * 1000).toLocaleString(i18n.lang === "vi" ? "vi-VN" : "en-US", { dateStyle: "medium", timeStyle: "short" });

  const mine = $derived(env && wallet.address ? env.claims.find((c) => c.who === wallet.address) : undefined);
  const closedReason = $derived.by(() => {
    if (!env || amount !== null || mine) return "";
    if (env.status !== "Open") return "not_open";
    if (env.expiresAt * 1000 < Date.now()) return "expired";
    return "";
  });

  onMount(async () => {
    seed = seedFromHash(location.hash);
    if (!seed) {
      error = t("bad_link");
      return;
    }
    if (!/^\d+$/.test(id)) {
      error = errorText("not_found");
      return;
    }
    try {
      env = await getEnvelope(BigInt(id));
    } catch (e) {
      error = errorText(errorCode(e));
      return;
    }
    if (toHex(claimKeypair(seed).rawPublicKey()) !== toHex(env.claimKey)) {
      error = t("wrong_link");
      env = null;
      return;
    }
    greeting = (await decryptGreeting(seed, env.greeting)) ?? "";
  });

  /** Asks the server to submit the claim, trying again once if the connection drops. */
  async function submitClaim(signature: string, recipient: string): Promise<any> {
    const send = () =>
      fetch("/api/claim", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id, recipient, signature }),
      }).then((r) => r.json());
    try {
      return await send();
    } catch {
      status = "retrying";
      await new Promise((r) => setTimeout(r, 1500));
      return await send();
    }
  }

  /** The share this wallet already has on chain, if any: the truth after any error. */
  async function shareOnChain(who: string): Promise<{ amount: bigint } | null> {
    try {
      const fresh = await getEnvelope(BigInt(id));
      env = fresh;
      return fresh.claims.find((c) => c.who === who) ?? null;
    } catch {
      return null;
    }
  }

  function landed(value: bigint, txHash: string | null) {
    amount = value;
    hash = txHash ?? "";
    // In time with the coins bursting out of the envelope.
    setTimeout(celebrate, 1300);
    seconds = ((performance.now() - openedAt) / 1000).toLocaleString(i18n.lang === "vi" ? "vi-VN" : "en-US", {
      maximumFractionDigits: 1,
    });
    // The key has done its job: keep it out of the address bar and history.
    void replaceState(location.pathname, page.state);
    // Show this claim on the board straight away instead of at the next poll.
    void getEnvelope(BigInt(id)).then((e) => (env = e)).catch(() => {});
    void wallet.refresh();
  }

  async function claim() {
    if (!seed || !env || !wallet.address) return;
    const who = wallet.address;
    prime();
    busy = true;
    status = "sending";
    error = "";
    try {
      const digest = claimDigest(NETWORK.passphrase, lixiFor(env.id), env.id, who);
      const signature = toHex(claimKeypair(seed).sign(digest));
      let body = await submitClaim(signature, who).catch(() => null);
      // Right at the opening time the chain's clock can trail ours by a ledger: wait one out.
      if (body?.code === "not_yet_open" && env.opensAt <= Date.now() / 1000 + LEDGER_SLACK) {
        status = "retrying";
        await new Promise((r) => setTimeout(r, 5000));
        body = await submitClaim(signature, who).catch(() => null);
      }
      if (body?.success) return landed(BigInt(body.amount), body.hash);
      // Before showing an error, look at the chain: the claim may have landed anyway.
      status = "checking";
      const mineNow = await shareOnChain(who);
      if (mineNow) return landed(mineNow.amount, null);
      if (body?.code === "not_yet_open") {
        now = Date.now() / 1000;
        skew += Math.max(0, now - unlockAt) + 15;
        return;
      }
      error = errorText(body?.code ?? "network");
    } catch {
      error = errorText("unknown");
    } finally {
      busy = false;
      status = "";
    }
  }

  const shown = $derived(amount ?? mine?.amount ?? null);
  // The amount stays out of every line on the page until the plaque has been polished and the
  // figure shows there, so the words don't give it away first. Screen readers get it at once
  // from the plaque and the status line; reduced motion shows the plaque polished already.
  let revealed = $state(false);
  const visible = $derived(revealed ? shown : null);
  // A picture of the opened envelope with the amount, to drop in a group chat.
  let picture = $state("");
  let pictureNote = $state("");
  async function sharePicture() {
    if (shown === null) return;
    const canvas = document.createElement("canvas");
    await document.fonts?.ready;
    drawShareCard(canvas, {
      design: env?.design ?? 0,
      amount: formatAmount(shown),
      code: TOKEN.code,
      title: t("share_pic_title"),
      footer: `${location.host} · Stellar`,
      en: i18n.lang === "en",
    });
    picture = canvas.toDataURL("image/png");
    const how = await shareCard(canvas, "li-xi-so.png", t("share_pic_title")).catch(() => "saved" as const);
    pictureNote = how === "saved" ? t("share_pic_saved") : "";
  }
  // The amount counts up from zero as the card rises out of the envelope, like a live counter.
  // Only for a claim made just now; a revisit or reduced motion shows the final figure at once.
  let counted = $state<string | null>(null);
  const shownText = $derived(counted ?? (visible !== null ? formatAmount(visible) : ""));
  $effect(() => {
    if (amount === null || !revealed || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const final = formatAmount(amount);
    const sep = i18n.lang === "vi" ? "," : ".";
    const digits = final.includes(sep) ? final.length - final.indexOf(sep) - 1 : 0;
    const target = Number(amount) / 1e7;
    const fmt = (v: number) =>
      v.toLocaleString(i18n.lang === "vi" ? "vi-VN" : "en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
    const start = performance.now();
    let frame = 0;
    const tick = (time: number) => {
      const p = Math.min(1, Math.max(0, (time - start) / 1300));
      const eased = 1 - Math.pow(1 - p, 3);
      counted = p < 1 ? fmt(target * eased) : null;
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  });
  // Split what you got three ways when each part stays above the minimum share.
  const passOnCount = $derived(shown === null ? 1 : Math.max(1, Math.min(3, Number(shown / LIMITS.minShare))));

  // Once you have your share of a group envelope, watch the others grab theirs.
  $effect(() => {
    if (shown === null || !env || env.count < 2) return;
    const timer = setInterval(async () => {
      try {
        env = await getEnvelope(BigInt(id));
      } catch {
        // Keep the last board; the next tick tries again.
      }
    }, 5000);
    return () => clearInterval(timer);
  });
</script>

<svelte:head><title>{t("open_title")} · Lì xì số</title></svelte:head>

<div class="sky">
{#if fireworks}<Fireworks />{/if}
<section class="open">
  <div class="scene">
    {#key env?.design ?? -1}
    <LacquerPlaque
      amount={shown !== null ? formatAmount(shown) : null}
      code={TOKEN.code}
      instant={amount === null}
      label="Lì xì số · Stellar"
      design={env?.design ?? 0}
      onrevealed={() => (revealed = true)}
    />
    {/key}
  </div>
  <div class="side">
    <p class="sr-only" role="status">{shown !== null ? t("claimed_sr", { amount: formatAmount(shown), code: TOKEN.code }) : ""}</p>
    <h1>{visible !== null ? t("claimed", { amount: shownText, code: TOKEN.code }) : t("open_title")}</h1>
    {#if visible !== null}<VndHint units={visible} /><a class="cashout" href="/cashout">{t("cashout_link")}</a>{/if}
    {#if seconds}
      <!-- The time it took, as a figure in gold leaf on a strip of black lacquer. -->
      <p class="timer">
        <span class="lbl">{t("claimed_in_label")}</span>
        <span class="took"><strong class="tile">{seconds}</strong> {t("claimed_in_unit")}</span>
      </p>
    {/if}
    {#if greeting}<blockquote>“{greeting}”</blockquote>{/if}
    {#if !env && !error}
      <!-- While the envelope is read from the chain: the shape of the claim button. -->
      <span class="skel" style="height: 58px; border-radius: 999px" aria-busy="true" aria-label="…"></span>
    {/if}
    {#if error}
      <p class="error" role="alert">{error}</p>
    {:else if closedReason}
      <p class="error">{errorText(closedReason)}</p>
    {:else if env && shown === null}
      {#if locked && left}
        <div class="locked" aria-live="polite">
          <p class="lock-title">{t("locked_title", { date: date(env.opensAt) })}</p>
          <p class="clock">
            <span class="hint">{t("locked_in")}</span>
            {#if left.days > 0}<strong class="days">{t("locked_days", { n: left.days })}</strong>{/if}
            <strong class="digits" role="timer" aria-label={left.clock}>
              {#each left.clock.split(":") as part, i}{#if i}<span class="colon" aria-hidden="true">:</span>{/if}<span class="tile" aria-hidden="true">{part}</span>{/each}
            </strong>
          </p>
          <p class="hint">{t("locked_hint")}</p>
        </div>
      {/if}
      {#if wallet.address}
        {#if !locked}
        <button class="btn gold block big" onclick={claim} disabled={busy}>
          {#if !busy}<EnvelopeIcon />{/if}
          {busy ? t(status === "retrying" ? "claim_retrying" : status === "checking" ? "claim_checking" : "claiming") : t("claim")}
        </button>
        {:else}
          <p class="ready">✓ {t("locked_wallet_ready")}</p>
        {/if}
      {:else}
        <WalletPanel intro={t("need_wallet_claim")} showFaucet={false} />
      {/if}
    {/if}
    {#if visible !== null && env && env.count > 1}
      <ClaimBoard {env} me={wallet.address} />
    {/if}
    {#if visible !== null}
      <div class="after">
        {#if hash}
          <a href={`https://stellar.expert/explorer/testnet/tx/${hash}`} target="_blank" rel="noopener">{t("view_tx")}</a>
        {/if}
        <a class="btn" href={`/send?amount=${toPlain(visible)}&count=${passOnCount}&lucky=${passOnCount > 1 ? 1 : 0}`}>
          <EnvelopeIcon /> {passOnCount > 1 ? t("pass_on", { n: passOnCount }) : t("pass_on_one")}
        </a>
        <button class="btn ghost" onclick={sharePicture}>{t("share_pic")}</button>
        {#if env && wallet.address && env.sender !== wallet.address}
          <a class="btn ghost" href={`/wallet?to=${env.sender}&amount=${toPlain(visible < 10_000_000n ? visible : 10_000_000n)}`}>{t("thank_back")}</a>
        {/if}
      </div>
      {#if picture}
        <figure class="picture">
          <img src={picture} alt={t("share_pic_title")} width="216" height="270" />
          {#if pictureNote}<figcaption>{pictureNote}</figcaption>{/if}
        </figure>
      {/if}
    {/if}
  </div>
</section>
</div>

<style>
  .open {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 24px;
    align-items: center;
  }
  .scene {
    padding: 24px 0;
  }
  h1 {
    font-variant-numeric: tabular-nums;
  }
  .side {
    display: grid;
    gap: 16px;
  }
  /* The sender's wish on a red paper strip (liễu đỏ) in black ink, as the scholars write
     Tết words in mực Tàu on red strips. Paper on lacquer: the one matte, warm thing on the page. */
  blockquote {
    justify-self: start;
    margin: 4px 0;
    padding: 18px 26px 20px;
    max-width: 30ch;
    font: italic 700 1.35rem / 1.35 var(--serif);
    color: #1b0907;
    background:
      radial-gradient(circle at 18% 30%, rgb(255 255 255 / 0.08), transparent 40%),
      radial-gradient(circle at 80% 75%, rgb(0 0 0 / 0.12), transparent 45%),
      radial-gradient(circle at 55% 20%, rgb(120 0 0 / 0.1), transparent 30%),
      radial-gradient(circle at 35% 85%, rgb(255 220 200 / 0.07), transparent 35%),
      linear-gradient(180deg, #e2453d, #cc2c2d);
    /* hand-cut paper: the edges wander a little */
    clip-path: polygon(0.6% 3%, 22% 0.5%, 47% 2.4%, 71% 0%, 99.2% 1.8%, 100% 38%, 98.8% 71%, 99.6% 98%, 76% 99.4%, 51% 97.6%, 24% 100%, 0.4% 98.2%, 1.2% 64%, 0% 31%);
    transform: rotate(-1.2deg);
    text-wrap: balance;
  }
  .cashout {
    font-weight: 600;
    margin-top: -8px;
  }
  .timer {
    justify-self: start;
    margin: 0;
    display: grid;
    gap: 8px;
    padding: 14px 18px 16px;
    background: linear-gradient(180deg, #160809, #0c0405);
    box-shadow: inset 0 0 0 1px rgb(232 182 74 / 0.5), inset 0 0 0 4px #0c0405, inset 0 0 0 5px rgb(232 182 74 / 0.25);
    color: rgb(246 231 214 / 0.8);
  }
  .timer .lbl {
    font-size: 0.95rem;
  }
  .took {
    display: flex;
    align-items: baseline;
    gap: 8px;
    font: 600 1.05rem var(--serif);
    color: #ffd66b;
  }
  .took .tile {
    font-size: 1.9rem;
  }
  /* A glass panel on the night sky with the time left on gold tiles. */
  .locked {
    display: grid;
    gap: 10px;
    text-align: center;
    /* A small lacquer panel framed in gold, like the title panel on the home page. */
    padding: 20px 18px;
    background: radial-gradient(ellipse at 50% 30%, #2a0e0c, #0c0507 70%);
    border: 1px solid rgb(232 182 74 / 0.7);
    box-shadow: inset 0 0 0 5px #0c0507, inset 0 0 0 6px rgb(232 182 74 / 0.35), 0 20px 40px -24px rgb(0 0 0 / 0.8);
  }
  .locked .hint {
    color: rgb(246 231 214 / 0.72);
  }
  .locked p {
    margin: 0;
  }
  .ready {
    margin: 0;
    text-align: center;
    font-weight: 600;
    color: rgb(246 231 214 / 0.8);
  }
  .lock-title {
    font-weight: 700;
    color: #ffe7a8;
  }
  .clock {
    display: flex;
    gap: 10px;
    justify-content: center;
    align-items: baseline;
    flex-wrap: wrap;
  }
  .days {
    font: 700 1.6rem var(--serif);
    color: #ffd66b;
  }
  .digits {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }
  /* Each pair of digits in gold leaf on a square of black lacquer. */
  .tile {
    min-width: 1.5em;
    padding: 6px 8px 4px;
    font: 700 2rem var(--serif);
    font-variant-numeric: tabular-nums;
    background-image: linear-gradient(160deg, #fff3c4 0%, #f4c25b 40%, #c98d16 65%, #ffe08a 100%), linear-gradient(#120708, #120708);
    -webkit-background-clip: text, border-box;
    background-clip: text, border-box;
    color: transparent;
    box-shadow: inset 0 0 0 1px rgb(232 182 74 / 0.55);
  }
  .colon {
    font: 700 1.8rem var(--serif);
    color: #ffd66b;
  }
  .big {
    min-height: 58px;
    font-size: 1.1rem;
  }
  .picture {
    margin: 0;
    display: flex;
    gap: 14px;
    align-items: end;
  }
  .picture img {
    border-radius: 14px;
    box-shadow: 0 0 0 1.5px rgb(255 214 107 / 0.6), 0 16px 34px -16px rgb(0 0 0 / 0.7);
  }
  .picture figcaption {
    color: rgb(246 231 214 / 0.8);
    font-weight: 600;
    max-width: 220px;
  }
  .after {
    display: flex;
    gap: 16px;
    align-items: center;
    flex-wrap: wrap;
  }
  @media (max-width: 820px) {
    .open {
      grid-template-columns: 1fr;
    }
    .scene {
      padding: 4px 0;
    }
    .scene :global(.plaque) {
      width: min(76%, 300px);
    }
  }
</style>
