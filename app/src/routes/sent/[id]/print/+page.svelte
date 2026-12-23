<script lang="ts">
  // A paper card to slip into a real red envelope: the QR carries the claim
  // link, so whoever holds the card can open the lì xì, just like cash.
  import { onMount } from "svelte";
  import { page } from "$app/state";
  import QRCode from "qrcode";
  import { t, errorText } from "#lib/i18n.svelte.ts";
  import { paintPlaque } from "#lib/lacquer-art.ts";
  import { errorCode, getEnvelope } from "#lib/lixi/contract.ts";
  import { decodeSeed, decryptGreeting, encodeSeed, seedFromHash } from "#lib/lixi/seed.ts";
  import { findSent } from "#lib/sent.ts";

  const id = page.params.id ?? "";
  let qr = $state("");
  let greeting = $state("");
  let design = $state(0);
  let error = $state("");
  let front = $state<HTMLCanvasElement>();

  onMount(async () => {
    if (!/^\d+$/.test(id)) {
      error = errorText("not_found");
      return;
    }
    const fromHash = seedFromHash(location.hash);
    const k = fromHash ? encodeSeed(fromHash) : (await findSent(id))?.seed;
    if (!k) {
      error = t("link_missing");
      return;
    }
    const link = `${location.origin}/o/${id}#k=${k}`;
    qr = await QRCode.toDataURL(link, {
      margin: 1,
      width: 600,
      errorCorrectionLevel: "M",
      color: { dark: "#8f0b20", light: "#fffdf8" },
    });
    try {
      const env = await getEnvelope(BigInt(id));
      design = env.design;
      greeting = (await decryptGreeting(decodeSeed(k), env.greeting)) ?? "";
    } catch (e) {
      error = errorText(errorCode(e));
    }
  });

  // The cover is the design's lacquer picture, with "Lì xì" on its leaf where the amount
  // will show once the envelope is opened.
  $effect(() => {
    if (!front) return;
    const d = design;
    void (document.fonts?.ready ?? Promise.resolve()).then(() => {
      const ctx = front!.getContext("2d")!;
      ctx.setTransform(2, 0, 0, 2, 0, 0);
      paintPlaque(ctx, 420, 592, "Lì xì", "", '"Playfair Display", Georgia, serif', d);
    });
  });
</script>

<svelte:head><title>{t("print_title")} · Lì xì số</title></svelte:head>

<section class="screen-only intro">
  <h1>{t("print_title")}</h1>
  <p class="hint">{t("print_hint")}</p>
  <div class="actions">
    <button class="btn gold" onclick={() => window.print()} disabled={!qr}>🖨 {t("print_now")}</button>
    <a class="btn ghost" href={`/sent/${id}`}>{t("print_back")}</a>
  </div>
  {#if error}<p class="error" role="alert">{error}</p>{/if}
</section>

{#if qr}
  <div class="sheet">
    <div class="face cover">
      <canvas bind:this={front} width="840" height="1184" aria-hidden="true"></canvas>
    </div>
    <div class="face card">
      <p class="kicker">Lì xì số · #{id}</p>
      <img src={qr} alt="QR" />
      <p class="scan">{t("print_scan")}</p>
      {#if greeting}<p class="greet">“{greeting}”</p>{/if}
      <p class="fine">{t("print_fine")}</p>
    </div>
  </div>
{/if}

<style>
  .intro {
    display: grid;
    gap: 12px;
    margin-bottom: 20px;
  }
  .actions {
    display: flex;
    gap: 12px;
    flex-wrap: wrap;
  }
  .sheet {
    display: flex;
    flex-wrap: wrap;
    gap: 16px;
    justify-content: center;
  }
  .face {
    width: 105mm;
    height: 148mm;
    box-sizing: border-box;
    border: 1px dashed #c9b28a;
    border-radius: 1px;
    overflow: hidden;
    break-inside: avoid;
    print-color-adjust: exact;
    -webkit-print-color-adjust: exact;
  }
  .cover {
    background: #0c0507;
    display: grid;
    place-items: center;
  }
  .cover canvas {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  /* Black lacquer with a gilded frame; the QR keeps its ivory ground so it scans. */
  .card {
    background: radial-gradient(ellipse at 50% 40%, #2a0e0c, #0c0507 75%);
    color: #f3e6d3;
    box-shadow: inset 0 0 0 4mm #0c0507, inset 0 0 0 4.4mm rgb(232 182 74 / 0.8);
    display: grid;
    align-content: center;
    justify-items: center;
    gap: 3mm;
    padding: 8mm;
    text-align: center;
  }
  .card img {
    width: 62mm;
    height: 62mm;
    padding: 2mm;
    background: #fffdf8;
    box-shadow: 0 0 0 0.4mm #e8b64a;
  }
  .kicker {
    margin: 0;
    font: 700 5mm var(--serif);
    color: #e8b64a;
  }
  .scan {
    margin: 0;
    font-weight: 600;
  }
  .greet {
    margin: 0;
    font: italic 600 4.2mm var(--serif);
    color: #ffd66b;
  }
  .fine {
    margin: 0;
    font-size: 3mm;
    color: rgb(243 230 211 / 0.7);
  }
  @media print {
    @page {
      size: A4;
      margin: 10mm;
    }
    .screen-only,
    :global(header.top),
    :global(footer.foot),
    :global(.banner),
    :global(.inapp) {
      display: none !important;
    }
    :global(body) {
      background: #fff;
    }
  }
</style>
