<script lang="ts">
  // Gold and red fireworks over the night sky, for the moment a timed envelope opens.
  // Canvas particles with gravity and air drag; fewer on phones; none under reduced motion.
  import { onMount } from "svelte";

  let { bursts = 6 }: { bursts?: number } = $props();
  let canvas: HTMLCanvasElement;

  onMount(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d")!;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.scale(dpr, dpr);
    const perBurst = w < 768 ? 28 : 52;
    const colors = ["#ffd66b", "#ffe9a8", "#ff8a65", "#ff4d5e", "#fff3df"];
    type P = { x: number; y: number; vx: number; vy: number; life: number; color: string };
    const parts: P[] = [];
    const boom = (x: number, y: number) => {
      const color = colors[Math.floor(Math.random() * colors.length)];
      for (let i = 0; i < perBurst; i++) {
        const a = (i / perBurst) * Math.PI * 2 + Math.random() * 0.2;
        const s = 2.2 + Math.random() * 2.6;
        parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, color });
      }
    };
    const timers: ReturnType<typeof setTimeout>[] = [];
    for (let i = 0; i < bursts; i++) {
      timers.push(setTimeout(() => boom(w * (0.15 + Math.random() * 0.7), h * (0.12 + Math.random() * 0.4)), i * 380));
    }
    let frame = 0;
    const step = () => {
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = "rgba(0,0,0,0.22)";
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      for (const p of parts) {
        p.vy += 0.045;
        p.vx *= 0.99;
        p.vy *= 0.99;
        p.x += p.vx;
        p.y += p.vy;
        p.life -= 0.012;
        if (p.life <= 0) continue;
        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life <= 0) parts.splice(i, 1);
      if (parts.length || timers.length > 0) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    // Stop the loop once the last burst has faded.
    const end = setTimeout(() => timers.splice(0), bursts * 380 + 100);
    return () => {
      cancelAnimationFrame(frame);
      timers.forEach(clearTimeout);
      clearTimeout(end);
    };
  });
</script>

<canvas bind:this={canvas} class="fireworks" aria-hidden="true"></canvas>

<style>
  .fireworks {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    z-index: 2;
    contain: strict;
  }
</style>
