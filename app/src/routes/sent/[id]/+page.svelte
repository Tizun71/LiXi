<script lang="ts">
  import { onMount } from "svelte";
  import { page } from "$app/state";
  import QRCode from "qrcode";
  import { t, errorText, i18n } from "#lib/i18n.svelte.ts";
  import { wallet, kit } from "#lib/wallet.svelte.ts";
  import { TOKEN } from "#lib/config.ts";
  import { formatAmount } from "#lib/lixi/amount.ts";
  import { buildReclaim, errorCode, getEnvelope, returnValue, type Envelope } from "#lib/lixi/contract.ts";
  import { seedFromHash, encodeSeed } from "#lib/lixi/seed.ts";
  import { findSent } from "#lib/sent.ts";
  import ClaimBoard from "#lib/components/ClaimBoard.svelte";
  import EnvelopeIcon from "#lib/components/EnvelopeIcon.svelte";
  import { scValToNative } from "@stellar/stellar-sdk";

  const id = page.params.id ?? "";
  let env = $state<Envelope | null>(null);
  let link = $state("");
  let qr = $state("");
  let copied = $state(false);
  let error = $state("");
  let busy = $state(false);
  let reclaimMsg = $state("");

  const claimed = $derived(env ? env.claims.reduce((a, c) => a + c.amount, 0n) : 0n);
  const isSender = $derived(!!env && wallet.address === env.sender);

  // A short note at the bottom when someone opens the envelope while this page is open.
  let toast = $state("");
  let toastTimer: ReturnType<typeof setTimeout> | undefined;
  async function load() {
    try {
      const before = env?.claims.length;
      env = await getEnvelope(BigInt(id));
      const fresh = before === undefined ? [] : env.claims.slice(before);
      if (fresh.length) {
        const amount = fresh.reduce((a, c) => a + c.amount, 0n);
        toast = t("just_opened_toast", { amount: formatAmount(amount), code: TOKEN.code });
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => (toast = ""), 6000);
      }
    } catch (e) {
      error = errorText(errorCode(e));
    }
  }

  onMount(() => {
    void init();
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  });

  async function init() {
    if (!/^\d+$/.test(id)) {
      error = errorText("not_found");
      return;
    }
    const seed = seedFromHash(location.hash);
    const k = seed ? encodeSeed(seed) : (await findSent(id))?.seed;
    if (k) {
      link = `${location.origin}/o/${id}#k=${k}`;
      qr = await QRCode.toDataURL(link, { margin: 1, width: 240, color: { dark: "#8f0b20", light: "#fffdf8" } });
    }
    await load();
  }

  async function copy() {
    await navigator.clipboard.writeText(link);
    copied = true;
    setTimeout(() => (copied = false), 2000);
  }

  async function share() {
    try {
      await navigator.share({ title: "Lì xì số", text: t("open_title"), url: link });
    } catch {}
  }

  async function reclaim() {
    busy = true;
    error = "";
    try {
      const res = await (await kit()).signAndSubmit(await buildReclaim(BigInt(id)));
      if (!res.success) throw res.error ?? new Error("reclaim failed");
      const rv = await returnValue(res.hash!);
      reclaimMsg = t("reclaimed", { amount: formatAmount(BigInt(rv ? scValToNative(rv) : 0)), code: TOKEN.code });
      await load();
      void wallet.refresh();
    } catch (e) {
      error = errorText(errorCode(e));
    } finally {
      busy = false;
    }
  }

  const date = (s: number) =>
    new Date(s * 1000).toLocaleString(i18n.lang === "vi" ? "vi-VN" : "en-US", { dateStyle: "medium", timeStyle: "short" });
</script>

<svelte:head><title>{t("sent_title")} · Lì xì số</title></svelte:head>

