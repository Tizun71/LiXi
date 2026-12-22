<script lang="ts">
  // Two red lanterns, Phúc and Lộc, hanging over the hero envelope and swaying a little. Decoration only:
  // hidden from screen readers, no pointer events, and still under prefers-reduced-motion.
  let { side = "both" }: { side?: "both" | "left" | "right" } = $props();
</script>

<div class="lanterns" aria-hidden="true">
  {#each side === "both" ? ["left", "right"] : [side] as s, i}
    <svg class={`lantern ${s}`} style={`--d:${i * 0.7}s`} viewBox="0 0 80 190" width="80" height="190">
      <defs>
        <radialGradient id={`glow-${s}`} cx="50%" cy="45%" r="60%">
          <stop offset="0" stop-color="#ff5a4a" />
          <stop offset="0.7" stop-color="#d0142c" />
          <stop offset="1" stop-color="#8f0b20" />
        </radialGradient>
      </defs>
      <line x1="40" y1="0" x2="40" y2="44" stroke="#8f0b20" stroke-width="2" />
      <rect x="27" y="42" width="26" height="8" rx="2" fill="#f2c14e" />
      <ellipse cx="40" cy="92" rx="34" ry="42" fill={`url(#glow-${s})`} />
      {#each [-22, -11, 0, 11, 22] as dx}
        <path d={`M ${40 + dx * 0.2} 50 Q ${40 + dx * 1.45} 92 ${40 + dx * 0.2} 134`} stroke="#f2c14e" stroke-opacity="0.55" stroke-width="1.4" fill="none" />
      {/each}
      <ellipse cx="40" cy="92" rx="16" ry="22" fill="#ffd66b" opacity="0.18" />
      <text x="40" y="99" text-anchor="middle" font-size="19" font-weight="700" fill="#ffe7a8" font-family="'Playfair Display', serif">{s === "left" ? "Phúc" : "Lộc"}</text>
      <rect x="27" y="132" width="26" height="8" rx="2" fill="#f2c14e" />
      {#each [-8, -4, 0, 4, 8] as dx}
        <line x1={40 + dx} y1="140" x2={40 + dx * 1.2} y2="176" stroke="#f2c14e" stroke-width="2" stroke-linecap="round" />
      {/each}
    </svg>
  {/each}
</div>

<style>
  .lanterns {
    position: absolute;
    inset: 0 0 auto 0;
    height: 0;
    pointer-events: none;
    z-index: 2;
  }
  .lantern {
    position: absolute;
    top: -14px;
    transform-origin: 40px 0;
    animation: sway 4.2s ease-in-out infinite alternate;
    animation-delay: var(--d);
    filter: drop-shadow(0 10px 18px rgba(200, 16, 46, 0.28));
  }
  .left {
    left: 2%;
  }
  .right {
    right: 2%;
    transform: scale(0.82);
  }
  @keyframes sway {
    from {
      rotate: -4deg;
    }
    to {
      rotate: 4deg;
    }
  }
  @media (max-width: 820px) {
    .lantern {
      width: 56px;
      height: 133px;
      top: -18px;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .lantern {
      animation: none;
    }
  }
</style>
