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

  async function load() {
    try {
      env = await getEnvelope(BigInt(id));
    } catch (e) {
      error = errorText(errorCode(e));
    }
  }

  onMount(() => {
    void init();
    const timer = setInterval(load, 15000);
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
  const short = (a: string) => `${a.slice(0, 5)}…${a.slice(-5)}`;
</script>

<svelte:head><title>{t("sent_title")} · Lì xì số</title></svelte:head>

<section class="wrapper">
  <h1>{t("sent_title")}</h1>
  {#if link}
    <div class="card share">
      {#if qr}<img src={qr} alt="QR" width="200" height="200" />{/if}
      <div class="share-body">
        <p>{t("share_hint")}</p>
        <input readonly value={link} onfocus={(e) => (e.currentTarget as HTMLInputElement).select()} aria-label="Link" />
        <div class="actions">
          <button class="btn" onclick={copy}>{copied ? t("copied") : t("copy")}</button>
          {#if typeof navigator !== "undefined" && "share" in navigator}
            <button class="btn ghost" onclick={share}>{t("share")}</button>
          {/if}
        </div>
      </div>
    </div>
  {:else}
    <p class="hint">{t("link_missing")}</p>
  {/if}

  {#if env}
    <div class="card status">
      <div class="head">
        <strong>#{id} · {t(`status_${env.status}`)}</strong>
        <span class="hint">{t("expires", { date: date(env.expiresAt) })}</span>
      </div>
      <p>
        {t("opened", { n: env.claims.length, m: env.count })} ·
        {t("left", { amount: formatAmount(env.status === "Open" ? env.total - claimed : 0n), code: TOKEN.code })}
      </p>
      {#if env.claims.length}
        <ul>
          {#each env.claims as c}
            <li><span class="mono">{short(c.who)}</span> <strong>{formatAmount(c.amount)} {TOKEN.code}</strong></li>
          {/each}
        </ul>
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

<style>
  .wrapper {
    display: grid;
    gap: 18px;
    max-width: 720px;
  }
  .share {
    display: flex;
    gap: 20px;
    align-items: center;
    flex-wrap: wrap;
  }
  .share img {
    border-radius: 12px;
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
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
    display: grid;
    gap: 4px;
  }
  li {
    display: flex;
    justify-content: space-between;
    border-bottom: 1px dashed var(--line);
    padding: 4px 0;
  }
</style>
