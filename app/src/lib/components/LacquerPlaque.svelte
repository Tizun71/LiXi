<script lang="ts">
  // The envelope on the open page as a small lacquer plaque. Until the money lands it is black
  // lacquer with a gilded frame and a red seal. When the claim lands, the amount is laid under
  // the lacquer in black on gold leaf, and the recipient polishes it up with a finger or the
  // mouse; if they don't, the page polishes it by itself after a moment. A revisit, or reduced
  // motion, shows the plaque already polished.
  import { onMount } from "svelte";
  import { t } from "#lib/i18n.svelte.ts";
  import { paintLacquer, paintPlaque, paintPlaqueCoat, plaqueSweep, polish } from "#lib/lacquer-art.ts";

  let {
    amount,
    code,
    instant = false,
    label,
    design = 0,
    autoAfter = 2200,
    onrevealed,
  }: {
    amount: string | null;
    code: string;
    instant?: boolean;
    label: string;
    design?: number;
    autoAfter?: number;
    onrevealed?: () => void;
  } = $props();

  let host: HTMLElement;
  let art: HTMLCanvasElement;
  let coat: HTMLCanvasElement;
  let ready = $state(false);
  let rubbing = $state(false);
  let done = $state(false);
  let w = 0;
  let h = 0;
  let serif = "serif";
  let artCtx: CanvasRenderingContext2D;
  let coatCtx: CanvasRenderingContext2D;
  let last: [number, number] | null = null;
  let rubbed = 0;
  let auto = 0;
  let frame = 0;

  const stroke = (x0: number, y0: number, x1: number, y1: number, strength: number) => {
    const r = Math.max(26, w * 0.11);
    const d = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(1, Math.ceil(d / (r * 0.35)));
    for (let i = 1; i <= steps; i++) polish(coatCtx, x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps, r, strength);
    rubbed += d;
    // Enough rubbing to have gone over the plaque about twice: call it polished.
    if (!done && rubbed > (w + h) * 3) finish();
  };

  /** Clears what lacquer is left, softly, so the whole plaque shows. */
  function finish() {
    if (done) return;
    done = true;
    onrevealed?.();
    clearTimeout(auto);
    coat.style.transition = "opacity 0.7s";
    coat.style.opacity = "0";
  }

  function sweep() {
    const pts = plaqueSweep(w, h);
    let i = 1;
    const step = () => {
      for (let k = 0; k < 3 && i < pts.length; k++, i++) stroke(...pts[i - 1], ...pts[i], 0.55);
      if (i < pts.length && !done) frame = requestAnimationFrame(step);
      else finish();
    };
    frame = requestAnimationFrame(step);
  }

  onMount(() => {
    artCtx = art.getContext("2d")!;
    coatCtx = coat.getContext("2d")!;
    const rect = host.getBoundingClientRect();
    w = Math.round(rect.width);
    h = Math.round(rect.height);
    const dpr = Math.min(2, devicePixelRatio || 1);
    for (const [c, ctx] of [
      [art, artCtx],
      [coat, coatCtx],
    ] as const) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    serif = getComputedStyle(host).getPropertyValue("--serif").trim() || "serif";
    void (document.fonts?.ready ?? Promise.resolve()).then(() => {
      paintLacquer(artCtx, w, h);
      paintPlaqueCoat(coatCtx, w, h, label, serif, design);
      ready = true;
    });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(auto);
    };
  });

  // When the amount arrives, lay it under the lacquer and let the polishing begin.
  $effect(() => {
    if (!ready || amount === null) return;
    paintPlaque(artCtx, w, h, amount, code, serif, design);
    if (instant || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      done = true;
      coat.style.opacity = "0";
      onrevealed?.();
      return;
    }
    rubbing = true;
    auto = window.setTimeout(() => {
      if (rubbed < w) sweep();
    }, autoAfter);
  });

  const point = (e: PointerEvent): [number, number] => {
    const rect = coat.getBoundingClientRect();
    return [e.clientX - rect.left, e.clientY - rect.top];
  };
  function onMove(e: PointerEvent) {
    if (!rubbing || done) return;
    if (e.pointerType !== "mouse" && e.buttons === 0) return;
    const p = point(e);
    if (last) stroke(...last, ...p, 0.5);
    last = p;
  }
</script>

<div class="plaque" bind:this={host} class:rubbing={rubbing && !done} class:done role="img" aria-label={amount === null ? label : `${amount} ${code}`}>
  <canvas bind:this={art} aria-hidden="true"></canvas>
  <canvas
    class="coat"
    bind:this={coat}
    aria-hidden="true"
    onpointermove={onMove}
    onpointerdown={(e) => (last = point(e))}
    onpointerup={() => (last = null)}
    onpointerleave={() => (last = null)}
  ></canvas>
</div>
<p class="hint" class:show={rubbing && !done} aria-hidden="true">{t("plaque_rub")}</p>

<style>
  .plaque {
    --serif: "Playfair Display", Georgia, serif;
    position: relative;
    width: min(100%, 400px);
    aspect-ratio: 4 / 5;
    margin: 0 auto;
    background: #0c0507;
    box-shadow:
      0 0 0 1px rgb(232 182 74 / 0.4),
      0 30px 60px rgb(0 0 0 / 0.55);
    touch-action: pan-y;
  }
  canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    display: block;
  }
  .rubbing .coat {
    cursor: crosshair;
  }
  /* Light slides across the lacquer now and then, asking to be touched. */
  .plaque::after {
    content: "";
    position: absolute;
    inset: 0;
    pointer-events: none;
    background: linear-gradient(115deg, transparent 35%, rgb(255 236 200 / 0.09) 48%, transparent 60%);
    background-size: 260% 100%;
    background-position: 120% 0;
    animation: glint 6s ease-in-out 1s infinite;
  }
  .done::after {
    display: none;
  }
  @keyframes glint {
    0%,
    55% {
      background-position: 120% 0;
    }
    100% {
      background-position: -20% 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .plaque::after {
      animation: none;
      opacity: 0;
    }
  }
  .hint {
    margin: 12px 0 0;
    text-align: center;
    font: 500 0.9rem var(--sans);
    color: rgb(255 231 168 / 0.85);
    opacity: 0;
    transition: opacity 0.4s;
  }
  .hint.show {
    opacity: 1;
  }
</style>
