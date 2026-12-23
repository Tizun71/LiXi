<script lang="ts">
  // The first screen as a sơn mài panel: a Tết painting lies under black lacquer, and moving the
  // mouse or rubbing a finger across it polishes the lacquer away, the way lacquer painters sand
  // layer after layer to bring the picture up. The page polishes one sweep by itself so the
  // picture shows without a touch. With reduced motion the same sweep is shown already done.
  import { onMount, type Snippet } from "svelte";
  import { i18n, t } from "#lib/i18n.svelte.ts";
  import { introPath, paintArt, paintLacquer, polish, type Layout } from "#lib/lacquer-art.ts";

  let { children }: { children: Snippet } = $props();
  let host: HTMLElement;
  let art: HTMLCanvasElement;
  let lacquer: HTMLCanvasElement;
  let touched = $state(false);
  let coarse = $state(false);

  onMount(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    coarse = matchMedia("(pointer: coarse)").matches;
    const artCtx = art.getContext("2d")!;
    const lacCtx = lacquer.getContext("2d")!;
    let w = 0;
    let h = 0;
    let layout: Layout;
    let frame = 0;
    let last: [number, number] | null = null;
    const brush = () => (coarse ? 44 : 58);

    const stroke = (x0: number, y0: number, x1: number, y1: number, strength: number) => {
      const r = brush();
      const d = Math.hypot(x1 - x0, y1 - y0);
      const steps = Math.max(1, Math.ceil(d / (r * 0.35)));
      for (let i = 1; i <= steps; i++) polish(lacCtx, x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps, r, strength);
    };

    const intro = () => {
      const pts = introPath(w, h, layout);
      const jump = Math.max(w, h) * 0.3;
      const seg = (i: number, strength: number) => {
        const [a, b] = [pts[i - 1], pts[i]];
        // Lifting the stone between passes: no polish along the jump.
        if (Math.hypot(b[0] - a[0], b[1] - a[1]) < jump) stroke(...a, ...b, strength);
      };
      if (still) {
        for (let i = 1; i < pts.length; i++) seg(i, 0.55);
        return;
      }
      let i = 1;
      const step = () => {
        // About two seconds for the whole sweep, a few points a frame.
        for (let k = 0; k < 3 && i < pts.length; k++, i++) seg(i, 0.5);
        if (i < pts.length) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    };

    const setup = () => {
      cancelAnimationFrame(frame);
      const rect = host.getBoundingClientRect();
      w = Math.round(rect.width);
      h = Math.round(rect.height);
      const dpr = Math.min(coarse ? 1.5 : 2, devicePixelRatio || 1);
      for (const [c, ctx] of [
        [art, artCtx],
        [lacquer, lacCtx],
      ] as const) {
        c.width = Math.round(w * dpr);
        c.height = Math.round(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      layout = paintArt(artCtx, w, h);
      paintLacquer(lacCtx, w, h);
      intro();
    };
    setup();

    const point = (e: PointerEvent): [number, number] => {
      const rect = lacquer.getBoundingClientRect();
      return [e.clientX - rect.left, e.clientY - rect.top];
    };
    const onMove = (e: PointerEvent) => {
      // A mouse polishes as it passes; a finger polishes while it is down.
      if (e.pointerType !== "mouse" && e.buttons === 0) return;
      const p = point(e);
      if (last) stroke(...last, ...p, e.pointerType === "mouse" ? 0.28 : 0.45);
      last = p;
      touched = true;
    };
    const onLeave = () => (last = null);
    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerdown", (e) => (last = point(e)));
    host.addEventListener("pointerup", onLeave);
    host.addEventListener("pointerleave", onLeave);
    host.addEventListener("pointercancel", onLeave);

    let resizeTimer: ReturnType<typeof setTimeout>;
    let lastW = host.getBoundingClientRect().width;
    const ro = new ResizeObserver(() => {
      // Phones resize the viewport height while scrolling; repaint only when the width changes.
      const nw = host.getBoundingClientRect().width;
      if (Math.abs(nw - lastW) < 2) return;
      lastW = nw;
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(setup, 200);
    });
    ro.observe(host);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      host.removeEventListener("pointermove", onMove);
    };
  });
</script>

<section class="lacquer" bind:this={host}>
  <canvas class="art" bind:this={art} aria-hidden="true"></canvas>
  <canvas class="coat" bind:this={lacquer} aria-hidden="true"></canvas>
  <div class="scrim" aria-hidden="true"></div>
  <div class="frame" aria-hidden="true"></div>
  <div class="content">
    {@render children()}
  </div>
  <p class="hint" class:gone={touched} aria-hidden="true">
    <span class="stone"></span>
    {i18n.lang && (coarse ? t("lacquer_hint_touch") : t("lacquer_hint_mouse"))}
  </p>
</section>

<style>
  .lacquer {
    position: relative;
    margin: -88px calc(50% - 50vw) 0;
    min-height: max(600px, min(100svh, 860px));
    overflow: hidden;
    background: #0c0507;
    isolation: isolate;
    /* Vertical swipes still scroll the page; sideways rubs polish. */
    touch-action: pan-y;
  }
  canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    display: block;
  }
  .coat {
    cursor: crosshair;
  }
  /* Keeps the words readable whatever has been polished under them. */
  .scrim {
    position: absolute;
    inset: 0;
    pointer-events: none;
    background:
      linear-gradient(180deg, rgb(10 4 6 / 0.85) 0, transparent 130px),
      linear-gradient(90deg, rgb(10 4 6 / 0.7) 0%, rgb(10 4 6 / 0.35) 30%, transparent 50%),
      linear-gradient(0deg, rgb(10 4 6 / 0.5) 0%, transparent 26%);
  }
  /* A thin gilded frame inside the edge, so the screen reads as a hung panel. */
  .frame {
    position: absolute;
    inset: 84px 18px 18px;
    pointer-events: none;
    border: 1px solid rgb(232 182 74 / 0.55);
    outline: 1px solid rgb(232 182 74 / 0.25);
    outline-offset: 5px;
  }
  .content {
    position: relative;
    z-index: 2;
    pointer-events: none;
    min-height: inherit;
    width: min(1080px, 100% - 32px);
    margin-inline: auto;
    padding: 120px 0 72px;
    display: grid;
    align-content: end;
  }
  .content :global(a),
  .content :global(button) {
    pointer-events: auto;
  }
  .hint {
    position: absolute;
    right: 40px;
    bottom: 34px;
    z-index: 2;
    margin: 0;
    display: flex;
    align-items: center;
    gap: 12px;
    font: 500 0.85rem var(--sans);
    color: rgb(255 231 168 / 0.8);
    pointer-events: none;
    transition: opacity 0.6s;
  }
  .hint.gone {
    opacity: 0;
  }
  .stone {
    width: 14px;
    height: 14px;
    border-radius: 50%;
    border: 1.5px solid currentColor;
    animation: rub 2.4s ease-in-out infinite;
  }
  @keyframes rub {
    50% {
      transform: translateX(10px);
    }
  }
  @media (max-width: 820px) {
    .scrim {
      background:
        linear-gradient(180deg, rgb(10 4 6 / 0.8) 0, transparent 110px),
        linear-gradient(0deg, rgb(10 4 6 / 0.88) 0%, rgb(10 4 6 / 0.6) 36%, transparent 60%);
    }
    .content {
      padding-bottom: 64px;
    }
    .frame {
      inset: 74px 10px 10px;
      outline-offset: 3px;
    }
    .hint {
      left: 0;
      right: 0;
      justify-content: center;
      bottom: 22px;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .stone {
      animation: none;
    }
  }
</style>
