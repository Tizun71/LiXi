<script lang="ts">
  // Our envelope mark, drawn as the lacquer plaque in miniature: black lacquer, a fine gold
  // frame and the gold-leaf moon the amount sits on. Used in place of the 🧧 emoji, whose
  // glyph shows a Chinese character on most phones.
  let { size = "1.1em" }: { size?: string } = $props();
  // Stable between the server render and the browser, so the gradient reference holds.
  const uid = $props.id();
  const id = `leaf-${uid}`;
</script>

<svg class="env-icon" viewBox="0 0 24 30" width={size} height={size} aria-hidden="true" focusable="false">
  <defs>
    <radialGradient id={id} cx="0.38" cy="0.32" r="0.8">
      <stop offset="0" stop-color="#fff3c4" />
      <stop offset="0.5" stop-color="#f4c25b" />
      <stop offset="1" stop-color="#b9821c" />
    </radialGradient>
  </defs>
  <rect x="1" y="1" width="22" height="28" fill="#120607" stroke="#e8b64a" stroke-width="1.2" />
  <rect x="3.4" y="3.4" width="17.2" height="23.2" fill="none" stroke="#e8b64a" stroke-opacity="0.55" stroke-width="0.6" />
  <circle cx="12" cy="13.5" r="6.2" fill={`url(#${id})`} />
  <rect x="15.2" y="21.4" width="3.6" height="3.6" fill="#b3121f" transform="rotate(-6 17 23.2)" />
</svg>

<style>
  .env-icon {
    display: inline-block;
    vertical-align: -0.2em;
    flex: none;
  }
</style>
