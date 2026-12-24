<script lang="ts">
  import { onMount } from "svelte";
  import { page } from "$app/state";
  import { goto } from "$app/navigation";
  import { scValToNative } from "@stellar/stellar-sdk";
  import LacquerPlaque from "#lib/components/LacquerPlaque.svelte";
  import { paintPlaque } from "#lib/lacquer-art.ts";
  import WalletPanel from "#lib/components/WalletPanel.svelte";
  import VndHint from "#lib/components/VndHint.svelte";
  import EnvelopeIcon from "#lib/components/EnvelopeIcon.svelte";
  import { i18n, t, errorText } from "#lib/i18n.svelte.ts";
  import { wallet, kit } from "#lib/wallet.svelte.ts";
  import { DESIGNS, LIMITS, TOKEN, DEPLOYED } from "#lib/config.ts";
  import { formatAmount, parseAmount } from "#lib/lixi/amount.ts";
  import { ShareError, split, validate, type Mode } from "#lib/lixi/shares.ts";
  import { MAX_GREETING_TEXT_BYTES, claimKeypair, encodeSeed, encryptGreeting, newSeed } from "#lib/lixi/seed.ts";
  import { buildCreate, errorCode, returnValue } from "#lib/lixi/contract.ts";
  import { expiryFor, nextGiaoThua, nextMidnight } from "#lib/lixi/timing.ts";
  import { saveSent } from "#lib/sent.ts";

  // "Pass it on" links prefill the form: /send?amount=3.64&count=3&lucky=1
  const q = page.url.searchParams;
  const qCount = Number(q.get("count"));
  let amountText = $state(parseAmount(q.get("amount") ?? "") !== null ? q.get("amount")! : "8.88");
  let count = $state(Number.isInteger(qCount) && qCount >= 1 && qCount <= LIMITS.maxShares ? qCount : 1);
  let mode = $state<Mode>(q.get("lucky") === "1" ? "lucky" : "equal");
  let greeting = $state("");
  const qDesign = Number(q.get("design"));
  let design = $state(DESIGNS.some((d) => d.id === qDesign) ? qDesign : 0);
  let days = $state(3);
  // Timed envelopes: "now", "midnight", "tet" or "custom" (a datetime-local value).
  // /send?opens=tet preselects New Year's Eve when it is within reach.
  // A clock that ticks while a timed opening is chosen, so the checks below stay current.
  let clock = $state(Math.floor(Date.now() / 1000));
  const nowSec = () => Math.floor(Date.now() / 1000);
  const tet = nextGiaoThua(nowSec());
  let opens = $state<"now" | "midnight" | "tet" | "custom">(q.get("opens") === "tet" && tet ? "tet" : "now");
  let customOpen = $state("");
  let busy = $state(false);
  let error = $state("");

  const total = $derived(parseAmount(amountText));
  const occasionPlaceholder = $derived.by(() => {
    const o = DESIGNS[design]?.occasion;
    return o === "wedding" ? "greeting_ph_wedding" : o === "birthday" ? "greeting_ph_birthday" : "greeting_ph";
  });
  const greetingBytes = $derived(new TextEncoder().encode(greeting).length);
  const problem = $derived.by(() => {
    if (total === null || total <= 0n) return "amount";
    try {
      validate(total, count);
    } catch (e) {
      return e instanceof ShareError ? e.message : "unknown";
    }
    if (greetingBytes > MAX_GREETING_TEXT_BYTES) return "greeting";
    if (wallet.balance !== null && total > wallet.balance) return "insufficient_balance";
    if (timingProblem) return timingProblem;
    return "";
  });
  $effect(() => {
    if (opens === "now") return;
    const timer = setInterval(() => (clock = nowSec()), 10_000);
    return () => clearInterval(timer);
  });
  /** Opening time for the current choice: 0 = at once, -1 = not a valid date. */
  function openingTime(now: number): number {
    if (opens === "midnight") return nextMidnight(now, new Date().getTimezoneOffset());
    if (opens === "tet" && tet) return tet.at;
    if (opens === "custom") {
      const ms = customOpen ? new Date(customOpen).getTime() : Number.NaN;
      return Number.isFinite(ms) ? Math.floor(ms / 1000) : -1;
    }
    return 0;
  }
  // A timed envelope must still be in the future when it lands, after the passkey prompts:
  // the contract would otherwise open it at once.
  const MIN_LEAD = 60;
  function timingOk(at: number, now: number): boolean {
    return at === 0 || (at >= now + MIN_LEAD && expiryFor(now, at, days) !== null);
  }
  const opensAt = $derived(openingTime(clock));
  const timingProblem = $derived(timingOk(opensAt, clock) ? "" : "invalid_open_time");
  const perShare = $derived(total && count > 0 ? total / BigInt(count) : 0n);
  const WISHES = ["Vạn sự như ý", "Phát tài phát lộc", "Sức khỏe dồi dào", "Gia đạo bình an", "Lộc lá đầy tay"];
  const withWish = (w: string) => (greeting.trim() ? `${greeting.trim()} ${w}.` : `Chúc mừng năm mới! ${w}.`);
  const fits = (w: string) => new TextEncoder().encode(withWish(w)).length <= MAX_GREETING_TEXT_BYTES;
  function addWish(w: string) {
    if (fits(w)) greeting = withWish(w);
  }
  // Small pictures of each design's lacquer plaque, polished, drawn once on the device.
  let thumbs = $state<string[]>([]);
  onMount(async () => {
    await document.fonts?.ready;
    thumbs = DESIGNS.map((d) => {
      const c = document.createElement("canvas");
      c.width = 224;
      c.height = 280;
      const ctx = c.getContext("2d")!;
      ctx.scale(2, 2);
      paintPlaque(ctx, 112, 140, "", "", "'Playfair Display', Georgia, serif", d.id);
      return c.toDataURL("image/png");
    });
  });
  // Preview: open the envelope as the recipient will; closing remounts it sealed.
  let peek = $state(false);
  let peekRound = $state(0);
  function togglePeek() {
    if (peek) peekRound++;
    peek = !peek;
  }

  async function seal() {
    if (!wallet.address || total === null || problem) return;
    const now = nowSec();
    const at = openingTime(now);
    const expiresAt = expiryFor(now, at, days);
    if (!timingOk(at, now) || expiresAt === null) {
      error = errorText("invalid_open_time");
      return;
    }
    busy = true;
    error = "";
    try {
      const seed = newSeed();
      const shares = split(mode, total, count);
      const tx = await buildCreate({
        sender: wallet.address,
        shares,
        random: mode === "lucky",
        claimKey: claimKeypair(seed).rawPublicKey(),
        opensAt: at,
        expiresAt,
        greeting: await encryptGreeting(seed, greeting.trim()),
        design,
      });
      const res = await (await kit()).signAndSubmit(tx);
      if (!res.success) throw res.error ?? new Error("submit failed");
      const rv = await returnValue(res.hash!);
      if (!rv) throw new Error("no envelope id");
      const id = String(scValToNative(rv));
      await saveSent({
        id,
        seed: encodeSeed(seed),
        createdAt: Date.now(),
        sender: wallet.address,
        total: total.toString(),
        count,
      });
      void wallet.refresh();
      await goto(`/sent/${id}#k=${encodeSeed(seed)}`);
    } catch (e) {
      console.error("seal failed", e);
      error = errorText(errorCode(e));
    } finally {
      busy = false;
    }
  }
