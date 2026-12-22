<script lang="ts">
  // Our own red-envelope mark: red body, gold flap and a gold coin that reads "Lộc".
  // Used in place of the 🧧 emoji, whose glyph shows a Chinese character on most phones.
  let { size = "1.1em" }: { size?: string } = $props();
</script>

<svg class="env-icon" viewBox="0 0 24 30" width={size} height={size} aria-hidden="true" focusable="false">
  <rect x="1.5" y="1.5" width="21" height="27" rx="3" fill="#c8102e" stroke="#f4c25b" stroke-width="1.4" />
  <path d="M1.8 4.5 Q12 14 22.2 4.5 V3 Q22.2 1.5 20.5 1.5 H3.5 Q1.8 1.5 1.8 3 Z" fill="#9e0b22" stroke="#f4c25b" stroke-width="1.2" />
  <circle cx="12" cy="13" r="5.2" fill="#f4c25b" stroke="#fff0c2" stroke-width="0.8" />
  <text x="12" y="15.1" text-anchor="middle" font-size="5.6" font-weight="800" fill="#9e0b22" font-family="system-ui, sans-serif">Lộc</text>
</svg>

<style>
  .env-icon {
    display: inline-block;
    vertical-align: -0.2em;
    flex: none;
  }
</style>
