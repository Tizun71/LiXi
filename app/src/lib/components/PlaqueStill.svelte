<script lang="ts">
  // A still lacquer plaque for pictures on the page: just the coat, half polished along a
  // diagonal, or fully polished. Drawn once on the device at the size it is shown.
  import { onMount } from "svelte";
  import { paintPlaque, paintPlaqueCoat, polish } from "#lib/lacquer-art.ts";

  let {
    design = 0,
    amount = "",
    code = "",
    stage = "art",
    label = "Lì xì số",
  }: { design?: number; amount?: string; code?: string; stage?: "coat" | "half" | "art"; label?: string } = $props();

  let box: HTMLElement;
  let canvas: HTMLCanvasElement;

  onMount(() => {
    const draw = () => {
      const w = Math.round(box.getBoundingClientRect().width);
      const h = Math.round((w * 5) / 4);
      const dpr = Math.min(2, devicePixelRatio || 1);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      const ctx = canvas.getContext("2d")!;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const serif = "'Playfair Display', Georgia, serif";
      if (stage !== "coat") paintPlaque(ctx, w, h, amount, code, serif, design);
      if (stage === "art") return;
      // The coat on a layer of its own, polished through where the stage says.
      const coat = document.createElement("canvas");
      coat.width = canvas.width;
      coat.height = canvas.height;
      const cctx = coat.getContext("2d")!;
      cctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      paintPlaqueCoat(cctx, w, h, label, serif, design);
      if (stage === "half") {
        const r = w * 0.12;
        for (let i = 0; i <= 60; i++) {
          const t = i / 60;
          // Small circles along the diagonal from the lower left, as far as the middle.
          const a = t * Math.PI * 14;
          polish(cctx, w * (0.05 + 0.6 * t) + Math.cos(a) * r * 0.6, h * (0.95 - 0.6 * t) + Math.sin(a) * r * 0.5, r, 0.6);
        }
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(coat, 0, 0);
    };
    void (document.fonts?.ready ?? Promise.resolve()).then(draw);
  });
</script>

<div class="still" bind:this={box}>
  <canvas bind:this={canvas} aria-hidden="true"></canvas>
</div>

<style>
  .still {
    position: relative;
    width: 100%;
    aspect-ratio: 4 / 5;
    background: #0c0507;
    box-shadow:
      0 0 0 1px rgb(232 182 74 / 0.55),
      0 18px 36px -14px rgb(0 0 0 / 0.7);
  }
  canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
</style>