<!-- The moment the envelope is ready, on the night sky; the record of it below on paper. -->
<div class="sky">
<section class="wrapper hero">
  <h1>{t("sent_title")}</h1>
  {#if link}
    <div class="card share">
      {#if qr}
        <!-- The QR sits in a small red envelope with a gold edge and seal, like a printed packet. -->
        <figure class="qr-env">
          <span class="flap" aria-hidden="true"></span>
          <span class="seal" aria-hidden="true">Lộc</span>
          <img src={qr} alt="QR" width="200" height="200" />
        </figure>
      {/if}
      <div class="share-body">
        <p>{t("share_hint")}</p>
        <input readonly value={link} onfocus={(e) => (e.currentTarget as HTMLInputElement).select()} aria-label="Link" />
        <div class="actions">
          <button class="btn" onclick={copy}>{copied ? t("copied") : t("copy")}</button>
          {#if typeof navigator !== "undefined" && "share" in navigator}
            <button class="btn ghost" onclick={share}>{t("share")}</button>
          {/if}
          <a class="btn ghost" href={`/sent/${id}/print${link.slice(link.indexOf("#"))}`}>🖨 {t("print_cta")}</a>
        </div>
      </div>
    </div>
  {:else}
    <p class="hint">{t("link_missing")}</p>
  {/if}
</section>
</div>

<section class="wrapper">
  {#if env}
    <div class="card status">
      <div class="head">
        <strong>#{id} · {t(`status_${env.status}`)}</strong>
        <span class="hint">
          {#if env.opensAt > env.createdAt}{t("opens_at", { date: date(env.opensAt) })}{" · "}{/if}{t("expires", { date: date(env.expiresAt) })}
        </span>
      </div>
      <p>
        {t("opened", { n: env.claims.length, m: env.count })} ·
        {t("left", { amount: formatAmount(env.status === "Open" ? env.total - claimed : 0n), code: TOKEN.code })}
      </p>
      {#if env.claims.length}
        <ClaimBoard {env} me={wallet.address} />
      {/if}
      {#if isSender && env.status === "Open"}
        <button class="btn ghost" onclick={reclaim} disabled={busy}>{t("reclaim")}</button>
      {/if}
      {#if reclaimMsg}<p class="success">{reclaimMsg}</p>{/if}
    </div>
  {/if}
  {#if error}<p class="error" role="alert">{error}</p>{/if}
  <a class="btn ghost" href="/send">{t("send_another")}</a>
</section>

{#if toast}
  <div class="toast" role="status">
    <EnvelopeIcon size="22px" />
    <span>{toast}</span>
    <button type="button" aria-label="OK" onclick={() => (toast = "")}>✕</button>
  </div>
{/if}

<style>
  .wrapper {
    display: grid;
    gap: 18px;
    max-width: 720px;
  }
  .hero .hint {
    color: rgb(246 231 214 / 0.75);
  }
  .hero .share {
    box-shadow: 0 30px 60px -30px rgb(0 0 0 / 0.8), 0 0 0 1px rgb(255 214 107 / 0.35);
  }
  .share {
    display: flex;
    gap: 20px;
    align-items: center;
    flex-wrap: wrap;
  }
  .qr-env {
    position: relative;
    margin: 0;
    padding: 58px 16px 16px;
    border-radius: 16px;
    background:
      radial-gradient(120% 70% at 50% 0%, rgb(255 255 255 / 0.12), transparent 60%),
      linear-gradient(160deg, #d3142f, #a00c22);
    border: 1.5px solid #e8b64a;
    box-shadow:
      inset 0 0 0 5px #b80f27,
      inset 0 0 0 6px rgb(244 194 91 / 0.55),
      0 14px 30px -14px rgb(120 0 20 / 0.6);
  }
  .qr-env .flap {
    position: absolute;
    inset: 0 0 auto;
    height: 52px;
    border-radius: 15px 15px 50% 50% / 15px 15px 28px 28px;
    background: linear-gradient(180deg, #a50d24, #8c0a1f);
    border-bottom: 1.5px solid #e8b64a;
  }
  .qr-env .seal {
    position: absolute;
    left: 50%;
    top: 30px;
    transform: translateX(-50%);
    width: 44px;
    height: 44px;
    display: grid;
    place-items: center;
    border-radius: 50%;
    background: radial-gradient(circle at 35% 30%, #ffe9a8, #f4c25b 55%, #c9922e);
    color: #8f0b20;
    font: 800 0.9rem var(--sans);
    box-shadow: 0 3px 8px rgb(80 0 10 / 0.45), inset 0 0 0 2px rgb(255 240 194 / 0.7);
  }
  .qr-env img {
    display: block;
    border-radius: 10px;
    background: #fffdf8;
    padding: 6px;
    box-shadow: 0 0 0 1.5px #e8b64a;
  }
  .share-body {
    flex: 1;
    min-width: 240px;
    display: grid;
    gap: 10px;
  }
  .share-body p {
    margin: 0;
  }
  .actions {
    display: flex;
    gap: 10px;
    flex-wrap: wrap;
  }
  .status {
    display: grid;
    gap: 8px;
  }
  .status p {
    margin: 0;
  }
  .head {
    display: flex;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
  }
  .toast {
    position: fixed;
    left: 16px;
    right: 16px;
    bottom: 20px;
    z-index: 20;
    width: fit-content;
    margin: 0 auto;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 12px 12px 12px 16px;
    border-radius: 14px;
    background: #2a0811;
    color: #fff3df;
    font-weight: 600;
    box-shadow: inset 0 0 0 1px rgb(255 214 107 / 0.5), 0 16px 36px -12px rgb(0 0 0 / 0.6);
    animation: toast-in 0.35s ease-out;
  }
  .toast button {
    border: 0;
    background: transparent;
    color: rgb(255 231 168 / 0.8);
    font-size: 1rem;
    cursor: pointer;
    padding: 4px 6px;
  }
  @keyframes toast-in {
    from {
      transform: translateY(16px);
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .toast {
      animation: none;
    }
  }
</style>