</script>

<svelte:head><title>{t("send_title")} · Lì xì số</title></svelte:head>

<div class="grid">
  <div class="form">
    <h1>{t("send_title")}</h1>
    <WalletPanel intro={t("need_wallet_send")} />

    <form class="card fields" onsubmit={(e) => (e.preventDefault(), seal())}>
      <!-- Four short groups in the order people decide: how much, what to say, how it looks, when. -->
      <h2 class="step" aria-label={`1. ${t("step_money")}`}><span aria-hidden="true">1</span>{t("step_money")}</h2>
      <div class="two">
        <label>
          {t("amount_label", { code: TOKEN.code })}
          <input inputmode="decimal" bind:value={amountText} required />
          {#if parseAmount(amountText)}<VndHint units={parseAmount(amountText)!} />{/if}
        </label>
        <label>
          {t("count_label")}
          <input type="number" min="1" max={LIMITS.maxShares} bind:value={count} required />
        </label>
      </div>

      <!-- Amounts Vietnamese families pick for their meaning: 68 and 86 for growing luck, 88 doubled, 39 the god of wealth. -->
      <div class="lucky" role="group" aria-label={t("lucky_amounts")}>
        <span class="hint">{t("lucky_amounts")}</span>
        {#each [["6.8", "lucky_68"], ["8.6", "lucky_86"], ["8.88", "lucky_88"], ["3.9", "lucky_39"]] as [value, key]}
          <button type="button" class:on={amountText === value} onclick={() => (amountText = value)}>
            <b>{i18n.lang === "vi" ? value.replace(".", ",") : value}</b><span>{t(key as "lucky_68")}</span>
          </button>
        {/each}
      </div>

      {#if count > 1}
        <fieldset class="seg">
          <legend class="sr-only">{t("mode_equal")} / {t("mode_lucky")}</legend>
          <label class:on={mode === "equal"}><input type="radio" bind:group={mode} value="equal" />{t("mode_equal")}</label>
          <label class:on={mode === "lucky"}><input type="radio" bind:group={mode} value="lucky" />{t("mode_lucky")}</label>
        </fieldset>
        <p class="hint">
          {mode === "lucky" ? t("mode_lucky_hint") : t("per_share", { amount: formatAmount(perShare), code: TOKEN.code })}
        </p>
      {/if}

      <h2 class="step" aria-label={`2. ${t("step_words")}`}><span aria-hidden="true">2</span>{t("step_words")}</h2>
      <label>
        <span class="sr-only">{t("greeting_label")}</span>
        <textarea class="paper" rows="3" bind:value={greeting} placeholder={t(occasionPlaceholder)}></textarea>
        <span class="hint">{t("greeting_hint")} ({greetingBytes}/{MAX_GREETING_TEXT_BYTES})</span>
      </label>
      {#if DESIGNS[design]?.occasion === "tet"}
        <!-- Short Tết wishes people send each other; a tap adds one to the greeting. -->
        <div class="lucky wishes" role="group" aria-label={t("wishes")}>
          <span class="hint">{t("wishes")}</span>
          {#each WISHES as w}
            <button type="button" disabled={!fits(w)} onclick={() => addWish(w)}>{w}</button>
          {/each}
        </div>
      {/if}

      <!-- The designs differ by look, so each is a small picture of its envelope with its name under it. -->
      <h2 class="step" aria-label={`3. ${t("step_look")}`}><span aria-hidden="true">3</span>{t("step_look")}</h2>
      <fieldset class="designs">
        <legend class="sr-only">{t("design_label")}</legend>
        {#each DESIGNS as d}
          <label class="design" class:on={design === d.id}>
            <input type="radio" name="design" value={d.id} checked={design === d.id} onchange={() => (design = d.id)} class="sr-only" />
            {#if thumbs[d.id]}<img src={thumbs[d.id]} alt="" width="56" height="70" />{:else}<span class="thumb-ph"></span>{/if}
            <span>{t(`design_${d.key}`)}</span>
          </label>
        {/each}
      </fieldset>
      <h2 class="step" aria-label={`4. ${t("step_time")}`}><span aria-hidden="true">4</span>{t("step_time")}</h2>
      <fieldset class="seg-wrap">
        <legend>{t("expiry_label")}</legend>
        <div class="seg">
          {#each [1, 3, 7, 30] as d}
            <label class:on={days === d}><input type="radio" name="days" value={d} checked={days === d} onchange={() => (days = d)} />{t("days", { n: d })}</label>
          {/each}
        </div>
      </fieldset>

      <label>
        {t("opens_label")}
        <select name="opens" bind:value={opens}>
          <option value="now">{t("opens_now")}</option>
          <option value="midnight">{t("opens_midnight")}</option>
          {#if tet}<option value="tet">{t("opens_tet", { name: tet.name, year: String(tet.year) })}</option>{/if}
          <option value="custom">{t("opens_custom")}</option>
        </select>
      </label>
      {#if opens === "custom"}
        <label>
          {t("opens_custom_label")}
          <input type="datetime-local" bind:value={customOpen} required />
        </label>
      {/if}
      {#if opens !== "now"}<p class="hint">{t("opens_hint")}</p>{/if}

      {#if problem && amountText}<p class="error">{errorText(problem)}</p>{/if}
      {#if error}<p class="error" role="alert">{error}</p>{/if}
      <button class="btn block" disabled={busy || !!problem || !wallet.address || !DEPLOYED}>
        {#if !busy}<EnvelopeIcon />{/if}
        {busy ? t("sealing") : t("seal")}
      </button>
    </form>
  </div>
  <!-- Show the real thing: the envelope opens with the amount each person will see. -->
  <div class="preview">
    <!-- The same lacquer plaque the recipient will polish, in the design chosen here. -->
    <div class="stage" aria-hidden="true">
      {#key `${design}-${peekRound}`}
        <LacquerPlaque
          amount={peek ? (mode === "lucky" ? "≈" : "") + formatAmount(perShare) : null}
          code={TOKEN.code}
          label="Lì xì số · Stellar"
          {design}
          autoAfter={250}
        />
      {/key}
    </div>
    <button type="button" class="btn ghost peek" disabled={!perShare} onclick={togglePeek}>
      {peek ? t("preview_close") : t("preview_open")}
    </button>
  </div>
</div>

<style>
  .grid {
    display: grid;
    grid-template-columns: 1.1fr 1fr;
    gap: 28px;
  }
  .form {
    display: grid;
    gap: 16px;
    align-content: start;
  }
  .fields {
    display: grid;
    gap: 16px;
  }
  .fields p {
    margin: 0;
  }
  .step {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 10px 0 -4px;
    padding-top: 14px;
    border-top: 1px solid var(--line);
    font: 700 1.05rem var(--serif);
    color: var(--red-deep);
  }
  .step:first-child {
    margin-top: 0;
    padding-top: 0;
    border-top: 0;
  }
  .step span {
    display: grid;
    place-items: center;
    /* Step numbers as small red seals. */
    width: 26px;
    height: 26px;
    border-radius: 1px;
    background: #b3121f;
    box-shadow: inset 0 0 0 2px #b3121f, inset 0 0 0 3px rgb(255 241 214 / 0.75);
    font: 700 0.85rem var(--serif);
    color: #fff1d6;
  }
  .designs {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 8px;
    border: 0;
    margin: 0;
    padding: 0;
  }
  .designs legend {
    padding: 0;
    margin-bottom: 8px;
    font-weight: 600;
  }
  .design {
    display: grid;
    justify-items: center;
    gap: 6px;
    padding: 8px 4px;
    border-radius: 2px;
    border: 1px solid var(--line);
    background: #0a0405;
    font-size: 0.78rem;
    text-align: center;
    line-height: 1.2;
    cursor: pointer;
  }
  .design img,
  .thumb-ph {
    width: 56px;
    height: 78px;
    border-radius: 6px;
    box-shadow: 0 6px 12px -6px rgb(110 0 20 / 0.5);
  }
  .thumb-ph {
    background: #c8102e;
  }
  .design.on {
    border-color: #e8b64a;
    background: rgb(232 182 74 / 0.14);
    box-shadow: 0 0 0 1px #e8b64a;
  }
  .design:has(input:focus-visible) {
    outline: 2px solid var(--red-deep);
    outline-offset: 2px;
    box-shadow: 0 0 0 5px #ffd66b;
  }
  @media (max-width: 520px) {
    .designs {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
  .lucky {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    margin-top: -6px;
  }
  .lucky .hint {
    margin-right: 2px;
  }
  .lucky button {
    display: inline-flex;
    align-items: baseline;
    gap: 6px;
    padding: 5px 11px;
    border-radius: 2px;
    border: 1px solid rgb(232 182 74 / 0.45);
    background: #0a0405;
    color: var(--ink);
    font: 500 0.88rem var(--sans);
    cursor: pointer;
  }
  .lucky button b {
    font: 700 0.95rem var(--serif);
    color: var(--red-deep);
  }
  .lucky button span {
    color: var(--muted);
  }
  /* The lucky amounts are little sheets of gold leaf, the figure pressed in dark ink, the
     same leaf the shares are laid in when people open the envelope. */
  .lucky:not(.wishes) button {
    border: 0;
    color: #2a0a08;
    background:
      radial-gradient(120% 90% at 22% 10%, rgb(255 248 220 / 0.55), transparent 55%),
      radial-gradient(80% 120% at 85% 90%, rgb(140 80 12 / 0.3), transparent 60%),
      linear-gradient(180deg, #ffe39a, #e8b652 60%, #d39d3a);
    box-shadow: 0 6px 10px -6px rgb(0 0 0 / 0.8);
  }
  .lucky:not(.wishes) button b {
    color: #5a0d12;
  }
  .lucky:not(.wishes) button span {
    color: #3a1408;
  }
  .lucky:not(.wishes) button.on {
    background: #b3121f;
    color: #fff3df;
    box-shadow: inset 0 0 0 3px #b3121f, inset 0 0 0 4px rgb(255 243 223 / 0.7);
  }
  .lucky:not(.wishes) button.on b,
  .lucky:not(.wishes) button.on span {
    color: #fff3df;
  }
  .wishes {
    margin-top: -8px;
  }
  /* The greeting is written on the same red paper the recipient will see it on, in black
     ink, and the ready-made wishes are little offcuts of that paper. */
  textarea.paper {
    border: 0;
    border-radius: 0;
    color: #1b0907;
    font: italic 700 1.15rem / 1.4 var(--serif);
    background:
      radial-gradient(circle at 18% 30%, rgb(255 255 255 / 0.08), transparent 40%),
      radial-gradient(circle at 80% 75%, rgb(0 0 0 / 0.1), transparent 45%),
      linear-gradient(180deg, #ea6a5c, #e85c50);
    clip-path: polygon(0.4% 2.5%, 30% 0.4%, 64% 2%, 99.6% 0.6%, 100% 50%, 99.2% 98%, 62% 99.6%, 33% 97.8%, 0% 99.4%, 0.8% 48%);
    box-shadow: none;
  }
  textarea.paper::placeholder {
    color: rgb(40 8 6 / 0.62);
  }
  textarea.paper:focus-visible {
    clip-path: none;
  }
  .wishes button {
    font: italic 700 0.85rem var(--serif);
    color: #1b0907;
    border: 0;
    background: linear-gradient(180deg, #ea6a5c, #e85c50);
    transform: rotate(-1.5deg);
  }
  .wishes button:nth-of-type(even) {
    transform: rotate(1.2deg);
  }
  .wishes button:disabled {
    opacity: 0.4;
  }
  .lucky button:disabled {
    opacity: 0.45;
    cursor: default;
  }
  .lucky button.on {
    border-color: #e8b64a;
    background: rgb(232 182 74 / 0.14);
  }
  .two {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  /* Choices as a row of seals. The one not chosen is a zhuwen seal, its words and border in
     vermilion on the lacquer; the chosen one is a baiwen seal, the ground inked vermilion and
     the words left pale, as if it had just been pressed. */
  .seg {
    display: flex;
    gap: 8px;
    border: 0;
    margin: 0;
    padding: 0;
  }
  .seg label {
    position: relative;
    flex: 1 1 0;
    display: flex;
    justify-content: center;
    padding: 9px 6px;
    font: 700 1rem var(--serif);
    color: #e8564a;
    box-shadow:
      inset 0 0 0 1.5px #e0443c,
      inset 0 0 0 4px #0a0405,
      inset 0 0 0 5px rgb(224 68 60 / 0.55);
    background: #0a0405;
    cursor: pointer;
    transition: background 0.2s, color 0.2s;
  }
  .seg label.on {
    color: #fff3df;
    background:
      radial-gradient(circle at 30% 25%, rgb(255 255 255 / 0.12), transparent 45%),
      radial-gradient(circle at 75% 80%, rgb(60 0 0 / 0.25), transparent 50%),
      #b3121f;
    box-shadow:
      inset 0 0 0 3px #b3121f,
      inset 0 0 0 4px rgb(255 243 223 / 0.7);
  }
  @media (prefers-reduced-motion: reduce) {
    .seg label {
      transition: none;
    }
  }
  .seg label:has(input:focus-visible) {
    outline: 2px solid var(--red-deep);
    outline-offset: 1px;
  }
  .seg input {
    position: absolute;
    opacity: 0;
  }
  .seg-wrap {
    border: 0;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 8px;
  }
  .seg-wrap legend {
    padding: 0;
    margin-bottom: 8px;
    font-weight: 600;
  }
  .preview {
    position: sticky;
    top: 20px;
    display: grid;
    gap: 10px;
    justify-items: center;
    align-content: start;
  }
  .stage {
    width: 100%;
  }
  .peek {
    font-size: 0.92rem;
  }
  @media (max-width: 820px) {
    /* On a phone the envelope sits right under the title, smaller, with its preview button. */
    .grid {
      grid-template-columns: 1fr;
      gap: 16px;
    }
    .form {
      display: contents;
    }
    .form > :global(h1) {
      order: -2;
      margin-bottom: 0;
    }
    .preview {
      order: -1;
      position: static;
    }
    .stage :global(.plaque) {
      width: min(60%, 240px);
    }
  }
</style>
