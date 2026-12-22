<script lang="ts">
  // Yellow apricot blossoms (hoa mai) drifting down the screen: the look of Tết in the south.
  // Decorative only; hidden when the reader asks for less motion.
  const petals = Array.from({ length: 11 }, (_, i) => {
    const r = (n: number) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;
    return {
      left: r(1) * 100,
      size: 14 + r(2) * 14,
      delay: -r(3) * 14,
      duration: 10 + r(4) * 9,
      drift: (r(5) - 0.5) * 160,
      spin: 180 + r(6) * 360,
      opacity: 0.35 + r(7) * 0.35,
    };
  });
</script>

<div class="petals" aria-hidden="true">
  {#each petals as p}
    <span
      style={`left:${p.left}%;width:${p.size}px;height:${p.size}px;animation-delay:${p.delay}s;animation-duration:${p.duration}s;--drift:${p.drift}px;--spin:${p.spin}deg;opacity:${p.opacity}`}
    >
      <svg viewBox="-10 -10 20 20">
        {#each [0, 72, 144, 216, 288] as a}
          <ellipse cx="0" cy="-5" rx="3.6" ry="5" transform={`rotate(${a})`} fill="#f7c331" />
        {/each}
        <circle r="2.2" fill="#e0742b" />
      </svg>
    </span>
  {/each}
</div>

<style>
  .petals {
    position: fixed;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
    /* Behind the page: the layout lifts header, main and footer above it. */
    z-index: 0;
  }
  span {
    position: absolute;
    top: -40px;
    animation: fall linear infinite;
  }
  svg {
    width: 100%;
    height: 100%;
    display: block;
  }
  @keyframes fall {
    from {
      transform: translate3d(0, -40px, 0) rotate(0deg);
    }
    to {
      transform: translate3d(var(--drift), 110vh, 0) rotate(var(--spin));
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .petals {
      display: none;
    }
  }
</style>
